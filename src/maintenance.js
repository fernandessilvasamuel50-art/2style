import {openDB,one,run,transaction} from './db.js';
import {passwordHash} from './server.js';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {createInterface} from 'node:readline/promises';
const root=fileURLToPath(new URL('../',import.meta.url));
const path=process.env.DB_PATH||resolve(root,'data/2style.sqlite');
const db=openDB(path);
try{
 if(process.argv[2]==='backup'){
  const folder=resolve(root,'backups');mkdirSync(folder,{recursive:true});const target=resolve(folder,`2style-${new Date().toISOString().replaceAll(':','-')}.sqlite`);
  db.prepare('VACUUM INTO ?').run(target);console.log('Backup consistente criado em: '+target);
 }else if(process.argv[2]==='reset'){
  console.log('Recuperação administrativa local. A nova senha será digitada de forma visível neste terminal.');
  const rl=createInterface({input:process.stdin,output:process.stdout});
  try{const email=(await rl.question('E-mail da conta: ')).trim().toLowerCase(),user=one(db,'SELECT id FROM users WHERE email=?',email);if(!user)throw Error('Conta não encontrada.');const p=await rl.question('Nova senha (mínimo 12 caracteres): ');transaction(db,()=>{run(db,'UPDATE users SET password=? WHERE id=?',passwordHash(p),user.id);run(db,'DELETE FROM sessions WHERE user=?',user.id);});console.log('Senha alterada. Sessões anteriores encerradas.');}finally{rl.close();}
 }else throw Error('Use: npm run backup ou npm run reset-password');
}finally{db.close();}
