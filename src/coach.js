// Step 6: the coach (short kind messages) and the drag hint for the very first level.
import { PORTRAIT } from './portrait.js';
const css = document.createElement('style');
css.textContent = `
#coach{position:fixed;z-index:9;left:50%;bottom:calc(max(14px,env(safe-area-inset-bottom)) + 190px);transform:translateX(-50%) translateY(20px);display:flex;align-items:center;gap:8px;max-width:92vw;background:#fff;border:3px solid #23324a;border-radius:22px;box-shadow:0 5px 0 #23324a;padding:4px 14px 4px 6px;direction:rtl;font:800 clamp(15px,4.2vw,22px) 'Cairo',system-ui,sans-serif;color:#23324a;opacity:0;pointer-events:none;transition:opacity .25s,transform .25s}
#coach.on{opacity:1;transform:translateX(-50%)}
#coach img{width:42px;height:42px;border-radius:50%;border:2px solid #23324a;object-fit:cover;background:#ffd23f;flex:none}
@media (min-aspect-ratio:1/1){#coach{bottom:70px}}
#tut{position:fixed;z-index:8;left:0;right:0;bottom:16%;height:34%;pointer-events:none;display:none;direction:rtl}
#tut.on{display:block}
#tut svg{position:absolute;left:50%;transform:translateX(-50%);height:100%;width:min(60vw,260px);overflow:visible}
#tut .tl{position:absolute;left:0;right:0;top:-34px;text-align:center;font:800 clamp(16px,4.6vw,24px) 'Cairo',sans-serif;color:#fff;-webkit-text-stroke:4px #10203a;paint-order:stroke fill;text-shadow:0 3px 0 #10203a}
`;
document.head.appendChild(css);
const el = document.createElement('div');
el.id = 'coach';
el.innerHTML = `<img alt="" src="${PORTRAIT}"><span></span>`;
document.body.appendChild(el);
const txt = el.querySelector('span');
const MSG = {
  goal: ['أحسنت يا بطل!', 'تسديدة رائعة!', 'هدف جميل يا جواد!', 'ممتاز! كمّل هيك!'],
  corner: ['هدف الزاوية! نجمة لك!', 'يا سلام! في الزاوية!'],
  save: ['الحارس لحقها! جرّب زاوية ثانية', 'كادت تدخل! حاول مرة ثانية'],
  miss: ['قريبة! حاول مرة ثانية', 'لا بأس، كل بطل يحاول من جديد', 'اسحب بهدوء وانتبه للاتجاه', 'أنت قادر يا بطل!'],
};
let t = 0, last = '';
export function coachSay(kind) {
  const a = MSG[kind] || MSG.miss;
  let m = a[Math.floor(Math.random() * a.length)];
  if (m === last && a.length > 1) m = a[(a.indexOf(m) + 1) % a.length];
  last = m; txt.textContent = m;
  el.classList.add('on'); clearTimeout(t); t = setTimeout(() => el.classList.remove('on'), 2300);
}
// drag hint: a finger circle slides up in a curve. Shows in a level until the first shot is made.
const tut = document.createElement('div');
tut.id = 'tut';
tut.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet"><path id="tp" d="M50 95 C 30 70, 70 40, 50 8" fill="none" stroke="#ffd23f" stroke-width="3" stroke-dasharray="2 5" stroke-linecap="round"/><g><circle r="9" fill="#fff" stroke="#10203a" stroke-width="2.5"/><circle r="3.5" fill="#ff8a3d"/><animateMotion dur="1.8s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;.8;1" calcMode="linear"><mpath href="#tp"/></animateMotion></g></svg>`;
document.body.appendChild(tut);
const KEY = 'cj_tut';
const seen = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return true; } };
export function replayTut() { try { localStorage.removeItem(KEY); } catch (e) {} }
setInterval(() => { tut.classList.toggle('on', document.body.classList.contains('lvl') && !seen()); }, 400);
addEventListener('pointerup', () => { if (tut.classList.contains('on')) { try { localStorage.setItem(KEY, '1'); } catch (e) {} tut.classList.remove('on'); } }, true);
window.__coach = coachSay;
