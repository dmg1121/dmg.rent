// dmg.rent: catalogue, product pages and the cart, all from data/items.json, in 8 languages (i18n.js).
// seo.py writes one static page per product, category and language (crawlable); this script fills the live parts:
// prices, busy days, cart, calendar. The cart is not a booking: it opens WhatsApp or e-mail with the gear and dates.
const page = document.body.dataset.page;
const main = document.getElementById('main');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const eur = n => `${n} €`;

// ---- language: the page's <html lang> (static pages), else ?lang=, else the last choice, else the browser, else ro
const LOCALE = { ro: 'ro', en: 'en-GB', de: 'de', fr: 'fr', it: 'it', hu: 'hu', ru: 'ru', zh: 'zh-CN' };
const SEG = { ro: 'inchiriere', en: 'rent', de: 'mieten', fr: 'location', it: 'noleggio', hu: 'berles', ru: 'arenda', zh: 'zuling' }; // same as seo.py
const remember = v => { try { return v ? localStorage.setItem('lang', v) : localStorage.getItem('lang'); } catch { return null; } };
const L = [document.documentElement.dataset.lang, new URLSearchParams(location.search).get('lang'), remember(), (navigator.language || '').slice(0, 2)].find(l => l && LANGS[l]) || 'ro';
document.documentElement.lang = L;
const t = (k, v = {}) => {
  let s = I18N[L][k] ?? I18N.ro[k];
  if (typeof s === 'object') s = s[new Intl.PluralRules(LOCALE[L]).select(v.n)] || s.other;
  return String(s).replace(/\{(\w+)\}/g, (_, x) => v[x]);
};
const PH = Object.keys(PHRASES).sort((a, b) => b.length - a.length);
const tr = s => L === 'ro' ? s : PH.reduce((r, p) => PHRASES[p][L] ? r.split(p).join(PHRASES[p][L]) : r, String(s ?? ''));
console.assert(I18N.en && (L !== 'en' || tr('Trepied Tilta CT12 cu cap fluid') === 'Tripod Tilta CT12 with fluid head'));

// ---- URLs, same rules as seo.py
const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const home = (l = L) => l === 'ro' ? '/' : `/${l}/`;
const itemURL = (it, l = L) => `${home(l)}${SEG[l]}/${it.slug || slug(it.name)}/`;  // it.slug keeps a renamed product's URL (same in seo.py)
const catURL = (c, l = L) => `${home(l)}${SEG[l]}/${c}/`;
console.assert(slug('Kit Atomos Sumo 19"') === 'kit-atomos-sumo-19' && slug('Încărcător dual') === 'incarcator-dual');

const ICON = {
  kituri: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="6" y="14" width="36" height="24" rx="4"/><path d="M17 14l3-5h8l3 5"/><circle cx="24" cy="26" r="7"/></svg>',
  lentile: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="10"/><circle cx="24" cy="24" r="4"/></svg>',
  filtre: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="10" y="8" width="28" height="32" rx="3"/><path d="M10 22h28"/></svg>',
  _: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="8" y="12" width="32" height="26" rx="3"/><path d="M18 12V8h12v4"/></svg>',
};

