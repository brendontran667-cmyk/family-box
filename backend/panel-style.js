import { appearanceStyle } from './appearance-style.js'
export const style = `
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
@media(max-width:900px){aside{position:static;width:100%;padding:12px 16px;display:grid;grid-template-columns:1fr auto;align-items:center}.brand{font-size:24px;padding:0}aside a{grid-area:1/2;padding:6px}nav{display:flex;overflow:auto;grid-column:1/-1;margin-top:10px}nav button{padding:9px 12px;font-size:14px}main{margin:0;padding:20px 16px}h1{font-size:27px}.metric{padding:16px}}
@media(max-width:540px){.grid{grid-template-columns:1fr;gap:12px}article,form.editor{padding:15px}.metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.metric strong{font-size:18px}.filters select,.filters input{max-width:none}fieldset{min-width:0}.row>label{flex-basis:120px}}
${appearanceStyle}
main:has(.messenger-page){padding:34px 38px;max-width:1360px}
.messenger-page{height:calc(100dvh - 68px);min-height:480px;display:flex;flex-direction:column;background:#fff;border:1px solid #e6e9e4;border-radius:20px;overflow:hidden;box-shadow:0 8px 28px #233b2910}
.messenger-heading{display:flex;align-items:center;justify-content:space-between;padding:20px 26px;border-bottom:1px solid #e9ece7}
.messenger-heading h2{margin:2px 0 0;font:600 25px/1.3 Lora,Georgia,serif;color:#3b5142}
.messenger-heading>span{color:#657568;font-size:13px}
.messenger-page .guest-chat{display:grid;grid-template-columns:minmax(230px,310px) minmax(0,1fr);grid-template-rows:minmax(0,1fr);flex:1;min-height:0}
.messenger-page .guest-chat>label{grid-column:1;grid-row:1;margin:0;padding:20px 16px;background:#f7f8f5;border-right:1px solid #e5e9e2;color:#405344;font-weight:600}
.messenger-page .guest-chat>label select{width:100%;margin-top:10px;padding:12px;border:1px solid #d9e0d7;border-radius:10px;background:white}
.messenger-page .guest-chat [role=log]{grid-column:2;grid-row:1;min-height:0;overflow:auto;padding:26px clamp(18px,4vw,54px);background:#fbfcfa}
.messenger-page .guest-chat .chat-compose{grid-column:2;grid-row:2;align-self:end;background:white;border-top:1px solid #edf0eb;padding:18px clamp(18px,4vw,54px) 22px}
.messenger-page .guest-chat .chat-welcome{max-width:400px;margin:auto}
.messenger-page .guest-chat .chat-message p{font-size:15px}
.messenger-page .guest-chat>label:not(:has(select)){display:none}
@media(max-width:900px){main:has(.messenger-page){padding:16px 12px}.messenger-page{height:calc(100dvh - 210px);min-height:430px}.messenger-heading{padding:16px}.messenger-heading>span{display:none}.messenger-page .guest-chat{grid-template-columns:minmax(0,1fr)}.messenger-page .guest-chat>label{grid-column:1;grid-row:1;padding:12px 14px;border-right:0;border-bottom:1px solid #e5e9e2}.messenger-page .guest-chat>label select{margin-top:5px}.messenger-page .guest-chat [role=log]{grid-column:1;grid-row:2;padding:18px 14px}.messenger-page .guest-chat .chat-compose{grid-column:1;grid-row:3;padding:12px 14px max(14px,env(safe-area-inset-bottom))}}
${typeof __MAIL_CSS__ !== 'undefined' ? __MAIL_CSS__ : ''}
.login .notice{color:#155441}.login .link{color:#155441}
@media(max-width:900px){.owner-exit{grid-area:1/2;padding:6px}.login{margin:5vh auto;padding:22px}}
`
