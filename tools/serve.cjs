// Run from any directory. Never serve backups, .git, documentation or other files.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');

const types = new Map([
  ['index.html', 'text/html'], ['src/style.css', 'text/css'], ['src/mark.svg', 'image/svg+xml'],
  ...['model', 'icons', 'app'].map(s => ['src/' + s + '.js', 'text/javascript'])
]);
function server() {
  return http.createServer((req, res) => {
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
    const url = req.url.split('?')[0];
    const file = url === '/' ? 'index.html' : url.slice(1);
    if (!types.has(file)) return res.writeHead(404).end();
    fs.readFile(path.join(__dirname, '..', file), (err, body) => {
      if (err) return res.writeHead(404).end();
      res.writeHead(200, {
        'Content-Type': types.get(file) + '; charset=utf-8',
        'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY'
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    });
  });
}
if (require.main === module) {
  const port = Number(process.argv[2] || 4173);
  const instance = server().listen(port, '127.0.0.1');
  once(instance, 'listening').then(() => {
    console.log('Stockroom is ready at http://127.0.0.1:' + instance.address().port + '/');
  }).catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { server };
