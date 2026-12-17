const fonts = ['latin','vietnamese'].map(subset=>{
 const range=subset==='latin'?'U+0000-00FF,U+2000-206F,U+20AC,U+2122':'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'
 const face=(family,file,weight)=>'@font-face{font-family:'+family+';src:url(/fonts/'+file+'-normal.woff2) format("woff2");font-weight:'+weight+';font-display:swap;unicode-range:'+range+'}'
 return face('Lora','lora-'+subset+'-wght','400 700')+[400,600].map(w=>face('Vietnam','be-vietnam-pro-'+subset+'-'+w,w)).join('')
}).join('')

export const portalStyle=fonts+`
@keyframes portal-appear{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
@media(prefers-reduced-motion:no-preference){
  [data-portal] main>article,[data-portal] main>form.editor,[data-portal] dialog[open]{animation:portal-appear .22s ease-out both}
  [data-portal] button{transition:background-color .16s ease,box-shadow .16s ease}
}
@media(prefers-reduced-motion:reduce){
  [data-portal] *,[data-portal] *::before,[data-portal] *::after{animation-duration:.01ms!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
}
body[data-portal]{
 --ink:#183b27;--green:#21492f;--copper:#a33f19;--line:#e4d9c9;--mint:#edf2e7;--bg:#fffaf1;--paper:#fffdf8;
 --display:Lora,Georgia,serif;
 margin:0;color:var(--ink);background:var(--bg);font:15px/1.55 Vietnam,system-ui,sans-serif;
 accent-color:var(--green);min-height:100dvh
}
body[data-portal] *{box-sizing:border-box}
[data-portal] :is(h1,h2,.brand,.brand b,.metric strong,.hero strong){font-family:var(--display);font-weight:560;letter-spacing:-.025em}
[data-portal] h1{font-size:clamp(25px,2.6vw,36px);line-height:1.22}
[data-portal] :is(input,button,select,textarea){font-family:inherit}
[data-portal] :is(input:not([type=checkbox],[type=radio],[type=color]),select,textarea){border-color:#d9cdba;border-radius:10px}
[data-portal] :focus-visible{outline:3px solid #bf632f;outline-offset:3px}
[data-portal] :is(article,.metric,form.editor,dialog,.empty,.phone-options>div){
 background:var(--paper);border-color:var(--line);border-radius:17px;box-shadow:0 4px 18px #66341108
}
[data-portal] .tn-mark{object-fit:contain;flex:none;display:block;width:40px;height:54px;border-radius:0}
[data-portal] main.entry{
 display:grid;place-items:center;min-height:100dvh;margin:0 auto;width:100%;max-width:none;
 padding:clamp(16px,4vw,60px);background:radial-gradient(ellipse at 10% 90%,#e8eada,transparent 55%),#faf2e5;
 overflow-wrap:anywhere
}
.entry-frame{display:grid;grid-template-columns:1fr 1fr;max-width:1010px;width:100%;overflow:hidden;border-radius:26px;background:var(--paper);border:1px solid #ddcfb8;box-shadow:0 18px 60px #41261314}
.entry-photo{
 padding:clamp(26px,3.4vw,50px);display:flex;flex-direction:column;justify-content:space-between;gap:130px;
 background:linear-gradient(#fff6e8 0%,#fff6e8d9 13%,transparent 40%,#12291835 57%,#102415fa 100%),url(/images/highlands.jpg) 69% center/cover
}
.entry-brand{display:flex;align-items:center;gap:13px;font:580 clamp(22px,2.2vw,31px)/1.24 var(--display);letter-spacing:-.04em}
.entry-caption{color:#fff9ea;max-width:355px}
.entry-caption span{font:500 clamp(37px,4.4vw,58px)/1.09 var(--display);letter-spacing:-.04em}
.entry-caption em{display:block;color:#ffdfb2}
.entry-caption p{font-size:15px;margin:18px 0 0;max-width:330px}
.entry-form{min-width:0;align-self:center;padding:clamp(28px,4vw,58px)}
.role-label{display:flex;align-items:center;gap:8px;font:600 12px Vietnam,sans-serif;color:var(--copper);letter-spacing:.13em;text-transform:uppercase}
[data-portal] .entry-form h1{margin:12px 0 26px;font-size:clamp(26px,2.4vw,34px)}
.entry-form .mail-form{display:grid;gap:14px;text-align:left}
.entry-form .mail-form label:not(.remember-device){display:grid;gap:6px}
.entry-form .mail-form input:not([type=checkbox]){display:block;width:100%;padding:12px;margin:0;min-height:48px;color:var(--ink);background:#fff;border:1px solid #d9cdba;font-size:16px}
.entry-form .mail-form .mail-pass input{padding-right:48px}
.entry-form .mail-pass{position:relative}
.entry-form .mail-pass button{position:absolute;right:2px;bottom:2px;height:44px;width:44px;padding:0;display:grid;place-items:center}
.entry-form .mail-form :is(.link,.mail-pass button){background:transparent;color:var(--green);border:none;cursor:pointer}
.entry-form .mail-form .link{color:var(--copper);font-size:14px;min-height:40px;font-weight:600;padding:4px 0}
.entry-form .mail-form .primary{background:var(--copper);border:0;color:white;min-height:50px;border-radius:12px;cursor:pointer;font-weight:600;font-size:16px;width:100%}
.entry-form .mail-form .primary:hover{background:#823414}
.entry-form .entry-help{font-size:13px;color:#635b4d;border-top:1px solid var(--line);padding-top:16px;margin:20px 0 0}
.entry-form [role=alert]{color:#982919}
[data-portal] aside{background:linear-gradient(156deg,#23492e,#122e21);color:#fff9eb}
[data-portal] aside .brand{color:#fff6dd;font-size:21px;line-height:1.28;gap:12px;overflow-wrap:anywhere}
[data-portal] aside .brand small{color:#f5cc99;font:600 10px Vietnam,sans-serif}
[data-portal] aside .brand b{font-size:20px}
[data-portal] aside nav button{border-radius:11px;min-height:44px;font-size:14px;white-space:normal;text-align:left;line-height:1.4;color:#fff9ed;background:transparent}
[data-portal] aside nav button svg{flex:none}
[data-portal] aside nav button:hover{background:#ffffff18}
[data-portal] aside nav button[aria-current=page]{background:#fff2d9;color:#243e25;font-weight:600;box-shadow:inset 4px 0 #d97432}
[data-portal] aside nav [aria-current] svg{color:var(--copper)}
[data-portal] .section-picker{background:transparent;color:#f6e6ca}
[data-portal] .owner-exit{background:#ffffff0c;color:#fff8eb;border:1px solid #ffffff4d;border-radius:11px}
[data-portal] main>header{padding:0 0 18px;border-bottom:1px solid var(--line);gap:12px}
[data-portal] main>header>div:first-of-type{min-width:0;overflow-wrap:anywhere}
[data-portal] main>header :is(.meta,small){color:#91401d;font:600 12px/1.5 Vietnam,sans-serif;letter-spacing:.05em;margin-bottom:6px;display:block}
[data-portal] main>header button{border:1px solid var(--line);background:var(--paper);color:var(--green);min-height:44px;border-radius:12px}
[data-portal] .metric{background:linear-gradient(120deg,#fffdf7,#f7efdf)}
[data-portal] .metric strong{color:var(--green);font-variant-numeric:tabular-nums}
[data-portal] .metric:first-child{background:linear-gradient(136deg,#1a402b,#3e5836);color:#fff7e7;border-color:transparent}
[data-portal] .metric:first-child :is(small,strong,span){color:inherit}
[data-portal] .metric:first-child svg{color:#ffcf95}
[data-portal] button.primary,[data-portal=team] article button:not([class]):not([aria-pressed]){background:var(--copper);color:white;border-color:transparent}
[data-portal=admin] main:not(.entry) :is(button,.button):not([class]):not(nav button):not([aria-pressed]){background:var(--green);color:white}
[data-portal=admin] form.editor button[type=submit]{background:var(--copper)}
[data-portal=team] .hero{background:linear-gradient(105deg,#153622 15%,#21402add 55%,#1832218c),url(/images/highlands.jpg) right 62%/cover;color:#fffaf2}
[data-portal=team] .hero :is(small,label,p){color:#fff1da}
[data-portal=team] .hero input{color:var(--ink);background:#fffaf1}
[data-portal=team] :is(.pale,.pair a){color:var(--green);background:var(--mint)}
[data-portal=team] :is(.tabs,.strip) button{color:#465447}
[data-portal=team] :is(.tabs,.strip) button[aria-pressed=true]{background:var(--green);color:white}
[data-portal=team] main>nav{background:#fffaf1;border-color:var(--line)}
[data-portal=team] nav button{color:#495646}
[data-portal=team] nav button[aria-current]{background:#f6e7d3;color:var(--copper)}
[data-portal=team] .hero button[role=switch]{width:66px;min-height:44px;border:6px solid #173824;background:#897e6a}
[data-portal=team] .hero button[aria-checked=true]{background:#83bb88}
[data-portal=team] .hero button[aria-checked=true] i{background:#193c29}
[data-portal=team] .time small,[data-portal=team] .code{color:#5c655a}
[data-portal=partner] .metrics>div{background:var(--paper);box-shadow:0 4px 18px #66341108}
[data-portal=partner] .metrics>div:first-child{background:linear-gradient(134deg,#22462c,#405d39);border-color:transparent;color:#fff8eb}
[data-portal=partner] .metrics>div:first-child :is(small,span,b){color:inherit}
[data-portal=partner] .metrics b{font:570 22px/1.25 var(--display)}
[data-portal=partner] .metrics>div{overflow-wrap:anywhere}
[data-portal] .entry-brand{text-shadow:0 1px 6px #fffaf1}
[data-portal] .entry-form input[type=checkbox]{accent-color:var(--green)}
@media(min-width:850px){
 [data-portal=team] main:not(.entry){max-width:1040px;padding-left:226px}
 [data-portal=team] main>nav{left:max(14px,calc((100vw - 1040px)/2));width:196px;background:var(--green)}
 [data-portal=team] nav button{color:#fff8eb}
 [data-portal=team] nav button[aria-current]{background:#fff2d9;color:var(--ink)}
}
@media(max-width:800px){
 [data-portal] main.entry{padding:0 12px 26px;align-items:start}
 .entry-frame{width:min(100%,480px);grid-template-columns:minmax(0,1fr);border-radius:0 0 22px 22px}
 .entry-photo{padding:22px 18px 38px;min-height:128px;background:linear-gradient(90deg,#fff8eb 0%,#fff8ebeb 43%,#fff8eb00 100%),url(/images/highlands.jpg) 66% 55%/cover}
 .entry-brand{font-size:clamp(18px,5vw,24px);gap:9px}
 .entry-caption{display:none}
 .entry-form{padding:24px clamp(16px,5vw,30px);margin-top:-22px;background:var(--paper);border-radius:20px 20px 0 0}
 [data-portal] .entry-form h1{font-size:25px;margin:10px 0 18px}
}
@media(max-width:600px){
 [data-portal] .tn-mark{width:33px;height:45px}
 [data-portal] aside .brand{font-size:18px;gap:8px}
 [data-portal] main>header{gap:8px;padding-bottom:14px;margin-bottom:16px}
 [data-portal] main>header :is(small,.meta){font-size:10px;letter-spacing:.02em}
 [data-portal=team] main>header h1{font-size:22px}
 [data-portal=team] main>header button{width:40px;padding:7px}
 [data-portal=partner] aside nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
 [data-portal=partner] aside nav button{display:flex;flex-direction:column;gap:4px;font-size:12px;text-align:center;padding:7px 2px;min-height:54px}
 [data-portal=partner] aside nav button[aria-current]{box-shadow:inset 0 -3px #d97432}
 [data-portal=partner] aside nav button:last-child{grid-column:span 2}
 [data-portal=admin] aside .owner-exit{font-size:13px;padding:8px}
}
`
