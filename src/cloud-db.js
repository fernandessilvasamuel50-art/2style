import { readFileSync } from 'node:fs';
import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';

const current = new AsyncLocalStorage();
pg.types.setTypeParser(20, value => {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new Error('Valor fora do intervalo seguro.');
  return number;
});

export function openCloud(connectionString) {
  return new pg.Pool({ connectionString, ssl: { rejectUnauthorized: true, ca: readFileSync(new URL("./supabase-ca.pem", import.meta.url)) }, max: 3, connectionTimeoutMillis: 5000 });
}

function query(db, sql, params) {
  const client = current.getStore();
  if (!client) return transaction(db, () => query(db, sql, params), true);
  let index = 0;
  return client.query(sql.replace(/\buser\b/g, '"user"').replace(/\?/g, () => '$' + ++index), params);
}

export const all = async (db, sql, ...params) => (await query(db, sql, params)).rows;
export const one = async (db, sql, ...params) => (await all(db, sql, ...params))[0];
export const run = (db, sql, ...params) => query(db, sql, params);

export async function orderedMap(items, fn) {
  const result = [];
  for (const item of items) result.push(await fn(item, result.length));
  return result;
}

export async function transaction(db, fn, readOnly = false) {
  if (current.getStore()) return fn();
  const client = await db.connect();
  try {
    await client.query(readOnly ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN');
    await client.query('SET LOCAL search_path TO two_style, pg_catalog');
    if (!readOnly) await client.query('SELECT pg_advisory_xact_lock(2282001)');
    const result = await current.run(client, fn);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
