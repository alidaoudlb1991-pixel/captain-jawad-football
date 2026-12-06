// Step 4: the level system. Data in levels.json. This file only talks to the game through a few hooks (see main.js).
import DATA from './levels.json';
import { portraitHTML } from './portrait.js';
import { shop, openShop, openSkills, openPage, titleFor } from './shop.js';

const KEY = 'cj_levels';
const load = () => { try { return Object.assign({ v: 1, stars: {}, cur: 1, stat: { goals: 0, curved: 0 } }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { v: 1, stars: {}, cur: 1, stat: { goals: 0, curved: 0 } }; } };
const sv = load();
const persist = () => localStorage.setItem(KEY, JSON.stringify(sv));
const total = () => Object.values(sv.stars).reduce((a, b) => a + b, 0);
// worlds 7 and 8 (attack mode) open only after the World Cup is won (level 30) plus their own star count
const worldOpen = (w) => total() >= DATA.worlds[w - 1].stars && (w < 7 || (sv.stars[30] || 0) >= 1);
const levelOpen = (l) => worldOpen(l.world) && (l.id === 1 || (sv.stars[l.id - 1] || 0) >= 1 || (sv.stars[l.id] || 0) >= 1);
const AR = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

const css = document.createElement('style');
css.textContent = `
#lv-map,#lv-end{position:fixed;inset:0;z-index:50;font-family:'Cairo',system-ui,sans-serif;direction:rtl;color:#23324a}
#lv-map{background:linear-gradient(#6fc7f5,#cdeeff);overflow-y:auto;overflow-x:hidden;touch-action:pan-y;padding:max(10px,env(safe-area-inset-top)) 12px 90px}
#lv-map.hide,#lv-end.hide{display:none}
#lv-map h1{margin:6px 0 2px;text-align:center;font:400 clamp(26px,8vw,44px) 'Lalezar','Cairo',sans-serif;color:#fff;-webkit-text-stroke:2px #1d2b3a;text-shadow:0 3px 0 #1d2b3a}
#lv-tot{text-align:center;font-weight:800;margin-bottom:8px}
.lv-w{position:relative;border:3px solid #23324a;border-radius:22px;margin:0 auto 14px;max-width:520px;padding:8px 8px 4px;box-shadow:0 5px 0 #23324a}
.lv-w h2{margin:0 0 2px;font:400 clamp(20px,5.6vw,28px) 'Lalezar','Cairo',sans-serif;color:#fff;-webkit-text-stroke:1.5px #1d2b3a;text-shadow:0 2px 0 #1d2b3a}
.lv-w svg{display:block;width:100%;height:auto}
.lv-w.locked{filter:grayscale(.85) brightness(.85)}
.lv-lock{position:absolute;inset:34px 0 0;display:flex;align-items:center;justify-content:center;font:800 clamp(16px,4.6vw,22px) 'Cairo',sans-serif;color:#fff;text-shadow:0 2px 0 #1d2b3a;background:rgba(20,30,50,.35);border-radius:0 0 18px 18px}
.lv-n{position:absolute;width:15%;aspect-ratio:1;transform:translate(-50%,-50%);border:3px solid #23324a;border-radius:50%;background:#fff;font:800 clamp(14px,4.2vw,22px) 'Cairo',sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;box-shadow:0 3px 0 #23324a;touch-action:manipulation}
.lv-n small{font-size:.55em;color:#e8a100;letter-spacing:-1px;min-height:.9em}
.lv-n.cur{background:#ffd23f;animation:lvb 1s infinite alternate}
.lv-n.off{background:#c9d3de;color:#7b8794}
@keyframes lvb{to{transform:translate(-50%,-58%)}}
.lv-hero{position:absolute;width:11%;aspect-ratio:1;transform:translate(-50%,-185%);background:#ff3b30;border:3px solid #23324a;border-radius:50%;color:#fff;font:800 clamp(12px,3.6vw,18px) 'Cairo',sans-serif;display:flex;align-items:center;justify-content:center;pointer-events:none;box-shadow:0 3px 0 #23324a}
.lv-btn{pointer-events:auto;border:3px solid #23324a;background:linear-gradient(#ffe270,#ffc82a);color:#23324a;border-radius:16px;padding:6px 16px;font:800 clamp(14px,4vw,20px) 'Cairo',sans-serif;box-shadow:0 4px 0 #23324a;touch-action:manipulation}
#lv-free{display:block;margin:0 auto}
#lv-bar{position:fixed;z-index:8;left:0;right:0;top:calc(max(8px,env(safe-area-inset-top)) + 112px);text-align:center;pointer-events:none;display:none;font-weight:800;font-size:clamp(14px,3.8vw,20px);line-height:1.35;color:#fff}
#lv-bar span{display:inline-block;max-width:92vw;background:rgba(16,32,58,.86);border:2px solid #ffd23f;border-radius:16px;padding:3px 14px}
#lv-bar b{color:#ffd23f}
#lv-bar i{font-style:normal;color:#8be9ff}
@media (min-aspect-ratio:1/1){#lv-bar{top:calc(max(8px,env(safe-area-inset-top)) + 46px)}}
#lv-menu{position:fixed;z-index:9;display:none;left:max(14px,env(safe-area-inset-left));bottom:calc(max(14px,env(safe-area-inset-bottom)) + 62px);white-space:nowrap}
@media (min-aspect-ratio:1/1){#lv-menu{bottom:calc(max(14px,env(safe-area-inset-bottom)) + 62px)}}
@media (max-aspect-ratio:1/1){body.lvl .hint{bottom:calc(max(14px,env(safe-area-inset-bottom)) + 122px) !important}}
#lv-end{background:rgba(16,32,58,.72);display:flex;align-items:center;justify-content:center}
#lv-end .box{background:#fff;border:4px solid #23324a;border-radius:26px;padding:16px 18px;width:min(86vw,380px);text-align:center;box-shadow:0 6px 0 #23324a}
#lv-end h3{margin:0;font:400 clamp(28px,8vw,40px) 'Lalezar','Cairo',sans-serif}
#lv-end .st{font-size:clamp(36px,11vw,54px);letter-spacing:4px;color:#ffb800;text-shadow:0 3px 0 #23324a}
#lv-end .st .st-s{display:inline-block;transition:transform .2s}
#lv-end .st .st-s.pop{animation:stpop .45s ease}
@keyframes stpop{0%{transform:scale(.2) rotate(-40deg)}55%{transform:scale(1.6) rotate(8deg)}100%{transform:scale(1) rotate(0)}}
.coin-fly{position:fixed;z-index:99;width:22px;height:22px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff3a0,#ffc21a 60%,#d98c00);border:2px solid #23324a;pointer-events:none;transition:all .7s cubic-bezier(.25,.7,.3,1)}
#lv-end p{margin:4px 0 10px;font-weight:800}
#lv-end .row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
`;
document.head.appendChild(css);

const el = (tag, id, parent = document.body) => { const e = document.createElement(tag); if (id) e.id = id; parent.appendChild(e); return e; };
const stop = (e) => { e.stopPropagation(); };
const mapEl = el('div', 'lv-map'), endEl = el('div', 'lv-end'), barEl = el('div', 'lv-bar'), menuBtn = el('button', 'lv-menu');
endEl.classList.add('hide'); menuBtn.className = 'lv-btn'; menuBtn.textContent = '🗺 الخريطة'; menuBtn.id = 'lv-menu';
['pointerdown', 'pointerup', 'touchstart', 'mousedown'].forEach((t) => { mapEl.addEventListener(t, stop); endEl.addEventListener(t, stop); menuBtn.addEventListener(t, stop); });

let hooks = null, cur = null, run = null;

function nodePos(i) { const xs = [16, 38, 62, 84, 62]; return [xs[i] ?? 50, 0]; }
function cabinet() {
  const st = sv.stat || { goals: 0, curved: 0 };
  const cups = DATA.worlds.map((w) => { const lv = DATA.levels.filter((l) => l.world === w.id); return { name: w.name, color: w.color, got: lv.every((l) => (sv.stars[l.id] || 0) >= 1) }; });
  const best3 = Object.values(sv.stars).some((n) => n >= 3);
  const medals = [['أول هدف', st.goals >= 1], ['٥٠ هدف', st.goals >= 50], ['١٠ أهداف ملفوفة', st.curved >= 10], ['٣٠ نجمة', total() >= 30], ['٣ نجوم في مستوى', best3]];
  const cupHtml = cups.map((c) => `<div style="text-align:center;opacity:${c.got ? 1 : .35}"><div style="font-size:42px;filter:${c.got ? 'none' : 'grayscale(1)'}">🏆</div><div style="font-weight:800;font-size:13px;color:${'#23324a'}">${c.name}</div></div>`).join('');
  const medHtml = medals.map(([n, g]) => `<div style="display:flex;align-items:center;gap:10px;margin:6px 0;opacity:${g ? 1 : .4}"><div style="width:38px;height:38px;border-radius:50%;border:3px solid #23324a;background:${g ? 'radial-gradient(circle at 35% 30%,#fff3a0,#ffc21a 60%,#d98c00)' : '#cfd8e3'};display:flex;align-items:center;justify-content:center;font-weight:800">${g ? '★' : ''}</div><b>${n}</b>${g ? '' : '<span style="margin-inline-start:auto;font-size:.85em">لسه</span>'}</div>`).join('');
  return `<h1>خزانة الكؤوس</h1><div style="max-width:520px;margin:0 auto;background:#fff;border:3px solid #23324a;border-radius:20px;padding:12px 16px;box-shadow:0 4px 0 #23324a"><b>كأس لكل عالم تكمله (تفوز بكل مستوياته)</b><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:10px 0">${cupHtml}</div><b>الميداليات</b>${medHtml}<div style="margin-top:8px;font-size:.9em;font-weight:700">أهدافك: ${AR(st.goals)} · الملفوفة: ${AR(st.curved)}</div></div>`;
}
function renderMap() {
  const pts = [[84, 70], [66, 36], [44, 66], [24, 30], [12, 68]];   // the road starts on the right (Arabic reads right to left)
  let h = `<h1>خريطة كابتن جواد</h1><div class="cj-card">${portraitHTML(68)}<div><b>كابتن جواد</b><span style="display:block;color:#23324a">${titleFor(total())}</span><span>المستوى ${AR(sv.cur)} · النجوم ${AR(total())} من ${AR(DATA.levels.length * 3)}</span><span style="display:block;color:#23324a"><i class="cn"></i> ${AR(shop.coins())}</span></div><div style="margin-inline-start:auto;display:flex;flex-direction:column;gap:6px"><button class="lv-btn" id="lv-shop">المتجر</button><button class="lv-btn" id="lv-skills">المهارات</button><button class="lv-btn" id="lv-cups">الكؤوس</button></div></div>`;
  const worlds = DATA.worlds.map((w) => w.id).reverse();
  for (const wid of worlds) {
    const w = DATA.worlds[wid - 1], open = worldOpen(wid), lv = DATA.levels.filter((l) => l.world === wid);
    const path = pts.map((p) => p.join(',')).join(' ');
    h += `<div class="lv-w${open ? '' : ' locked'}" style="background:linear-gradient(${w.color},#fff8)"><h2>${wid}. ${w.name}</h2><div style="position:relative"><svg viewBox="0 0 100 100" preserveAspectRatio="none" style="aspect-ratio:100/52"><polyline points="${path}" fill="none" stroke="#23324a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="stroke-width:14px"/><polyline points="${path}" fill="none" stroke="#f3e2b3" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" style="stroke-width:8px" vector-effect="non-scaling-stroke" stroke-dasharray="1 0"/></svg>`;
    lv.forEach((l, i) => {
      const s = sv.stars[l.id] || 0, ok = open && levelOpen(l), isCur = ok && l.id === sv.cur;
      h += `<button class="lv-n${isCur ? ' cur' : ''}${ok ? '' : ' off'}" data-l="${l.id}" style="left:${pts[i][0]}%;top:${pts[i][1]}%">${AR(l.id)}<small>${'★'.repeat(s)}${'☆'.repeat(ok ? 3 - s : 0)}</small></button>`;
      if (isCur) h += `<div class="lv-hero" style="left:${pts[i][0]}%;top:${pts[i][1]}%">١٠</div>`;
    });
    h += `</div>${open ? '' : `<div class="lv-lock">🔒 ${wid >= 7 && (sv.stars[30] || 0) < 1 ? 'أكمل كأس العالم أولاً' : `تحتاج ${AR(w.stars)} نجمة`}</div>`}</div>`;
  }
  h += `<button class="lv-btn" id="lv-free">لعب حر (بدون مستويات)</button>`;
  mapEl.innerHTML = h;
  mapEl.querySelectorAll('.lv-n:not(.off)').forEach((b) => b.addEventListener('click', () => start(+b.dataset.l)));
  mapEl.querySelector('#lv-free').addEventListener('click', free);
  mapEl.querySelector('#lv-shop').addEventListener('click', () => openShop(renderMap));
  mapEl.querySelector('#lv-cups').addEventListener('click', () => openPage(cabinet(), renderMap));
  mapEl.querySelector('#lv-skills').addEventListener('click', () => openSkills(renderMap, total()));
  const c = mapEl.querySelector('.lv-n.cur'); if (c) mapEl.scrollTop = Math.max(0, c.parentElement.parentElement.offsetTop - 80);
}
function showMap() { run = null; cur = null; if (hooks.attack) hooks.attack.stop(); barEl.style.display = 'none'; menuBtn.style.display = 'none'; document.body.classList.remove('lvl'); endEl.classList.add('hide'); renderMap(); mapEl.classList.remove('hide'); }
function free() { run = null; cur = null; if (hooks.attack) hooks.attack.stop(); mapEl.classList.add('hide'); barEl.style.display = 'none'; menuBtn.style.display = 'block'; document.body.classList.add('lvl'); hooks.configure(null, null); }

function bar() {
  if (!cur) return;
  const goalsTxt = cur.streak ? 'هدفين ورا بعض' : `${AR(run.goals)}/${AR(cur.need)} أهداف`;
  barEl.innerHTML = `<span>المستوى <b>${AR(cur.id)}</b>: ${cur.goal}<br><i>${goalsTxt}</i> · محاولات <b>${AR(run.shots)}/${AR(cur.tries)}</b></span>`;
}
function start(id) {
  cur = DATA.levels.find((l) => l.id === id); sv.cur = id; persist();
  run = { shots: 0, goals: 0, streak: 0, extra: false, over: false };
  mapEl.classList.add('hide'); endEl.classList.add('hide'); barEl.style.display = 'block'; menuBtn.style.display = 'block'; document.body.classList.add('lvl');
  if (cur.attack && hooks.attack) { hooks.attack.start(cur); bar(); return; }
  if (hooks.attack) hooks.attack.stop();
  hooks.configure({ keeper: cur.keeper, wall: cur.wall, cones: !!cur.cones }, cur.mech, cur.world); hooks.restart(); bar();
}
function finish(won) {
  run.over = true;
  let s = 0;
  if (won) { s = 1; if (run.shots <= cur.two) s = 2; if (s === 2 && run.extra) s = 3; }
  const prev = sv.stars[cur.id] || 0;
  const COIN = [0, 10, 20, 40];   // total coins for reaching 1, 2, 3 stars
  const earned = won ? (s > prev ? COIN[s] - COIN[prev] : 2) : 0;   // a repeat win with no new star gives 2
  if (earned) shop.add(earned);
  const best = Math.max(s, prev);
  if (won) { sv.stars[cur.id] = best; if (cur.id < DATA.levels.length) sv.cur = Math.max(sv.cur, cur.id + 1); }
  persist();
  const isFinal = won && cur.id === 30;   // the World Cup final stays the big celebration even with the attack worlds after it
  if (isFinal && hooks.finalWin) hooks.finalWin();
  const xtra = cur.three === 'curve' ? 'سجّل بكرة ملفوفة' : cur.three === 'star' ? 'سدّد في النجمة الذهبية' : 'سدّد في حلقة الزاوية';
  const next = DATA.levels.find((l) => l.id === cur.id + 1);
  const nextOk = won && next && worldOpen(next.world);
  const lockMsg = won && next && !nextOk ? `<p>العالم الجاي يحتاج ${AR(DATA.worlds[next.world - 1].stars)} نجمة. عندك ${AR(total())}.</p>` : '';
  // Round 55: the stars start empty and pop in one by one (sparkle + tick), the earned coins fly to the counter line
  const starsHtml = [0, 1, 2].map((i) => `<span class="st-s" data-i="${i}">☆</span>`).join('');
  endEl.innerHTML = `<div class="box"><div style="display:flex;justify-content:center;margin-bottom:6px">${portraitHTML(64)}</div><h3>${won ? (isFinal ? 'مبروك يا جواد، أنت بطل العالم! 🏆' : 'برافو يا بطل!') : 'قريب! جرّب كمان'}</h3><div class="st">${starsHtml}</div>${won ? `<p class="coin-line" style="font-size:clamp(18px,5vw,24px);margin:0">+ ${AR(earned)} <i class="cn"></i> (عندك ${AR(shop.coins())})</p>` : ''}
  <p>${won ? (s < 3 ? `للنجمة ${s < 2 ? 'الثانية: بأقل من ' + AR(cur.two + 1) + ' محاولات' : 'الثالثة: ' + xtra}` : 'ثلاث نجوم! ممتاز') : `انتهت المحاولات (${AR(cur.tries)})`}</p>${lockMsg}
  <div class="row"><button class="lv-btn" id="le-again">إعادة</button>${nextOk ? '<button class="lv-btn" id="le-next">التالي ◀</button>' : ''}<button class="lv-btn" id="le-map">الخريطة</button></div></div>`;
  const showEnd = () => {
    if (!cur) return;
    endEl.classList.remove('hide');
    endEl.querySelector('#le-again').addEventListener('click', () => start(cur.id));
    const n = endEl.querySelector('#le-next'); if (n) n.addEventListener('click', () => start(cur.id + 1));
    endEl.querySelector('#le-map').addEventListener('click', showMap);
    // Round 55: stars pop in one after another with a tick
    const spans = endEl.querySelectorAll('.st-s');
    for (let i = 0; i < s; i++) {
      setTimeout(() => {
        const sp = spans[i]; if (!sp || !sp.isConnected) return;
        sp.textContent = '★'; sp.classList.add('pop');
        if (window.__sfx) window.__sfx.sfx('starTick');
      }, 350 + i * 500);
    }
    // Round 55: the earned coins fly from the middle of the screen to the coins line
    if (won && earned > 0) {
      setTimeout(() => {
        const line = endEl.querySelector('.coin-line'); if (!line || !line.isConnected) return;
        const to = line.getBoundingClientRect();
        const N = Math.min(earned, 8);
        for (let i = 0; i < N; i++) {
          const c = document.createElement('div'); c.className = 'coin-fly';
          c.style.left = (window.innerWidth / 2 - 11) + 'px'; c.style.top = (window.innerHeight / 2 - 60) + 'px';
          document.body.appendChild(c);
          setTimeout(() => { c.style.left = (to.left + to.width / 2 - 11) + 'px'; c.style.top = (to.top + to.height / 2 - 11) + 'px'; c.style.transform = 'scale(.35)'; c.style.opacity = '.4'; }, 30 + i * 90);
          setTimeout(() => c.remove(), 1050 + i * 90);
        }
      }, 350 + s * 500 + 200);
    }
  };
  const gatedShow = () => { if (hooks.replayBusy && hooks.replayBusy()) setTimeout(gatedShow, 400); else showEnd(); };   // the end screen waits for a running goal replay (Round 55)
  setTimeout(gatedShow, isFinal ? 9000 : 1500);
}

window.__lv = DATA.levels;
export function initLevels(h) {
  hooks = h;
  menuBtn.addEventListener('click', showMap);
  showMap();
  // called by main.js at the end of every shot
  return {
    onShot(scored, cross, shot, corner) {
      if (scored) { sv.stat = sv.stat || { goals: 0, curved: 0 }; sv.stat.goals++; if (shot && Math.abs(shot.curve || 0) > 0.35) sv.stat.curved++; persist(); }
      if (!cur || !run || run.over) return;
      run.shots++;
      let ok = scored && hooks.allows(scored, shot);
      const curved = !!shot && Math.abs(shot.curve || 0) > 0.35;
      if (ok && cur.side && cross) ok = cur.side === 'right' ? cross.x > 0.3 : cross.x < -0.3;
      if (ok && cur.corner && !corner) ok = false;
      if (ok && cur.curve && !curved) ok = false;
      if (ok && cur.mech === 'longshot') ok = true;
      if (ok) { run.goals++; run.streak++; } else run.streak = 0;
      if (ok && (curved || corner)) { if (cur.three === 'curve' ? curved : corner) run.extra = true; }
      bar();
      const won = cur.streak ? run.streak >= cur.need : run.goals >= cur.need;
      if (won) finish(true);
      else if (run.shots >= cur.tries || (!cur.streak && run.goals + (cur.tries - run.shots) < cur.need) || (cur.streak && run.shots >= cur.tries)) finish(false);
    },
    active: () => !!cur,
    cur: () => cur,
    // attack mode counts every lost attack as an attempt (no shot was taken)
    countAttempt() {
      if (!cur || !run || run.over) return;
      run.shots++; bar();
      if (run.shots >= cur.tries) finish(false);
    },
  };
}
