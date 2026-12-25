const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { createHash } = require('node:crypto');
const { service, load } = require('../tools/mcp.cjs');
const { bundle } = require('../tools/bundle.cjs');
const { server } = require('../tools/serve.cjs');
const m = require('../src/model.js');

function request(id, method, params) { return JSON.stringify({ jsonrpc: '2.0', id, method, params }); }
const init = request(1, 'initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
const ready = request(undefined, 'notifications/initialized');
function session() {
  const send = service(load());
  send(init); send(ready);
  return send;
}
test('initialize, ping, discover three read-only tools', () => {
  const send = service(load());
  assert.equal(send(request(0, 'tools/list')).error.code, -32002);
  assert.equal(send(init).result.protocolVersion, '2025-11-25');
  assert.equal(send(ready), undefined);
  assert.deepEqual(send(request(2, 'ping')).result, {});
  const tools = send(request(3, 'tools/list')).result.tools;
  assert.deepEqual(tools.map(t => t.name), ['inventory', 'shopping_list', 'watchlist']);
  assert.ok(tools.every(t => t.annotations.readOnlyHint));
});
test('no write methods, path arguments or malformed requests', () => {
  const send = session();
  assert.equal(send(request(1, 'tools/call', { name: 'set_stock' })).error.code, -32602);
  assert.equal(send(request(2, 'files/read')).error.code, -32601);
  for (const args of [{ path: 'a' }, [], null, { query: false }, { offset: -1 }]) {
    assert.equal(send(request(3, 'tools/call', { name: 'inventory', arguments: args })).error.code, -32602);
  }
  assert.equal(send('{').error.code, -32700);
  assert.equal(send('null').error.code, -32600);
});
test('one snapshot is loaded once, barcodes and full history stay out of results', t => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'stockroom-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'example.json');
  fs.writeFileSync(file, JSON.stringify(m.sample()));
  const send = service(load(file));
  fs.writeFileSync(file, '{}');
  assert.throws(() => load(file));
  send(init); send(ready);
  const response = send(request(2, 'tools/call', { name: 'inventory', arguments: { query: 'OAT' } }));
  const data = JSON.parse(response.result.content[0].text);
  assert.equal(data.count, 1);
  assert.equal(data.items[0].name, 'Oat milk');
  assert.ok(!('ean' in data.items[0]) && !('prices' in data.items[0]));
  assert.equal(fs.readFileSync(file, 'utf8'), '{}');
});
test('MCP process exchanges newline-delimited messages over standard I/O', () => {
  const input = [init, ready, ...['shopping_list', 'watchlist'].map((name, i) =>
    request(i + 2, 'tools/call', { name }))].join('\n') + '\n';
  const child = spawnSync(process.execPath, [path.resolve(__dirname, '../tools/mcp.cjs')], { input, encoding: 'utf8' });
  assert.equal(child.status, 0, child.stderr);
  const lines = child.stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.equal(lines.length, 3);
  assert.equal(JSON.parse(lines[1].result.content[0].text).count, 4);
  assert.equal(JSON.parse(lines[2].result.content[0].text).items[0].offer.percentBelowLastPaid, 20);
});
test('preview contains a single document with matching script and style hashes', () => {
  const html = bundle();
  const assets = [...html.matchAll(/<(script|style)>([\s\S]*?)<\/\1>/g)];
  assert.equal(assets.length, 4);
  for (const [, , code] of assets) assert.ok(html.includes('sha256-' + createHash('sha256').update(code).digest('base64')));
  assert.doesNotMatch(html, /(?:href|src)="(?:https?:|src\/)/);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /MIT License/);
});
test('local HTTP handler serves only app files, even when a backup exists', async t => {
  const s = server();
  t.after(() => s.close());
  const send = (url, method = 'GET') => new Promise(resolve => {
    const response = {
      writeHead(code) { this.status = code; return this; },
      end(data) { resolve([this.status, data]); }
    };
    s.emit('request', { url, method }, response);
  });
  for (const asset of ['/', '/index.html', '/src/app.js', '/src/model.js', '/src/icons.js', '/src/style.css', '/src/mark.svg']) {
    const [status, bytes] = await send(asset);
    assert.equal(status, 200);
    assert.ok(bytes.length);
  }
  for (const blocked of ['/.git/config', '/.env', '/stockroom-backup.json', '/../package.json', '/tools/mcp.cjs']) {
    assert.equal((await send(blocked))[0], 404);
  }
  assert.equal((await send('/', 'POST'))[0], 405);
  assert.deepEqual(await send('/', 'HEAD'), [200, undefined]);
});
