const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('../src/model.js');
const sample = () => m.sample(new Date(2030, 0, 1, 12));
const date = '2030-01-01';
const paid = { kind: 'paid', shop: 'Test shop', day: date, count: 4, subtotal: 1000, shipping: 200, discount: 80 };
const offer = { ...paid, kind: 'offer', until: '2030-01-05' };
const item = () => ({ ...sample().items[0], prices: [] });

test('demo list, watchlist and offer arithmetic', () => {
  const { items } = sample();
  assert.equal(items.length, 11);
  assert.equal(items.filter(m.needed).length, 4);
  assert.equal(items.filter(x => x.watched).length, 4);
  assert.equal(m.prices(items[0], date).savings, 20);
});
test('uncounted is different from zero', () => {
  const x = { ...item(), amount: null };
  assert.equal(m.low(x), false);
  assert.equal(m.status(x), 'Uncounted');
  assert.equal(m.needed(x), false);
  assert.equal(m.needed({ ...x, listed: true }), true);
  assert.throws(() => m.record(x, paid, true, date));
  assert.equal(m.low(m.adjust(x, 0)), true);
});
test('threshold is inclusive and restock clears it', () => {
  const x = item();
  for (const count of [0, 1, 2, 3, 4]) {
    const y = m.adjust(x, count);
    assert.equal(m.low(y), count <= 2);
    assert.equal(m.needed(m.adjust(y, count + m.refill(y))), false);
  }
  assert.throws(() => m.adjust(x, -1));
  assert.throws(() => m.adjust(x, 0.5));
  assert.throws(() => m.adjust(x, 10000));
});
test('monetary inputs limited to two decimal places', () => {
  assert.equal(m.cents('1,09'), 109);
  assert.equal(m.cents('0.5'), 50);
  assert.equal(m.cents('12'), 1200);
  for (const s of ['NaN', '0.001', '', '-3', '1e5']) assert.throws(() => m.cents(s));
});
test('shipping and discounts apply once per batch', () => {
  assert.equal(m.cost(paid), 280);
  const a = m.record(item(), paid, false, date);
  assert.equal(a.amount, item().amount);
  assert.equal(m.record(a, paid, true, date).amount, a.amount + 4);
  assert.equal(m.record({ ...a, listed: true }, paid, true, date).listed, false);
  assert.throws(() => m.record(a, { ...paid, discount: 1201 }, false, date));
  assert.throws(() => m.record(a, { ...paid, count: 0 }, false, date));
});
test('offer cannot add stock and dates are inclusive', () => {
  assert.throws(() => m.record(item(), offer, true));
  const x = m.record(item(), offer);
  assert.equal(x.amount, item().amount);
  assert.equal(m.prices(x, date).last, undefined);
  assert.equal(m.prices(x, '2029-12-31').best, undefined);
  assert.equal(m.prices(x, '2030-01-05').best.shop, 'Test shop');
  assert.equal(m.prices(x, '2030-01-06').best, undefined);
});
test('compare with the last purchase including same-day tie breaking, never the newest quote', () => {
  const x = { ...item(), prices: [paid, { ...paid, subtotal: 1480 }, { ...paid, day: '2029-12-31' },
    { ...offer, subtotal: 680 }, { ...offer, subtotal: 900 }] };
  const result = m.prices(x, date);
  assert.equal(result.savings, 50);
  assert.equal(m.cost(result.last), 400);
  assert.equal(m.cost(result.best), 200);
  assert.equal(m.prices({ ...x, prices: [{ ...paid, subtotal: 0, shipping: 0, discount: 0 }, offer] }, date).savings, null);
});
test('reject impossible dates, reversed offers, and future purchases', () => {
  assert.throws(() => m.record(item(), paid, false, '2029-12-31'));
  assert.throws(() => m.record(item(), { ...offer, day: '2030-02-29' }));
  assert.throws(() => m.record(item(), { ...offer, until: '2029-10-31' }));
});
test('only declared fields survive a JSON round trip', () => {
  const state = sample();
  const data = JSON.parse(JSON.stringify(state));
  data.internal = true;
  data.items[0].extra = 7;
  data.items[0].prices[0].note = 'not part of the schema';
  assert.deepEqual(m.validate(data), state);
  assert.deepEqual(m.empty('GBP').items, []);
});
test('reject ambiguous or broken backups', () => {
  const state = sample();
  for (const invalid of [
    null, {}, { ...state, currency: 'XYZ' }, { ...state, schema: 'x' },
    { ...state, items: [item(), item()] }, { ...state, items: Array(2001).fill(item()) }
  ]) assert.throws(() => m.validate(invalid));
  for (const changes of [{ id: '"unsafe' }, { ean: '123' }, { name: '  ' },
    { amount: '1' }, { watched: 1 }, { prices: [{ ...paid, count: -5 }] }]) {
    assert.throws(() => m.item({ ...item(), ...changes }));
  }
});
