import { restockRoute } from '../src/restock.js';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { createHandler } from '../src/cloud-server.js';
import { openCloud, transaction, one, run } from '../src/cloud-db.js';
import { createCompany, id } from '../src/cloud-domain.js';

const database = process.env.DATABASE_URL && openCloud(process.env.DATABASE_URL);
const secret = process.env.STORE_ACCESS_KEY;
const digest = value => createHash('sha256').update(value).digest();
const matches = (a, b) => timingSafeEqual(digest(a), digest(b));
const sign = value => createHmac('sha256', secret).update(value).digest('hex');
let initialized;

function initialize() {
  initialized ??= transaction(database, async () => {
    if (await one(database, 'SELECT id FROM users LIMIT 1')) return;
    const user = id();
    await run(database, 'INSERT INTO users VALUES(?,?,?,?)', user, 'loja@2style.invalid', '2STYLE', 'disabled');
    await createCompany(database, '2STYLE', user);
  }).catch(error => { initialized = undefined; throw error; });
  return initialized;
}

export default async function handler(req, res) {
  const send = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  if (!database || !secret || secret.length < 40) return send(503, { error: 'Publicação em configuração.' });
  const url = new URL(req.url, 'http://localhost');
  if (url.searchParams.has('__route')) {
    const route = url.searchParams.get('__route');
    if (url.pathname === '/api/store') url.pathname = route;
    url.searchParams.delete('__route');
    req.url = url.pathname + url.search;
  }
  const path = url.pathname;
  const origin = 'https://' + req.headers.host;
  const expires = Date.now() + 12 * 3600000;
  if (path === '/api/access') {
    if (req.method !== 'POST' || req.headers.origin !== origin || req.headers['x-2style-request'] !== '1') return send(403, { error: 'Acesso restrito.' });
    const key = req.headers['x-2style-access'];
    if (typeof key !== 'string' || !matches(key, secret)) return send(403, { error: 'Link de gestão inválido.' });
    res.setHeader('Set-Cookie', 'store_session=' + expires + '.' + sign(String(expires)) + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200');
    return send(200, { ok: true });
  }
  const cookie = (req.headers.cookie ?? '').match(/(?:^|;\s*)store_session=(\d+)\.([a-f0-9]{64})(?:;|$)/);
  const authorized = cookie && +cookie[1] > Date.now() && matches(cookie[2], sign(cookie[1]));
  if (path === '/api/session' && !authorized) return send(200, { user: null, privateAccess: true });
  const publicRead = req.method === 'GET' && (['/', '/catalog', '/catalogo', '/gestao', '/app.js', '/style.css', '/brand.css', '/logo.png'].includes(path) || path.startsWith('/media/'));
  if (path !== '/api/restock' && !publicRead && !authorized) return send(401, { error: 'Abra seu link privado de gestão.' });
  if (path === '/' || path === '/catalogo') req.url = '/catalog';
  if (path === '/gestao') req.url = '/';
  const app = createHandler(database, { secure: true, origin, localMode: true });
  try {
    await initialize();
    if (path === '/api/restock' || path === '/api/restock-admin') {
      return await restockRoute({req,send,db:database,secret,origin,authorized,path});
    }
    await app(req, res);
  } catch (error) {
    console.error('2STYLE request failed', error.code ?? error.name);
    if (!res.headersSent) send(503, { error: 'Serviço temporariamente indisponível.' });
  }
}
