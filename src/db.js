import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync,readdirSync } from 'node:fs';
import { dirname } from 'node:path';
export function openDB(path) {
  if(path!==':memory:') mkdirSync(dirname(path),{recursive:true});
  const db=new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;');
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations(name TEXT PRIMARY KEY,applied TEXT NOT NULL)');
  const migrations=new URL('../migrations/',import.meta.url);
  for(const name of readdirSync(migrations).filter(n=>/^\d+.*\.sql$/.test(n)).sort()){
    if(!db.prepare('SELECT name FROM schema_migrations WHERE name=?').get(name)){
      transaction(db,()=>{db.exec(readFileSync(new URL(name,migrations),'utf8'));db.prepare('INSERT INTO schema_migrations VALUES(?,?)').run(name,new Date().toISOString());});
    }
  }
  return db;
}
export const all=(db,sql,...p)=>db.prepare(sql).all(...p);
export const one=(db,sql,...p)=>db.prepare(sql).get(...p);
export const run=(db,sql,...p)=>db.prepare(sql).run(...p);
export function transaction(db,fn){db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}
