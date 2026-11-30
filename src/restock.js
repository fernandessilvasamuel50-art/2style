import { createHmac, randomUUID } from 'node:crypto';
import { all, one, run, transaction } from './cloud-db.js';

const statuses = new Set(['pending','review','confirmed','waiting','available','notified','converted','cancelled']);
const closed = new Set(['converted','cancelled']);
class InputError extends Error {}
const error = message => { throw new InputError(message); };
const sign = (secret,value) => createHmac('sha256',secret).update(value).digest('hex');

async function body(req) {
  let raw=req.body;
  if (raw==null) {
    const chunks=[];
    let bytes=0;
    for await (const chunk of req) {
      bytes+=Buffer.byteLength(chunk);
      if(bytes>4096)error('Dados acima do limite.');
      chunks.push(Buffer.from(chunk));
    }
    raw=Buffer.concat(chunks).toString('utf8');
  }
  const json=typeof raw==='string'?raw:JSON.stringify(raw);
  if(Buffer.byteLength(json)>4096)error('Dados acima do limite.');
  let data;
  try { data=JSON.parse(json); } catch { error('Dados inválidos.'); }
  if(!data||typeof data!=='object'||Array.isArray(data))error('Dados inválidos.');
  return data;
}

async function company(db) {
  const row=await one(db,'SELECT id FROM companies LIMIT 1');
  if(!row)throw Error('Empresa não encontrada.');
  return row.id;
}

async function create(db, c, secret, data, ip) {
  const {kind,variant}=data;
  if (!['interest','reserve'].includes(kind)||typeof variant!=='string'||!/^[\da-f-]{36}$/i.test(variant))error('Selecione a cor e o tamanho desejados.');
  if (data.website) return {message:'Solicitação registrada.'};
  const name=kind==='reserve'?String(data.name??'').trim():'';
  let phone=String(data.phone??'').trim();
  if(phone&&!/^[+()\d .-]{10,24}$/.test(phone))error('Informe um WhatsApp com DDD.');
  phone=phone.replace(/\D/g,'');
  if(phone.length===11)phone='55'+phone;
  if(phone&&!/^55[1-9]\d9\d{8}$/.test(phone))error('Informe um celular brasileiro com DDD.');
  const consent=data.consent==='on';
  const qty=kind==='reserve'?Number(data.qty):1;
  if(!Number.isInteger(qty)||qty<1||qty>10)error('Informe de 1 a 10 unidades.');
  if(kind==='reserve'&&(name.length<2||name.length>80||!phone))error('Informe seu nome e WhatsApp.');
  if((phone&&!consent)||(consent&&!phone))error('Para receber aviso, informe seu WhatsApp e autorize o contato.');
  const rate=sign(secret,'restock/ip/'+ip);
  const fingerprint=sign(secret,'restock/visitor/'+(phone||ip));
  return transaction(db,async()=>{
    const v=await one(db,"SELECT v.id,COALESCE(SUM(l.qty),0) available FROM variants v LEFT JOIN lots l ON l.company=v.company AND l.item=v.id AND l.kind='goods' WHERE v.id=? AND v.company=? GROUP BY v.id",variant,c);
    if(!v)error('Variante não encontrada.');
    if(v.available>0)error('Essa opção voltou ao estoque. Atualize a página para fazer seu pedido.');
    const duplicate=await one(db,"SELECT id FROM restock_requests WHERE company=? AND variant=? AND kind=? AND fingerprint=? AND status NOT IN ('converted','cancelled') AND (phone<>'' OR created>now()-interval '24 hours')",c,variant,kind,fingerprint);
    const message=kind==='reserve'?'Solicitação registrada. A reserva depende de reposição e confirmação da loja.':'Interesse registrado.';
    if(duplicate)return {message};
    const limit=await one(db,"SELECT COUNT(*) n FROM restock_requests WHERE company=? AND rate_key=? AND created>now()-interval '1 hour'",c,rate);
    if(limit.n>=12)throw new InputError('Limite de solicitações atingido. Tente novamente mais tarde.');
    await run(db,'INSERT INTO restock_requests (id,company,variant,kind,qty,name,phone,consent,fingerprint,rate_key,status) VALUES (?,?,?,?,?,?,?,?,?,?,?)',randomUUID(),c,variant,kind,qty,name,phone,consent,fingerprint,rate,'pending');
    return {message};
  });
}

async function manage(db,c,data) {
  if (!statuses.has(data.status)||typeof data.id!=='string')error('Selecione uma situação válida.');
  return transaction(db,async()=>{
    const row=await one(db,'SELECT * FROM restock_requests WHERE company=? AND id=?',c,data.id);
    if(!row)error('Solicitação não encontrada.');
    if(closed.has(row.status))error('Solicitação encerrada.');
    if(data.status==='notified'&&(!row.phone||!row.consent))error('O cliente não autorizou contato.');
    const sale=data.status==='converted'?String(data.sale??''):null;
    if(data.status==='converted'){
      if(row.kind!=='reserve')error('Somente uma reserva pode ser vinculada a uma venda.');
      const match=await one(db,"SELECT s.id FROM sales s WHERE s.id=? AND s.company=? AND s.status='confirmed' AND (SELECT COALESCE(SUM(i.qty),0) FROM sale_items i WHERE i.sale=s.id AND i.variant=?)>=?",sale,c,row.variant,row.qty);
      if(!match)error('Escolha uma venda confirmada com a variante e quantidade solicitadas.');
      if(await one(db,'SELECT id FROM restock_requests WHERE sale=?',sale))error('Esta venda já está vinculada a outra reserva.');
    }
    await run(db,'UPDATE restock_requests SET status=?,sale=?,updated=now() WHERE id=? AND company=?',data.status,sale,row.id,c);
    return {ok:true};
  });
}

export async function restockRoute({req,send,db,secret,origin,authorized,path}) {
  const admin=path==='/api/restock-admin';
  if(admin&&!authorized)return send(401,{error:'Abra o link privado de gestão.'});
  try{
    const c=await company(db);
    if(admin&&req.method==='GET'){
      const data=await all(db,"SELECT r.id,r.kind,r.qty,r.name,r.phone,r.consent,r.status,r.sale,r.created,r.updated,v.id variant,v.size,v.color,p.name product,COALESCE((SELECT SUM(l.qty) FROM lots l WHERE l.company=r.company AND l.item=v.id AND l.kind='goods'),0) available FROM restock_requests r JOIN variants v ON v.id=r.variant JOIN products p ON p.id=v.product WHERE r.company=? ORDER BY r.created DESC LIMIT 500",c);
      return send(200,{requests:data});
    }
    if(req.method!=='POST')return send(405,{error:'Método não permitido.'});
    if(req.headers.origin!==origin||req.headers['x-2style-request']!=='1')return send(403,{error:'Origem inválida.'});
    if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'Formato inválido.'});
    const data=await body(req);
    const ip=String(req.headers['x-vercel-forwarded-for']??req.socket?.remoteAddress??'unknown').split(',')[0].trim().slice(0,80);
    return send(200,admin?await manage(db,c,data):await create(db,c,secret,data,ip));
  }catch(e){
    if(e instanceof InputError)return send(400,{error:e.message});
    console.error('Restock failed',e.code??e.name);
    return send(503,{error:'Não foi possível concluir. Tente novamente.'});
  }
}
