// Shared by the browser, the read-only MCP server and the tests.
(function (root, build) {
  const api = build();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Stockroom = api;
})(globalThis, function () {
  'use strict';

  const categories = ['Food & drinks', 'Cleaning', 'Personal care', 'Household', 'Baby care', 'Other'];
  const maxCount = 9999;
  const maxBytes = 5 * 1024 * 1024;
  function check(ok, message) {
    if (!ok) throw new Error(message);
  }
  function text(value, field, limit = 64, optional = false) {
    check(typeof value === 'string' && (optional || value.trim().length > 0) &&
      value.length <= limit && !/[\u0000-\u001f\u007f]/.test(value), 'Check the ' + field + '.');
    return value.trim();
  }
  function integer(n, min = 0, max = maxCount) {
    check(Number.isSafeInteger(n) && n >= min && n <= max, `Use a whole number from ${min} to ${max}.`);
    return n;
  }
  function flag(x) {
    check(typeof x === 'boolean', 'Expected a yes or no value.');
    return x;
  }
  function dateKey(d = new Date()) {
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  }
  function date(s) {
    check(typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s, 'Check the date.');
    return s;
  }
  function cents(value) {
    const raw = String(value).trim().replace(',', '.');
    check(/^\d{1,6}(\.\d{1,2})?$/.test(raw), 'Use a price with up to two decimal places.');
    const [a, b = ''] = raw.split('.');
    return Number(a) * 100 + Number(b.padEnd(2, '0'));
  }
  // All prices refer to a batch of identical inventory units. Shipping and
  // discounts apply to the entire batch, exactly once.
  function entry(p) {
    check(p && ['paid', 'offer'].includes(p.kind), 'Choose a purchase or offer.');
    const out = {
      kind: p.kind, day: date(p.day), shop: text(p.shop, 'store', 50),
      count: integer(p.count, 1), subtotal: integer(p.subtotal, 0, 99999999),
      shipping: integer(p.shipping, 0, 99999999), discount: integer(p.discount, 0, 99999999)
    };
    check(out.discount <= out.subtotal + out.shipping, 'The discount is larger than the order total.');
    if (p.kind === 'offer') {
      out.until = date(p.until);
      check(out.until >= out.day, 'An offer must end on or after its start date.');
    }
    return out;
  }
  function item(raw) {
    check(raw && typeof raw.id === 'string' && /^[a-z0-9_-]{1,64}$/i.test(raw.id), 'Check the product ID.');
    check(categories.includes(raw.category), 'Choose a category.');
    check(Array.isArray(raw.prices) && raw.prices.length <= 1000, 'Maximum 1,000 prices per item.');
    const ean = text(raw.ean ?? '', 'barcode', 14, true);
    check(!ean || /^(?:\d{8}|\d{12,14})$/.test(ean), 'Use 8, 12, 13 or 14 digits for the barcode.');
    return {
      id: raw.id, name: text(raw.name, 'item name'), category: raw.category,
      location: text(raw.location, 'location', 36), unit: text(raw.unit, 'unit', 24),
      amount: raw.amount === null ? null : integer(raw.amount),
      minimum: integer(raw.minimum, 0, maxCount - 1), watched: flag(raw.watched),
      listed: flag(raw.listed), ean, prices: raw.prices.map(entry)
    };
  }
  function validate(raw) {
    check(raw && raw.schema === 'stockroom-1' && Array.isArray(raw.items), 'Choose a Stockroom v1 backup.');
    check(raw.items.length <= 2000, 'Maximum 2,000 items.');
    check(['EUR', 'USD', 'GBP'].includes(raw.currency), 'Unsupported currency.');
    const items = raw.items.map(item);
    check(new Set(items.map(x => x.id)).size === items.length, 'Duplicate item ID.');
    const state = { schema: 'stockroom-1', currency: raw.currency, demo: flag(raw.demo), items };
    check(new TextEncoder().encode(JSON.stringify(state)).length <= maxBytes, 'This backup is too large.');
    return state;
  }
  function empty(currency = 'EUR') {
    return validate({ schema: 'stockroom-1', currency, demo: false, items: [] });
  }
  const cost = p => (p.subtotal + p.shipping - p.discount) / p.count;
  const low = x => x.amount !== null && x.amount <= x.minimum;
  const needed = x => x.listed || low(x);
  const refill = x => Math.max(1, x.minimum + 1 - (x.amount ?? x.minimum));
  function status(x) {
    if (x.amount === null) return 'Uncounted';
    if (x.amount === 0) return 'Out of stock';
    return low(x) ? 'Running low' : 'In stock';
  }
  function prices(x, today = dateKey()) {
    // Newer entries win ties on the same day. Never treat a quote as a purchase.
    const history = x.prices.filter(p => p.kind === 'paid' && p.day <= today)
      .sort((a, b) => a.day.localeCompare(b.day));
    const offers = x.prices.filter(p => p.kind === 'offer' && p.day <= today && p.until >= today)
      .sort((a, b) => cost(a) - cost(b));
    const last = history.at(-1), best = offers[0];
    const savings = last && best && cost(last) > 0 ? Math.round((1 - cost(best) / cost(last)) * 100) : null;
    return { history, offers, last, best, savings };
  }
  function record(x, raw, add = false, today = dateKey()) {
    const p = entry(raw);
    check(p.kind !== 'paid' || p.day <= today, 'A purchase date cannot be in the future.');
    check(!add || p.kind === 'paid', 'An offer cannot change your stock.');
    check(!add || x.amount !== null, 'Count this item before adding a purchase to stock.');
    return item({ ...x, prices: [...x.prices, p], amount: add ? x.amount + p.count : x.amount,
      listed: add ? false : x.listed });
  }
  function adjust(x, amount) {
    const n = integer(amount);
    return item({ ...x, amount: n });
  }
  function sample(now = new Date()) {
    function daysAgo(days) {
      const d = new Date(now);
      d.setDate(d.getDate() - days);
      return dateKey(d);
    }
    const shops = ['Acorn Foods', 'Market Nine', 'Juniper Co.'];
    // Entirely fictional examples. Numbers are in cents per unit.
    const rows = [
      ['Oat milk', 0, 'Pantry', '1 L carton', 2, 2, true, [245, 215, 229, 205, 225, 219], 175],
      ['Brown rice', 0, 'Pantry', '500 g bag', 4, 1, false, [310, 275, 295, 265]],
      ['Peanut butter', 0, 'Pantry', '350 g jar', 1, 0, true, [385, 350, 395, 365], 335],
      ['Tomato soup', 0, 'Pantry', '400 g tin', 0, 1, false, [180, 170, 155]],
      ['Dish soap', 1, 'Utility room', '500 ml bottle', 3, 1, true, [320, 275, 340, 305], 320],
      ['Laundry powder', 1, 'Utility room', '20 wash box', 1, 1, false, [925, 895, 845, 910]],
      ['Sponges', 1, 'Utility room', '4 pack', 2, 1, false, [255, 225]],
      ['Hand wash', 2, 'Bathroom', '250 ml pump', 3, 1, false, [275, 265]],
      ['Toothpaste', 2, 'Bathroom', '75 ml tube', 0, 0, true, [215, 249, 229], 179],
      ['Paper towels', 3, 'Utility room', '2 rolls', 5, 1, false, [335, 320, 295]],
      ['Tea lights', 3, 'Pantry', '12 pack', null, 1, false, []]
    ];
    const items = rows.map(([name, c, location, unit, amount, minimum, watched, values, deal], i) => {
      const history = values.map((value, n) => ({
        kind: 'paid', day: daysAgo((values.length - n - 1) * 27 + i + 3),
        shop: shops[(i + n) % 3], subtotal: value * 2, count: 2, shipping: 0, discount: 0
      }));
      if (deal) history.push({ kind: 'offer', day: daysAgo(1), until: daysAgo(-5), shop: 'Sprig Market',
        count: 2, subtotal: deal * 2, shipping: 0, discount: 0 });
      return { id: 'example-' + i, name, category: categories[c], location, unit, amount,
        minimum, watched, listed: false, ean: '', prices: history };
    });
    return validate({ ...empty(), demo: true, items });
  }
  return { categories, maxCount, maxBytes, dateKey, cents, item, validate, empty, cost,
    low, needed, refill, status, prices, record, adjust, sample };
});
