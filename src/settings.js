// Step 6: kid settings screen. Sound and music switches are only saved for now (real sounds come in Step 7).
import { qualityLabel } from './look.js';
const AK = 'cj_audio';
const loadA = () => { try { return Object.assign({ sound: 1, music: 1 }, JSON.parse(localStorage.getItem(AK) || '{}')); } catch (e) { return { sound: 1, music: 1 }; } };
export const audioPrefs = loadA();
const saveA = () => { try { localStorage.setItem(AK, JSON.stringify(audioPrefs)); } catch (e) {} };
const css = document.createElement('style');
css.textContent = `
#cfgBtn{pointer-events:auto;position:absolute;bottom:max(14px,env(safe-area-inset-bottom));right:max(14px,env(safe-area-inset-right));border:3px solid #23324a;color:#23324a;font:800 clamp(16px,3vw,22px) 'Cairo',sans-serif;padding:10px 18px;border-radius:24px;box-shadow:0 5px 0 #23324a,inset 0 2px 0 #fff;background:linear-gradient(#bfe9ff,#6fc7f5);min-height:48px;touch-action:manipulation}
#cfgBtn:active{transform:translateY(4px)}
#se{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(16,32,58,.55);direction:rtl;font-family:'Cairo',system-ui,sans-serif;touch-action:manipulation}
#se.on{display:flex}
#se .bx{width:min(380px,92vw);max-height:92vh;overflow-y:auto;background:linear-gradient(#fff,#e8f6ff);border:4px solid #23324a;border-radius:26px;box-shadow:0 8px 0 #23324a;padding:14px 16px;color:#23324a;text-align:center}
#se h3{margin:0 0 8px;font:400 clamp(26px,7vw,34px) 'Lalezar','Cairo',sans-serif}
#se p{margin:6px 0;font-weight:800;font-size:clamp(15px,4.2vw,19px)}
#se button{display:block;width:100%;margin:8px 0;border:3px solid #23324a;border-radius:18px;padding:9px 12px;min-height:50px;font:800 clamp(17px,4.6vw,22px) 'Cairo',sans-serif;color:#23324a;background:linear-gradient(#ffe270,#ffc82a);box-shadow:0 4px 0 #23324a;touch-action:manipulation}
#se button:active{transform:translateY(3px);box-shadow:0 1px 0 #23324a}
#se button.off{background:#d6dde5;color:#6b7785}
#se button.g{background:linear-gradient(#8cf08c,#3ec24f)}
#se button.r{background:linear-gradient(#ff9a8a,#ff5a47)}
#se button.r:disabled{background:#d6dde5;color:#6b7785;box-shadow:0 4px 0 #8c99a8}
#se button.b{background:linear-gradient(#bfe9ff,#6fc7f5)}`;
document.head.appendChild(css);
// keep the old developer panel working: step2.js looks for #cfg, so a hidden stand-in keeps that id
const real = document.getElementById('cfg');
let cfgBtn = real;
if (real) {
  const stand = document.createElement('button'); stand.id = 'cfg'; stand.style.display = 'none';
  real.id = 'cfgBtn'; real.parentNode.insertBefore(stand, real);
}
const se = document.createElement('div'); se.id = 'se'; document.body.appendChild(se);
let timer = 0;
const close = () => { clearInterval(timer); se.classList.remove('on'); };
function home() {
  clearInterval(timer);
  se.innerHTML = `<div class="bx"><h3>الإعدادات</h3>
  <button id="se-s" class="${audioPrefs.sound ? '' : 'off'}">🔊 الصوت: ${audioPrefs.sound ? 'شغّال' : 'مطفي'}</button>
  <button id="se-m" class="${audioPrefs.music ? '' : 'off'}">الموسيقى: ${audioPrefs.music ? 'شغّالة' : 'مطفية'}</button>
  <button id="se-q" class="b">🎨 جودة الصورة: ${qualityLabel()}</button>
  <button id="se-t" class="b">☝ أرني طريقة التسديد</button>
  <button id="se-r" class="r">إعادة التقدم</button>
  <button id="se-a" class="b">⚙ خيارات متقدمة</button>
  <button id="se-x" class="g">إغلاق</button><p style="margin:10px 0 0;font-size:clamp(13px,3.6vw,16px);opacity:.7">المطور: أبو جواد</p></div>`;
  const $ = (i) => se.querySelector('#' + i);
  $('se-s').onclick = () => { audioPrefs.sound ^= 1; saveA(); home(); };
  $('se-m').onclick = () => { audioPrefs.music ^= 1; saveA(); home(); };
  $('se-q').onclick = () => { window.dispatchEvent(new Event('cjquality-set')); home(); };
  $('se-t').onclick = () => { try { localStorage.removeItem('cj_tut'); } catch (e) {} close(); };
  $('se-a').onclick = () => { close(); const p = document.getElementById('panel'); if (p) p.classList.toggle('open'); };
  $('se-r').onclick = ask1;
  $('se-x').onclick = close;
}
function ask1() {
  se.innerHTML = `<div class="bx"><h3>هل أنت متأكد؟</h3><p>سيُمسح كل شيء: النجوم والعملات والمتجر والكؤوس.</p>
  <button id="a-no" class="g">لا، ارجع</button><button id="a-yes" class="r">نعم، تابع</button></div>`;
  se.querySelector('#a-no').onclick = home; se.querySelector('#a-yes').onclick = ask2;
}
function ask2() {
  let n = 4;
  se.innerHTML = `<div class="bx"><h3>تأكيد أخير!</h3><p>لن تستطيع إرجاعها بعد المسح.</p>
  <button id="b-no" class="g">لا، لا تمسح</button><button id="b-yes" class="r" disabled></button></div>`;
  const y = se.querySelector('#b-yes');
  const tick = () => { if (n > 0) y.textContent = 'انتظر ' + n + '...'; else { y.textContent = 'امسح كل شيء'; y.disabled = false; clearInterval(timer); } n--; };
  tick(); timer = setInterval(tick, 1000);
  se.querySelector('#b-no').onclick = home;
  y.onclick = () => { ['cj_levels', 'cj_shop', 'cj_tut'].forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} }); location.reload(); };
}
cfgBtn.addEventListener('click', () => { home(); se.classList.add('on'); });
window.__settings = { home, ask2 };
