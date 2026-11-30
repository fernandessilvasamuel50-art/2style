import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { randomBytes,scryptSync,timingSafeEqual,createHash } from 'node:crypto';
import { openDB,one,all,run,transaction } from './db.js';
import { createCompany,domain,id,now } from './domain.js';
import { text,simulate } from './money.js';
import { catalogHTML } from './catalog.js';
export function passwordHash(p){text(p,200);if(p.length<12)throw Error('Use uma senha com pelo menos 12 caracteres.');const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(p,salt,64).toString('hex');}
const hash=t=>createHash('sha256').update(t).digest('hex');
function verify(p,stored){const [salt,key]=stored.split(':');return timingSafeEqual(Buffer.from(key,'hex'),scryptSync(p,salt,64));}
const publicDir=fileURLToPath(new URL('../public/',import.meta.url));
export function createApp(db,{secure=false,origin=null,localMode=false}={}){
 if(localMode&&!one(db,'SELECT id FROM users LIMIT 1'))transaction(db,()=>{const uid=id();run(db,'INSERT INTO users VALUES(?,?,?,?)',uid,'local@2style.invalid','2STYLE','disabled');createCompany(db,'2STYLE',uid);});
 const attempts=new Map();
 return http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','same-origin');res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
  try{
   const url=new URL(req.url,'http://localhost');
   if(localMode&&!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host??''))return send(403,{error:'Modo local restrito a este computador.'});
   const catalogCompany=one(db,'SELECT id FROM companies LIMIT 1')?.id;
   if(req.method==='GET'&&url.pathname.startsWith('/media/')){const im=one(db,'SELECT mime,bytes FROM images WHERE id=?',url.pathname.slice(7));if(!im)return send(404,{error:'Imagem não encontrada.'});res.writeHead(200,{'Content-Type':im.mime});return res.end(Buffer.from(im.bytes));}
   if(req.method==='GET'&&url.pathname==='/catalog'&&catalogCompany){res.setHeader('Content-Security-Policy',"default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'");res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(catalogHTML(db,catalogCompany,false,secure));}
   if(!url.pathname.startsWith('/api/')){const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css','/brand.css':'brand.css','/logo.png':'logo.png'};if(req.method!=='GET'||!files[url.pathname])return send(404,{error:'Página não encontrada.'});const file=files[url.pathname];res.writeHead(200,{'Content-Type':file.endsWith('png')?'image/png':file.endsWith('html')?'text/html; charset=utf-8':file.endsWith('js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8'});return res.end(readFileSync(resolve(publicDir,file)));}
   let b={};
   if(req.method==='POST'){
    const expected=origin||`${secure?'https':'http'}://${req.headers.host}`;
    if(req.headers.origin!==expected||req.headers['x-2style-request']!=='1')return send(403,{error:'Origem da requisição não autorizada.'});
    if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'Envie JSON.'});
    let raw='';const limit=url.pathname==='/api/image'?6000000:131072;for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>limit)return send(413,{error:'Arquivo muito grande. O limite por imagem é 4 MB.'});}try{b=JSON.parse(raw||'{}');}catch{return send(400,{error:'JSON inválido.'});}
    if(!b||Array.isArray(b)||typeof b!=='object')return send(400,{error:'Dados inválidos.'});
   }else if(req.method!=='GET')return send(405,{error:'Método não permitido.'});
   const token=(req.headers.cookie??'').split(';').map(s=>s.trim()).find(s=>s.startsWith('session='))?.slice(8);
   const session=localMode?one(db,'SELECT id user,email,name FROM users LIMIT 1'):token?one(db,'SELECT s.*,u.email,u.name FROM sessions s JOIN users u ON u.id=s.user WHERE s.token=? AND s.expires>?',hash(token),Date.now()):null;
   if(url.pathname==='/api/session')return send(200,{user:session?{name:session.name,email:session.email}:null,localMode,setup:!one(db,'SELECT id FROM users LIMIT 1')});
   if(localMode&&['/api/login','/api/register','/api/logout','/api/password','/api/invite'].includes(url.pathname))return send(400,{error:'Contas desativadas no modo local.'});
   if(req.method==='POST'&&['/api/login','/api/register'].includes(url.pathname)){
    const ip=req.socket.remoteAddress,previous=attempts.get(ip),attempt=previous&&previous.until>Date.now()?previous:{count:0,until:Date.now()+15*60*1000};attempt.count++;attempts.set(ip,attempt);if(attempt.count>15)return send(429,{error:'Muitas tentativas. Aguarde 15 minutos.'});
    const email=text(b.email).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('E-mail inválido.');text(b.password,200);let user;
    if(url.pathname==='/api/register'){
     user=transaction(db,()=>{const exists=one(db,'SELECT id FROM users LIMIT 1');let invite=null;if(exists){invite=one(db,'SELECT * FROM invites WHERE token=? AND email=? AND expires>? AND used=0',hash(String(b.invite??'')),email,Date.now());if(!invite)throw Error('Cadastro restrito: informe um convite válido para este e-mail.');}
      const uid=id();run(db,'INSERT INTO users VALUES(?,?,?,?)',uid,email,text(b.name),passwordHash(b.password));if(invite){run(db,'INSERT INTO members VALUES(?,?,?)',invite.company,uid,'admin');run(db,'UPDATE invites SET used=1 WHERE token=?',invite.token);}else createCompany(db,'2STYLE',uid);return one(db,'SELECT * FROM users WHERE id=?',uid);});
    }else{user=one(db,'SELECT * FROM users WHERE email=?',email);if(!user||!verify(b.password,user.password))return send(401,{error:'E-mail ou senha incorretos.'});}
    attempts.delete(ip);const t=randomBytes(32).toString('hex');run(db,'DELETE FROM sessions WHERE expires<?',Date.now());run(db,'INSERT INTO sessions VALUES(?,?,?)',hash(t),user.id,Date.now()+12*3600000);res.setHeader('Set-Cookie',`session=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${secure?'; Secure':''}`);return send(200,{ok:true});
   }
   if(!session)return send(401,{error:'Entre na sua conta para continuar.'});
   const member=one(db,'SELECT * FROM members WHERE user=?',session.user);if(!member)return send(403,{error:'Usuário sem acesso à empresa.'});const app=domain(db,member.company,session.user);
   if(req.method==='GET'&&url.pathname==='/api/state')return send(200,app.snapshot());
   if(req.method==='GET'&&url.pathname==='/api/catalog-download'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Disposition':'attachment; filename="2STYLE-catalogo.html"'});return res.end(catalogHTML(db,member.company,true));}
   if(req.method==='POST'&&url.pathname==='/api/image'){
    const product=one(db,'SELECT id FROM products WHERE id=? AND company=?',b.product,member.company);if(!product)throw Error('Produto não encontrado.');
    const bytes=Buffer.from(String(b.base64??''),'base64');if(!bytes.length||bytes.length>4*1024*1024)throw Error('Imagem inválida ou maior que 4 MB.');
    const mime=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png':bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'image/jpeg':bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'?'image/webp':null;
    if(!mime)throw Error('Use uma imagem JPG, PNG ou WebP.');
    if(one(db,'SELECT COUNT(*) n FROM images WHERE product=?',product.id).n>=8)throw Error('Limite de 8 fotos por produto.');
    const iid=id();transaction(db,()=>{run(db,'INSERT INTO images VALUES(?,?,?,?,?,?)',iid,member.company,product.id,mime,bytes,now());run(db,'INSERT INTO audit VALUES(?,?,?,?,?,?)',id(),member.company,session.user,'image-added',JSON.stringify({product:product.id,image:iid}),now());});return send(200,{id:iid});
   }
   if(req.method==='GET'&&url.pathname==='/api/export'){
    const format=url.searchParams.get('format');if(format==='json'){const tables=['companies','members','contacts','products','variants','materials','purchases','purchase_items','lots','sales','sale_items','sale_item_snapshots','consumptions','movements','ledger','envelopes','goals','simulations','audit'];const data={version:1,exported:now()};for(const t of tables){if(t==='companies')data[t]=all(db,'SELECT * FROM companies WHERE id=?',member.company);else if(t==='purchase_items')data[t]=all(db,'SELECT i.* FROM purchase_items i JOIN purchases p ON p.id=i.purchase_id WHERE p.company=?',member.company);else if(t==='sale_item_snapshots')data[t]=all(db,'SELECT h.* FROM sale_item_snapshots h JOIN sale_items i ON i.id=h.sale_item JOIN sales s ON s.id=i.sale WHERE s.company=?',member.company);else if(['sale_items','consumptions'].includes(t))data[t]=all(db,`SELECT i.* FROM ${t} i JOIN sales s ON s.id=i.sale WHERE s.company=?`,member.company);else data[t]=all(db,`SELECT * FROM ${t} WHERE company=?`,member.company);}res.setHeader('Content-Disposition','attachment; filename="2style-dados.json"');return send(200,data);}
    const type=url.searchParams.get('type')||'sales',state=app.snapshot(),allowed=['sales','purchases','variants','materials','contacts','ledger','movements','goals'];if(!allowed.includes(type))throw Error('Relatório inválido.');let rows=state[type];const from=url.searchParams.get('from'),to=url.searchParams.get('to');if(from)rows=rows.filter(r=>!r.created||r.created.slice(0,10)>=from);if(to)rows=rows.filter(r=>!r.created||r.created.slice(0,10)<=to);const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))].filter(k=>rows.every(r=>typeof r[k]!=='object'));const csv=v=>{let value=String(v??'');if(typeof v!=='number'&&/^[=+@\-\t\r]/.test(value))value="'"+value;return '"'+value.replaceAll('"','""')+'"';};res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="2style-${type}.csv"`});return res.end('\uFEFF'+[keys,...rows.map(r=>keys.map(k=>r[k]))].map(row=>row.map(csv).join(';')).join('\r\n'));
   }
   if(req.method==='POST'&&url.pathname==='/api/logout'){run(db,'DELETE FROM sessions WHERE token=?',hash(token));res.setHeader('Set-Cookie','session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return send(200,{ok:true});}
   if(req.method==='POST'&&url.pathname==='/api/invite'){if(member.role!=='owner')return send(403,{error:'Apenas o proprietário pode convidar.'});const email=text(b.email).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('E-mail inválido.');const t=randomBytes(24).toString('hex');run(db,'INSERT INTO invites VALUES(?,?,?,?,0)',hash(t),member.company,email,Date.now()+48*3600000);run(db,'INSERT INTO audit VALUES(?,?,?,?,?,?)',id(),member.company,session.user,'invite',JSON.stringify({email}),now());return send(200,{token:t});}
   if(req.method==='POST'&&url.pathname==='/api/password'){const user=one(db,'SELECT * FROM users WHERE id=?',session.user);if(!verify(String(b.current??''),user.password))throw Error('Senha atual incorreta.');run(db,'UPDATE users SET password=? WHERE id=?',passwordHash(b.password),user.id);run(db,'DELETE FROM sessions WHERE user=?',user.id);return send(200,{ok:true});}
   if(req.method==='POST'&&url.pathname==='/api/simulate')return send(200,simulate(b));
   if(req.method==='POST'&&url.pathname.startsWith('/api/action/'))return send(200,app.act(url.pathname.slice(12),b,String(req.headers['idempotency-key']??'')));
   return send(404,{error:'Operação não encontrada.'});
  }catch(e){const expected=/SQLITE_CONSTRAINT|UNIQUE constraint|FOREIGN KEY|CHECK constraint/.test(e.message);const internal=e.code&&e.code!=='ERR_SQLITE_ERROR';if(internal)console.error('Request failed:',e.code);send(internal?500:400,{error:expected?'Registro duplicado ou dados inconsistentes. Verifique os campos.':internal?'Falha interna. Consulte o registro do servidor.':e.message});}
 });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const db=openDB(process.env.DB_PATH||fileURLToPath(new URL('../data/2style.sqlite',import.meta.url)));
 const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||4181),secure=process.env.COOKIE_SECURE==='1';
 if(host!=='127.0.0.1'&&host!=='localhost'&&!process.env.APP_ORIGIN)throw Error('Defina APP_ORIGIN antes de expor o servidor em rede.');
 const localMode=process.env.ENABLE_AUTH!=='1';
 if(localMode&&host!=='127.0.0.1'&&host!=='localhost')throw Error('O modo sem login só pode ser executado neste computador.');
 const server=createApp(db,{secure,origin:process.env.APP_ORIGIN,localMode});server.listen(port,host,()=>console.log(`2STYLE Manager: http://${host}:${port}`));
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>{db.close();process.exit(0);}));
}
