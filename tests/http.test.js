import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDB} from '../src/db.js';
import {createApp} from '../src/server.js';
import {randomUUID} from 'node:crypto';
import {catalogHTML} from '../src/catalog.js';
test('HTTP: autenticação, convite, dois proprietários, concorrência e proteção de origem',async t=>{
 const db=openDB(':memory:'),server=createApp(db);server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.close();db.close();});const origin=`http://127.0.0.1:${server.address().port}`;
 async function request(path,body,cookie='',key=randomUUID(),source=origin){const r=await fetch(origin+'/api/'+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json','X-2style-Request':'1','Idempotency-Key':key,Origin:source}),Cookie:cookie},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};}
 await t.test('Dados não são acessíveis sem autenticação',async()=>{assert.equal((await request('state')).status,401);});
 const owner=await request('register',{name:'Conta de teste',email:'owner@example.invalid',password:'Strong-test-only-1938'});assert.equal(owner.status,200);assert.match(owner.cookie,/session=/);
 await t.test('Cadastro fechado após primeiro proprietário',async()=>{assert.equal((await request('register',{name:'Intruso',email:'intruder@example.invalid',password:'Strong-test-only-1938'})).status,400);});
 await t.test('POST de origem externa é rejeitado',async()=>{assert.equal((await request('action/finance',{kind:'contribution',amount:1,note:'Teste'},owner.cookie,randomUUID(),'https://untrusted.invalid')).status,403);});
 const invite=await request('invite',{email:'partner@example.invalid'},owner.cookie);assert.equal(invite.status,200);
 const partner=await request('register',{name:'Sócio de teste',email:'partner@example.invalid',password:'Strong-test-only-1938',invite:invite.data.token});assert.equal(partner.status,200);
 await t.test('Sócio compartilha empresa e não pode gerar convites',async()=>{assert.equal((await request('state',undefined,owner.cookie)).data.company.id,(await request('state',undefined,partner.cookie)).data.company.id);assert.equal((await request('invite',{email:'other@example.invalid'},partner.cookie)).status,403);});
 await request('action/initial',{name:'Produto teste',sku:'HTTP',color:'Teste',size:'G',qty:1,unit:3500,freight:800,price:6990,boxes:1,stickers:1,paper:1,materialsTotal:500},owner.cookie);
 let state=(await request('state',undefined,owner.cookie)).data;
 for(const p of state.purchases)assert.equal((await request('action/receive',{id:p.id},owner.cookie)).status,200);
 await t.test('Duas sessões disputam última peça: apenas uma vende',async()=>{const body={items:[{variant:state.variants[0].id,qty:1}],received:6990};const results=await Promise.all([request('action/sale',body,owner.cookie),request('action/sale',body,partner.cookie)]);assert.deepEqual(results.map(r=>r.status).sort(),[200,400]);state=(await request('state',undefined,partner.cookie)).data;assert.equal(state.metrics.orders,1);assert.equal(state.variants[0].available,0);assert.equal(state.metrics.cash,6990);});
 await t.test('Exportação inclui lotes e consumos sem senhas ou sessões',async()=>{const r=await request('export?format=json',undefined,owner.cookie);assert.equal(r.status,200);assert.ok(r.data.lots.length);assert.ok(r.data.consumptions.length);assert.equal(r.data.users,undefined);assert.equal(r.data.sessions,undefined);});
 await t.test('Logout invalida sessão',async()=>{await request('logout',{},partner.cookie);assert.equal((await request('state',undefined,partner.cookie)).status,401);});
});
test('Persistência sobrevive ao fechamento e reabertura do banco',async()=>{const folder=mkdtempSync(join(tmpdir(),'2style-test-')),path=join(folder,'state.sqlite');let db=openDB(path);db.prepare('INSERT INTO companies VALUES(?,?,?)').run('test','Persistência','{}');db.close();db=openDB(path);assert.equal(db.prepare('SELECT name FROM companies WHERE id=?').get('test').name,'Persistência');db.close();rmSync(folder,{recursive:true,force:true});});
test('Modo local sem login: fotos, catálogo isolado e disponibilidade por tamanho',async t=>{
 const db=openDB(':memory:'),server=createApp(db,{localMode:true});server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.close();db.close();});const origin=`http://127.0.0.1:${server.address().port}`;
 async function req(path,body){const r=await fetch(origin+'/api/'+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,'Content-Type':'application/json','X-2style-Request':'1','Idempotency-Key':randomUUID()},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json()};}
 assert.equal((await req('session')).data.localMode,true);assert.equal((await req('state')).status,200);
 const p=(await req('action/product',{name:'Teste de catálogo',details:{description:'Sem dados financeiros internos'}})).data.id;
 const m=(await req('action/variant',{product:p,sku:'M',color:'Preta',size:'M',price:6990})).data.id;
 const g=(await req('action/variant',{product:p,sku:'G',color:'Preta',size:'G',price:7990})).data.id;
 await req('action/adjust-stock',{kind:'goods',item:m,qty:2,cost:3500,reason:'Fixture teste'});
 await req('action/adjust-stock',{kind:'goods',item:g,qty:1,cost:3500,reason:'Fixture teste'});
 const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
 const uploaded=await req('image',{product:p,base64:png});assert.equal(uploaded.status,200);
 const media=await fetch(origin+'/media/'+uploaded.data.id);assert.equal(media.headers.get('content-type'),'image/png');assert.equal(Buffer.from(await media.arrayBuffer()).toString('base64'),png);
 assert.equal((await req('image',{product:p,base64:Buffer.from('<svg onload="alert(1)"></svg>').toString('base64')})).status,400);
 await req('action/sale',{items:[{variant:g,qty:1}],received:7990});
 const s=(await req('state')).data;assert.equal(s.variants.find(v=>v.id===m).available,2);assert.equal(s.variants.find(v=>v.id===g).available,0);
 const html=catalogHTML(db,s.company.id,true);assert.ok(html.includes('data:image/png;base64,'+png));assert.ok(html.includes('Preta / G — sem estoque'));assert.ok(!html.includes('CMV'));assert.ok(!html.includes('ledger'));assert.ok(!html.includes('3500'));
 const download=await fetch(origin+'/api/catalog-download');assert.equal(download.status,200);assert.match(download.headers.get('content-disposition'),/attachment/);
});