// ---- cart: ids and quantities kept in this browser only
const store = (k, v, d) => { try { return v === undefined ? JSON.parse(localStorage.getItem(k) || d) : localStorage.setItem(k, JSON.stringify(v)); } catch { return JSON.parse(d); } };
let cart = store('cerere', undefined, '[]').filter((v, i, a) => typeof v === 'string' && a.indexOf(v) === i);
const Q = store('cerere-q', undefined, '{}'); // how many of each, only for items with qty > 1 in items.json
let DATA, BY = {}, BUSY = { busy: {} };
const chosen = () => cart.filter(id => BY[id]).map(id => ({ ...BY[id], n: Math.min(Q[id] || 1, BY[id].qty || 1) }));
// David, 4 Dec 2026: both Arles sets together cost 225 €/day instead of 2 x 150
const COMBO = { ids: ['dzo-arles-vv-a', 'dzo-arles-vv-b'], p: 225 };
const comboOff = ids => COMBO.ids.every(i => ids.includes(i) && BY[i]) ? COMBO.ids.reduce((s, i) => s + BY[i].price, 0) - COMBO.p : 0;
const total = items => items.reduce((s, i) => s + i.price * (i.n || 1), 0) - comboOff(items.map(i => i.id));
const fmt = d => d ? new Date(d + 'T12:00').toLocaleDateString(LOCALE[L], { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const busyOf = id => BUSY.busy[id] || [];
const clash = (id, from, to) => busyOf(id).some(([a, b]) => a <= to && b >= from); // inclusive ISO dates
const today = () => new Date().toLocaleDateString('sv'); // local YYYY-MM-DD
const spans = id => busyOf(id).map(([a, b]) => a === b ? fmt(a) : `${fmt(a)} - ${fmt(b)}`).join(', ');

const photo = (it, big) => `<div class="ph${big ? ' big' : ''}">${clash(it.id, today(), today()) ? `<em class="busy">${t('busy_today')}</em>` : ''}${it.img
  ? `<img src="/${esc(it.img)}" alt="${esc(tr(it.name))}"${big ? '' : ' loading="lazy"'}>`
  : `${ICON[it.cat] || ICON._}<span>${t('no_photo')}</span>`}</div>`;
// extra photos (items.json `imgs`): thumbnails under the big photo; a click swaps the big one
const thumbs = it => it.img && it.imgs?.length ? `<div class="thumbs">${[it.img, ...it.imgs].map((src, k) => `<button type="button" aria-pressed="${!k}" aria-label="${t('photo')} ${k + 1}" onclick="const g=this.closest('.gal');g.querySelector('.ph img').src='/${esc(src)}';g.querySelectorAll('.thumbs button').forEach(b=>b.setAttribute('aria-pressed',b===this))"><img src="/${esc(src)}" alt="" loading="lazy"></button>`).join('')}</div>` : '';
// lens mounts named in the specs ("Sony E mount", "DX / PL / E mount"), for the mount filter
const mounts = it => [...new Set(((it.specs || []).find(x => /mount/i.test(x)) || '').match(/\b(E|PL|DX|EF|RF|LPL)\b/g) || [])];
console.assert(mounts({ specs: ['8K', 'DX / PL / E mount'] }).join() === 'DX,PL,E' && mounts({ specs: ['Sony E mount'] }).join() === 'E');
const lensN = it => it.contents?.find(g => g.title === 'Lentile')?.list.length;
const sub = it => esc([...(it.specs || []).map(tr), lensN(it) ? t('lenses', { n: lensN(it) }) : ''].filter(Boolean).join(' · '));
const addBtn = (it, cls = '') => `<button class="add ${cls}" type="button" data-add="${esc(it.id)}" aria-pressed="${cart.includes(it.id)}">${t(cart.includes(it.id) ? 'in_cart' : 'add')}</button>`;
// David, 4 Dec 2026: day 2 costs 10% less, day 3 20% less; a week costs 3 full days and caps any shorter rental (from 4 days)
const RATE = [1, 0.9, 0.8, 0.7, 0.7, 0.7, 0.7];
const WEEK_DAYS = 3;  // same as seo.py
const PCT = '<svg class="pct" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 12l9-9h7a2 2 0 0 1 2 2v7l-9 9z"/><circle cx="16.5" cy="7.5" r="1.2"/><path d="M8.5 15.5l6-6"/></svg>';  // same as seo.py
const billed = n => Math.round((Math.floor(n / 7) * WEEK_DAYS + Math.min(RATE.slice(0, n % 7).reduce((a, b) => a + b, 0), WEEK_DAYS)) * 10) / 10;  // in day-prices
console.assert([1, 2, 3, 4, 5, 6, 7, 8, 14].map(billed).join() === '1,1.9,2.7,3,3,3,3,4,6');
const price = it => `<p class="price"><b>${eur(it.price)}</b> ${t('per_day')}${it.qty > 1 ? ` / ${tr('buc.')}` : ''}<span class="wk">${eur(Math.round(it.price * WEEK_DAYS))} ${t('per_week')}</span><small>${t('no_vat')}</small></p>`;

const MAIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>';
const CALI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
function header() {
  const alt = l => document.querySelector(`link[rel=alternate][hreflang="${l}"]`)?.getAttribute('href') || `${home(l)}`;
  document.body.insertAdjacentHTML('afterbegin', `<header>
  <a class="logo" href="${home()}">dmg<b>.rent</b></a>
  <div class="hr"><label class="lang"><span class="vh">${t('lang')}</span><select id="lang">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === L ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
  <button class="cartbtn" type="button" data-open>${t('cart')} <span class="n" id="n">0</span></button></div>
</header>`);
  document.getElementById('lang').onchange = e => { remember(e.target.value); location.href = alt(e.target.value); };
  document.body.insertAdjacentHTML('beforeend', `<footer><p>${t('footer')} ${t('disc')}</p><p>© ${new Date().getFullYear()} DMG FILM · <a href="https://davidmogan.com">davidmogan.com</a></p></footer>
<div class="bar" id="bar" hidden><span id="barsum"></span><button type="button" data-open>${t('view_cart')}</button></div>
<dialog id="dlg" aria-labelledby="dlgt"><form method="dialog" class="dlg" id="form"></form></dialog>`);
  main.insertAdjacentHTML('beforebegin', `<div class="qtop"><a href="#" data-quote>${MAIL}<b>${t('quote')}</b></a></div>`);
}

function card(it) {
  return `<article class="card">
  <a href="${itemURL(it)}" class="cl">${photo(it)}<h3>${esc(tr(it.name))}</h3></a>
  <p class="sub">${sub(it) || '&nbsp;'}</p>
  <div class="row">${price(it)}${addBtn(it, 'sm')}</div>
</article>`;
}

function catalogue() {
  const counts = c => DATA.items.filter(i => i.cat === c).length;
  let cat = document.body.dataset.cat || new URLSearchParams(location.search).get('cat') || '';
  const c0 = DATA.categories.find(c => c.id === cat);
  main.innerHTML = `<section class="hero"><h1>${c0 || document.body.dataset.q ? esc(document.querySelector('h1')?.textContent || tr(c0?.name || '')) : t('hero_h')}</h1>
  <p>${esc(document.querySelector('.hero p')?.textContent || t('hero_p'))}</p></section>
  <div class="tools">
    <label class="search"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="9" r="6"/><path d="M14 14l4 4"/></svg>
    <input id="q" type="search" placeholder="${esc(t('search_ph'))}" aria-label="${esc(t('search'))}"></label>
    <div class="chips" role="group" aria-label="${esc(t('cats'))}"><button type="button" data-cat="" aria-pressed="true">${t('all')} <span>${DATA.items.length}</span></button>${DATA.categories.map(c => `<button type="button" data-cat="${esc(c.id)}" aria-pressed="false">${esc(tr(c.name))} <span>${counts(c.id)}</span></button>`).join('')}</div>
  </div>
  <div class="filters">
    <label><span class="vh">${t('sort')}</span><select id="sort"><option value="down">${t('sort_down')}</option><option value="up">${t('sort_up')}</option><option value="az">${t('sort_az')}</option></select></label>
    <label><span class="vh">${t('mount')}</span><select id="mount"><option value="">${t('mount_all')}</option>${[...new Set(DATA.items.flatMap(mounts))].sort().map(m => `<option>${m}</option>`).join('')}</select></label>
    <button type="button" class="chk" id="per" data-period>${CALI}<span id="perl"></span></button>
  </div>
  <div id="list" aria-live="polite"></div>`;
  const q = document.getElementById('q'), so = document.getElementById('sort'), mo = document.getElementById('mount');
  if (document.body.dataset.q) q.value = document.body.dataset.q;
  const draw = () => {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    const hay = it => [it.name, tr(it.name), ...(it.specs || []), ...(it.contents || []).flatMap(g => g.list)].join(' ').toLowerCase();
    const order = { up: (a, b) => a.price - b.price, down: (a, b) => b.price - a.price, az: (a, b) => tr(a.name).localeCompare(tr(b.name), LOCALE[L]) }[so.value || 'down'];  // David: listing always starts with the most expensive
    const shown = DATA.items.filter(it => (!cat || it.cat === cat) && words.every(w => hay(it).includes(w))
      && (!mo.value || mounts(it).includes(mo.value)) && (!S.from || !clash(it.id, S.from, S.to || S.from)));
    document.getElementById('perl').textContent = S.from ? `${t('free_in')} ${fmt(S.from)}${S.to && S.to !== S.from ? ' - ' + fmt(S.to) : ''}` : t('when');
    document.getElementById('per').setAttribute('aria-pressed', !!S.from);
    shown.sort(order);
    document.querySelectorAll('[data-cat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === cat));
    document.getElementById('list').innerHTML = DATA.categories.map(c => {
      const its = shown.filter(i => i.cat === c.id);
      return its.length ? `<section class="cat"><h2><a href="${catURL(c.id)}">${esc(tr(c.name))}</a></h2><div class="grid">${its.map(card).join('')}</div></section>` : '';
    }).join('') || `<p class="empty">${t('none')}</p>`;
    document.querySelectorAll('#list img').forEach((im, k) => { if (k < 4) { im.loading = 'eager'; if (!k) im.fetchPriority = 'high'; } }); // first row is above the fold: no lazy load (LCP)
    document.getElementById('list').insertAdjacentHTML('beforeend', `<p class="more">${t('extra_cat')} <button type="button" data-open>${t('view_cart')}</button></p>`);
  };
  q.oninput = so.onchange = mo.onchange = draw;
  redraw = draw;
  main.onclick = e => { const b = e.target.closest('[data-cat]'); if (b) { cat = b.dataset.cat; draw(); } };
  draw();
}

function detail() {
  const it = BY[document.body.dataset.id || new URLSearchParams(location.search).get('id')];
  if (!it) { main.innerHTML = `<p class="empty">${t('missing')} <a href="${home()}">${t('back')}</a></p>`; return; }
  const catName = DATA.categories.find(c => c.id === it.cat)?.name || '';
  const rel = [...main.querySelectorAll('section.rel:not(.recgrid)')].map(s => s.outerHTML).join('');
  const grid = main.querySelector('section.recgrid')?.outerHTML || '';  // shop-style cards under the product  // static related links from seo.py (internal links for Google)
  main.innerHTML = `<nav class="crumb"><a href="${home()}">${t('catalog')}</a> / <a href="${catURL(it.cat)}">${esc(tr(catName))}</a></nav>
  <div class="detail">
    <div class="gal">${photo(it, true)}${thumbs(it)}</div>
    <div class="info">
      <h1>${esc(document.querySelector('h1')?.textContent || tr(it.name))}</h1>
      ${it.specs?.length ? `<ul class="tags">${it.specs.map(s => `<li>${esc(tr(s))}</li>`).join('')}</ul>` : ''}
      ${it.desc ? `<p class="desc">${esc(it.desc)}</p>` : ''}
      <p class="avail">${busyOf(it.id).length ? t('busy', { s: spans(it.id) }) : t('free')}<small>${t('updated', { d: fmt(BUSY.updated) })}</small></p>
      <div class="buy">${price(it)}${addBtn(it)}</div>
      <p class="disc">${PCT}<span>${t('disc')} <button type="button" class="lnk" data-week="${esc(it.id)}">${t('add_week')}</button></span></p>
      ${COMBO.ids.includes(it.id) ? `<p class="disc">${PCT}<span><b>${t('combo', { p: eur(COMBO.p), o: eur(COMBO.ids.reduce((s, i) => s + BY[i].price, 0)) })}</b> <button type="button" class="lnk" data-addall="${COMBO.ids}">${t('add_all')}</button></span></p>` : ''}
      ${(it.contents || []).map(g => `<section class="box"><h2>${esc(tr(g.title))} <span>${g.list.length}</span></h2><ul>${g.list.map(l => `<li>${esc(tr(l))}</li>`).join('')}</ul></section>`).join('')}
      ${rel}
    </div>
  </div>${grid}`;
}

// ---- cart
// recommendations and bundles (static, from seo.py): hide gear that is booked on the chosen dates, or today if none are chosen
function recFree() {
  const from = S.from || today(), to = S.to || S.from || today();
  const free = id => BY[id] && !clash(id, from, to);
  document.querySelectorAll('.recgrid .rc [data-add]').forEach(b => { b.closest('li').hidden = !free(b.dataset.add); });
  const seen = new Set();  // tripod / cart: show only the first free one of each group
  document.querySelectorAll('.recgrid .rc[data-grp]').forEach(li => { if (!li.hidden) { li.hidden = seen.has(li.dataset.grp); seen.add(li.dataset.grp); } });
  document.querySelectorAll('section.rel:not(.recgrid)').forEach(s => {
    const all = s.querySelector('[data-addall]');
    s.querySelectorAll('li [data-add]').forEach(b => { b.closest('li').hidden = !all && !free(b.dataset.add); });
    s.hidden = all ? !all.dataset.addall.split(',').every(free) : s.querySelector('[data-add]') && ![...s.querySelectorAll('li')].some(li => !li.hidden);
  });
}

function sync() {
  store('cerere', cart); store('cerere-q', Q);
  const items = chosen();
  document.getElementById('n').textContent = items.length;
  document.getElementById('bar').hidden = !items.length;
  document.getElementById('barsum').innerHTML = `${t('products', { n: items.length })} · <b>${eur(total(items))}</b> ${t('per_day')}`;
  document.querySelectorAll('[data-add]').forEach(b => {
    const on = cart.includes(b.dataset.add);
    b.setAttribute('aria-pressed', on); b.textContent = b.classList.contains('plus') ? (on ? '✓' : '+') : t(on ? 'in_cart' : 'add');
  });
  store('svc', SV);
  document.querySelectorAll('[data-svc]').forEach(b => { const on = SV.includes(b.dataset.svc); b.setAttribute('aria-pressed', on); b.textContent = on ? '✓' : '+'; });
  document.querySelectorAll('[data-addall]').forEach(b => {
    const on = b.dataset.addall.split(',').every(i => cart.includes(i));
    b.setAttribute('aria-pressed', on); b.textContent = t(on ? 'all_in' : 'add_all');
  });
}

function message(items, from, to, note, svc = []) {
  const nd = days(from, to), b = billed(nd);
  return [t('msg_hello'), '',
    ...items.map(i => `- ${i.n > 1 ? `${i.n} x ` : ''}${i.name} (${eur(i.price)} ${t('per_day')}${i.n > 1 ? ` / ${t('pc')}` : ''})${i.stoc?.length ? ` [${i.stoc.join(', ')}]` : ''}`), '',
    `${t('pickup')}: ${fmt(from)}`, `${t('ret')}: ${fmt(to)}`,
    `${t('total_day')}: ${eur(total(items))}, ${t('no_vat')}${comboOff(items.map(i => i.id)) ? ` (${t('combo', { p: eur(COMBO.p), o: eur(COMBO.p + comboOff(items.map(i => i.id))) })})` : ''}`,
    `${t('days', { n: nd })}: ${t('est_total')} ${eur(Math.round(total(items) * b))}, ${t('no_vat')}${b < nd ? ` (${t('disc_amt', { x: eur(Math.round(total(items) * (nd - b))) })})` : ''}`,
    ...(svc.length ? ['', `${t('services')}:`, ...svc.map(x => `- ${x}`)] : []),
    ...(note ? ['', `${t('msg_note')}: ${note}`] : [])].join('\n');
}

// range calendar (after the reference shot): month grid, start/end in black circles, the days between on grey.
// Past days and days when something in the cart is busy cannot be picked; a range cannot cross a busy day.
const S = { from: '', to: '', m: null, wk: 0 };  // wk: 0 = pick days freely, 1-4 = a click picks that many whole weeks
const P0 = store('per', undefined, '{}');  // the chosen period is kept between pages (catalogue filter = cart dates)
if (P0.from >= today()) { S.from = P0.from; S.to = P0.to || ''; }
let redraw = () => {};  // the catalogue list, redrawn when the period changes
const plus = (d, k) => iso(new Date(new Date(d + 'T12:00').getTime() + k * 864e5));
const iso = d => d.toLocaleDateString('sv');
const days = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5) + 1;
const WEEK = Array.from({ length: 7 }, (_, k) => new Date(2024, 0, 1 + k).toLocaleDateString(LOCALE[L], { weekday: 'short' }).replace('.', '')); // 1 Jan 2024 was a Monday
console.assert(days('2026-12-30', '2027-01-01') === 3);
function calHTML(items, lean) {
  const m = S.m, y = m.getFullYear(), mo = m.getMonth(), td = today();
  const lead = (new Date(y, mo, 1).getDay() + 6) % 7, n = new Date(y, mo + 1, 0).getDate(); // Monday first
  const busy = d => items.some(i => clash(i.id, d, d));
  const cells = Array.from({ length: lead }, () => '<span></span>').concat(Array.from({ length: n }, (_, k) => {
    const d = iso(new Date(y, mo, k + 1)), off = d < td || busy(d);
    const cls = [d === S.from && 'st', d === (S.to || S.from) && S.from && 'en', S.to && d > S.from && d < S.to && 'in', busy(d) && d >= td && 'bz', d === td && 'td'].filter(Boolean).join(' ');
    return `<button type="button" data-d="${d}" class="${cls}"${off ? ' disabled' : ''} aria-label="${fmt(d)}${busy(d) ? ', ' + t('busy_w') : ''}"${d === S.from || d === S.to ? ' aria-pressed="true"' : ''}>${k + 1}</button>`;
  }));
  const month = m.toLocaleDateString(LOCALE[L], { month: 'long', year: 'numeric' });
  const now = new Date(), sum = total(items), nd = S.from ? days(S.from, S.to || S.from) : 0, b = billed(nd);
  return `<div class="ch"><h3>${t('period')}</h3>${S.from ? `<button type="button" data-clear>${t('clear')}</button>` : ''}</div>
  <div class="wkm" role="group" aria-label="${t('period')}">${[0, 1, 2, 3, 4].map(k => `<button type="button" data-wk="${k}" aria-pressed="${S.wk === k}">${k ? t('weeks', { n: k }) : t('mode_days')}</button>`).join('')}</div>
  ${S.wk ? `<p class="wkh">${t('wk_hint', { n: S.wk * 7 })}</p>` : ''}
  <div class="cm"><button type="button" data-mv="-1" aria-label="${t('prev')}"${y * 12 + mo <= now.getFullYear() * 12 + now.getMonth() ? ' disabled' : ''}>‹</button><b>${month[0].toUpperCase() + month.slice(1)}</b><button type="button" data-mv="1" aria-label="${t('next')}">›</button></div>
  <div class="cg">${WEEK.map(w => `<i>${w}</i>`).join('')}${cells.join('')}</div>
  <div class="se"><div><small>${t('pickup')}</small><span>${fmt(S.from) || t('choose')}</span></div><div><small>${t('ret')}</small><span>${fmt(S.to) || t('choose')}</span></div></div>
  ${lean ? '' : `<div class="tot"><span>${t('total_day')} <b>${eur(sum)}</b></span>${nd ? `<span class="est">${t('days', { n: nd })}${b < nd ? ` · ${t('disc_amt', { x: '-' + eur(Math.round(sum * (nd - b))) })}` : ''} · <b>${eur(Math.round(sum * b))}</b></span>` : ''}<small>${t('no_vat')}${nd ? ', ' + t('estimate') : ''}</small></div>
  ${comboOff(items.map(i => i.id)) ? `<p class="disc">${PCT}<span>${t('combo', { p: eur(COMBO.p), o: eur(COMBO.p + comboOff(items.map(i => i.id))) })}</span></p>` : ''}
  <p class="disc">${PCT}<span>${t('disc')}</span></p>`}`;
}

// notes: also where clients ask for gear that is not on the site (it goes into the WhatsApp/e-mail text)
// crew and transport (David, 4 Dec 2026): asked for in the request, € per day; focus & tech only with a Ronin 4D kit in the cart
let SV = store('svc', undefined, '[]');  // crew/transport the client picked ("+" buttons in the cart and on the assistant card)
const SVC = [{ id: 'op', p: '400-700' }, { id: 'ac1', p: 250 }, { id: 'ac2', p: 160 }, { id: 'ronin', p: 200, need: /^ronin-4d/ }, { id: 'dit', p: 300 }, { id: 'va', p: 160 }, { id: 'transp', p: 100, fuel: true }];
const svcPrice = v => `${eur(v.p)} ${t('per_day')}${v.fuel ? ` + ${t('fuel')}` : ''}`;
const svcLabel = v => `${t('svc_' + v.id)}: ${svcPrice(v)}`;
const svcShown = () => SVC.filter(v => !v.need || SV.includes(v.id) || cart.some(id => v.need.test(id)));
const svcHTML = () => `<section class="svc"><h3>${t('services')}</h3><ul>${svcShown().map(v => `<li><span>${esc(t('svc_' + v.id))}<small>${esc(svcPrice(v))}</small></span><button type="button" class="plus" data-svc="${v.id}" aria-pressed="${SV.includes(v.id)}" aria-label="${esc(t('svc_' + v.id))}">${SV.includes(v.id) ? '✓' : '+'}</button></li>`).join('')}</ul><small>${t('svc_hint')}</small></section>`;
const svcOf = () => svcShown().filter(v => SV.includes(v.id)).map(svcLabel);
const note = () => `<label class="note">${t('details')}<textarea name="note" rows="2" placeholder="${esc(t('details_ph'))}"></textarea><small>${t('extra')}</small></label>`;

// calendar clicks, shared by the cart and the catalogue's period filter; true when the click was the calendar's
const cal = lean => { document.getElementById('cal').innerHTML = calHTML(lean ? [] : chosen(), lean); store('per', { from: S.from, to: S.to }); recFree(); redraw(); };
function calClick(e, items, lean) {
  const err = document.getElementById('err');
  const mv = e.target.closest('[data-mv]')?.dataset.mv;
  if (mv) { S.m = new Date(S.m.getFullYear(), S.m.getMonth() + +mv, 1); cal(lean); return true; }
  if (e.target.closest('[data-clear]')) { S.from = S.to = ''; err.textContent = ''; cal(lean); return true; }
  const wk = e.target.closest('[data-wk]')?.dataset.wk;
  if (wk !== undefined) {
    S.wk = +wk; err.textContent = '';
    if (S.wk && S.from) { const end = plus(S.from, S.wk * 7 - 1); if (items.some(i => clash(i.id, S.from, end))) err.textContent = t('err_cross'); else S.to = end; }
    cal(lean); return true;
  }
  const d = e.target.closest('[data-d]')?.dataset.d;
  if (!d) return false;
  err.textContent = '';
  if (S.wk) {
    const end = plus(d, S.wk * 7 - 1);
    if (items.some(i => clash(i.id, d, end))) { err.textContent = t('err_cross'); return true; }
    S.from = d; S.to = end;
  } else if (!S.from || S.to || d < S.from) { S.from = d; S.to = ''; }
  else if (items.some(i => clash(i.id, S.from, d))) { S.from = d; err.textContent = t('err_cross'); }
  else S.to = d;
  cal(lean); return true;
}

// catalogue: "when do you need it?" opens the calendar; the list then shows only gear free in that period
function openPeriod() {
  if (!S.m) { const d = new Date(); S.m = new Date(d.getFullYear(), d.getMonth(), 1); }
  const f = document.getElementById('form'), dlg = document.getElementById('dlg');
  f.innerHTML = `<div class="dh"><h2 id="dlgt">${t('when')}</h2><button class="x" value="close" aria-label="${t('close')}">×</button></div>
  <div class="cal" id="cal">${calHTML([], true)}</div><p class="err" id="err" role="alert"></p>
  <div class="send"><button class="pri" value="close">${t('show_free')}</button></div>`;
  f.onchange = null;
  f.onclick = e => calClick(e, [], true);
  if (!dlg.open) dlg.showModal();
}

function openRequest() {
  const items = chosen();
  if (!S.m) { const d = new Date(); S.m = new Date(d.getFullYear(), d.getMonth(), 1); }
  const { email, whatsapp } = DATA.contact, wa = String(whatsapp || '').replace(/\D/g, '');
  const f = document.getElementById('form'), dlg = document.getElementById('dlg');
  f.innerHTML = `<div class="dh"><h2 id="dlgt">${t('cart')}</h2><button class="x" value="close" aria-label="${t('close')}">×</button></div>
  ${items.length ? `<ul class="lines">${items.map(i => `<li><span>${esc(tr(i.name))}${busyOf(i.id).length ? `<small>${t('busy_w')}: ${spans(i.id)}</small>` : ''}</span>${i.qty > 1 ? `<select data-q="${esc(i.id)}" aria-label="${t('qty')} ${esc(tr(i.name))}">${Array.from({ length: i.qty }, (_, k) => `<option${k + 1 === i.n ? ' selected' : ''}>${k + 1}</option>`).join('')}</select>` : ''}<b>${eur(i.price * i.n)}</b><button type="button" class="rm" data-rm="${esc(i.id)}" aria-label="${t('remove')} ${esc(tr(i.name))}">×</button></li>`).join('')}</ul>
  <div class="cal" id="cal">${calHTML(items)}</div>
  ${svcHTML()}
  ${note()}
  <p class="hint">${t('hint')}</p>
  <p class="err" id="err" role="alert"></p>
  <div class="send">${wa ? `<button type="button" class="pri" data-send="wa">${t('wa')}</button>` : `<button type="button" class="pri" disabled>${t('wa_missing')}</button>`}
  <button type="button" data-send="mail">${t('mail')}</button></div>`
    : `<p class="empty">${t('empty')}</p>${svcHTML()}${note()}`}
  <p class="quote"><a href="mailto:${esc(email)}" data-quote>${t('quote')}</a></p>`;
  f.onchange = e => {
    const id = e.target.dataset.q;
    if (!id) return;
    Q[id] = +e.target.value; sync();
    e.target.nextElementSibling.textContent = eur(BY[id].price * Q[id]);
    cal(false);
  };
  f.onclick = e => {
    const rm = e.target.closest('[data-rm]')?.dataset.rm;
    if (rm) { cart = cart.filter(i => i !== rm); sync(); return openRequest(); }
    const err = document.getElementById('err');
    if (calClick(e, chosen(), false)) return;
    const how = e.target.closest('[data-send]')?.dataset.send;
    if (!how) return;
    const from = S.from, to = S.to || S.from;
    if (!from) { err.textContent = t('err_pick'); return; }
    const taken = chosen().filter(i => clash(i.id, from, to));
    if (taken.length) { err.textContent = t('err_taken', { x: taken.map(i => tr(i.name)).join(', ') }); return; }
    err.textContent = '';
    const text = message(chosen(), from, to, f.note.value.trim(), svcOf());
    if (how === 'wa') open(`https://wa.me/${wa}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    else location.href = `mailto:${email}?subject=${encodeURIComponent(t('subject'))}&body=${encodeURIComponent(text)}`;
  };
  if (!dlg.open) dlg.showModal();
}

header();
document.addEventListener('click', e => {
  const add = e.target.closest('[data-add]')?.dataset.add;
  if (add) { cart = cart.includes(add) ? cart.filter(i => i !== add) : [...cart, add]; sync(); }
  const sv = e.target.closest('[data-svc]')?.dataset.svc;  // assistant card: toggles the crew option in the cart
  if (sv) { SV = SV.includes(sv) ? SV.filter(x => x !== sv) : [...SV, sv]; sync(); }
  const wk = e.target.closest('[data-week]')?.dataset.week;  // product page: add it and open the calendar in week mode
  if (wk) { if (!cart.includes(wk)) cart = [...cart, wk]; S.wk = Math.max(S.wk, 1); if (S.from) S.to = plus(S.from, S.wk * 7 - 1); sync(); openRequest(); }
  const all = e.target.closest('[data-addall]')?.dataset.addall;  // bundle: add whatever is missing
  if (all) { cart = [...cart, ...all.split(',').filter(i => BY[i] && !cart.includes(i))]; sync(); }
  if (e.target.closest('[data-open]')) openRequest();
  if (e.target.closest('[data-period]')) openPeriod();
  if (e.target.closest('[data-quote]')) {  // custom quotation (top of every page and in the cart): no dates needed
    e.preventDefault();
    const note = document.getElementById('form').note?.value.trim();
    const body = [t('quote_hello'), '', ...chosen().map(i => `- ${i.n > 1 ? `${i.n} x ` : ''}${i.name}`),
      ...(S.from ? ['', `${t('pickup')}: ${fmt(S.from)}`, `${t('ret')}: ${fmt(S.to || S.from)}`] : []),
      ...(svcOf().length ? ['', `${t('services')}:`, ...svcOf().map(x => `- ${x}`)] : []),
      ...(note ? ['', `${t('msg_note')}: ${note}`] : [])].join('\n');
    location.href = `mailto:${DATA.contact.email}?subject=${encodeURIComponent(t('quote_subject'))}&body=${encodeURIComponent(body)}`;
  }
});
document.getElementById('dlg').addEventListener('click', e => { if (e.target.id === 'dlg') e.target.close(); }); // click outside closes

Promise.all(['items', 'busy'].map(f => fetch(`/data/${f}.json`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null))).then(([d, b]) => {
  DATA = d; if (b?.busy) BUSY = b; d.items.forEach(i => { BY[i.id] = i; });
  (page === 'item' ? detail : catalogue)();
  sync(); recFree();
}).catch(() => { main.innerHTML = `<p class="empty">${t('load_fail')}</p>`; });
