export function int(v,min=0,max=1000000000){if(!Number.isSafeInteger(v)||v<min||v>max)throw Error('Valor inteiro fora do limite permitido.');return v;}
export function text(v,max=200){if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('Preencha os campos obrigatórios com valores válidos.');return v.trim();}
export function allocate(total,weights){int(total);const sum=weights.reduce((a,b)=>a+b,0);if(sum<=0)throw Error('Rateio inválido.');const out=weights.map(w=>Math.floor(total*w/sum));let rest=total-out.reduce((a,b)=>a+b,0);const order=weights.map((w,i)=>({i,r:(total*w)%sum})).sort((a,b)=>b.r-a.r||a.i-b.i);for(let i=0;i<rest;i++)out[order[i].i]++;return out;}
export function simulate(x){
  const cash=int(x.cash),reserve=int(x.reserve??0),obligations=int(x.obligations??0),unit=int(x.unit),freight=int(x.freight),price=int(x.price),min=int(x.minimum??1,1,10000),pack=int(x.pack??1,1,10000);
  if(unit+freight===0)throw Error('Informe um custo de aquisição maior que zero.');
  if(!['fixed','unit'].includes(x.freightMode))throw Error('Modalidade de frete inválida.');
  const mats=(x.materials??[]).map(m=>({stock:int(m.stock),usage:int(m.usage??1,0,100),pack:int(m.pack,1,10000),price:int(m.price),cost:m.cost==null?null:int(m.cost)}));
  const fixed=int(x.expenses??0),fees=int(x.feesBps??0,0,10000),tax=int(x.taxBps??0,0,10000);
  if(fees+tax>=10000)throw Error('Taxas e impostos devem ser inferiores a 100%.');
  const cost=q=>q*unit+(q?(x.freightMode==='fixed'?freight:q*freight):0)+mats.reduce((s,m)=>s+(q*m.usage>m.stock&&m.price===0?Infinity:Math.ceil(Math.max(0,q*m.usage-m.stock)/m.pack)*m.price),0)+(q?fixed:0);
  const available=Math.max(0,cash-reserve-obligations);let lo=0,hi=Math.floor(10000/pack);
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(cost(mid*pack)<=available)lo=mid;else hi=mid-1;}
  const capacity=lo*pack>=min?lo*pack:0;
  const qty=x.qty==null?capacity:int(x.qty,0,10000),investment=cost(qty),revenue=qty*price,variable=Math.round(revenue*(fees+tax)/10000);
  if(!Number.isFinite(investment))throw Error('Informe o preço dos materiais que precisam de reposição.');
  const known=mats.every(m=>m.cost!==null),economic=known?qty*unit+(qty?(x.freightMode==='fixed'?freight:qty*freight):0)+mats.reduce((s,m)=>s+qty*m.usage*m.cost,0)+fixed+variable:null;
  return {capacity,qty,investment,revenue,remaining:cash-investment,projected:cash-investment+revenue-variable,affordable:investment<=available && (qty===0 || qty>=min&&qty%pack===0),economicCost:economic,estimatedProfit:economic===null?null:revenue-economic,scenarios:[50,75,100].map(percent=>{const sold=Math.floor(qty*percent/100),r=sold*price;return {percent,sold,cash:cash-investment+r-Math.round(r*(fees+tax)/10000),remainingUnits:qty-sold};})};
}
