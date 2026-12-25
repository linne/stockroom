(() => {
  'use strict';
  const m = window.Stockroom;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const tabs = { inventory: 'Inventory', shopping: 'Shopping list', watch: 'Watchlist' };
  const categoryIcons = ['food', 'clean', 'care', 'home', 'care', 'inventory'];
  const key = 'stockroom.local.v1';
  let state, snapshot, memoryOnly = false, selected, folded = new Set(), current = [], view;
  let timer, submitAction;
  const mobile = matchMedia('(max-width: 820px)');
  const modal = $('modal');
  const product = id => state.items.find(x => x.id === id);
  const locations = () => [...new Set(state.items.map(x => x.location))].sort();
  const amount = n => n === null ? '–' : n;
  const money = n => new Intl.NumberFormat('en-IE', { style: 'currency', currency: state.currency }).format(n / 100);
  const niceDate = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
  const options = (list, value) => list.map(x => `<option ${x === value ? 'selected' : ''} value="${esc(x)}">${esc(x)}</option>`).join('');
  function button(action, label, glyph, extra = '', id = '', filled = false) {
    return `<button type="button" class="icon ${extra}" data-act="${action}" data-id="${id}" aria-label="${esc(label)}" title="${esc(label)}">${icon(glyph, 18, filled)}</button>`;
  }
  function notify(message) {
    clearTimeout(timer);
    $('toast').textContent = message;
    timer = setTimeout(() => { $('toast').textContent = ''; }, 3400);
  }
  function warn(message) {
    $('warning').hidden = false;
    $('warning').textContent = message;
  }
  try {
    snapshot = localStorage.getItem(key);
    state = snapshot === null ? m.sample() : m.validate(JSON.parse(snapshot));
  } catch {
    memoryOnly = true;
    state = m.empty();
    warn('Local storage is unavailable or unreadable. Changes are temporary. Export a backup before leaving.');
  }
  function save(next, message) {
    const valid = m.validate(next);
    if (!memoryOnly) {
      if (localStorage.getItem(key) !== snapshot) throw new Error('Another tab changed this inventory. Reload before editing.');
      const json = JSON.stringify(valid);
      try { localStorage.setItem(key, json); }
      catch { throw new Error('Could not save. Your previous data is intact. Check browser storage space.'); }
      snapshot = json;
    }
    state = valid;
    render();
    if (message) notify(message);
  }
  function update(x, message) {
    save({ ...state, items: state.items.map(y => y.id === x.id ? x : y) }, message);
  }
  function showPage() {
    view = Object.hasOwn(tabs, location.hash.slice(1)) ? location.hash.slice(1) : 'inventory';
    for (const key of ['search', 'location', 'filter']) $(key).value = '';
    folded.clear();
    selected = null;
    if (modal.open) modal.close();
    render();
  }
  function filterItems() {
    const q = $('search').value.trim().toLowerCase();
    const place = $('location').value;
    const filter = $('filter').value;
    return state.items.filter(x =>
      (view === 'inventory' || (view === 'shopping' ? m.needed(x) : x.watched)) &&
      (!place || x.location === place) &&
      (!filter || (filter === 'low' && m.low(x)) || (filter === 'none' && x.amount === null) ||
        (filter === 'ok' && x.amount !== null && !m.low(x))) &&
      [x.name, x.category, x.location, x.unit, x.ean].some(v => v.toLowerCase().includes(q))
    );
  }
  function symbol(x, big = false) {
    const i = m.categories.indexOf(x.category);
    const glyph = /milk|juice/i.test(x.name) ? 'carton' : /rice|powder/i.test(x.name) ? 'bag'
      : /butter|jam/i.test(x.name) ? 'jar' : /soup|tin/i.test(x.name) ? 'tin' : categoryIcons[i];
    return `<span class="symbol tone${i} ${big ? 'big' : ''}">${icon(glyph, big ? 31 : 22)}</span>`;
  }
  function row(x) {
    const { last, best, savings } = m.prices(x);
    const label = x.amount === 0 ? 'Out' : x.amount === null ? 'Count' : m.low(x) ? 'Low' : '';
    const price = view === 'watch' ? best : last;
    const labelPrice = price ? money(m.cost(price)) : '—';
    const star = x.watched ? 'Unwatch ' : 'Watch ';
    return `<div class="row ${selected === x.id ? 'selected' : ''}">
      <button data-act="detail" class="product" data-id="${x.id}" aria-pressed="${selected === x.id}">
        ${symbol(x)}<span class="name"><b>${esc(x.name)}</b><small>${esc(x.unit)} · ${esc(x.location)}</small></span>
      </button>
      <span class="state ${x.amount === 0 ? 'out' : x.amount === null ? 'empty' : 'low'}">${label}</span>
      <span class="money" title="${view === 'watch' ? 'Best active offer per unit' : 'Last paid per unit'}">${labelPrice}
        ${view === 'watch' && savings > 0 ? `<small>−${savings}%</small>` : ''}</span>
      ${view === 'shopping' ? `<button class="restock" data-act="restock" data-id="${x.id}">${x.amount === null ? 'Set count' : 'Buy ' + m.refill(x)}</button>` :
        `<div class="stepper">
          <button data-act="reduce" data-id="${x.id}" aria-label="Use one ${esc(x.name)}" ${!x.amount ? 'disabled' : ''}>${icon('minus', 15)}</button>
          <button class="qty" data-act="count" data-id="${x.id}" aria-label="Set count for ${esc(x.name)}">${amount(x.amount)}</button>
          <button data-act="increase" data-id="${x.id}" aria-label="Add one ${esc(x.name)}" ${x.amount === m.maxCount ? 'disabled' : ''}>${icon('plus', 15)}</button>
        </div>`}
      ${button('watch', star + x.name, 'watch', x.watched ? 'star active' : 'star', x.id, x.watched)}
    </div>`;
  }
  function group(category) {
    const items = current.filter(x => x.category === category);
    if (!items.length) return '';
    const closed = folded.has(category);
    return `<section class="group">
      <button class="category" data-act="group" data-category="${esc(category)}" aria-expanded="${!closed}">
        ${icon('down', 16)} ${esc(category)} <span>${items.length}</span>
        <small>${view === 'watch' ? 'Best offer' : 'Last paid'}</small>
        <small>${view === 'shopping' ? 'Restock' : 'On hand'}</small>
      </button>
      ${closed ? '' : items.map(row).join('')}
    </section>`;
  }
  function render() {
    const counts = { inventory: state.items.length, shopping: state.items.filter(m.needed).length,
      watch: state.items.filter(x => x.watched).length };
    const places = locations(), place = $('location').value;
    $('location').innerHTML = '<option value="">All locations</option>' + options(places, place);
    current = filterItems();
    if (!current.some(x => x.id === selected)) selected = current[0]?.id;
    $('tabs').innerHTML = Object.entries(tabs).map(([id, title]) =>
      `<a href="#${id}" ${id === view ? 'aria-current="page"' : ''}>${icon(id)}${title}${id === 'shopping' ? `<span>${counts.shopping}</span>` : ''}</a>`).join('');
    $('title').textContent = tabs[view];
    document.title = 'Stockroom · ' + tabs[view];
    $('summary').textContent = view === 'inventory'
      ? `${plural(counts.inventory, 'item')} across ${plural(places.length, 'location')} · ${state.items.filter(m.low).length} low or out of stock`
      : view === 'shopping' ? 'Low stock and items you added by hand. Restock to update your counts.'
      : 'Compare current offers with the last price you paid per unit.';
    $('data').innerHTML = icon('data', 17) + (state.demo ? 'Sample data' : 'My data') + icon('down', 15);
    $('storage').innerHTML = icon('lock', 14) + (memoryOnly ? 'Temporary session' : 'Saved in this browser') + (state.demo ? ' · Includes fictional examples' : '');
    $('add').innerHTML = icon('plus', 19) + 'Add item';
    $('lens').innerHTML = icon('lens');
    const allClosed = current.length > 0 && current.every(x => folded.has(x.category));
    $('collapse').innerHTML = icon(allClosed ? 'expand' : 'collapse');
    $('collapse').title = allClosed ? 'Expand all categories' : 'Collapse all categories';
    $('collapse').setAttribute('aria-label', $('collapse').title);
    $('collapse').disabled = !current.length;
    const filtered = $('search').value || $('filter').value || $('location').value;
    const hint = filtered ? 'No matching items' : view === 'shopping' ? 'Nothing to buy' :
      view === 'watch' ? 'Star an item to watch its price' : 'Add your first item';
    $('products').innerHTML = current.length ? m.categories.map(group).join('') :
      `<div class="blank">${icon(view, 32)}<h2>${hint}</h2>
      <button class="secondary" data-act="${filtered ? 'clear' : view === 'inventory' ? 'add' : 'inventory'}">${filtered ? 'Clear filters' : view === 'inventory' ? 'Add item' : 'Go to inventory'}</button></div>`;
    $('inspector').hidden = !selected || mobile.matches;
    $('inspector').innerHTML = selected && !mobile.matches ? details(product(selected)) : '';
  }
function chart(history) {
    // Equally spaced purchases. A text log below also exposes all values.
    const points = history.slice(-8);
    if (points.length < 2) return '<p>Log two purchases to see the trend.</p>';
    const values = points.map(m.cost), min = Math.min(...values), max = Math.max(...values);
    const coords = values.map((v, i) => [6 + i * 280 / (points.length - 1), max === min ? 46 : 78 - 62 * (v - min) / (max - min)]);
    const line = coords.map(p => p.join(',')).join(' ');
    return `<svg class="chart" viewBox="0 0 292 94" role="img" aria-label="Unit price, last ${points.length} purchases">
      <defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#52bd92" stop-opacity=".29"/><stop offset="1" stop-color="#52bd92" stop-opacity=".02"/></linearGradient></defs>
      <path d="M5 16H287M5 47H287M5 78H287" stroke="#e6ebe6" stroke-dasharray="4 4"/>
      <polygon points="6,92 ${line} 286,92" fill="url(#fade)"/>
      <polyline points="${line}" stroke="#1a815f" fill="none" stroke-width="2.5" stroke-linejoin="round"/>
      ${coords.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3.7" stroke="#1a815f" stroke-width="2" fill="white"><title>${niceDate(points[i].day)} · ${money(values[i])}</title></circle>`).join('')}
    </svg><div class="spread dates"><span>${niceDate(points[0].day)}</span><span>${niceDate(points.at(-1).day)}</span></div>`;
  }
  function details(x) {
    const { history, last, best, savings } = m.prices(x);
    const sorted = x.prices.map((p, i) => ({ p, i })).sort((a,b) => b.p.day.localeCompare(a.p.day) || b.i - a.i);
    return `<div class="detail">
      <div class="detail-top">${symbol(x, true)}<div><h2 ${mobile.matches ? 'id="dialog-title"' : ''}>${esc(x.name)}</h2>
        <small>${esc(x.unit)} · ${esc(x.location)}</small></div>
        ${button('edit', 'Edit item', 'edit', '', x.id)}${mobile.matches ? button('close', 'Close', 'close') : ''}</div>
      <div class="stats"><button data-act="count" data-id="${x.id}"><small>On hand</small><b>${amount(x.amount)}</b></button>
        <button data-act="edit" data-id="${x.id}"><small>Restock at</small><b>${x.minimum}</b></button>
        <div><small>Last paid</small><b>${last ? money(m.cost(last)) : '—'}</b></div></div>
      <div class="price-area"><div class="spread"><h3>Price history</h3><small>Per unit</small></div>
        ${chart(history)}
        ${best ? `<div class="offer"><div class="spread"><span>${icon('tag', 16)} Best active offer</span>
          ${savings > 0 ? `<strong>${savings}% less</strong>` : ''}</div>
          <b>${money(m.cost(best))} <small>per unit</small></b>
          <small>${esc(best.shop)} · ${best.count} for ${money(best.subtotal + best.shipping - best.discount)}</small>
          <small>Through ${niceDate(best.until)}</small></div>` : ''}
        <div class="actions"><button class="secondary" data-act="price" data-id="${x.id}">${icon('plus', 16)}Log price</button>
          <button class="secondary" data-act="list" data-id="${x.id}" ${m.low(x) ? 'disabled title="The item stays listed until stock exceeds the threshold."' : ''}>
          ${icon(m.needed(x) ? 'check' : 'shopping', 16)}${m.low(x) ? 'On list' : x.listed ? 'Remove' : 'Add to list'}</button>
        </div>
      </div>
      ${sorted.length ? `<details class="log"><summary>All prices (${sorted.length})</summary>${sorted.map(({p,i}) =>
        `<div class="logrow"><div><b>${esc(p.shop)}</b><small>${p.kind === 'paid' ? 'Paid' : 'Offer'} · ${niceDate(p.day)}</small>
          <small>${p.count} for ${money(p.subtotal + p.shipping - p.discount)}${p.until ? ' · Until ' + niceDate(p.until) : ''}</small></div>
          <b>${money(m.cost(p))}</b>${button('forget', 'Delete price ' + (i+1), 'close', '', x.id).replace('data-act=', `data-index="${i}" data-act=`)}</div>`
      ).join('')}</details>` : ''}
    </div>`;
  }

  // Modals only use trusted templates and escaped text. Never execute imported markup.
  function openDialog(title, content, onSubmit, ok = 'Save', danger = false, extra = '') {
    submitAction = onSubmit;
    modal.innerHTML = `<form id="form"><div class="spread modal-head"><h2 id="dialog-title">${esc(title)}</h2>${button('close', 'Close', 'close')}</div>
      ${content}<p class="error" role="alert"></p>
      ${onSubmit ? `<div class="buttons">${extra}<button type="button" data-act="close" class="quiet">Cancel</button>
        <button type="submit" class="${danger ? 'danger' : 'primary'}">${esc(ok)}</button></div>` : ''}</form>`;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    modal.querySelector('input:not([type=checkbox]),select')?.focus();
  }
  function confirmAction(title, explanation, label, action) {
    openDialog(title, `<p>${esc(explanation)}</p>`, action, label, true);
  }
  function field(label, name, value = '', attributes = '') {
    return `<label>${label}<input name="${name}" value="${esc(value)}" ${attributes}></label>`;
  }
  function select(label, name, list, selected) {
    return `<label>${label}<select name="${name}">${options(list, selected)}</select></label>`;
  }
  const number = 'type="number" min="0" max="9999" step="1"';
  const cash = 'type="number" min="0" step="0.01" required max="999999.99"';
  function editItem(x) {
    const newItem = !x;
    const a = x || { name: '', category: m.categories[0], unit: 'pack', amount: '', minimum: 1, ean: '',
      location: $('location').value || '', listed: view === 'shopping', watched: view === 'watch', prices: [] };
    openDialog(newItem ? 'Add item' : 'Edit item', `<div class="fields">
      <div class="wide">${field('Product name', 'name', a.name, 'required maxlength="64" placeholder="e.g. Wholegrain oats"')}</div>
      ${select('Category', 'category', m.categories, a.category)}
      ${field('Location', 'location', a.location, 'maxlength="36" required list="rooms" placeholder="e.g. Pantry"')}
      <datalist id="rooms">${options(locations())}</datalist>
      ${field('Unit or pack size', 'unit', a.unit, 'required maxlength="24"')}
      ${field('Barcode (optional)', 'ean', a.ean, 'inputmode="numeric" maxlength="14"')}
      ${field('On hand', 'amount', a.amount ?? '', number + ' placeholder="Uncounted"')}
      ${field('Restock at or below', 'minimum', a.minimum, 'type="number" min="0" max="9998" required')}
      <label class="tick"><input type="checkbox" name="watched" ${a.watched ? 'checked' : ''}>Watch price</label>
      <label class="tick"><input type="checkbox" name="listed" ${a.listed ? 'checked' : ''}>Add to list</label>
      </div><p>Leave the count blank if unknown. Low stock appears on your list automatically.</p>`, data => {
      const next = m.item({ ...a, ...data, id: a.id || crypto.randomUUID(),
        amount: data.amount === '' ? null : Number(data.amount), minimum: Number(data.minimum),
        listed: !!data.listed, watched: !!data.watched });
      selected = next.id;
      folded.delete(next.category);
      $('search').value = $('filter').value = $('location').value = '';
      if (newItem) save({ ...state, items: [...state.items, next] }, 'Item added');
      else update(next, 'Item saved');
    }, newItem ? 'Add item' : 'Save changes', false,
    newItem ? '' : `<button class="remove" type="button" data-act="delete" data-id="${a.id}">Delete</button>`);
  }
  function setCount(x) {
    openDialog('Count ' + x.name, field('On hand · ' + esc(x.unit), 'amount', x.amount ?? '', number + ' required'),
      d => update(m.adjust(x, Number(d.amount)), 'Count updated'));
  }
  function restock(x) {
    if (x.amount === null) return setCount(x);
    openDialog('Restock ' + x.name, field('Units bought', 'count', m.refill(x), 'type="number" required min="1" max="9999"') +
      '<p>Updates stock only. Use Log price to record what you paid.</p>', d =>
      update(m.adjust({ ...x, listed: false }, x.amount + Number(d.count)), 'Stock updated'), 'Restock');
  }
  function logPrice(x) {
    const day = m.dateKey();
    openDialog('Log price · ' + x.name, `<div class="fields">
      ${select('Type', 'kind', ['Purchase', 'Offer'], 'Purchase')}
      ${field('Store', 'shop', '', 'required maxlength="50"')}
      ${field('Date', 'day', day, 'type="date" required')}
      <div id="end" hidden>${field('Valid through', 'until', day, 'type="date"')}</div>
      ${field('Units · ' + esc(x.unit), 'count', 1, 'type="number" min="1" max="9999" required')}
      ${field('Batch price (' + state.currency + ')', 'subtotal', '', cash)}
      ${field('Shipping', 'shipping', 0, cash)}
      ${field('Discount', 'discount', 0, cash)}
      <label id="add-stock" class="tick wide"><input type="checkbox" name="add" ${x.amount === null ? 'disabled' : ''}>${x.amount === null ? 'Count this item first to add stock' : 'Also add these units to stock'}</label></div>
      <p id="calculation">Enter the total for all units before shipping and discounts.</p>`, d => {
      const paid = d.kind === 'Purchase';
      const p = { ...d, kind: paid ? 'paid' : 'offer', count: Number(d.count),
        subtotal: m.cents(d.subtotal), discount: m.cents(d.discount), shipping: m.cents(d.shipping) };
      update(m.record(x, p, paid && !!d.add), 'Price saved');
    }, 'Save price');
    const form = $('form');
    form.addEventListener('input', () => {
      const d = Object.fromEntries(new FormData(form));
      const paid = d.kind === 'Purchase';
      $('end').hidden = paid;
      form.elements.until.required = !paid;
      $('add-stock').hidden = !paid;
      try {
        const n = m.cents(d.subtotal) + m.cents(d.shipping) - m.cents(d.discount);
        $('calculation').textContent = n >= 0 && Number(d.count) > 0 ?
          money(n / d.count) + ' per unit after shipping and discounts.' : 'Check the totals.';
      } catch { $('calculation').textContent = 'Enter a batch price to compare.'; }
    });
  }
function manage() {
    openDialog('Your data', `<p>${state.demo ? 'This inventory includes fictional sample items. ' : ''}Your changes stay in this browser. A backup includes all items, counts, locations and prices. Keep it private.</p>
      <div class="manage">
        <button type="button" data-act="export">Export JSON backup</button>
        <button type="button" data-act="import">Restore a backup</button>
        <button type="button" data-act="start">Start empty</button>
        <button type="button" data-act="demo">Reset to sample data</button>
      </div><p>Current currency · ${state.currency}. Select a currency when starting empty. Existing prices are never converted.</p>`);
  }
  function download() {
    const uri = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = uri;
    a.download = 'stockroom-' + m.dateKey() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(uri), 30000);
  }
  function replace(next) {
    folded.clear();
    selected = null;
    $('search').value = $('location').value = $('filter').value = '';
    save(next, 'Inventory replaced');
    location.hash = 'inventory';
  }
  $('upload').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    try {
      if (file.size > m.maxBytes) throw new Error('Choose a file under 5 MB.');
      const imported = m.validate(JSON.parse(await file.text()));
      confirmAction('Replace inventory?', `Replace ${state.items.length} items with ${imported.items.length} items (${imported.currency}) from this backup? This cannot be undone.`,
        'Restore', () => replace(imported));
    } catch (error) {
      modal.querySelector('.error').textContent = error instanceof SyntaxError ? 'Choose a valid JSON backup.' : error.message;
    }
  });
  modal.addEventListener('submit', e => {
    e.preventDefault();
    if (!submitAction) return;
    try {
      submitAction(Object.fromEntries(new FormData(e.target)));
      modal.close();
    } catch (error) { modal.querySelector('.error').textContent = error.message; }
  });
  function showDetails(x) {
    selected = x.id;
    render();
    if (mobile.matches) {
      submitAction = null;
      modal.innerHTML = details(x);
      if (!modal.open) modal.showModal();
      modal.scrollTop = 0;
    }
  }
  function act(el) {
    const { act, id, index, category } = el.dataset;
    const x = product(id);
    switch (act) {
      case 'group': folded.has(category) ? folded.delete(category) : folded.add(category); render(); break;
      case 'collapse': folded = current.every(a => folded.has(a.category)) ? new Set() : new Set(m.categories); render(); break;
      case 'detail': showDetails(x); break;
      case 'edit': editItem(x); break;
      case 'add': editItem(); break;
      case 'delete':
        confirmAction('Delete ' + x.name + '?', 'This removes the item and its entire price history.', 'Delete', () =>
          save({ ...state, items: state.items.filter(y => y.id !== id) }, 'Item deleted'));
        break;
      case 'reduce': update(m.adjust(x, x.amount - 1)); break;
      case 'increase': x.amount === null ? setCount(x) : update(m.adjust(x, x.amount + 1)); break;
      case 'count': setCount(x); break;
      case 'watch': update({ ...x, watched: !x.watched }, x.watched ? 'Removed from watchlist' : 'Watching price'); break;
      case 'list':
        if (modal.open) modal.close();
        update({ ...x, listed: !x.listed }, x.listed ? 'Removed from list' : 'Added to list');
        break;
      case 'price': logPrice(x); break;
      case 'forget':
        confirmAction('Delete price?', 'Removes this price entry. Your current count stays the same.', 'Delete',
          () => update({ ...x, prices: x.prices.filter((_, i) => i !== Number(index)) }, 'Price deleted'));
        break;
      case 'restock': restock(x); break;
      case 'data': manage(); break;
      case 'export': download(); break;
      case 'import': $('upload').click(); break;
      case 'demo':
        confirmAction('Reset to sample data?', 'All current items and prices will be replaced by fictional examples.', 'Reset', () => replace(m.sample()));
        break;
      case 'start':
        openDialog('Start empty?', `<p>This removes all items and prices. Export a backup first if you need them.</p>${select('Currency', 'currency', ['EUR', 'GBP', 'USD'], state.currency)}`,
          d => replace(m.empty(d.currency)), 'Start empty', true);
        break;
      case 'close': modal.close(); break;
      case 'clear': showPage(); break;
      case 'inventory': location.hash = 'inventory'; break;
    }
  }
  document.addEventListener('click', e => {
    const el = e.target.closest('button[data-act]');
    if (!el || el.disabled) return;
    try {
      act(el);
      if (!modal.open && !el.isConnected) {
        const match = [...document.querySelectorAll('main button[data-act]')].find(b =>
          b.dataset.act === el.dataset.act && b.dataset.id === el.dataset.id && b.dataset.category === el.dataset.category);
        match?.focus({ preventScroll: true });
      }
    } catch (error) { notify(error.message); }
  });
  $('search').addEventListener('input', () => { folded.clear(); render(); });
  for (const id of ['location', 'filter']) $(id).addEventListener('change', () => { folded.clear(); render(); });
  window.addEventListener('hashchange', showPage);
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) warn('Your inventory changed in another tab. Reload to see its changes before editing.');
  });
  mobile.addEventListener('change', () => {
    if (modal.open && modal.querySelector('.detail')) modal.close();
    render();
  });
  showPage();
})();
