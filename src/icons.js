// Small, original line icons. All markup is constant.
(function () {
  const glyphs = {
    inventory: 'M3 5h18v4H3zM5 9v11h14V9M10 13h4',
    shopping: 'M3 9h18l-2 11H5L3 9ZM8 9l3-6m5 6-3-6m-3 10v3m4-3v3',
    watch: 'M12 3l2.85 5.95L21.5 10l-4.8 4.7 1.08 6.5-5.78-3.12-5.78 3.12 1.08-6.5L2.5 10l6.65-1.05Z',
    close: 'M6 6l12 12M6 18 18 6', plus: 'M5 12h14M12 5v14', minus: 'M5 12h14',
    lens: 'M17.2 17.2 21 21M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0',
    down: 'M6 9l6 6 6-6', collapse: 'M6 4l6 5 6-5M6 20l6-5 6 5',
    expand: 'M6 8l6-5 6 5M6 16l6 5 6-5',
    edit: 'M14 6l4 4M4 20l5-1L21 7l-4-4L5 15z',
    tag: 'M3 3h9l9 9-9 9-9-9zM8 8h.1',
    lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
    check: 'M4 12l5 5L20 6', arrow: 'M4 12h16m-6-6 6 6-6 6',
    data: 'M3 6a9 3 0 1 0 18 0 9 3 0 1 0-18 0M3 6v12a9 3 0 1 0 18 0V6M3 12a9 3 0 1 0 18 0',
    food: 'M12 8C6 4 2 10 5 17c2 5 4 4 7 3 3 1 5 2 7-3 3-7-1-13-7-9zm0 0c-1-5 4-6 5-6-1 4-3 5-5 6',
    clean: 'M10 3h8v3h-4v4l4 4v7H6v-7l4-4V6zm0 4H6L4 9m4 6h6M4 3h2',
    care: 'M9 7h6v3h2l1 2v9H6v-9l1-2h2zm3 0V3M9 3h8l2 2M9 15h6',
    home: 'M3 11l9-8 9 8M5 10v11h14V10M10 21v-7h4v7',
    carton: 'M7 6l3-3h6l2 3v15H6V8zm0 1h11m-3 0v14M10 3l4 4M9 12h3m-3 3h2',
    bag: 'M5 4h14l-1 4 1 11-2 2H7l-2-2L6 8zM6 7h12M9 17l6-6m-5 2-1-2m4 5 2-1',
    jar: 'M6 3h12v4H6zM8 7v2l-2 2v8l2 2h8l2-2v-8l-2-2V7M6 12h12M6 17h12',
    tin: 'M6 5a6 2 0 1 0 12 0 6 2 0 1 0-12 0M6 5v14a6 2 0 1 0 12 0V5M6 10q6 2 12 0M6 16q6 2 12 0',
    pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0m-5 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
  };
  window.icon = (name, size = 18, fill = false) =>
    `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[name] || glyphs.inventory}"/></svg>`;
})();
