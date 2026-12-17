export const appearanceStyle = `
.brand, .meta, .record-heading {overflow-wrap:anywhere; min-width:0}
.brand{gap:8px;padding-inline:4px;font-size:24px;line-height:1.18}
.brand span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.design,.preview-panel{scroll-margin-top:14px}
button.jump{display:none}
.brand img,.brand svg{width:32px;height:32px;object-fit:contain;flex-shrink:0}
.record-heading {display:flex;gap:12px;align-items:center}
.record-heading img{width:80px;height:55px;object-fit:cover;border-radius:10px}
.record-heading img.staff{border-radius:50%;width:55px;object-position:50% 32%}
.photo-field{display:grid;grid-template-columns:auto minmax(0,1fr);gap:14px;align-items:center;margin:18px 0 10px}
.photo-field input[hidden]{display:none}
.photo-field .row{gap:4px;margin-top:8px}
.photo-field button{font-size:14px;padding:8px 10px;min-height:40px}
.photo-field p{grid-column:1/-1}
.photo-field b{font-size:15px}
.thumb{border:1px dashed #c3d5cb;display:grid;place-items:center;background:#f3f7f3;width:94px;height:76px;border-radius:14px;color:#478371;overflow:hidden}
.thumb img{width:100%;height:100%;min-height:0;object-fit:cover}
.thumb.logo,.thumb.staff{width:76px}
.thumb.staff{border-radius:50%}
.thumb.staff img{object-position:50% 32%}
.thumb.logo img{object-fit:contain}
button.remove-photo{background:none;color:#913526}
.appearance{display:grid;grid-template-columns:minmax(360px, .87fr) minmax(0,1.13fr);gap:24px;align-items:start}
.design article>label{margin-top:14px}
.design small{margin-top:6px}
.design input[type=range]{padding:0;accent-color:#155441}
.design-actions{position:sticky;bottom:8px;display:flex;gap:10px;flex-wrap:wrap;background:white;padding:14px;border-radius:16px;border:1px solid #cbdcd3;box-shadow:0 4px 22px #122c2214;z-index:1}
.design-actions button{flex:1 1 auto;padding:10px 12px}
.design-actions button:disabled{cursor:default}
.presets{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:14px 0 18px}
.presets button{padding:8px;justify-content:start;font-size:14px;gap:7px;min-height:44px}
.presets button[aria-pressed=true], .devices button[aria-pressed=true]{box-shadow:inset 0 0 0 1px #155441;background:#eaf5ee;border-color:#155441}
.presets i{width:23px;height:23px;flex-shrink:0;border:1px solid #102a2520;border-radius:50%}
.color-field{position:relative}
.design .color-field input[type=color]{width:44px;cursor:pointer;position:absolute;bottom:0;left:0;padding:4px;border-radius:10px 0 0 10px}
.design .color-field>input{padding-left:52px;font:15px monospace}
.preview-panel{background:white;padding:18px;border:1px solid #dce5dd;border-radius:20px;position:sticky;top:16px;min-width:0}
.preview-panel h2{margin:0}
.devices{display:flex;gap:6px}
.devices button{padding:10px;background:white;color:#174836;border-color:#d9e6df}
.preview-panel>a{display:inline-flex;align-items:center;gap:5px;font-size:14px;margin-top:10px}
.sample{margin:16px auto;border-radius:14px;border:1px solid #dae3df;background:var(--page);color:var(--page-ink);overflow:hidden;container-type:inline-size;font-family:Vietnam,Arial,sans-serif;overflow-wrap:anywhere}
.sample.phone{max-width:294px}
.sample-top,.sample-switch,.sample-switch>*,.sample-search,.sample-search b{display:flex;align-items:center;gap:1cqw}
.sample-top{padding:1.5cqw 6cqw;line-height:1.15;font-size:1.65cqw}
.sample-top img{width:4cqw;height:4cqw;object-fit:contain}
.sample-top img[src$="lotus.svg"]{filter:var(--default-logo)}
.sample-top b{font:700 2.6cqw var(--serif);max-width:36%;margin-right:auto}
.sample svg{width:1.9cqw;height:1.9cqw}
.sample-hero{position:relative;color:var(--dark);isolation:isolate}
.sample-hero img,.sample-hero:after{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1}
.sample-hero:after{content:'';background:linear-gradient(90deg,#fffbf4fa,#fffbf4d9 37%,transparent 70%)}
.sample-hero>div{padding:5cqw 0 7cqw 6cqw;width:55%}
.sample-hero strong{display:block;font:600 4.6cqw/1.08 var(--serif);letter-spacing:-.035em}
.sample-hero em{color:var(--green);display:block}
.sample-hero p{font-size:1.75cqw;margin:2.1cqw 0}
.sample-switch{width:fit-content;font-size:1.65cqw;background:white;padding:.4cqw;border-radius:25px}
.sample-switch>*{padding:.65cqw 1.4cqw;gap:.4cqw}
.sample-search{position:relative;margin:-4cqw 6cqw 3cqw;padding:1.6cqw;background:white;color:#254237;border-radius:1.5cqw;box-shadow:0 2px 10px #33281015;justify-content:space-between;font-size:1.6cqw}
.sample-switch b,.sample-search b{color:var(--on-primary);background:var(--primary);border-radius:25px}
.sample-search b{padding:1.1cqw;border-radius:1.1cqw}
.sample-title{display:block;margin:0 6cqw 1.5cqw;font:600 3.2cqw var(--serif)}
.sample-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.5cqw;padding:0 6cqw 3cqw}
.sample-cards>div{background:white;color:var(--dark);font-size:1.7cqw;border:1px solid #dde4df;border-radius:1.4cqw;overflow:hidden}
.sample-cards>div>div{aspect-ratio:1.55}
.sample-cards b{display:block;padding:1cqw}
.sample-benefits{padding:1cqw 2cqw;margin:0 6cqw 3cqw;border-radius:1cqw;background:var(--soft);color:var(--dark);text-align:center;font-size:1.7cqw}
.phone .sample-top{padding:3cqw 5cqw;gap:2.6cqw}
.phone .sample-top img{width:9cqw;height:9cqw}
.phone .sample-top b{font-size:5.5cqw;max-width:53%}
.phone svg{width:5cqw;height:5cqw}
.phone .sample-hero>div{padding:7cqw 0 5cqw 5cqw;width:73%}
.phone .sample-hero strong{font-size:7.1cqw}
.phone .sample-hero p{font-size:3.3cqw;margin:3.4cqw 0}
.phone .sample-hero:after{background:linear-gradient(90deg,#fffbf4fa,#fffbf4dd 47%,transparent 88%)}
.phone .sample-switch{font-size:3.3cqw;padding:.8cqw}
.phone .sample-switch>*{padding:1.5cqw 2cqw;gap:1.2cqw}
.phone .sample-search{margin:0 5cqw 4cqw;padding:3cqw;display:grid;gap:1cqw;font-size:3.3cqw;justify-content:stretch;border-radius:3cqw}
.phone .sample-search b{padding:1.6cqw 3cqw;border-radius:2cqw}
.phone .sample-title{font-size:5.9cqw}
.phone .sample-cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:2cqw}
.phone .sample-cards>div,.phone .sample-benefits{font-size:3cqw}
.phone .sample-cards>div{border-radius:3cqw}
.phone .sample-cards b{padding:2cqw}
@media(max-width:1120px){
.appearance button.jump{display:inline-flex;min-height:42px}
.preview-panel .jump{margin-left:12px}
.design-actions .jump{flex:0 0 auto}
.appearance{grid-template-columns:minmax(0,1fr);gap:14px}
.preview-panel{position:static;grid-row:1}
.sample{max-width:680px}
}
@media(max-width:540px){
.brand{font-size:21px}
.preview-panel{padding:12px}
.appearance .grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.design .color-field>input{padding-left:43px;padding-right:2px;font-size:14px!important}
.design .color-field input[type=color]{width:38px}
.design-actions{padding:9px;gap:5px}
.design-actions button{font-size:14px;padding:10px 6px}
.design-actions button.jump{padding-inline:9px}
.photo-field{gap:10px}
.thumb{width:72px}
}

.sample-cta{font-size:1.9cqw;display:inline-block;border-radius:1cqw;background:var(--primary);color:var(--on-primary);padding:1cqw 2cqw;margin-bottom:2cqw}
.phone .sample-cta{font-size:3.6cqw;padding:2cqw 3cqw}
.sample-top,.sample-title{color:var(--page-ink)}
.sample-hero{overflow-wrap:anywhere}
.sample-title{overflow-wrap:anywhere}

.design article>div>label{margin-top:10px}
.design article>div:has(label.check){padding:8px 0 16px;border-bottom:1px solid #e6dbce}
.daily{display:grid;gap:16px;overflow-wrap:anywhere}
.daily article{padding:20px;background:white;border-radius:18px;border:1px solid #e6dbce;min-width:0}
.daily summary{cursor:pointer;padding:12px 0;font-weight:600}
.daily input{max-width:100%}
.print-tn{display:none}
@media print{
body:has(.print-tn) *{visibility:hidden!important}
body .print-tn,body .print-tn *{display:block!important;visibility:visible!important;color:black!important}
body .print-tn{position:fixed;inset:0;background:white;padding:24px;z-index:99999}
body:has(.print-tn) main,body:has(.print-tn) .daily{height:1px;overflow:hidden}
}
`
