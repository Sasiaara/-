'use strict';
(() => {
  const KEY = 'puthaga-koodu-v1';
  const FREE_SHIP = 1000, SHIP_FEE = 60;
  const BOOKS = window.BOOKS, CATS = window.CATS;
  const byId = new Map(BOOKS.map((b) => [b.id, b]));
  const catName = (id) => (CATS.find((c) => c.id === id) || {}).name || '';
  const STATUS = { new: 'புதியது', available: 'கையிருப்பில் உள்ளது', out: 'இருப்பு இல்லை', soon: 'விரைவில் வருகிறது' };

  // ---------- state (local only) ----------
  let S = { cart: {}, wish: [], orders: [], notify: [] };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object') {
      for (const [k, v] of Object.entries(raw.cart || {})) {
        const id = Number(k), q = Math.floor(Number(v));
        if (byId.has(id) && q > 0 && q <= 20) S.cart[id] = q;
      }
      S.wish = (Array.isArray(raw.wish) ? raw.wish : []).filter((i) => byId.has(i));
      S.orders = (Array.isArray(raw.orders) ? raw.orders : []).slice(-50);
      S.notify = (Array.isArray(raw.notify) ? raw.notify : []).filter((n) => n && byId.has(n.id) && typeof n.email === 'string');
    }
  } catch (e) { /* start empty */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('சேமிக்க முடியவில்லை (browser storage முடக்கப்பட்டிருக்கலாம்)'); } };

  // ---------- helpers ----------
  const h = (tag, props, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v; // CSSOM is allowed by the CSP; style attributes are not
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  };
  const inr = (n) => '₹' + n.toLocaleString('en-IN');
  const sale = (b) => Math.round(b.p * (100 - b.d) / 100);
  const canBuy = (b) => b.s === 'available' || b.s === 'new';
  const hue = (id) => (id * 47) % 360;
  let tt;
  function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.className = 'on'; clearTimeout(tt); tt = setTimeout(() => (t.className = ''), 2600); }
  const cartCount = () => Object.values(S.cart).reduce((a, b) => a + b, 0);
  const subtotal = () => Object.entries(S.cart).reduce((s, [id, q]) => s + sale(byId.get(Number(id))) * q, 0);
  const shipping = (sub) => (sub === 0 || sub >= FREE_SHIP ? 0 : SHIP_FEE);

  function addCart(id, n = 1) {
    const b = byId.get(id); if (!b || !canBuy(b)) return;
    S.cart[id] = Math.min(20, (S.cart[id] || 0) + n); save(); chrome(); toast('கூடையில் சேர்க்கப்பட்டது: ' + b.t);
  }
  function setQty(id, q) { if (q <= 0) delete S.cart[id]; else S.cart[id] = Math.min(20, q); save(); render(); }
  function toggleWish(id) {
    const i = S.wish.indexOf(id); if (i >= 0) S.wish.splice(i, 1); else S.wish.push(id);
    save(); render(); toast(i >= 0 ? 'விருப்பப்பட்டியலிலிருந்து நீக்கப்பட்டது' : 'விருப்பப்பட்டியலில் சேர்க்கப்பட்டது');
  }

  // ---------- pieces ----------
  function cover(b, big) {
    const a = hue(b.id);
    return h('a', { class: 'cover' + (big ? ' big' : ''), href: '#/book/' + b.id, 'aria-label': b.t, style: `background:linear-gradient(160deg,hsl(${a} 55% 28%),hsl(${(a + 40) % 360} 60% 20%))` },
      h('b', { text: b.t }), h('small', { text: b.a }));
  }
  function tags(b) {
    const out = [];
    if (b.s === 'new') out.push(h('span', { class: 'tag', text: 'புதியது' }));
    if (b.s === 'out') out.push(h('span', { class: 'tag gray', text: 'இருப்பு இல்லை' }));
    if (b.s === 'soon') out.push(h('span', { class: 'tag gray', text: 'விரைவில்' }));
    if (b.d > 0 && canBuy(b)) out.push(h('span', { class: 'tag off', text: '−' + b.d + '%' }));
    return out;
  }
  function priceEl(b) {
    return h('div', { class: 'price' }, inr(sale(b)), b.d > 0 ? h('s', { text: inr(b.p) }) : null);
  }
  function actions(b) {
    const wished = S.wish.includes(b.id);
    const heart = h('button', { class: 'btn sm heart', 'aria-pressed': String(wished), 'aria-label': wished ? 'விருப்பப்பட்டியலிலிருந்து நீக்கு' : 'விருப்பப்பட்டியலில் சேர்', onclick: () => toggleWish(b.id), text: wished ? '♥' : '♡' });
    const main = canBuy(b)
      ? h('button', { class: 'btn sm primary', onclick: () => addCart(b.id), text: 'கூடையில் சேர்' })
      : h('button', { class: 'btn sm', onclick: () => notifyDialog(b), text: 'கிடைத்ததும் தெரிவி' });
    return h('div', { class: 'acts' }, main, heart);
  }
  function card(b) {
    return h('li', null, h('article', { class: 'card' },
      h('div', { style: 'position:relative' }, cover(b), tags(b)),
      h('h3', null, h('a', { href: '#/book/' + b.id, text: b.t })),
      h('div', { class: 'author-line', text: b.a }),
      priceEl(b), actions(b)));
  }
  const grid = (list) => h('ul', { class: 'grid' }, list.map(card));
  function shelf(title, list, href) {
    if (!list.length) return null;
    return h('section', { class: 'shelf' },
      h('div', { class: 'shelf-head' }, h('h2', { text: title }), href ? h('a', { href, text: 'அனைத்தும் →' }) : null),
      grid(list.slice(0, 6)));
  }
  function notifyDialog(b) {
    const err = h('div', { class: 'err', role: 'alert' });
    const email = h('input', { id: 'nm-mail', type: 'email', autocomplete: 'email', required: true });
    const dlg = h('dialog', { 'aria-labelledby': 'nm-t' },
      h('h2', { id: 'nm-t', text: 'கிடைத்ததும் தெரிவி' }),
      h('p', { text: b.t }),
      h('form', { method: 'dialog', novalidate: true, onsubmit: (e) => {
        e.preventDefault();
        const v = email.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { err.textContent = 'சரியான மின்னஞ்சலை உள்ளிடுக'; email.focus(); return; }
        S.notify.push({ id: b.id, email: v }); save(); dlg.close(); toast('பதிவு செய்யப்பட்டது (இந்த browser-இல் மட்டும்)');
      } },
        h('div', { class: 'field' }, h('label', { for: 'nm-mail', text: 'மின்னஞ்சல்' }), email, err),
        h('p', { class: 'note', text: 'இது மாதிரி தளம்: இந்த விவரம் உங்கள் browser-இலேயே சேமிக்கப்படும்; எந்த மின்னஞ்சலும் அனுப்பப்படாது.' }),
        h('div', { class: 'acts' }, h('button', { class: 'btn', type: 'button', onclick: () => dlg.close(), text: 'ரத்து' }), h('button', { class: 'btn primary', type: 'submit', text: 'பதிவு செய்' }))));
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg); dlg.showModal(); email.focus();
  }

  // ---------- chrome (header/footer) ----------
  function chrome() {
    const app = document.getElementById('app');
    if (!app.firstChild) {
      const q = h('input', { id: 'q', type: 'search', placeholder: 'புத்தகம் அல்லது ஆசிரியர் பெயர்', 'aria-label': 'தேடு' });
      app.append(
        h('div', { class: 'promo', text: '₹1,000-க்கு மேல் வாங்கினால் அனுப்பும் கட்டணம் இல்லை' }),
        h('header', { class: 'top' }, h('div', { class: 'wrap row' },
          h('a', { class: 'logo', href: '#/' }, h('span', { 'aria-hidden': 'true', text: '📖' }), 'புத்தகக் கூடு'),
          h('form', { class: 'search', role: 'search', onsubmit: (e) => { e.preventDefault(); location.hash = '#/search/' + encodeURIComponent(q.value.trim()); } }, q, h('button', { type: 'submit', text: 'தேடு' })),
          h('div', { class: 'icons' },
            h('a', { class: 'ibtn', id: 'wl', href: '#/wish' }),
            h('a', { class: 'ibtn', id: 'ct', href: '#/cart' })))),
        h('nav', { class: 'cats', 'aria-label': 'வகைகள்', id: 'nav' }),
        h('main', { id: 'main', class: 'wrap', tabindex: '-1' }),
        h('footer', null, h('div', { class: 'wrap' }, h('div', { class: 'cols' },
          h('div', null, h('h2', { text: 'புத்தகக் கூடு' }), h('p', { text: 'தமிழ் நூல்களுக்கான ஒரு சிறிய கடை. இது மாதிரி (demo) தளம்.' })),
          h('div', null, h('h2', { text: 'உதவி' }), h('a', { href: '#/page/delivery', text: 'அனுப்புதல்' }), h('a', { href: '#/page/returns', text: 'திருப்பி அனுப்புதல்' }), h('a', { href: '#/page/privacy', text: 'தனியுரிமை' })),
          h('div', null, h('h2', { text: 'என் கணக்கு' }), h('a', { href: '#/orders', text: 'என் ஆர்டர்கள்' }), h('a', { href: '#/wish', text: 'விருப்பப்பட்டியல்' })),
          h('div', null, h('h2', { text: 'குறிப்பு' }), h('p', { class: 'note', style: 'color:#c3d6cc', text: 'பட்டியலில் உள்ள விலை, இருப்பு விவரங்கள் மாதிரி மட்டுமே.' })))))
      );
    }
    const nav = document.getElementById('nav'); nav.textContent = '';
    const cur = location.hash;
    nav.append(h('ul', null,
      h('li', null, h('a', { href: '#/', 'aria-current': cur === '' || cur === '#/' ? 'page' : null, text: 'முகப்பு' })),
      CATS.map((c) => h('li', null, h('a', { href: '#/cat/' + c.id, 'aria-current': cur === '#/cat/' + c.id ? 'page' : null, text: c.name }))),
      h('li', null, h('a', { href: '#/cat/offers', 'aria-current': cur === '#/cat/offers' ? 'page' : null, text: 'சலுகைகள்' })),
      h('li', null, h('a', { href: '#/cat/new', 'aria-current': cur === '#/cat/new' ? 'page' : null, text: '2026 புதிய வரவுகள்' }))));
    const wl = document.getElementById('wl'), ct = document.getElementById('ct');
    wl.textContent = ''; ct.textContent = '';
    wl.append('♥ விருப்பம் ', h('span', { class: 'badge', text: String(S.wish.length) }));
    ct.append('🛒 கூடை ', h('span', { class: 'badge', text: String(cartCount()) }));
    wl.setAttribute('aria-label', 'விருப்பப்பட்டியல், ' + S.wish.length + ' நூல்கள்');
    ct.setAttribute('aria-label', 'கூடை, ' + cartCount() + ' நூல்கள்');
  }

  // ---------- pages ----------
  function home() {
    const authors = [...new Set(BOOKS.map((b) => b.a))].filter((a) => !a.includes('தொகுப்பு')).slice(0, 12);
    const trending = BOOKS.filter((b) => b.d >= 10 && canBuy(b));
    return h('div', null,
      h('section', { class: 'hero' },
        h('h1', { text: 'தமிழ் வாசிப்பின் வீடு' }),
        h('p', { text: 'காப்பியங்கள் முதல் குழந்தைக் கதைகள் வரை, தமிழின் நல்ல நூல்கள் ஒரே இடத்தில்.' }),
        h('a', { class: 'btn primary', href: '#/cat/new', text: 'புதிய வரவுகளைப் பார்' })),
      h('div', { class: 'chips' }, CATS.map((c) => h('a', { class: 'chip', href: '#/cat/' + c.id, text: c.name }))),
      h('section', { class: 'shelf' }, h('div', { class: 'shelf-head' }, h('h2', { text: 'எழுத்தாளர்கள்' })),
        h('div', { class: 'authors' }, authors.map((a, i) => h('a', { class: 'author', href: '#/search/' + encodeURIComponent(a) },
          h('div', { class: 'av', style: `background:hsl(${(i * 53) % 360} 45% 30%)`, 'aria-hidden': 'true', text: [...a][0] }), h('span', { text: a }))))),
      shelf('2026 புதிய வரவுகள்', BOOKS.filter((b) => b.y === 2026), '#/cat/new'),
      shelf('சலுகை விலையில்', trending, '#/cat/offers'),
      shelf('குழந்தைகளுக்கான கதைகள்', BOOKS.filter((b) => b.c === 'children'), '#/cat/children'),
      shelf('கவிதை & இலக்கியம்', BOOKS.filter((b) => b.c === 'poetry'), '#/cat/poetry'),
      shelf('நாவல்கள்', BOOKS.filter((b) => b.c === 'novels'), '#/cat/novels'),
      shelf('விரைவில் வருபவை', BOOKS.filter((b) => b.s === 'soon')));
  }

  function listing(title, list) {
    const sort = h('select', { id: 'sort', 'aria-label': 'வரிசைப்படுத்து' },
      h('option', { value: 'new', text: 'புதியவை முதலில்' }), h('option', { value: 'lo', text: 'விலை: குறைந்தது முதல்' }),
      h('option', { value: 'hi', text: 'விலை: அதிகம் முதல்' }), h('option', { value: 'off', text: 'அதிக தள்ளுபடி' }), h('option', { value: 'az', text: 'பெயர் வரிசை' }));
    const stock = h('input', { type: 'checkbox', id: 'stock' });
    const out = h('div');
    const draw = () => {
      let l = list.slice();
      if (stock.checked) l = l.filter(canBuy);
      const v = sort.value;
      l.sort(v === 'lo' ? (a, b) => sale(a) - sale(b) : v === 'hi' ? (a, b) => sale(b) - sale(a) : v === 'off' ? (a, b) => b.d - a.d : v === 'az' ? (a, b) => a.t.localeCompare(b.t, 'ta') : (a, b) => b.y - a.y || b.id - a.id);
      out.textContent = '';
      out.append(l.length ? grid(l) : h('div', { class: 'empty', text: 'பொருத்தமான நூல்கள் இல்லை.' }));
    };
    sort.addEventListener('change', draw); stock.addEventListener('change', draw); draw();
    return h('div', null, h('h1', { text: title }),
      h('div', { class: 'tools' }, h('span', { class: 'note', text: list.length + ' நூல்கள்' }), h('label', null, 'வரிசை: ', sort), h('label', null, stock, ' கையிருப்பில் உள்ளவை மட்டும்')), out);
  }

  function bookPage(id) {
    const b = byId.get(id);
    if (!b) return notFound();
    const related = BOOKS.filter((x) => x.c === b.c && x.id !== b.id).slice(0, 6);
    return h('div', null,
      h('div', { class: 'crumbs' }, h('a', { href: '#/', text: 'முகப்பு' }), ' › ', h('a', { href: '#/cat/' + b.c, text: catName(b.c) }), ' › ', b.t),
      h('div', { class: 'detail', style: 'margin-top:12px' },
        h('div', { style: 'position:relative;max-width:320px' }, cover(b, true), tags(b)),
        h('div', null, h('h1', { text: b.t }),
          h('p', { class: 'author-line' }, 'ஆசிரியர்: ', h('a', { href: '#/search/' + encodeURIComponent(b.a), text: b.a })),
          h('div', { style: 'font-size:24px' }, priceEl(b)),
          h('p', { class: 'status ' + (canBuy(b) ? 'ok' : 'no'), text: STATUS[b.s] }),
          h('p', { text: b.b }),
          h('dl', { class: 'meta' }, h('dt', { text: 'வகை' }), h('dd', { text: catName(b.c) }), h('dt', { text: 'ஆண்டு' }), h('dd', { text: String(b.y) })),
          h('div', { class: 'acts', style: 'max-width:420px' },
            canBuy(b)
              ? [h('button', { class: 'btn primary', onclick: () => addCart(b.id), text: 'கூடையில் சேர்' }),
                 h('button', { class: 'btn dark', onclick: () => { addCart(b.id); location.hash = '#/cart'; }, text: 'இப்போதே வாங்கு' })]
              : h('button', { class: 'btn primary', onclick: () => notifyDialog(b), text: 'கிடைத்ததும் தெரிவி' }),
            h('button', { class: 'btn', 'aria-pressed': String(S.wish.includes(b.id)), onclick: () => toggleWish(b.id), text: S.wish.includes(b.id) ? '♥ விருப்பம்' : '♡ விருப்பம்' })))),
      shelf('இதே வகையில் மேலும்', related));
  }

  function search(q) {
    const s = q.toLowerCase();
    const l = BOOKS.filter((b) => b.t.toLowerCase().includes(s) || b.a.toLowerCase().includes(s));
    return h('div', null, h('h1', { text: 'தேடல்: ' + q }), l.length ? grid(l) : h('div', { class: 'empty' }, h('p', { text: 'எதுவும் கிடைக்கவில்லை. வேறு சொல்லில் தேடிப் பாருங்கள்.' }), h('a', { class: 'btn', href: '#/', text: 'முகப்புக்குச் செல்' })));
  }

  function wishPage() {
    const l = S.wish.map((i) => byId.get(i));
    return h('div', null, h('h1', { text: 'விருப்பப்பட்டியல்' }), l.length ? grid(l) : h('div', { class: 'empty' }, h('p', { text: 'இன்னும் எதுவும் சேர்க்கவில்லை.' }), h('a', { class: 'btn', href: '#/', text: 'நூல்களைப் பார்' })));
  }

  function summary(sub) {
    const sh = shipping(sub);
    return h('div', { class: 'sum' },
      h('div', null, h('span', { text: 'மொத்தம்' }), h('span', { text: inr(sub) })),
      h('div', null, h('span', { text: 'அனுப்பும் கட்டணம்' }), h('span', { text: sh ? inr(sh) : 'இலவசம்' })),
      h('div', { class: 'tot' }, h('span', { text: 'செலுத்த வேண்டியது' }), h('span', { text: inr(sub + sh) })));
  }

  function cartPage() {
    const ids = Object.keys(S.cart).map(Number);
    if (!ids.length) return h('div', null, h('h1', { text: 'உங்கள் கூடை' }), h('div', { class: 'empty' }, h('p', { text: 'கூடை காலியாக உள்ளது.' }), h('a', { class: 'btn primary', href: '#/', text: 'வாங்க ஆரம்பிக்க' })));
    const sub = subtotal();
    const left = Math.max(0, FREE_SHIP - sub);
    const rows = ids.map((id) => {
      const b = byId.get(id), q = S.cart[id];
      return h('tr', null,
        h('td', null, h('a', { href: '#/book/' + id, text: b.t }), h('div', { class: 'author-line', text: b.a })),
        h('td', null, h('span', { class: 'qty' },
          h('button', { 'aria-label': 'குறை: ' + b.t, onclick: () => setQty(id, q - 1), text: '−' }), h('output', { text: String(q) }),
          h('button', { 'aria-label': 'கூட்டு: ' + b.t, onclick: () => setQty(id, q + 1), text: '+' }))),
        h('td', { text: inr(sale(b) * q) }),
        h('td', null, h('button', { class: 'btn sm', onclick: () => setQty(id, 0), 'aria-label': 'நீக்கு: ' + b.t, text: 'நீக்கு' })));
    });
    return h('div', null, h('h1', { text: 'உங்கள் கூடை' }),
      h('div', { class: 'two' },
        h('div', { class: 'panel', style: 'overflow-x:auto' }, h('table', { class: 'cart' },
          h('thead', null, h('tr', null, h('th', { text: 'நூல்' }), h('th', { text: 'எண்ணிக்கை' }), h('th', { text: 'விலை' }), h('th', { text: '' }))), h('tbody', null, rows))),
        h('div', { class: 'panel' },
          h('p', { class: 'note', text: left ? 'இன்னும் ' + inr(left) + ' சேர்த்தால் அனுப்பும் கட்டணம் இல்லை' : 'அனுப்பும் கட்டணம் இலவசம்!' }),
          h('div', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.min(100, Math.round(sub / FREE_SHIP * 100)) + '%' })),
          summary(sub), h('p'), h('a', { class: 'btn primary', style: 'width:100%', href: '#/checkout', text: 'பணம் செலுத்தும் பக்கம்' }))));
  }

  function checkout() {
    if (!Object.keys(S.cart).length) { location.hash = '#/cart'; return h('div'); }
    const F = {};
    const field = (id, label, attrs, area) => {
      F[id] = h(area ? 'textarea' : 'input', Object.assign({ id: 'f-' + id, required: true, rows: area ? 3 : null }, attrs));
      F[id + 'E'] = h('div', { class: 'err', id: 'e-' + id, role: 'alert' });
      F[id].setAttribute('aria-describedby', 'e-' + id);
      return h('div', { class: 'field' }, h('label', { for: 'f-' + id, text: label }), F[id], F[id + 'E']);
    };
    const check = [
      ['name', (v) => v.length >= 2, 'பெயரை உள்ளிடுக'],
      ['phone', (v) => /^[6-9]\d{9}$/.test(v), '10 இலக்க மொபைல் எண்ணை உள்ளிடுக'],
      ['addr', (v) => v.length >= 8, 'முழு முகவரியை உள்ளிடுக'],
      ['pin', (v) => /^\d{6}$/.test(v), '6 இலக்க அஞ்சல் குறியீடு'],
    ];
    const sub = subtotal();
    const form = h('form', { novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      let first = null;
      for (const [k, ok, msg] of check) {
        const bad = !ok(F[k].value.trim());
        F[k + 'E'].textContent = bad ? msg : '';
        F[k].setAttribute('aria-invalid', String(bad));
        if (bad && !first) first = F[k];
      }
      if (first) { first.focus(); return; }
      const order = { no: 'PK' + Date.now().toString(36).toUpperCase(), at: new Date().toISOString(),
        items: Object.entries(S.cart).map(([id, q]) => ({ id: Number(id), q, price: sale(byId.get(Number(id))) })),
        total: sub + shipping(sub), name: F.name.value.trim(), phone: F.phone.value.trim(), addr: F.addr.value.trim(), pin: F.pin.value.trim() };
      S.orders.push(order); S.cart = {}; save(); chrome(); location.hash = '#/done/' + order.no;
    } },
      field('name', 'பெயர்', { type: 'text', autocomplete: 'name' }),
      field('phone', 'மொபைல் எண்', { type: 'tel', inputmode: 'numeric', autocomplete: 'tel', maxlength: '10' }),
      field('addr', 'முகவரி', { autocomplete: 'street-address' }, true),
      field('pin', 'அஞ்சல் குறியீடு', { type: 'text', inputmode: 'numeric', autocomplete: 'postal-code', maxlength: '6' }),
      h('p', { class: 'note', text: 'இது மாதிரி தளம்: உண்மையான பணம் செலுத்துதல் இல்லை. ஆர்டர் உங்கள் browser-இல் மட்டுமே சேமிக்கப்படும்.' }),
      h('button', { class: 'btn primary', type: 'submit', text: 'ஆர்டரை உறுதி செய்' }));
    return h('div', null, h('h1', { text: 'முகவரி & உறுதிப்படுத்தல்' }), h('div', { class: 'two' }, h('div', { class: 'panel' }, form), h('div', { class: 'panel' }, h('h2', { text: 'ஆர்டர் சுருக்கம்' }), h('p'), summary(sub))));
  }

  function donePage(no) {
    const o = S.orders.find((x) => x.no === no);
    if (!o) return notFound();
    return h('div', { class: 'empty' }, h('h1', { text: 'நன்றி!' }), h('p', null, 'உங்கள் ஆர்டர் எண்: ', h('b', { text: o.no })), h('p', { text: 'மொத்தத் தொகை: ' + inr(o.total) }),
      h('p', { class: 'note', text: 'மாதிரி தளம் என்பதால் உண்மையான ஆர்டர் அனுப்பப்படவில்லை.' }), h('a', { class: 'btn primary', href: '#/', text: 'மேலும் வாங்க' }));
  }

  function ordersPage() {
    return h('div', null, h('h1', { text: 'என் ஆர்டர்கள்' }), S.orders.length
      ? h('div', { class: 'sum' }, S.orders.slice().reverse().map((o) => h('div', { class: 'panel', style: 'display:block' },
        h('b', { text: o.no }), ' · ' + new Date(o.at).toLocaleDateString('ta-IN') + ' · ' + inr(o.total),
        h('ul', null, o.items.map((i) => h('li', { text: byId.get(i.id).t + ' × ' + i.q }))))))
      : h('div', { class: 'empty', text: 'ஆர்டர்கள் எதுவும் இல்லை.' }));
  }

  const PAGES = {
    delivery: ['அனுப்புதல்', 'ரூ.1,000-க்கு மேல் ஆர்டருக்கு அனுப்பும் கட்டணம் இல்லை; அதற்குக் கீழ் ₹60. (மாதிரி விதி — உங்கள் உண்மையான கடைக்கு ஏற்ப மாற்றவும்.)'],
    returns: ['திருப்பி அனுப்புதல்', 'சேதமடைந்த நூல்களை 7 நாட்களுக்குள் மாற்றித் தருவோம். (மாதிரி விதி — உண்மையான கொள்கையை நீங்களே எழுத வேண்டும்.)'],
    privacy: ['தனியுரிமை', 'இந்த மாதிரி தளம் எந்தத் தரவையும் சர்வருக்கு அனுப்புவதில்லை; அனைத்தும் உங்கள் browser-இல் மட்டுமே சேமிக்கப்படும். உண்மையான கடையாக்கும்போது சட்டப்படியான தனியுரிமைக் கொள்கையை எழுத வேண்டும்.'],
  };
  const notFound = () => h('div', { class: 'empty' }, h('h1', { text: 'பக்கம் கிடைக்கவில்லை' }), h('a', { class: 'btn', href: '#/', text: 'முகப்புக்குச் செல்' }));

  function route() {
    const [, a, b] = (location.hash || '#/').split('/');
    const arg = b ? decodeURIComponent(b) : '';
    switch (a) {
      case '': case undefined: return [home(), 'புத்தகக் கூடு – தமிழ் புத்தகக் கடை'];
      case 'cat':
        if (arg === 'offers') return [listing('சலுகைகள்', BOOKS.filter((x) => x.d > 0 && canBuy(x))), 'சலுகைகள்'];
        if (arg === 'new') return [listing('2026 புதிய வரவுகள்', BOOKS.filter((x) => x.y === 2026)), 'புதிய வரவுகள்'];
        if (CATS.some((c) => c.id === arg)) return [listing(catName(arg), BOOKS.filter((x) => x.c === arg)), catName(arg)];
        return [notFound(), 'இல்லை'];
      case 'book': { const bk = byId.get(Number(arg)); return [bookPage(Number(arg)), bk ? bk.t : 'இல்லை']; }
      case 'search': return [search(arg), 'தேடல்'];
      case 'wish': return [wishPage(), 'விருப்பப்பட்டியல்'];
      case 'cart': return [cartPage(), 'கூடை'];
      case 'checkout': return [checkout(), 'ஆர்டர்'];
      case 'done': return [donePage(arg), 'நன்றி'];
      case 'orders': return [ordersPage(), 'என் ஆர்டர்கள்'];
      case 'page': return PAGES[arg] ? [h('div', null, h('h1', { text: PAGES[arg][0] }), h('p', { text: PAGES[arg][1] })), PAGES[arg][0]] : [notFound(), 'இல்லை'];
      default: return [notFound(), 'இல்லை'];
    }
  }

  let lastHash = null;
  function render() {
    chrome();
    const [view, title] = route();
    const main = document.getElementById('main');
    main.textContent = ''; main.append(view);
    document.title = title + ' | புத்தகக் கூடு';
    if (lastHash !== location.hash) { window.scrollTo(0, 0); lastHash = location.hash; }
  }
  window.addEventListener('hashchange', render);
  render();
})();
