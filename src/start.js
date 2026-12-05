// Step 6: start screen, bigger colourful buttons.
import { PORTRAIT } from './portrait.js';
const css = document.createElement('style');
css.textContent = `
#st{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(8px,2.4vh,20px);padding:20px;direction:rtl;font-family:'Cairo',system-ui,sans-serif;background:radial-gradient(circle at 50% 18%,#fff6b8 0,#ffe27a 9%,rgba(255,226,122,0) 30%),linear-gradient(#5ec3f5,#bfe9ff 55%,#7dd36a 56%,#4fb85a);transition:opacity .4s;touch-action:manipulation}
#st.gone{opacity:0;pointer-events:none}
#st .stt{font:400 clamp(40px,13vw,84px)/1.05 'Lalezar','Cairo',sans-serif;color:#ffd23f;-webkit-text-stroke:7px #10203a;paint-order:stroke fill;text-shadow:0 6px 0 #10203a;text-align:center}
#st .sts{font-weight:800;font-size:clamp(15px,4.4vw,24px);color:#10203a;text-align:center;background:rgba(255,255,255,.75);border-radius:14px;padding:2px 14px}
#st img{width:clamp(120px,34vmin,230px);height:clamp(120px,34vmin,230px);border-radius:50%;border:5px solid #10203a;box-shadow:0 7px 0 #10203a;object-fit:cover;background:#ffd23f;animation:stb 1.4s ease-in-out infinite alternate}
@keyframes stb{to{transform:translateY(-10px)}}
#st .go{border:4px solid #10203a;background:linear-gradient(#8cf08c,#3ec24f);color:#10203a;font:800 clamp(24px,7.4vw,40px) 'Cairo',sans-serif;padding:8px 44px;border-radius:30px;box-shadow:0 8px 0 #10203a,inset 0 3px 0 rgba(255,255,255,.6);touch-action:manipulation}
#st .go:active{transform:translateY(6px);box-shadow:0 2px 0 #10203a}
#st .stb{position:absolute;font-size:clamp(34px,9vw,60px);animation:stbo 2.2s ease-in-out infinite alternate}
#st .dev{position:absolute;bottom:max(10px,env(safe-area-inset-bottom));left:0;right:0;text-align:center;font-weight:800;font-size:clamp(12px,3.4vw,17px);color:#10203a;opacity:.75}
@keyframes stbo{to{transform:translateY(-22px) rotate(40deg)}}
/* bigger, more colourful buttons */
.btn{padding:10px 28px !important;font-size:clamp(18px,3.6vw,26px) !important;background:linear-gradient(#ffb066,#ff8a3d) !important;border-radius:24px !important;min-height:48px}
.lv-btn{min-height:46px;padding:9px 20px !important;font-size:clamp(16px,4.4vw,22px) !important}
@media (max-aspect-ratio:1/1){.btn{padding:8px 14px !important;font-size:16px !important}#cfgBtn{padding:8px 12px !important;font-size:16px !important}#lv-menu{bottom:max(14px,env(safe-area-inset-bottom)) !important;padding:8px 12px !important;font-size:16px !important}}
@media (min-aspect-ratio:1/1){#lv-menu{bottom:calc(max(14px,env(safe-area-inset-bottom)) + 84px) !important}}
`;
document.head.appendChild(css);
const el = document.createElement('div');
el.id = 'st';
el.innerHTML = `<span class="stb" style="top:12%;right:10%">⚽</span><span class="stb" style="top:22%;left:9%;animation-delay:.6s">⭐</span>
<img alt="كابتن جواد" src="${PORTRAIT}"><div class="stt">مغامرة<br>كابتن جواد</div><div class="sts">سدّد، لفّ الكرة، واجمع النجوم!</div><button class="go" id="stGo">ابدأ اللعب</button><div class="dev">المطور: أبو جواد</div>`;
document.body.appendChild(el);
document.getElementById('stGo').addEventListener('click', () => { el.classList.add('gone'); setTimeout(() => el.remove(), 500); });
