import { appearanceStyle } from './appearance-style.js'
export const style = `
${typeof __TREATMENT_CSS__==='undefined'?'':__TREATMENT_CSS__}
.treat-editor{min-width:0}
.treat-editor input,.treat-editor select,.treat-editor textarea{max-width:100%;min-width:0}
.treat-editor label{margin:12px 0}
.treat-editor img{max-width:100%;object-fit:cover;border-radius:10px}
.treat-editor .treat-step{display:flex;align-items:center;gap:10px;border-bottom:1px solid #e8ded0;padding:5px 0;margin:8px 0}
.treat-step>label{flex:1;min-width:0;margin:0}
.treat-step button{min-width:40px;min-height:44px;padding:9px}
.treat-step .grip{touch-action:none;cursor:grab}
.treat-step.moving{opacity:.65}
.treat-step.target{box-shadow:inset 0 3px #984125}
.treat-preview{padding:14px;border:1px solid #dfd5c5;border-radius:16px;background:#fffaf1}
.treat-preview summary{cursor:pointer;font-weight:600;padding:8px 0}
.treat-preview .modal-body{max-width:570px;margin:10px auto;overflow-wrap:anywhere}
.treat-preview .picture{display:block;overflow:hidden}
.treat-preview .service-details{background:#fffaf1;color:#233829}
.treat-preview .service-details>.picture img{width:100%;height:100%;object-fit:cover}
.treat-preview .detail-action button{background:var(--primary);color:var(--on-primary);opacity:1}
@media(max-width:640px){.treat-step{flex-wrap:wrap}.treat-step>.row{flex-basis:100%;justify-content:flex-end}.treat-preview{padding:8px}.treat-editor fieldset{min-width:0}}

*{box-sizing:border-box}body{margin:0;background:#f5f6f0;color:#173b31;font:16px/1.5 system-ui,sans-serif}
button,input,textarea,select{font:inherit;color:inherit}
button,.button{background:#155441;border:1px solid transparent;padding:10px 17px;border-radius:12px;color:#fff;cursor:pointer;font-weight:600;display:inline-flex;gap:8px;align-items:center;justify-content:center;text-decoration:none}
button:hover,.button:hover{filter:brightness(.93)}button:disabled{opacity:.5;cursor:wait}
button.alt{background:#fff;color:#174836;border-color:#ccdbd4}button.red{background:#fff5ee;color:#9a3825}
button.delete{background:#a13422}
dialog{max-width:min(460px,calc(100% - 32px));max-height:90dvh;border:none;border-radius:20px;padding:24px;color:inherit;overflow-wrap:anywhere;box-shadow:0 18px 60px #10271f33}
dialog::backdrop{background:#0d2a22a6}
dialog .actions{justify-content:flex-end}
.record-actions{margin-bottom:10px;gap:8px}
.record-actions button{min-height:44px;padding:9px 13px}
input:not([type=checkbox]),select,textarea{display:block;background:#fff;border:1px solid #bdcec4;border-radius:10px;min-height:44px;min-width:0;padding:10px;width:100%;font-weight:400;margin-top:5px}
input[type=checkbox]{accent-color:#145542;width:17px;height:17px}
a{color:#145542}h1,h2,h3,p{margin:0 0 10px}h1,.brand{font:600 32px/1.3 Georgia,serif;letter-spacing:-.02em}h2{font-size:21px}h3{font-size:17px}
small,.muted{font-size:14px;color:#567067}small{display:block}
aside{position:fixed;inset:0 auto 0 0;width:244px;padding:26px 16px;background:#123f36;color:#fff;display:flex;flex-direction:column;overflow:auto}
.brand{padding:0 12px 26px;font-size:28px;display:flex;align-items:center;gap:10px;color:#fff4d0}
nav{display:grid;gap:6px}nav button,aside a{background:transparent;color:#e1ede9;justify-content:flex-start;padding:12px;white-space:nowrap;font-weight:500}
nav button.on{background:#2b6051;color:#fff}aside a{margin-top:auto;text-decoration:none}
main{margin-left:244px;padding:36px clamp(20px,4vw,68px);max-width:1520px}
header,.row,.spread,.actions{display:flex;align-items:center;flex-wrap:wrap;gap:12px}header,.spread{justify-content:space-between}header{margin-bottom:22px}header h1{margin:0}
article,.login,form.editor,.metric{background:#fff;border:1px solid #dce5dd;border-radius:18px;padding:21px;overflow-wrap:anywhere}
article{margin-bottom:14px}
article h2{font-size:19px}article>div+.row,.actions{margin-top:15px}
.actions{border-top:1px solid #e4eae4;padding-top:16px}
.login{max-width:460px;margin:12vh auto;padding:32px}
label{display:block;font-size:14px;font-weight:600;min-width:0}
label input,select,textarea{font-size:16px!important}
.row>label,.row>input,.row>select{flex:1 1 155px;width:auto}
.check{display:flex;align-items:center;gap:7px;font-weight:500;cursor:pointer}
.badge{display:inline-block;font-size:14px;font-weight:600;border-radius:20px;background:#ebf4eb;color:#22583d;padding:5px 12px}
.wait{background:#fff1d5;color:#865119}
.grid,.metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.grid+.grid,.grid+.row,.editor>label,.editor>section,.editor>div,.editor>p{margin:16px 0}
.metrics{grid-template-columns:repeat(auto-fit,minmax(164px,1fr));margin:20px 0;gap:12px}
.metric strong{display:block;font-size:22px;margin-top:4px;font-variant-numeric:tabular-nums}
.metric:first-child{background:#174e3e;color:#fff}.metric:first-child small{color:#dbefdf}
fieldset{border-radius:12px;border:1px solid #dce5dd;padding:14px;margin:16px 0}legend{padding:0 5px;font-weight:600;font-size:15px}
fieldset section{margin:16px 0}fieldset .row+.row{margin-top:12px}
.blank{text-align:center;margin-top:20px;padding:38px 16px}
.filters{margin:0 0 20px}.filters select,.filters input{max-width:260px}
.editor{max-width:900px}.editor .actions{position:sticky;bottom:0;background:white;margin:0 -5px -12px;padding:14px 5px}
[role=alert]{color:#922c20;background:#ffede6;padding:12px;border-radius:10px;margin:10px 0}
.note{padding:14px 16px;background:#e2efe6;border-radius:12px;margin-bottom:18px;font-size:15px}
.meta{font-size:14px;letter-spacing:.05em;font-weight:600;color:#60776d;margin-bottom:6px}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{padding:10px;text-align:right;white-space:nowrap;border-bottom:1px solid #e5eee9}td:first-child,th:first-child{text-align:left}.scroll{overflow:auto}
.promotion-form{display:grid;gap:12px;max-width:880px;margin:16px 0 26px;padding:18px;border:1px solid #dce5dd;border-radius:14px;background:#fff}.promotion-form label{display:grid;gap:6px;font-size:14px;font-weight:600}.promotion-form input,.promotion-form select{margin:0}.promotion-row{display:flex;align-items:center;justify-content:space-between;gap:14px}.promotion-row small{display:block;color:#63766a;margin-top:4px}
.access-form{display:grid;grid-template-columns:2fr 1fr 1.5fr auto;gap:12px;align-items:end;max-width:1000px;margin:16px 0 26px;padding:18px;border:1px solid #dce5dd;border-radius:14px;background:#fff}.access-form label{display:grid;gap:6px;font-size:14px;font-weight:600}.access-form input,.access-form select{margin:0}
@media(max-width:900px){aside{position:static;width:100%;padding:12px 16px;display:grid;grid-template-columns:1fr auto;align-items:center}.brand{font-size:24px;padding:0}aside a{grid-area:1/2;padding:6px}nav{display:flex;overflow:auto;grid-column:1/-1;margin-top:10px}nav button{padding:9px 12px;font-size:14px}main{margin:0;padding:20px 16px}h1{font-size:27px}.metric{padding:16px}}
@media(max-width:540px){.grid{grid-template-columns:1fr;gap:12px}.access-form{grid-template-columns:1fr}article,form.editor{padding:15px}.metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.metric strong{font-size:18px}.filters select,.filters input{max-width:none}fieldset{min-width:0}.row>label{flex-basis:120px}}
${appearanceStyle}
main:has(.messenger-page){padding:28px 32px;max-width:1440px}
.messenger-page{height:calc(100dvh - 56px);min-height:520px;display:flex;flex-direction:column;background:#fff;border:1px solid #e4e9e4;border-radius:18px;overflow:hidden;box-shadow:0 10px 34px #173b3112}
.messenger-heading{display:flex;align-items:center;justify-content:space-between;padding:18px 24px;border-bottom:1px solid #e7ebe7}
.messenger-heading h2{margin:2px 0 0;font:600 25px/1.3 Lora,Georgia,serif;color:#3b5142}
.messenger-heading>span{color:#657568;font-size:14px}
.messenger-page .guest-chat.owner-chat{display:grid;grid-template-columns:minmax(270px,330px) minmax(0,1fr);grid-template-rows:minmax(0,1fr);flex:1;min-height:0;overflow:hidden;background:#fff}
.conversation-list{position:static;inset:auto;width:auto;padding:0;color:inherit;overflow:hidden;grid-column:1;grid-row:1;display:flex;flex-direction:column;min-width:0;min-height:0;background:#fbfcfa;border-right:1px solid #e5e9e2}
.conversation-list-heading{display:flex;align-items:center;justify-content:space-between;padding:20px 18px 12px}
.conversation-kicker{display:block;color:#6a8074;font-size:12px;letter-spacing:.07em;font-weight:700}
.conversation-list-heading h3{margin:2px 0 0;font:600 23px/1.25 Lora,Georgia,serif;color:#294c3d}
.conversation-count{display:grid;place-items:center;min-width:30px;height:30px;border-radius:50%;background:#e8f0e9;color:#315747;font-weight:700;font-size:14px}
.conversation-search{display:flex;align-items:center;gap:9px;margin:8px 14px 12px;padding:0 12px;border:1px solid #e0e6df;border-radius:11px;background:#fff;color:#718177}
.conversation-search input{margin:0!important;padding:10px 0!important;min-height:42px!important;border:0!important;outline:0;background:transparent!important;box-shadow:none!important;font-size:14px!important}
.conversation-items{overflow:auto;overscroll-behavior:contain;padding:2px 8px 12px}
.conversation-item{display:flex;width:100%;min-width:0;gap:11px;align-items:center;justify-content:flex-start;text-align:left;padding:12px 10px;margin:2px 0;border:0;border-radius:12px;background:transparent;color:#244438;font-weight:400}
.conversation-item:hover{filter:none;background:#f0f4ef}
.conversation-item.active{background:#e7f0e9;color:#1e4837}
.conversation-avatar{display:grid;place-items:center;flex:0 0 42px;width:42px;height:42px;border-radius:50%;background:#dceae0;color:#24543e;font-weight:700;font-size:15px}
.conversation-copy{display:block;min-width:0;flex:1}
.conversation-item-top{display:flex;align-items:center;gap:8px;justify-content:space-between}
.conversation-item-top strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;font-weight:650}
.conversation-item-top time{flex:0 0 auto;color:#7a8980;font-size:12px;font-weight:400}
.conversation-preview{display:block;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#718078;font-size:13px}
.conversation-list-empty{padding:24px 14px;text-align:center;color:#748179;font-size:14px}
.conversation-pane{grid-column:2;grid-row:1;display:flex;flex-direction:column;min-width:0;min-height:0;background:#fff}
.conversation-topbar{display:flex;align-items:center;gap:11px;min-height:70px;padding:12px 22px;border-bottom:1px solid #edf0eb;background:#fff}
.conversation-topbar .conversation-avatar{width:40px;height:40px;flex-basis:40px}
.conversation-topbar>div{display:flex;flex-direction:column;min-width:0}
.conversation-topbar strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#294c3d;font-size:15px}
.conversation-topbar>div span{color:#78857d;font-size:13px}
.conversation-back{display:none}
.conversation-pane [role=log]{display:flex;flex:1;flex-direction:column;gap:16px;min-height:0;height:auto;overflow:auto;padding:28px clamp(18px,4vw,56px);background:#f8faf8;overscroll-behavior:contain}
.chat-message{display:flex;flex-direction:column;align-items:flex-start;max-width:min(78%,620px)}
.chat-message.outgoing{align-self:flex-end;align-items:flex-end}
.chat-message small{padding:0 5px 4px;color:#77847c;font-size:12px}
.chat-message p{margin:0;padding:11px 15px;border:1px solid #e3e9e2;border-radius:16px 16px 16px 5px;background:#fff;color:#294438;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere;box-shadow:0 2px 6px #183f3010}
.chat-message.outgoing p{border-color:#245b43;background:#245b43;color:#fff;border-radius:16px 16px 5px 16px}
.chat-empty-state,.conversation-placeholder{display:flex;flex:1;flex-direction:column;align-items:center;justify-content:center;min-width:0;padding:30px;text-align:center;color:#63736a}
.chat-empty-state>span,.conversation-placeholder>span{display:grid;place-items:center;width:58px;height:58px;margin-bottom:14px;border:1px solid #dce8dd;border-radius:50%;background:#edf4ed;color:#315747}
.chat-empty-state b,.conversation-placeholder h3{margin:0 0 4px;color:#365546;font:600 19px/1.35 Lora,Georgia,serif}
.chat-empty-state p,.conversation-placeholder p{margin:0;max-width:340px;color:#738077;font-size:14px}
.conversation-placeholder{grid-column:2;grid-row:1;background:radial-gradient(ellipse at center,#f5f8f5 0%,#fff 68%)}
.chat-error{margin:0;padding:8px 20px;color:#92351c;background:#fff4ef;font-size:14px}
.messenger-page .chat-compose{display:flex;align-items:flex-end;gap:12px;padding:16px 22px 18px;border-top:1px solid #e9eee8;background:#fff}
.messenger-page .chat-compose label{flex:1;min-width:0}
.messenger-page .chat-compose textarea{display:block;width:100%;min-height:46px;max-height:120px;margin:0;padding:12px 14px;border:1px solid #d9e2da;border-radius:13px;background:#f9fbf9;resize:vertical;font-size:15px;line-height:1.45}
.messenger-page .chat-compose textarea:focus{outline:2px solid #aac8b1;outline-offset:1px;background:#fff}
.messenger-page .chat-compose button{min-height:46px;padding:0 17px;border-radius:13px;background:#245b43;color:#fff}
.messenger-page .chat-compose button:disabled{background:#e9eee9;color:#829087}
.visually-hidden{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important;border:0!important}
@media(max-width:900px){main:has(.messenger-page){padding:14px 12px}.messenger-page{height:calc(100dvh - 202px);min-height:430px}.messenger-heading{padding:15px 16px}.messenger-heading>span{display:none}.messenger-page .guest-chat.owner-chat{grid-template-columns:minmax(0,1fr)}.conversation-list{grid-column:1;grid-row:1;border-right:0}.conversation-placeholder{display:none}.messenger-page .guest-chat.owner-chat.has-selection .conversation-list{display:none}.messenger-page .guest-chat.owner-chat.has-selection .conversation-pane{grid-column:1;grid-row:1}.conversation-back{display:inline-flex;width:40px;height:40px;flex:0 0 40px;padding:0;border-radius:50%;background:transparent;color:#315747}.conversation-back:hover{filter:none;background:#eff4ef}.conversation-pane [role=log]{padding:20px 16px}.messenger-page .chat-compose{padding:12px 14px max(14px,env(safe-area-inset-bottom))}.conversation-topbar{min-height:62px;padding:9px 12px}}
@media(max-width:540px){main:has(.messenger-page){padding:8px}.messenger-page{height:calc(100dvh - 188px);min-height:400px;border-radius:14px}.messenger-heading h2{font-size:22px}.conversation-list-heading{padding:16px 15px 10px}.conversation-item{padding:12px 8px}.conversation-pane [role=log]{padding:16px 12px}.chat-message{max-width:88%}.messenger-page .chat-compose{gap:8px;padding:10px 10px max(12px,env(safe-area-inset-bottom))}.messenger-page .chat-compose button{width:46px;padding:0}.messenger-page .chat-compose button span{display:none}}
${typeof __MAIL_CSS__ !== 'undefined' ? __MAIL_CSS__ : ''}
.login .notice{color:#155441}.login .link{color:#155441}
@media(max-width:900px){.owner-exit{grid-area:1/2;padding:6px}.login{margin:5vh auto;padding:22px}}

.section-picker{display:none}
.conversation-topbar{justify-content:flex-start;flex-wrap:nowrap;margin:0}
.conversation-topbar>div{flex:1}
.conversation-search:focus-within{outline:2px solid #316149}
@media(max-width:900px){
  #root>aside>nav{display:none}
  .section-picker{display:block;grid-column:1/-1;background:#123f36;color:white}
  .section-picker select{color:#163f32}
  #root>aside .brand{min-width:0;overflow-wrap:anywhere}
  #root>aside{grid-template-columns:minmax(0,1fr) auto;gap:8px}
  .record-actions{flex-wrap:wrap}
}
`
