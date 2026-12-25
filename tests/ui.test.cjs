// A small DOM test double. This tests event wiring and markup, not browser layout.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const m = require('../src/model.js');
const { bundle } = require('../tools/bundle.cjs');

function page({ snapshot = null, narrow = false, single = false } = {}) {
  const handle = () => ({
    events: {}, value: '', innerHTML: '', textContent: '', open: false,
    setAttribute(k,v) { this[k] = v; },
    addEventListener(k, f) { this.events[k] = f; },
    close() { this.open = false; }, showModal() { this.open = true; },
    querySelector(key) { return key === '.error' ? fields.error : null; },
    querySelectorAll() { return []; }
  });
  const source = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
  const ids = [...source('index.html').matchAll(/\bid="([\w-]+)"/g)].map(match => match[1]);
  const fields = Object.fromEntries([...ids, 'error', 'form'].map(id => [id, handle()]));
  const document = { ...handle(), getElementById: name => fields[name] };
  const store = { getItem: () => snapshot, setItem: (_, s) => { snapshot = s; } };
  const context = vm.createContext({
    ...handle(), document, crypto: { randomUUID }, TextEncoder,
    matchMedia: () => ({ ...handle(), matches: narrow }), location: { hash: '' },
    localStorage: store, setTimeout: () => {}, clearTimeout: () => {},
    FormData: class { constructor(data) { return Object.entries(data); } }
  });
  context.window = context;
  const scripts = single ? [...bundle().matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1])
    : ['model', 'icons', 'app'].map(s => source('src/' + s + '.js'));
  for (const js of scripts) vm.runInContext(js, context);
  return {
    fields, store, data: () => JSON.parse(snapshot),
    click: (act, id, props) => document.events.click({ target: {
      closest: () => ({ dataset: { act, id, ...props }, isConnected: true })
    } }),
    submit: values => fields.modal.events.submit({ target: values, preventDefault() {} }),
    go: view => { context.location.hash = '#' + view; context.events.hashchange(); }
  };
}
test('both entry points render inventory, watchlist and shopping list', () => {
  for (const single of [false, true]) {
    const { fields, go, click, data } = page({ single });
    assert.match(fields.summary.textContent, /11 items across 3 locations/);
    assert.match(fields.inspector.innerHTML, /20% less/);
    click('increase', 'example-0');
    assert.equal(data().items[0].amount, 3);
    go('shopping');
    assert.doesNotMatch(fields.products.innerHTML, /Oat milk/);
    go('watch');
    assert.match(fields.products.innerHTML, /Oat milk/);
    click('watch', 'example-0');
    assert.doesNotMatch(fields.products.innerHTML, /Oat milk/);
  }
});
test('filters, categories, restock, and manual listing', () => {
  const { fields, go, click, submit, data } = page();
  fields.search.value = 'soup';
  fields.search.events.input();
  assert.match(fields.products.innerHTML, /Tomato soup/);
  assert.doesNotMatch(fields.products.innerHTML, /Oat milk/);
  click('collapse');
  assert.doesNotMatch(fields.products.innerHTML, /Tomato soup/);
  click('collapse');
  assert.match(fields.products.innerHTML, /Tomato soup/);
  click('list', 'example-1');
  go('shopping');
  assert.match(fields.products.innerHTML, /Brown rice/);
  click('restock', 'example-1'); submit({ count: '2' });
  assert.equal(data().items[1].amount, 6);
  assert.doesNotMatch(fields.products.innerHTML, /Brown rice/);
});
test('narrow layout opens item details and saves prices, counts and deletion', () => {
  const { fields, click, submit, data } = page({ narrow: true });
  assert.ok(fields.inspector.hidden);
  click('detail', 'example-0');
  assert.match(fields.modal.innerHTML, /Price history/);
  click('price', 'example-0');
  submit({ kind: 'Purchase', count: '2', shop: 'Test', day: '2020-01-01', subtotal: '5.40',
    shipping: '1', discount: '0.60', add: 'on' });
  assert.equal(data().items[0].amount, 4);
  assert.equal(m.cost(data().items[0].prices.at(-1)), 290);
  click('count', 'example-0'); submit({ amount: '7' });
  assert.equal(data().items[0].amount, 7);
  click('edit', 'example-0'); click('delete', 'example-0');
  assert.equal(data().items.length, 11);
  submit({}); assert.equal(data().items.length, 10);
});
test('escaping, backup restore and intentional reset', async () => {
  const { fields, click, submit, data } = page();
  click('start'); submit({ currency: 'USD' });
  assert.deepEqual(data(), m.empty('USD'));
  click('add'); submit({ name: '<b>Test</b>', category: 'Other', unit: 'pack', location: 'Shelf "A"',
    amount: '', minimum: '1', watched: 'on', ean: '' });
  assert.equal(data().items[0].amount, null);
  assert.doesNotMatch(fields.products.innerHTML, /<b>Test<\/b>/);
  assert.match(fields.inspector.innerHTML, /&lt;b&gt;Test/);
  assert.match(fields.location.innerHTML, /&quot;A&quot;/);
  click('data');
  const restore = text => fields.upload.events.change({ target: { files: [{ size: text.length, text: async () => text }] } });
  await restore('bad JSON');
  assert.match(fields.error.textContent, /valid JSON/);
  assert.equal(data().currency, 'USD');
  await restore(JSON.stringify(m.sample()));
  assert.equal(data().currency, 'USD');
  submit({});
  assert.equal(data().currency, 'EUR');
  assert.equal(data().items.length, 11);
});
test('stale tabs and malformed storage never overwrite saved data', () => {
  const a = page();
  a.store.setItem(null, JSON.stringify(m.empty()));
  a.click('increase', 'example-0');
  assert.deepEqual(a.data(), m.empty());
  assert.match(a.fields.toast.textContent, /Another tab/);
  const b = page({ snapshot: 'broken' });
  assert.match(b.fields.warning.textContent, /temporary/);
  b.click('demo'); b.submit({});
  assert.equal(b.store.getItem(), 'broken');
});
