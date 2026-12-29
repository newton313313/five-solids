// While working:  node dev.mjs [port, 18741]   /: the sources, joined at every reload; /index.html: the packed game. Pictures sent by kit.snap() land in shots/.
import { createServer } from 'node:http'; import { writeFileSync, readFileSync, mkdirSync } from 'node:fs'; import { bundle, page, here, HEAD, TITLE } from './bundle.mjs';
createServer((q, r) => {
  const name = q.url.split(/[?#]/)[0].slice(1);
  if (q.method == 'PUT') { const a = []; q.on('data', (d) => a.push(d)); q.on('end', () => { mkdirSync(here + 'shots', { recursive: true }); writeFileSync(here + 'shots/' + name.split('/').pop().replace(/[^\w.-]/g, ''), Buffer.concat(a)); r.end(); }); return; }
  r.setHeader('content-type', 'text/html; charset=utf-8');
  try { if (!name) r.end(HEAD + `<title>${TITLE}</title><body>` + page() + '<script>' + bundle(1) + '</script>'); else if (name == 'index.html') r.end(readFileSync(here + '../index.html')); else { r.statusCode = 404; r.end(); } } catch (e) { r.setHeader('content-type', 'text/plain; charset=utf-8'); r.end(String(e)); }
}).listen(+process.argv[2] || 18741, '127.0.0.1', () => console.log('ready'));
