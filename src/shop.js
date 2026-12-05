// Step 5: coins, shop and equipment. Play coins only (no real money). Saved in localStorage (cj_shop).
import { portraitHTML } from './portrait.js';
import { BOOST } from './aim.js';

export const ITEMS = {
  boots: [
    { id: 'b_light', name: 'حذاء البرق', note: 'قوة أكبر للتسديدة', icon: '⚡', price: 60 },
    { id: 'b_falcon', name: 'حذاء الصقر', note: 'دقة أكثر، الكرة أثبت', icon: '🎯', price: 60 },
    { id: 'b_storm', name: 'حذاء الإعصار', note: 'لفّة أقوى للكرة', icon: '🌪️', price: 60 },
  ],
  shirts: [
    { id: 's_sun', name: 'نجوم الشمس', note: 'القميص الأصلي', color: '#ffc21a', trim: '#ff7a1a', price: 0 },
    { id: 's_blue', name: 'الأزرق', note: 'قميص أزرق', color: '#2f8de0', trim: '#ffffff', price: 30 },
    { id: 's_green', name: 'الأخضر', note: 'قميص أخضر', color: '#3cc15a', trim: '#ffffff', price: 30 },
    { id: 's_purple', name: 'البنفسجي', note: 'قميص بنفسجي', color: '#9b5de5', trim: '#ffd23f', price: 30 },
    { id: 's_white', name: 'الأبيض', note: 'قميص أبيض', color: '#f4f4f4', trim: '#23324a', price: 30 },
    { id: 's_pink', name: 'الوردي', note: 'قميص وردي', color: '#ff7eb6', trim: '#ffffff', price: 30 },
  ],
  balls: [
    { id: 'k_classic', name: 'الكرة العادية', note: 'الكرة الأصلية', color: '#ffffff', price: 0 },
    { id: 'k_gold', name: 'الكرة الذهبية', note: 'ذيل ذهبي', color: '#ffd23f', price: 50 },
    { id: 'k_fire', name: 'الكرة المشتعلة', note: 'ذيل نار', color: '#ff6a2a', price: 80 },
    { id: 'k_glow', name: 'الكرة المضيئة', note: 'ذيل مضيء', color: '#7dffb0', price: 80 },
    { id: 'k_ice', name: 'الكرة الثلجية', note: 'ذيل ثلج', color: '#8be9ff', price: 60 },
  ],
};
const ALL = [...ITEMS.boots, ...ITEMS.shirts, ...ITEMS.balls];
const KEY = 'cj_shop';
const def = () => ({ v: 1, coins: 0, owned: ['s_sun', 'k_classic'], eq: { boots: null, shirts: 's_sun', balls: 'k_classic' } });
let sv = def();
try { sv = Object.assign(def(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { sv = def(); }
const persist = () => localStorage.setItem(KEY, JSON.stringify(sv));
const AR = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

// what the equipped boots really change in the shot (values read by aim.js and step2.js)
export const STATS = { power: 50, accuracy: 50, curve: 50 };
export function applyBoost() {
  const b = sv.eq.boots;
  BOOST.pow = b === 'b_light' ? 0.12 : 0;
  BOOST.forgive = b === 'b_falcon' ? 1.4 : 0;
  BOOST.ring = b === 'b_falcon' ? 0.3 : 0;
  BOOST.curve = b === 'b_storm' ? 1.4 : 1;
  STATS.power = b === 'b_light' ? 75 : 50; STATS.accuracy = b === 'b_falcon' ? 80 : 50; STATS.curve = b === 'b_storm' ? 78 : 50;
}
export const TITLES = [[0, 'مبتدئ'], [5, 'نجم الحارة'], [12, 'هداف المدينة'], [20, 'نجم الوطن'], [30, 'أسطورة'], [45, 'بطل العالم']];
export const titleFor = (stars) => TITLES.filter(([n]) => stars >= n).pop()[1];
export const shop = {
  coins: () => sv.coins,
  add(n) { sv.coins += n; persist(); },
  owned: (id) => sv.owned.includes(id),
  equipped: (kind) => ALL.find((i) => i.id === sv.eq[kind]) || null,
  buy(id) { const it = ALL.find((i) => i.id === id); if (!it || sv.owned.includes(id) || sv.coins < it.price) return false; sv.coins -= it.price; sv.owned.push(id); persist(); return true; },
  equip(kind, id) { if (!sv.owned.includes(id)) return; sv.eq[kind] = sv.eq[kind] === id && kind === 'boots' ? null : id; persist(); applyBoost(); fire(); },
  listeners: [],
};
const fire = () => shop.listeners.forEach((f) => { try { f(); } catch (e) { /* ignore */ } });

const css = document.createElement('style');
css.textContent = `
#sh{position:fixed;inset:0;z-index:52;background:linear-gradient(#6fc7f5,#cdeeff);overflow-y:auto;direction:rtl;font-family:'Cairo',system-ui,sans-serif;color:#23324a;padding:max(10px,env(safe-area-inset-top)) 12px 30px;touch-action:pan-y}
#sh.hide{display:none}
#sh h1{margin:4px 0;text-align:center;font:400 clamp(26px,8vw,40px) 'Lalezar','Cairo',sans-serif;color:#ffd23f;-webkit-text-stroke:6px #10203a;paint-order:stroke fill}
.sh-top{display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:8px}
.sh-coin{font-weight:800;font-size:clamp(18px,5vw,24px);background:#fff;border:3px solid #23324a;border-radius:999px;padding:2px 14px;box-shadow:0 3px 0 #23324a}
.sh-tabs{display:flex;gap:6px;justify-content:center;margin:6px 0 10px}
.sh-tabs button,.sh-back,.sh-item button{font:800 clamp(14px,4vw,18px) 'Cairo',sans-serif;color:#23324a;border:3px solid #23324a;border-radius:14px;background:#fff;padding:4px 14px;box-shadow:0 3px 0 #23324a;touch-action:manipulation}
.sh-tabs button.on{background:#ffd23f}
.sh-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;max-width:520px;margin:0 auto}
.sh-item{background:#fff;border:3px solid #23324a;border-radius:18px;padding:8px;text-align:center;box-shadow:0 4px 0 #23324a}
.sh-item.eq{background:#fff6c9}
.sh-ic{height:54px;display:flex;align-items:center;justify-content:center;font-size:40px}
.sh-sw{width:50px;height:50px;border-radius:50%;border:3px solid #23324a;display:flex;align-items:center;justify-content:center;font:800 18px 'Cairo',sans-serif}
.sh-item b{display:block;font-size:clamp(15px,4.2vw,19px)}
.sh-item small{display:block;font-weight:700;color:#5b6b82;margin-bottom:4px;min-height:1.2em}
.sh-item button.buy{background:#ffd23f}
.sh-item button.off{background:#dfe6ee;color:#8a97a8}
.cn{display:inline-block;width:.95em;height:.95em;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff3a0,#ffc21a 60%,#d98c00);border:2px solid #23324a;vertical-align:-.12em;margin:0 2px}
.sh-back{display:block;margin:14px auto 0;background:#ffd23f}
`;
document.head.appendChild(css);

const root = document.createElement('div'); root.id = 'sh'; root.className = 'hide'; document.body.appendChild(root);
['pointerdown', 'pointerup', 'touchstart', 'mousedown'].forEach((t) => root.addEventListener(t, (e) => e.stopPropagation()));
let tab = 'boots', onClose = null;
const TABS = [['boots', 'الأحذية'], ['shirts', 'القمصان'], ['balls', 'الكرات']];
function icon(kind, it) {
  if (kind === 'boots') return `<div class="sh-ic">${it.icon}</div>`;
  if (kind === 'shirts') return `<div class="sh-ic"><div class="sh-sw" style="background:${it.color};color:${it.trim}">١٠</div></div>`;
  return `<div class="sh-ic"><div class="sh-sw" style="background:radial-gradient(circle at 35% 30%,#fff,${it.color} 60%,#23324a)"></div></div>`;
}
function render() {
  let h = `<h1>المتجر</h1><div class="sh-top">${portraitHTML(54)}<span class="sh-coin"><i class="cn"></i> ${AR(sv.coins)}</span></div><div class="sh-tabs">${TABS.map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div><div class="sh-grid">`;
  for (const it of ITEMS[tab]) {
    const own = shop.owned(it.id), eq = sv.eq[tab] === it.id;
    let btn;
    if (!own) btn = sv.coins >= it.price ? `<button class="buy" data-buy="${it.id}">اشترِ <i class="cn"></i> ${AR(it.price)}</button>` : `<button class="off" disabled><i class="cn"></i> ${AR(it.price)} (ينقصك ${AR(it.price - sv.coins)})</button>`;
    else btn = eq ? `<button data-eq="${it.id}">✓ لابسه${tab === 'boots' ? ' (اضغط للخلع)' : ''}</button>` : `<button data-eq="${it.id}">البسه</button>`;
    h += `<div class="sh-item${eq ? ' eq' : ''}">${icon(tab, it)}<b>${it.name}</b><small>${it.note}</small>${btn}</div>`;
  }
  h += `</div><button class="sh-back" id="sh-back">رجوع للخريطة</button>`;
  root.innerHTML = h;
  root.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.t; render(); }));
  root.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => { if (shop.buy(b.dataset.buy)) shop.equip(tab, b.dataset.buy); render(); }));
  root.querySelectorAll('[data-eq]').forEach((b) => b.addEventListener('click', () => { shop.equip(tab, b.dataset.eq); render(); }));
  root.querySelector('#sh-back').addEventListener('click', () => { root.classList.add('hide'); if (onClose) onClose(); });
}
export function openSkills(cb, stars) {
  applyBoost();
  const boots = shop.equipped('boots');
  const bar = (n, v, c) => `<div style="margin:8px 0"><div style="display:flex;justify-content:space-between;font-weight:800"><span>${n}</span><span>${AR(v)}٪</span></div><div style="height:20px;border:3px solid #23324a;border-radius:12px;background:#e6edf5;overflow:hidden"><div style="width:${v}%;height:100%;background:${c}"></div></div></div>`;
  const nxt = TITLES.find(([n]) => n > stars);
  root.innerHTML = `<h1>مهارات كابتن جواد</h1><div style="max-width:520px;margin:0 auto;background:#fff;border:3px solid #23324a;border-radius:20px;padding:12px 16px;box-shadow:0 4px 0 #23324a">
  <div style="display:flex;align-items:center;gap:12px">${portraitHTML(84)}<div><b style="font:400 clamp(22px,6.5vw,30px) 'Lalezar','Cairo',sans-serif">كابتن جواد</b><div style="font-weight:800;color:#e07b00">اللقب: ${titleFor(stars)}</div><div style="font-weight:700;font-size:.9em">النجوم: ${AR(stars)}${nxt ? ` · اللقب الجاي عند ${AR(nxt[0])} نجمة` : ''}</div></div></div>
  ${bar('القوة', STATS.power, '#ff7a1a')}${bar('الدقة', STATS.accuracy, '#3cc15a')}${bar('اللفّة', STATS.curve, '#9b5de5')}
  <div style="font-weight:700;margin-top:6px">${boots ? 'لابس: ' + boots.name + ' (' + boots.note + ')' : 'ما لابس حذاء مميز. اشترِ حذاء من المتجر لتقوّي مهارة.'}</div></div><button class="sh-back" id="sh-back">رجوع للخريطة</button>`;
  root.querySelector('#sh-back').addEventListener('click', () => { root.classList.add('hide'); if (cb) cb(); });
  root.classList.remove('hide'); root.scrollTop = 0;
}
applyBoost();
export function openPage(html, cb) {
  root.innerHTML = html + `<button class="sh-back" id="sh-back">رجوع للخريطة</button>`;
  root.querySelector('#sh-back').addEventListener('click', () => { root.classList.add('hide'); if (cb) cb(); });
  root.classList.remove('hide'); root.scrollTop = 0;
}
export function openShop(cb) { onClose = cb; render(); root.classList.remove('hide'); root.scrollTop = 0; }
