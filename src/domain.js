import { randomUUID,createHash } from 'node:crypto';
import { all,one,run,transaction } from './db.js';
import { int,text,allocate,simulate } from './money.js';
export const id=()=>randomUUID();
export const now=()=>new Date().toISOString();
export const defaults={phase:1,reinvest:100,reservePercent:0,withdrawPercent:0,safety:0,targetStock:30,productionTarget:300000,timezone:'America/Manaus',replacement:4300};
export function createCompany(db,name,user){const c=id();run(db,'INSERT INTO companies VALUES(?,?,?)',c,name,JSON.stringify(defaults));run(db,'INSERT INTO members VALUES(?,?,?)',c,user,'owner');for(const n of ['emergency','expansion','production'])run(db,'INSERT INTO envelopes VALUES(?,?,0)',c,n);return c;}
export function domain(db,c,u){
 const audit=(action,details)=>run(db,'INSERT INTO audit VALUES(?,?,?,?,?,?)',id(),c,u,action,JSON.stringify(details),now());
 // INSERT column count is intentionally explicit for the accounting journal.
 const entry=(kind,amount,origin,note='')=>run(db,'INSERT INTO ledger(id,company,kind,amount,origin,note,user,created) VALUES(?,?,?,?,?,?,?,?)',id(),c,kind,amount,origin,note,u,now());
 const move=(kind,item,qty,origin,reason)=>run(db,'INSERT INTO movements VALUES(?,?,?,?,?,?,?,?,?)',id(),c,kind,item,qty,origin,reason,u,now());
 const owned=(table,key)=>{if(!['variants','materials','products','contacts','purchases','sales','goals','simulations'].includes(table))throw Error('Entidade inválida.');const r=one(db,`SELECT * FROM ${table} WHERE id=? AND company=?`,key,c);if(!r)throw Error('Registro não encontrado nesta empresa.');return r;};
 const settings=()=>JSON.parse(one(db,'SELECT settings FROM companies WHERE id=?',c).settings);
 const envelopes=()=>all(db,'SELECT * FROM envelopes WHERE company=?',c);
 const cash=()=>one(db,'SELECT COALESCE(SUM(amount),0) n FROM ledger WHERE company=?',c).n;
 const paidSale=s=>one(db,"SELECT COALESCE(SUM(amount),0) n FROM ledger WHERE company=? AND origin=? AND kind IN ('receipt','refund')",c,s).n;
 function costOf(s,kind){return one(db,'SELECT COALESCE(SUM((a.qty-a.returned)*l.cost),0) cost,COALESCE(SUM(CASE WHEN l.cost IS NULL AND a.qty>a.returned THEN 1 ELSE 0 END),0) unknown,COALESCE(MAX(l.estimated),0) estimated FROM consumptions a JOIN lots l ON l.id=a.lot WHERE a.sale=? AND l.kind=?',s,kind);}
 function snapshot(){
  const sales=all(db,'SELECT * FROM sales WHERE company=? ORDER BY created DESC',c).map(s=>({...s,received:paidSale(s.id),goods:costOf(s.id,'goods'),packaging:costOf(s.id,'materials'),items:all(db,'SELECT si.*,v.sku,v.color,v.size,p.name,h.data history FROM sale_items si JOIN variants v ON v.id=si.variant JOIN products p ON p.id=v.product LEFT JOIN sale_item_snapshots h ON h.sale_item=si.id WHERE si.sale=?',s.id).map(i=>({...i,...(i.history?JSON.parse(i.history):{})}))}));
  const active=sales.filter(s=>s.status==='confirmed'),returns=sales.filter(s=>s.status==='returned');
  const sum=(a,f)=>a.reduce((t,s)=>t+f(s),0);
  const revenue=sum(active,s=>s.total),goods=sum(active,s=>s.goods.cost),packaging=sum([...active,...returns],s=>s.packaging.cost),expenses=-one(db,"SELECT COALESCE(SUM(amount),0) n FROM ledger WHERE company=? AND kind='expense'",c).n,fees=sum([...active,...returns],s=>s.fees+s.tax);
  const unknown=[...active,...returns].some(s=>s.goods.unknown||s.packaging.unknown);
  const losses=all(db,"SELECT note FROM ledger WHERE company=? AND kind='inventory-loss'",c).reduce((s,l)=>s+JSON.parse(l.note).cost,0);
  const result=unknown?null:revenue-goods-packaging-expenses-fees-losses;
  const purchases=all(db,'SELECT * FROM purchases WHERE company=? ORDER BY created DESC',c).map(p=>({...p,items:all(db,'SELECT * FROM purchase_items WHERE purchase_id=?',p.id)}));
  const obligations=sum(purchases.filter(p=>p.status!=='cancelled'),p=>p.total-p.paid);
  const env=envelopes(),reserved=sum(env,e=>e.amount),s=settings();
  const withdrawn=-one(db,"SELECT COALESCE(SUM(amount),0) n FROM ledger WHERE company=? AND kind='withdrawal'",c).n;
  const replacement=sum(active,a=>a.goods.cost);
  const freeCash=Math.max(0,cash()-reserved-obligations-s.safety-replacement);
  const unreceived=sum(active,s=>Math.max(0,s.total-s.received));
  const distributable=Math.max(0,Math.min(freeCash,(result??0)-unreceived-withdrawn-reserved));
  const variants=all(db,'SELECT v.*,p.name,p.details FROM variants v JOIN products p ON p.id=v.product WHERE v.company=?',c).map(v=>({...v,available:one(db,"SELECT COALESCE(SUM(qty),0) n FROM lots WHERE company=? AND item=? AND kind='goods'",c,v.id).n,reserved:one(db,"SELECT COALESCE(SUM(a.qty-a.returned),0) n FROM consumptions a JOIN lots l ON l.id=a.lot JOIN sales s ON s.id=a.sale WHERE l.company=? AND l.item=? AND s.status='reserved'",c,v.id).n}));
  const materials=all(db,'SELECT * FROM materials WHERE company=?',c).map(m=>({...m,stock:one(db,"SELECT COALESCE(SUM(qty),0) n FROM lots WHERE company=? AND item=? AND kind='materials'",c,m.id).n}));
  const inventory=one(db,'SELECT COALESCE(SUM(qty*cost),0) value,COALESCE(SUM(CASE WHEN cost IS NULL THEN qty ELSE 0 END),0) unknown FROM lots WHERE company=?',c);
  const capacity=Math.floor(Math.max(0,cash()-reserved-obligations-s.safety)/Math.max(1,s.replacement));
  const metrics={gross:sum(active,s=>s.gross),discount:sum(active,s=>s.discount),revenue,received:sum(sales,s=>s.received),receivable:sum(active,s=>Math.max(0,s.total-s.received)),goods,packaging,expenses,fees,result,estimated:unknown||active.some(s=>s.goods.estimated||s.packaging.estimated),cash:cash(),obligations,reserved,replacement,distributable,withdrawn,inventory,capacity,orders:active.length,units:sum(active,s=>sum(s.items,i=>i.qty)),lots:purchases.filter(p=>p.kind==='goods'&&p.status!=='cancelled').length};
  return {company:one(db,'SELECT id,name FROM companies WHERE id=?',c),settings:s,metrics,variants,materials,sales,purchases,envelopes:env,products:all(db,'SELECT * FROM products WHERE company=?',c),images:all(db,'SELECT id,product,mime FROM images WHERE company=? ORDER BY created,id',c),contacts:all(db,'SELECT * FROM contacts WHERE company=? ORDER BY name',c),goals:all(db,'SELECT * FROM goals WHERE company=?',c),simulations:all(db,'SELECT * FROM simulations WHERE company=? ORDER BY created DESC',c),ledger:all(db,'SELECT * FROM ledger WHERE company=? ORDER BY created DESC LIMIT 1000',c),movements:all(db,'SELECT * FROM movements WHERE company=? ORDER BY created DESC LIMIT 1000',c),audit:all(db,'SELECT a.*,u.name actor FROM audit a JOIN users u ON u.id=a.user WHERE a.company=? ORDER BY a.created DESC LIMIT 200',c)};
 }
 function consume(sale,kind,item,qty){
  int(qty,0,10000);const lots=all(db,'SELECT * FROM lots WHERE company=? AND kind=? AND item=? AND qty>0 ORDER BY created,id',c,kind,item);
  if(lots.reduce((s,l)=>s+l.qty,0)<qty)throw Error(kind==='goods'?'Estoque insuficiente para esta venda.':'Materiais de embalagem insuficientes.');
  for(const l of lots){if(!qty)break;const take=Math.min(qty,l.qty);run(db,'UPDATE lots SET qty=qty-? WHERE id=?',take,l.id);run(db,'INSERT INTO consumptions VALUES(?,?,?,?,0)',id(),sale,l.id,take);move(kind,item,-take,sale,'sale');qty-=take;}
 }
 function packSale(sale,b){const items=all(db,'SELECT * FROM sale_items WHERE sale=?',sale),units=items.reduce((s,i)=>s+i.qty,0);const materials=all(db,'SELECT * FROM materials WHERE company=?',c);for(const m of materials){const qty=b.packaging&&Object.hasOwn(b.packaging,m.id)?int(b.packaging[m.id],0,10000):m.usage*(m.basis==='unit'?units:1);consume(sale,'materials',m.id,qty);}}
 function receipt(s,amount){int(amount,1);if(s.status!=='confirmed')throw Error('Recebimento permitido apenas em venda confirmada.');if(paidSale(s.id)+amount>s.total)throw Error('Recebimento superior ao saldo da venda.');entry('receipt',amount,s.id);}
 function execute(action,b){
  switch(action){
   case 'contact':{const key=id();if(!['customer','supplier'].includes(b.kind))throw Error('Tipo de contato inválido.');run(db,'INSERT INTO contacts VALUES(?,?,?,?,?)',key,c,b.kind,text(b.name),JSON.stringify(b.details??{}));return {id:key};}
   case 'product':{const key=id();run(db,'INSERT INTO products VALUES(?,?,?,?)',key,c,text(b.name),JSON.stringify(b.details??{}));return {id:key};}
   case 'edit-product':{owned('products',b.id);run(db,'UPDATE products SET name=?,details=? WHERE id=?',text(b.name),JSON.stringify(b.details??{}),b.id);return {id:b.id};}
   case 'edit-variant':{owned('variants',b.id);run(db,'UPDATE variants SET sku=?,color=?,size=?,price=?,minimum=? WHERE id=?',text(b.sku),text(b.color),text(b.size),int(b.price),int(b.minimum??0,0,10000),b.id);return {id:b.id};}
   case 'variant':{owned('products',b.product);const key=id();run(db,'INSERT INTO variants VALUES(?,?,?,?,?,?,?,?)',key,c,b.product,text(b.sku),text(b.color),text(b.size),int(b.price),int(b.minimum??0,0,10000));return {id:key};}
   case 'material':{const key=id();if(!['order','unit'].includes(b.basis))throw Error('Receita inválida.');run(db,'INSERT INTO materials VALUES(?,?,?,?,?,?,?)',key,c,text(b.name),b.basis,int(b.usage,0,100),int(b.pack,1,10000),int(b.price));return {id:key};}
   case 'recipe':{owned('materials',b.id);if(!['order','unit'].includes(b.basis))throw Error('Receita inválida.');run(db,'UPDATE materials SET basis=?,usage=?,pack=?,price=? WHERE id=?',b.basis,int(b.usage,0,100),int(b.pack,1,10000),int(b.price),b.id);return {id:b.id};}
   case 'purchase':{
    if(!['goods','materials'].includes(b.kind)||!Array.isArray(b.items)||!b.items.length||b.items.length>100)throw Error('Compra inválida.');
    if(b.supplier&&owned('contacts',b.supplier).kind!=='supplier')throw Error('Fornecedor inválido.');
    const seen=new Set();for(const i of b.items){owned(b.kind==='goods'?'variants':'materials',i.item);int(i.qty,1,10000);if(seen.has(i.item))throw Error('Agrupe itens repetidos.');seen.add(i.item);if(i.unit!=null)int(i.unit);}
    const key=id(),hasCosts=b.items.every(i=>i.unit!=null),base=hasCosts?b.items.reduce((s,i)=>s+i.qty*i.unit,0):null;
    if(base===null&&b.kind==='goods')throw Error('Informe o custo dos produtos.');
    const total=base===null?int(b.total,1):int(base+int(b.freight??0)+int(b.extra??0)-int(b.discount??0));
    const added=allocate(int(b.freight??0)+int(b.extra??0),b.items.map(i=>i.qty)),removed=allocate(int(b.discount??0),b.items.map(i=>i.qty));
    const allocations=base===null?b.items.map(()=>null):b.items.map((i,n)=>int(i.qty*i.unit+added[n]-removed[n]));
    run(db,'INSERT INTO purchases VALUES(?,?,?,?,?,?,?,\'ordered\',?,?)',key,c,b.supplier||null,b.kind,total,0,b.estimated===false?0:1,now(),String(b.note??'').slice(0,1000));
    b.items.forEach((i,n)=>run(db,'INSERT INTO purchase_items VALUES(?,?,?,?,0,?)',id(),key,i.item,i.qty,allocations[n]));
    if(b.paid){if(cash()-envelopes().reduce((s,e)=>s+e.amount,0)<total)throw Error('Caixa insuficiente. Registre o aporte ou deixe a compra a pagar.');entry('purchase',-total,key);run(db,'UPDATE purchases SET paid=? WHERE id=?',total,key);}return {id:key};
   }
   case 'pay-purchase':{const p=owned('purchases',b.id),amount=int(b.amount,1);if(p.status==='cancelled'||amount>p.total-p.paid)throw Error('Pagamento inválido.');if(cash()-envelopes().reduce((s,e)=>s+e.amount,0)<amount)throw Error('Caixa livre insuficiente.');entry('purchase',-amount,p.id);run(db,'UPDATE purchases SET paid=paid+? WHERE id=?',amount,p.id);return {id:p.id};}
   case 'receive':{
    const p=owned('purchases',b.id);if(p.status==='cancelled'||p.status==='received')throw Error('Compra já recebida ou cancelada.');
    const items=all(db,'SELECT * FROM purchase_items WHERE purchase_id=?',p.id);let count=0;
    for(const i of items){const qty=b.quantities?int(b.quantities[i.id]??0,0,i.qty-i.received):i.qty-i.received;if(!qty)continue;count+=qty;
     // Each unit retains an exact integer cost; the initial remainder receives one cent more.
     const low=i.cost===null?null:Math.floor(i.cost/i.qty),remainder=i.cost===null?0:i.cost%i.qty;
     const highQty=Math.max(0,Math.min(i.received+qty,remainder)-i.received);
     for(const [q,cost] of [[highQty,low===null?null:low+1],[qty-highQty,low]])if(q)run(db,'INSERT INTO lots VALUES(?,?,?,?,?,?,?,?,?,?)',id(),c,p.kind,i.item,i.id,q,q,cost,p.estimated,now());
     run(db,'UPDATE purchase_items SET received=received+? WHERE id=?',qty,i.id);move(p.kind,i.item,qty,p.id,'receive');
    }if(!count)throw Error('Informe uma quantidade a receber.');
    const left=one(db,'SELECT SUM(qty-received) n FROM purchase_items WHERE purchase_id=?',p.id).n;run(db,'UPDATE purchases SET status=? WHERE id=?',left?'partial':'received',p.id);return {id:p.id};
   }
   case 'allocate-materials':{
    const p=owned('purchases',b.id);if(p.kind!=='materials')throw Error('Compra de materiais esperada.');const items=all(db,'SELECT * FROM purchase_items WHERE purchase_id=?',p.id);
    const costs=items.map(i=>int(b.costs[i.id]));if(costs.reduce((s,v)=>s+v,0)!==p.total)throw Error('A soma dos custos deve corresponder ao total da compra.');
    // Reallocation after consumption must not silently change posted unit costs. Only divisible totals supported in this version.
    items.forEach((i,n)=>{if(costs[n]%i.qty)throw Error('Nesta versão, o total por material deve permitir custo unitário exato em centavos.');run(db,'UPDATE purchase_items SET cost=? WHERE id=?',costs[n],i.id);run(db,'UPDATE lots SET cost=?,estimated=? WHERE purchase_item=?',costs[n]/i.qty,b.confirmed?0:1,i.id);});run(db,'UPDATE purchases SET estimated=? WHERE id=?',b.confirmed?0:1,p.id);return {id:p.id};
   }
   case 'sale':{
    if(!Array.isArray(b.items)||!b.items.length||b.items.length>100)throw Error('Selecione os produtos da venda.');if(b.customer&&owned('contacts',b.customer).kind!=='customer')throw Error('Cliente inválido.');
    const items=b.items.map(i=>{const v=owned('variants',i.variant);return {...i,qty:int(i.qty,1,10000),price:i.price==null?v.price:int(i.price)};});
    const gross=int(items.reduce((s,i)=>s+i.qty*i.price,0)),discount=int(b.discount??0,0,gross),total=gross-discount,fees=int(b.fees??0),tax=int(b.tax??0),key=id(),status=b.reserved?'reserved':'confirmed';
    run(db,'INSERT INTO sales VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',key,c,b.customer||null,status,gross,discount,total,fees,tax,now(),text(b.method??'Pix'),String(b.note??'').slice(0,1000));
    for(const i of items){const line=id(),variant=owned('variants',i.variant),product=owned('products',variant.product);run(db,'INSERT INTO sale_items VALUES(?,?,?,?,?)',line,key,i.variant,i.qty,i.price);run(db,'INSERT INTO sale_item_snapshots VALUES(?,?)',line,JSON.stringify({name:product.name,sku:variant.sku,color:variant.color,size:variant.size}));consume(key,'goods',i.variant,i.qty);}
    if(!b.reserved){packSale(key,b);if(b.received)receipt(owned('sales',key),int(b.received));if(fees+tax){if(cash()-envelopes().reduce((s,e)=>s+e.amount,0)<fees+tax)throw Error('Caixa livre insuficiente para taxas e tributos informados.');entry('selling-cost',-fees-tax,key);}}
    return {id:key};
   }
   case 'confirm-sale':{const s=owned('sales',b.id);if(s.status!=='reserved')throw Error('Venda não está reservada.');packSale(s.id,b);run(db,"UPDATE sales SET status='confirmed' WHERE id=?",s.id);if(b.received)receipt({...s,status:'confirmed'},int(b.received));if(s.fees+s.tax){if(cash()-envelopes().reduce((sum,e)=>sum+e.amount,0)<s.fees+s.tax)throw Error('Caixa insuficiente para taxas.');entry('selling-cost',-s.fees-s.tax,s.id);}return {id:s.id};}
   case 'receipt':{const s=owned('sales',b.id);receipt(s,b.amount);return {id:s.id};}
   case 'return':{
    const s=owned('sales',b.id);if(!['confirmed','reserved'].includes(s.status))throw Error('Venda já revertida.');const reason=text(b.reason,1000),paid=paidSale(s.id);if(cash()-envelopes().reduce((s,e)=>s+e.amount,0)<paid)throw Error('Caixa livre insuficiente para reembolsar. Libere reservas se necessário.');
    const cs=all(db,'SELECT a.*,l.kind,l.item FROM consumptions a JOIN lots l ON l.id=a.lot WHERE a.sale=?',s.id);
    for(const a of cs){const q=a.kind==='goods'?a.qty-a.returned:(b.recoverMaterials?a.qty-a.returned:0);if(q){run(db,'UPDATE lots SET qty=qty+? WHERE id=?',q,a.lot);run(db,'UPDATE consumptions SET returned=returned+? WHERE id=?',q,a.id);move(a.kind,a.item,q,s.id,reason);}}
    if(paid)entry('refund',-paid,s.id,reason);run(db,'UPDATE sales SET status=? WHERE id=?',s.status==='reserved'?'cancelled':'returned',s.id);return {id:s.id};
   }
   case 'adjust-stock':{if(!['goods','materials'].includes(b.kind))throw Error('Tipo inválido.');owned(b.kind==='goods'?'variants':'materials',b.item);const qty=int(b.qty,-10000,10000),reason=text(b.reason,1000);if(!qty)throw Error('Quantidade deve ser diferente de zero.');if(qty<0){let remaining=-qty;const ls=all(db,'SELECT * FROM lots WHERE company=? AND item=? AND kind=? AND qty>0 ORDER BY created,id',c,b.item,b.kind);if(ls.reduce((s,l)=>s+l.qty,0)<remaining)throw Error('Estoque insuficiente.');let loss=0;for(const l of ls){const take=Math.min(l.qty,remaining);if(take&&l.cost===null)throw Error('Distribua os custos desconhecidos antes de registrar perdas.');run(db,'UPDATE lots SET qty=qty-? WHERE id=?',take,l.id);loss+=take*(l.cost??0);remaining-=take;}entry('inventory-loss',0,b.item,JSON.stringify({cost:loss,reason}));}else {run(db,'INSERT INTO lots VALUES(?,?,?,?,NULL,?,?,?,?,?)',id(),c,b.kind,b.item,qty,qty,int(b.cost),1,now());}move(b.kind,b.item,qty,b.item,reason);return {ok:true};}
   case 'finance':{
    const amount=int(b.amount,1),kind=b.kind,note=text(b.note,1000);if(!['contribution','expense','withdrawal'].includes(kind))throw Error('Lançamento inválido.');const s=snapshot();
    const entitlement=Math.max(0,Math.floor(Math.max(0,(s.metrics.result??0)-s.metrics.receivable)*s.settings.withdrawPercent/100)-s.metrics.withdrawn);
    if(kind==='withdrawal'&&amount>Math.min(s.metrics.distributable,entitlement))throw Error('Retirada excede o lucro disponível e o percentual da estratégia.');
    if(kind==='expense'&&amount>s.metrics.cash-s.metrics.reserved)throw Error('Caixa livre insuficiente.');entry(kind,kind==='contribution'?amount:-amount,id(),note);return {ok:true};
   }
   case 'reserve':{const amount=int(b.amount,1),s=snapshot();if(!['emergency','expansion','production'].includes(b.name))throw Error('Reserva inválida.');if(b.release){const e=s.envelopes.find(e=>e.name===b.name);if(e.amount<amount)throw Error('Reserva insuficiente.');run(db,'UPDATE envelopes SET amount=amount-? WHERE company=? AND name=?',amount,c,b.name);}else{if(amount>s.metrics.distributable)throw Error('Valor superior ao lucro disponível com proteção da reposição.');run(db,'UPDATE envelopes SET amount=amount+? WHERE company=? AND name=?',amount,c,b.name);}return {ok:true};}
   case 'transfer-reserve':{const amount=int(b.amount,1);if(b.from===b.to||!['emergency','expansion','production'].includes(b.to))throw Error('Destino inválido.');const from=one(db,'SELECT * FROM envelopes WHERE company=? AND name=?',c,b.from);if(!from||from.amount<amount)throw Error('Saldo insuficiente.');run(db,'UPDATE envelopes SET amount=amount-? WHERE company=? AND name=?',amount,c,b.from);run(db,'UPDATE envelopes SET amount=amount+? WHERE company=? AND name=?',amount,c,b.to);return {ok:true};}
   case 'settings':{const s={...settings(),...b};int(s.phase,1,4);int(s.reinvest,0,100);int(s.reservePercent,0,100);int(s.withdrawPercent,0,100);if(s.reinvest+s.reservePercent+s.withdrawPercent!==100)throw Error('Os percentuais devem somar 100%.');int(s.safety);int(s.targetStock,1,100000);int(s.productionTarget,1);int(s.replacement,1);try{new Intl.DateTimeFormat('pt-BR',{timeZone:s.timezone});}catch{throw Error('Fuso horário inválido.');}run(db,'UPDATE companies SET settings=? WHERE id=?',JSON.stringify(s),c);return {ok:true};}
   case 'goal':{const key=id();if(!['units','orders','stock','production','emergency','revenue'].includes(b.metric))throw Error('Métrica inválida.');run(db,'INSERT INTO goals VALUES(?,?,?,?,?,?)',key,c,text(b.name),b.metric,int(b.target,1),b.deadline||null);return {id:key};}
   case 'simulation':{const result=simulate(b.input);const key=id();run(db,'INSERT INTO simulations VALUES(?,?,?,?,?,?)',key,c,text(b.name),JSON.stringify(b.input),JSON.stringify(result),now());return {id:key,result};}
   case 'initial':{
    if(one(db,'SELECT id FROM products WHERE company=? LIMIT 1',c))throw Error('A configuração inicial exige um catálogo vazio. Use os cadastros individuais.');
    const product=execute('product',{name:b.name,details:{}}).id;
    const variant=execute('variant',{product,sku:b.sku,color:b.color,size:b.size,price:b.price,minimum:1}).id;
    const goods=execute('purchase',{kind:'goods',items:[{item:variant,qty:b.qty,unit:b.unit}],freight:b.freight,estimated:true}).id;
    const boxes=execute('material',{name:'Caixa',basis:'order',usage:1,pack:10,price:3800}).id;
    const stickers=execute('material',{name:'Adesivo',basis:'order',usage:1,pack:50,price:0}).id;
    const paper=execute('material',{name:'Papel seda',basis:'unit',usage:1,pack:50,price:0}).id;
    const materials=execute('purchase',{kind:'materials',items:[{item:boxes,qty:b.boxes,unit:null},{item:stickers,qty:b.stickers,unit:null},{item:paper,qty:b.paper,unit:null}],total:b.materialsTotal,estimated:true}).id;
    return {goods,materials};
   }
   default:throw Error('Operação desconhecida.');
  }
 }
 function act(action,b,key){text(key,100);const hash=createHash('sha256').update(JSON.stringify({action,b})).digest('hex');return transaction(db,()=>{const old=one(db,'SELECT * FROM requests WHERE company=? AND user=? AND key=?',c,u,key);if(old){if(old.hash!==hash)throw Error('Chave de repetição já usada com outros dados.');return JSON.parse(old.result);}const result=execute(action,b);audit(action,b);run(db,'INSERT INTO requests VALUES(?,?,?,?,?)',c,u,key,hash,JSON.stringify(result));return result;});}
 return {snapshot,act};
}
