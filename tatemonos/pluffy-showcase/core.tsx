/* @arkzen:meta
name: pluffy-showcase
version: 1.5.0
description: Static portfolio site for Pluffy and Pluffy Studio with the v1.1.0 download
auth: false
*/

/* @arkzen:meta:web
title: Pluffy. Where one idea becomes your universe
label: Pluffy
description: Where one idea becomes your universe. Pluffy turns one core.tsx into apps across web, mobile, desktop and more.
favicon: /tatemonos/pluffy-showcase/assets/images/favicon.svg
og:
  title: Pluffy. Where one idea becomes your universe
  description: A single tatemono grows into a complete app. Meet Pluffy Studio.
  image: /tatemonos/pluffy-showcase/assets/images/studio-home.webp
  type: website
twitter:
  card: summary_large_image
  title: Pluffy. Where one idea becomes your universe
  description: A single tatemono grows into a complete app. Meet Pluffy Studio.
  image: /tatemonos/pluffy-showcase/assets/images/studio-home.webp
*/

/* @arkzen:web:style */
.pf-root { --paper:#f1eeea; --ink:#212121; --ink-2:#4a3f3c; --surface:#fbfbfd; --sec:#f3ebe9; --sec-2:#ebe0dd; --primary:#f99e9e; --press:#f58a8a; --soft:#fde6e6; --muted:#6c625f; --faint:#a69a96; --sunk:#f8f3f1; --ok:#2d7a58; --shadow-1:0 1px 2px rgba(74,48,42,.05),0 6px 18px rgba(74,48,42,.07); --shadow-2:0 14px 40px rgba(74,48,42,.18); --r-sm:10px; --r:14px; --r-lg:22px; --ui:system-ui,-apple-system,"Segoe UI Variable Text","Segoe UI",sans-serif; --display:"Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic UI",system-ui,sans-serif; --mono:ui-monospace,"Cascadia Mono","SF Mono",Menlo,Consolas,monospace; font:16px/1.7 var(--ui); color:var(--ink); background:#f1eeea; overflow-x:clip; }
.pf-root * { box-sizing:border-box; }
.pf-root h1, .pf-root h2, .pf-root h3, .pf-root h4, .pf-root p, .pf-root ol, .pf-root figure { margin:0; padding:0; }
.pf-wrap { width:min(1160px,100% - 48px); margin-inline:auto; }
.pf-h1 { font:700 clamp(2rem,4.4vw,2.75rem)/1.15 var(--display); letter-spacing:-.01em; }
.pf-h2 { font:700 clamp(1.5rem,3vw,2rem)/1.25 var(--display); }
.pf-h3 { font:700 1.25rem/1.3 var(--display); }
.pf-muted { color:var(--muted); }
.pf-card { background:#fbfaf8; border-radius:28px; box-shadow:none; }
.pf-btn { display:inline-flex; align-items:center; gap:10px; height:44px; padding:0 22px; border-radius:999px; border:0; font:700 16px var(--display); text-decoration:none; cursor:pointer; transition:background-color .2s ease; }
.pf-btn svg { width:18px; height:18px; flex:none; }
.pf-btn:focus-visible, .pf-root .pf-link:focus-visible { outline:none; box-shadow:0 0 0 2px var(--surface), 0 0 0 4px var(--primary); }
.pf-root .pf-primary { background:var(--primary); color:var(--ink); }
.pf-root .pf-primary:hover { background:var(--press); }
.pf-root .pf-ghost { background:var(--sec-2); color:var(--ink); }
.pf-root .pf-ghost:hover { background:var(--faint); }
.pf-root .pf-link { display:inline-flex; align-items:center; gap:6px; text-decoration:none; color:var(--ink-2); border-radius:8px; }
.pf-root .pf-link:hover { color:var(--ink); text-decoration:underline; }
.pf-link svg { width:16px; height:16px; }
.pf-head { height:72px; display:flex; align-items:center; justify-content:space-between; }
.pf-brand { display:flex; align-items:center; gap:10px; font:700 20px var(--display); text-decoration:none; color:inherit; }
.pf-brand svg { width:26px; height:26px; }
.pf-nav { display:flex; align-items:center; gap:24px; }
.pf-hero { display:flex; flex-direction:column; align-items:center; text-align:center; gap:12px; padding:24px 0 64px; }
.pf-hero p.pf-muted { max-width:60ch; }
.pf-cta { display:flex; flex-direction:column; align-items:center; gap:10px; margin:8px 0 28px; }
.pf-cta-row { display:flex; flex-wrap:wrap; justify-content:center; gap:12px; }
.pf-fine { font-size:14px; color:var(--muted); }
.pf-stage { position:relative; width:100%; aspect-ratio:1120/690; }
.pf-stage:not([data-ready]) .pf-win { visibility:hidden; }
.pf-win { --ink:#f0f1f3; --ink-2:#d5d8de; --surface:#292b2f; --sec:#202124; --sec-2:#414349; --primary:#f99e9e; --press:#e07575; --soft:#414349; --muted:#a3a7af; --faint:#898d95; --sunk:#232529; --ok:#7fd4a8; --shadow-1:0 4px 16px rgba(0,0,0,.2); --shadow-2:0 16px 40px rgba(0,0,0,.35); position:absolute; left:0; top:0; width:1120px; height:690px; transform-origin:0 0; transform:scale(var(--s,1)); background:var(--surface); border-radius:var(--r-lg); box-shadow:var(--shadow-2); overflow:hidden; font:14px/1.5 var(--ui); color:var(--ink); text-align:left; }
.pf-w-title { position:absolute; left:0; right:0; top:0; height:48px; display:flex; align-items:center; gap:8px; padding:0 18px; background:var(--sec); }
.pf-w-title i { width:13px; height:13px; border-radius:50%; }
.pf-w-brand { position:absolute; left:50%; transform:translateX(-50%); display:flex; align-items:center; gap:8px; font:700 15px var(--display); }
.pf-w-brand svg { width:20px; height:20px; }
.pf-w-ta { margin-left:auto; display:flex; gap:4px; }
.pf-w-g { display:inline-flex; align-items:center; gap:7px; height:32px; padding:0 12px; border-radius:999px; font-size:13px; font-weight:500; }
.pf-win svg { width:16px; height:16px; flex:none; }
.pf-w-theme { width:32px; padding:0; }
.pf-w-sheet { position:absolute; left:0; right:0; top:48px; bottom:40px; background:var(--surface); overflow:hidden; }
.pf-v { position:absolute; inset:0; padding:22px 72px 28px 24px; }
.pf-v-ed { visibility:hidden; opacity:0; }
.pf-v-ed.pf-static { visibility:visible; opacity:1; }
.pf-w-nav { position:absolute; z-index:5; top:50%; right:8px; transform:translateY(-50%); display:grid; gap:4px; padding:5px; }
.pf-w-nav button { position:relative; display:grid; place-items:center; width:38px; height:38px; border-radius:11px; color:var(--ink-2); }
.pf-w-nav button.on, .pf-w-nav button:hover { background:var(--soft); }
.pf-w-nav button.on::before { content:''; position:absolute; inset:0; border-radius:inherit; background:var(--soft); }
.pf-w-nav button svg { position:relative; z-index:1; }
.pf-v-home { display:grid; grid-template-columns:300px minmax(0,1fr); gap:28px; padding:22px 64px 22px 24px; }
.pf-home-chat { min-width:0; display:flex; flex-direction:column; min-height:0; }
.pf-home-chat-head { display:flex; align-items:center; justify-content:space-between; height:34px; font-weight:700; }
.pf-home-online { display:inline-flex; align-items:center; gap:6px; color:var(--muted); font-size:11px; font-weight:500; }
.pf-home-online i { width:7px; height:7px; border-radius:50%; background:var(--primary); }
.pf-home-thread { flex:1; min-height:0; padding-top:18px; color:var(--ink-2); font-size:13px; }
.pf-home-thread strong { display:block; margin-bottom:5px; color:var(--ink); font-size:17px; }
.pf-home-idea { display:block; margin-top:9px; padding:8px 10px; border-radius:11px; background:var(--sec); font-size:12px; }
.pf-w-prompt { position:relative; margin-top:auto; min-height:84px; padding:12px 12px 40px; border-radius:16px; background:var(--surface); box-shadow:var(--shadow-1); font-size:13px; }
.pf-typed:empty::before, .pf-ab-ty:empty::before { content:attr(data-ph); color:var(--muted); }
.pf-typed::after { content:''; display:inline-block; width:2px; height:15px; margin-left:1px; background:var(--ink); vertical-align:-3px; }
.pf-w-write { position:absolute; right:8px; bottom:7px; width:28px; height:28px; border-radius:50%; background:var(--primary); display:grid; place-items:center; }
.pf-home-stage { position:relative; min-width:0; display:grid; place-items:center; }
.pf-hana-status { position:absolute; left:50%; top:calc(50% - 146px); transform:translateX(-50%); display:flex; align-items:center; gap:7px; white-space:nowrap; color:var(--muted); font-size:12px; }
.pf-hana-status i { width:7px; height:7px; border-radius:50%; background:var(--faint); }
.pf-hana-status.thinking { color:var(--muted); }
.pf-hana-status.thinking i { background:#b36200; }
.pf-hana-status.speaking { color:var(--press); }
.pf-hana-status.speaking i { background:var(--press); }
.pf-hana-face { position:relative; width:clamp(150px,22vw,230px); aspect-ratio:1; border-radius:50%; background:#f5e5e9; box-shadow:0 30px 45px rgba(0,0,0,.14); animation:pf-hana-bob 4.5s ease-in-out infinite; }
.pf-hana-face i { position:absolute; top:39%; left:33%; width:12%; height:22%; border-radius:50%; background:#212121; }
.pf-hana-face i:last-child { left:57%; }
.pf-hana-float { position:absolute; z-index:5; right:80px; bottom:54px; width:58px; height:58px; border-radius:50%; background:#f5e5e9; box-shadow:0 12px 30px rgba(0,0,0,.18); }
.pf-hana-float i { position:absolute; top:39%; left:33%; width:12%; height:22%; border-radius:50%; background:#212121; }
.pf-hana-float i:last-child { left:57%; }
.pf-music { position:absolute; z-index:3; top:14px; right:54px; width:300px; height:48px; display:flex; align-items:center; gap:8px; padding:5px 8px; border-radius:14px; background:var(--surface); box-shadow:var(--shadow-1); }
.pf-music audio { width:100%; height:36px; }
.pf-composer-text { position:absolute; left:42px; right:42px; top:13px; overflow:hidden; white-space:nowrap; }
.pf-home-mic { position:absolute; left:10px; bottom:11px; color:var(--muted); }
.pf-w-write svg { width:15px; height:15px; }
.pf-hana-busy .pf-hana-face { animation:pf-hana-think 1s ease-in-out infinite; }
@keyframes pf-hana-bob { 50% { transform:translateY(-7px) scale(1.015,.99); } }
@keyframes pf-hana-think { 50% { transform:translateY(-4px) scale(.98,1.02); } }
.pf-w-bar { display:flex; align-items:flex-start; justify-content:space-between; }
.pf-w-bar h3 { font:700 24px/1.2 var(--display); }
.pf-w-btns { display:flex; gap:8px; }
.pf-w-b { display:inline-flex; align-items:center; gap:7px; height:34px; padding:0 16px; border-radius:999px; background:var(--sec); font-weight:500; }
.pf-w-b.p { background:var(--primary); font-weight:700; }
.pf-w-tab { display:inline-block; margin-top:14px; padding:4px 14px; border-radius:999px; background:var(--soft); font-weight:600; }
.pf-w-rail { position:absolute; left:24px; top:124px; width:172px; display:flex; flex-direction:column; gap:4px; }
.pf-w-rail > div { display:flex; flex-direction:column; padding:6px 8px 6px 28px; position:relative; border-radius:12px; }
.pf-w-rail > div::before { content:''; position:absolute; left:8px; top:12px; width:12px; height:12px; border-radius:50%; background:var(--fam); }
.pf-w-rail b { font:600 13px var(--mono); }
.pf-w-rail span { font-size:12px; color:var(--muted); }
.pf-w-code { position:absolute; left:216px; right:22px; top:124px; bottom:36px; padding:16px 0; border-radius:var(--r); background:var(--surface); box-shadow:var(--shadow-1); font:13px/1.7 var(--mono); overflow:hidden; }
.pf-code-l { display:flex; white-space:pre; }
.pf-code-l u { width:44px; text-align:right; padding-right:16px; text-decoration:none; color:var(--faint); flex:none; }
.pf-code-l .t { color:#b0642f; font-weight:700; } .pf-code-l .k { color:#5a4a9c; } .pf-code-l .v { color:var(--ok); }
.pf-rail-i, .pf-code-l, .pf-t-l, .pf-rail-x, .pf-to { visibility:hidden; opacity:0; }
.pf-static .pf-rail-i, .pf-static .pf-code-l { visibility:visible; opacity:1; }
.pf-static .pf-rail-x { visibility:hidden; opacity:0; }
.pf-dock { position:absolute; left:24px; right:52px; bottom:12px; height:200px; background:var(--sunk); border-radius:var(--r-lg); box-shadow:var(--shadow-1); transform:translateY(212px); z-index:4; }
.pf-dock.pf-xl { height:372px; transform:translateY(384px); }
.pf-dock.pf-xl.pf-open { transform:none; }
.pf-w-dh { height:40px; display:flex; align-items:center; justify-content:space-between; padding:0 10px 0 14px; }
.pf-w-dh span { display:inline-flex; align-items:center; height:28px; padding:0 14px; border-radius:999px; background:var(--surface); font-size:13px; font-weight:500; }
.pf-w-chev { display:grid; place-items:center; width:28px; height:28px; border-radius:999px; color:var(--muted); }
.pf-w-term { padding:6px 22px; font:13px/1.8 var(--mono); }
.pf-t-l .ok, .pf-to .ok { color:var(--ok); font-weight:700; } .pf-t-l.m, .pf-to.m { color:var(--muted); } .pf-pr { color:var(--muted); }
.pf-to { color:var(--ink-2); }
.pf-modal { position:absolute; inset:0; z-index:6; background:rgba(33,33,33,.3); display:grid; place-items:center; visibility:hidden; opacity:0; }
.pf-dlg { background:var(--surface); border-radius:var(--r-lg); box-shadow:var(--shadow-2); overflow:hidden; }
.pf-ab { width:760px; height:470px; display:grid; grid-template-columns:270px 1fr; }
.pf-ab-l { background:var(--sec); padding:20px 14px; display:flex; flex-direction:column; gap:6px; }
.pf-ab-l h4 { font:700 20px var(--display); margin:0 6px 6px; }
.pf-ab-s { height:36px; border-radius:999px; background:var(--surface); display:flex; align-items:center; gap:8px; padding:0 14px; font-size:14px; }
.pf-ab-lab { font-size:11px; font-weight:600; color:var(--muted); margin:12px 8px 2px; }
.pf-ab-i { position:relative; padding:7px 10px; border-radius:12px; line-height:1.35; }
.pf-ab-i > * { position:relative; display:block; }
.pf-ab-i b { font:600 13px var(--mono); } .pf-ab-i span { font-size:12px; color:var(--muted); }
.pf-sel { position:absolute !important; inset:0; border-radius:12px; background:var(--surface); box-shadow:var(--shadow-1); visibility:hidden; opacity:0; }
.pf-ab-r { position:relative; }
.pf-ab-r > div { position:absolute; inset:0; display:flex; flex-direction:column; align-items:flex-start; justify-content:center; gap:10px; padding:40px; }
.pf-ab-ph { align-items:center !important; text-align:center; color:var(--muted); }
.pf-ab-d { visibility:hidden; opacity:0; }
.pf-ab-d code { font:700 20px var(--mono); }
.pf-ex { width:800px; padding:28px 32px; display:grid; gap:14px; }
.pf-ex h4 { font:700 22px var(--display); }
.pf-ex-g { display:grid; grid-template-columns:1fr 1fr; gap:14px 32px; align-items:start; }
.pf-ex-f label { display:block; font-weight:600; font-size:13px; margin-bottom:6px; }
.pf-ex-sel { height:40px; padding:0 16px; border-radius:var(--r); background:var(--sec); display:flex; align-items:center; font-size:14px; }
.pf-cb { white-space:nowrap; display:inline-flex; align-items:center; gap:9px; height:34px; padding:0 14px; border-radius:999px; background:var(--sec); font-size:13px; margin-top:12px; }
.pf-cb em { position:relative; width:16px; height:16px; border-radius:5px; background:var(--surface); box-shadow:inset 0 0 0 1.5px var(--faint); display:grid; place-items:center; }
.pf-cb i { width:10px; height:10px; border-radius:3px; background:var(--ink); transform:scale(0); }
.pf-ex-cmd { padding:14px 18px; border-radius:var(--r); background:var(--sunk); font:13px var(--mono); }
.pf-ex-cmd .x { visibility:hidden; opacity:0; }
.pf-ex-foot { display:flex; justify-content:flex-end; gap:8px; margin-top:6px; }
.pf-cursor { position:absolute; left:0; top:0; width:22px; height:22px; display:none; pointer-events:none; z-index:9; filter:drop-shadow(0 2px 3px rgba(33,33,33,.28)); }
.pf-win .pf-cursor { width:22px; height:22px; }
.pf-n { display:grid; place-items:center; width:32px; height:32px; border-radius:50%; background:var(--sec-2); font:700 15px var(--display); color:var(--ink); }
.pf-rc { display:grid; grid-template-columns:5fr 7fr; gap:24px; align-items:start; }
.pf-rc-code { padding:18px 20px 20px; display:flex; flex-direction:column; gap:12px; min-width:0; }
.pf-rc-bar { font:500 13px var(--mono); color:var(--muted); }
.pf-rl { display:flex; font:13px/1.7 var(--mono); white-space:pre; overflow:hidden; }
.pf-rl u { width:36px; text-decoration:none; color:var(--faint); flex:none; text-align:right; padding-right:14px; }
.pf-rl span { flex:none; }
.pf-rl span:last-child { flex:0 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; }
.pf-rl .t { color:#b0642f; font-weight:700; } .pf-rl .k { color:#5a4a9c; } .pf-rl .v { color:var(--ok); }
.pf-rc-blocks { display:grid; grid-template-columns:1fr 1fr; gap:2px 20px; margin-top:6px; }
.pf-rc-blk { display:flex; align-items:center; gap:9px; padding:6px 0; font:500 12px var(--mono); min-width:0; }
.pf-rc-blk b { font-weight:500; overflow:hidden; text-overflow:ellipsis; }
.pf-rc-blk i { width:10px; height:10px; border-radius:50%; flex:none; }
.pf-rc-blk em { margin-left:auto; font-style:normal; color:var(--faint); }
.pf-rc-shot { padding:12px 12px 16px; display:flex; flex-direction:column; gap:12px; min-width:0; }
.pf-rc-img { position:relative; overflow:hidden; border-radius:var(--r); }
.pf-rc-img img { display:block; width:100%; }
.pf-rc-cover { position:absolute; inset:0; background:var(--sec-2); transform-origin:50% 0; }
.pf-rc-shot figcaption { padding:0 8px; font-size:14px; color:var(--muted); text-align:center; }
.pf-scene { height:270vh; }
.pf-sc-stick { position:sticky; top:0; height:100vh; display:flex; flex-direction:column; justify-content:center; gap:16px; padding:16px 0; }
.pf-sc-head { display:flex; justify-content:space-between; align-items:flex-end; gap:12px 40px; flex-wrap:wrap; }
.pf-cs { display:grid; max-width:44ch; color:var(--muted); }
.pf-cs span { grid-area:1/1; opacity:0; transition:opacity .3s ease; }
.pf-cs span.on { opacity:1; color:var(--ink); }
.pf-scene .pf-stage { width:min(100%,calc((100vh - 300px) * 1.622)); margin:0 auto; }
.pf-section { padding:12vh 0 4vh; }
.pf-sec-head { display:flex; flex-direction:column; align-items:flex-start; gap:10px; max-width:62ch; margin-bottom:32px; }
.pf-plat { padding:12px 32px; }
.pf-plat-row { display:grid; grid-template-columns:200px 1fr; gap:16px 32px; padding:22px 0; align-items:center; }
.pf-capability-grid { display:grid; grid-template-columns:5fr 7fr; gap:56px; align-items:start; margin-top:48px; }
.pf-cap-intro { display:flex; flex-direction:column; align-items:flex-start; gap:14px; }
.pf-capability-list { display:grid; gap:16px; }
.pf-capability { padding:24px 28px; display:grid; gap:12px; }
.pf-capability p { color:var(--muted); }
.pf-capability-foot { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
.pf-plat-row h3 { font:700 18px var(--display); }
.pf-plat-row p { font-size:14px; color:var(--muted); line-height:1.5; }
.pf-chips { display:flex; flex-wrap:wrap; gap:8px; }
.pf-chip { display:inline-flex; align-items:center; gap:9px; height:36px; padding:0 14px 0 10px; border-radius:999px; background:var(--paper); font-size:15px; }
.pf-logo { width:20px; height:20px; display:block; }
.pf-lm { display:grid; place-items:center; width:20px; height:20px; border-radius:6px; background:var(--ink-2); color:var(--surface); font:700 11px var(--display); }
.pf-note { margin-top:20px; font-size:15px; color:var(--muted); }
.pf-built { padding:12vh 0 12vh; }
.pf-grid { display:grid; grid-template-columns:5fr 7fr; grid-template-rows:auto auto; gap:24px; align-items:start; }
.pf-grid figure:first-child { grid-row:span 2; }
.pf-fig { padding:12px; }
.pf-fig img { display:block; width:100%; border-radius:var(--r); }
.pf-get { background:var(--ink); color:var(--surface); display:grid; grid-template-columns:1.1fr 1fr; gap:48px; padding:56px; align-items:start; }
.pf-get .pf-muted, .pf-get .pf-fine { color:#cdbcb7; }
.pf-root .pf-get-steps { list-style:none; display:grid; gap:14px; margin:24px 0 32px; }
.pf-get-steps li { display:grid; grid-template-columns:32px 1fr; gap:16px; align-items:start; color:#e8dcd8; }
.pf-get-steps .pf-n { background:#3a302d; color:var(--surface); }
.pf-root .pf-get .pf-ghost { background:#3a302d; color:var(--surface); }
.pf-root .pf-get .pf-ghost:hover { background:#4a3f3c; }
.pf-root .pf-get .pf-link { color:#e8dcd8; }
.pf-code { background:#2c2523; border-radius:var(--r); padding:20px 22px; font:14px/1.9 var(--mono); color:#e8dcd8; overflow-x:auto; }
.pf-foot { display:flex; flex-wrap:wrap; justify-content:space-between; gap:12px 32px; padding:40px 0 48px; font-size:15px; }
.pf-foot nav { display:flex; gap:24px; }
.pf-toast { position:fixed; left:50%; bottom:24px; transform:translate(-50%,24px); opacity:0; background:var(--ink); color:var(--surface); padding:12px 20px; border-radius:var(--r); box-shadow:var(--shadow-2); font-size:15px; z-index:80; transition:transform .3s ease, opacity .3s ease; pointer-events:none; max-width:92vw; }
.pf-toast.on { transform:translate(-50%,0); opacity:1; }
.pf-hid { visibility:hidden; opacity:0; }
.pf-get > div { min-width:0; }
.pf-pair { display:grid; grid-template-columns:minmax(0,1fr) 340px; gap:64px; align-items:center; }
.pf-pair-l { display:flex; flex-direction:column; align-items:flex-start; gap:14px; min-width:0; }
.pf-root .pf-pair-steps { list-style:none; display:grid; gap:14px; margin:8px 0 6px; }
.pf-pair-steps li { display:grid; grid-template-columns:32px minmax(0,1fr); gap:16px; align-items:start; }
.pf-pair-steps code { font:600 .92em var(--mono); background:var(--sec); padding:1px 7px; border-radius:6px; overflow-wrap:anywhere; }
.pf-pterm { width:100%; min-height:176px; background:#2c2523; border-radius:var(--r); padding:16px 20px; font:13px/1.8 var(--mono); color:#e8dcd8; overflow-x:auto; }
.pf-pterm .ln { white-space:pre; }
.pf-pterm .m { color:#b8a8a3; } .pf-pterm .pin { color:var(--primary); font-weight:700; } .pf-pterm .ok { color:#7fd3a8; font-weight:700; } .pf-pterm b { font-weight:700; }
.pf-pstage { position:relative; width:min(100%,320px); aspect-ratio:1/2; margin-inline:auto; }
.pf-pstage:not([data-ready]) .pf-phone { visibility:hidden; }
.pf-phone { position:absolute; left:0; top:0; width:320px; height:640px; transform-origin:0 0; transform:scale(var(--s,1)); background:var(--ink); border-radius:46px; padding:10px; box-shadow:var(--shadow-2); }
.pf-ph-scr { position:relative; width:300px; height:620px; border-radius:36px; overflow:hidden; background:var(--paper); font:14px/1.5 var(--ui); color:var(--ink); text-align:left; }
.pf-ph-cam { position:absolute; top:12px; left:50%; width:10px; height:10px; margin-left:-5px; border-radius:50%; background:var(--ink); z-index:6; }
.pf-ph-s { position:absolute; inset:0; padding:46px 18px 18px; }
.pf-ph-s h4 { font:700 22px/1.2 var(--display); margin:12px 0 6px; }
.pf-ph-s p { font-size:13px; line-height:1.5; color:var(--muted); }
.pf-ph-mark { display:grid; place-items:center; width:44px; height:44px; border-radius:15px; background:var(--soft); }
.pf-ph-mark svg { width:25px; height:25px; }
.pf-ph-brand { margin-top:8px; font-size:10px; font-weight:700; letter-spacing:.18em; text-align:center; }
.pf-ph-c h4 { margin:8px 0 5px; text-align:center; font-size:20px; }
.pf-ph-c > p { margin:0 auto 10px; max-width:230px; text-align:center; font-size:12px; }
.pf-ph-horizon { position:relative; height:64px; margin:4px -18px 8px; overflow:hidden; }
.pf-ph-horizon i { position:absolute; left:50%; transform:translateX(-50%); }
.pf-ph-horizon i:first-child { top:5px; width:78px; height:39px; border-radius:78px 78px 0 0; background:var(--primary); }
.pf-ph-horizon i:nth-child(2) { top:43px; width:100%; height:2px; background:var(--surface); }
.pf-ph-horizon i:last-child { top:50px; width:180px; height:18px; border-radius:50%; background:rgba(249,158,158,.14); }
.pf-ph-group { padding:9px 10px; margin-top:8px; border-radius:14px; background:var(--surface); }
.pf-ph-group b { display:block; font-size:12px; }
.pf-ph-group p { margin:2px 0 6px; font-size:10px; }
.pf-ph-lab { font-weight:700; font-size:11px; margin:7px 0 4px 2px; }
.pf-ph-in { display:flex; align-items:center; min-width:0; height:40px; padding:0 10px; border-radius:var(--r); background:var(--sec); font:11px var(--mono); }
.pf-ph-in span:empty::before { content:attr(data-ph); color:var(--muted); }
.pf-ph-pin-f { letter-spacing:.28em; }
.pf-ph-probe { display:flex; align-items:center; gap:6px; margin:4px 0 0 2px; height:18px; font-size:10px; font-weight:600; color:var(--ok); }
.pf-ph-probe svg { width:16px; height:16px; }
.pf-ph-s .pf-ph-hint { margin:4px 0 0 2px; font-size:10px; }
.pf-ph-btn { margin-top:9px; height:40px; border-radius:999px; background:var(--primary); display:flex; align-items:center; justify-content:center; font:700 13px var(--display); }
.pf-ph-home { padding:36px 14px 70px; }
.pf-ph-home-top { display:flex; align-items:center; justify-content:space-between; font-size:12px; font-weight:700; }
.pf-ph-edit { display:inline-flex; align-items:center; gap:4px; padding:7px 10px; border-radius:999px; background:var(--surface); font-size:10px; }
.pf-ph-face { position:relative; width:68px; height:68px; margin:12px auto 4px; border-radius:50%; background:#f5e5e9; }
.pf-ph-face i { position:absolute; top:39%; left:33%; width:12%; height:22%; border-radius:50%; background:#212121; }
.pf-ph-face i:last-child { left:57%; }
.pf-ph-home > h4 { margin:2px 0 4px; text-align:center; font-size:16px; }
.pf-ph-home > p { margin:0 auto 10px; max-width:245px; text-align:center; font-size:10px; }
.pf-ph-ideas { display:grid; gap:6px; }
.pf-ph-ideas span { display:flex; align-items:center; min-height:38px; padding:0 12px; border-radius:20px; background:var(--surface); font-size:10px; font-weight:600; }
.pf-ph-composer { position:absolute; left:12px; right:12px; bottom:68px; display:flex; align-items:center; justify-content:space-between; min-height:50px; padding:0 10px 0 14px; border:1px solid var(--sec-2); border-radius:25px; background:var(--surface); color:var(--muted); font-size:11px; }
.pf-ph-send { display:grid; place-items:center; width:34px; height:34px; border-radius:50%; background:var(--primary); color:var(--ink); }
.pf-ph-send svg { width:17px; height:17px; }
.pf-ph-tab { position:absolute; left:0; right:0; bottom:0; height:60px; display:flex; background:var(--surface); border-top:1px solid var(--sec-2); }
.pf-ph-tab div { flex:1; min-width:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; font-size:9px; color:var(--muted); }
.pf-ph-tab div.on { color:var(--ink); font-weight:700; }
.pf-ph-tab svg { width:17px; height:17px; }
.pf-tap { position:absolute; left:0; top:0; width:34px; height:34px; margin:-17px 0 0 -17px; border-radius:50%; background:rgba(249,158,158,.55); border:2px solid var(--ink); visibility:hidden; opacity:0; pointer-events:none; z-index:8; }
/* Look and motion taken from the reference portfolio: cream paper with grain, a floating dark pill, very large headings. */
.pf-root { --hero:"Inter Tight","Segoe UI Variable Display","Segoe UI",system-ui,sans-serif; background-color:var(--paper); background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.08'/%3E%3C/svg%3E"); }
.pf-root #platforms, .pf-root #pair, .pf-root #built, .pf-root #download { scroll-margin-top:96px; }
.pf-pill { position:fixed; top:20px; left:50%; transform:translateX(-50%); z-index:60; width:min(320px,calc(100% - 32px)); }
.pf-pill-bar { display:flex; align-items:center; justify-content:space-between; height:60px; padding:0 8px 0 18px; border-radius:22px; background:#111111; color:#f9f6f2; }
.pf-root .pf-pill-brand { display:flex; align-items:center; gap:10px; min-height:44px; font:700 21px/1 var(--hero); letter-spacing:-.02em; color:inherit; text-decoration:none; border-radius:10px; }
.pf-pill-brand svg { width:24px; height:24px; }
.pf-pill-btn { display:grid; place-items:center; width:48px; height:44px; border:0; border-radius:12px; background:#f9f6f2; color:#111111; cursor:pointer; }
.pf-pill-btn:hover { background:#ffffff; }
.pf-pill-btn svg { width:22px; height:22px; }
.pf-pill-btn:focus-visible, .pf-root .pf-pill-brand:focus-visible, .pf-root .pf-menu a:focus-visible { outline:none; box-shadow:0 0 0 2px #111111, 0 0 0 4px var(--primary); }
.pf-menu { display:grid; gap:2px; margin-top:8px; padding:8px; border-radius:22px; background:#111111; color:#f9f6f2; }
.pf-root .pf-menu a { display:flex; align-items:center; justify-content:space-between; gap:12px; min-height:48px; padding:0 16px; border-radius:14px; font:600 18px var(--hero); letter-spacing:-.01em; color:inherit; text-decoration:none; }
.pf-root .pf-menu a:hover { background:#262626; }
.pf-root .pf-menu a.pri { background:var(--primary); color:#111111; }
.pf-root .pf-menu a.pri:hover { background:var(--press); }
.pf-menu svg { width:18px; height:18px; flex:none; }
.pf-root .pf-h1 { font:800 clamp(2.2rem,10.4vw,8.6rem)/.92 var(--hero); letter-spacing:-.045em; text-transform:uppercase; }
.pf-h1 span { display:block; }
.pf-root .pf-h2 { font:800 clamp(2.25rem,7vw,6rem)/.95 var(--hero); letter-spacing:-.04em; }
.pf-root .pf-h3 { font:700 1.5rem/1.2 var(--hero); letter-spacing:-.02em; }
.pf-root .pf-btn { font-family:var(--hero); }
.pf-root .pf-sc-head .pf-h2 { font-size:clamp(2rem,4.6vw,4.25rem); }
.pf-root .pf-cap-intro .pf-h2 { font-size:clamp(2.25rem,5vw,4.5rem); }
.pf-root .pf-pair-l .pf-h2 { font-size:clamp(2.25rem,4.6vw,4.25rem); }
.pf-root .pf-get .pf-h2 { font-size:clamp(2.25rem,4.4vw,3.75rem); }
.pf-hero { padding:112px 0 64px; gap:20px; }
.pf-hero p.pf-muted { max-width:52ch; font-size:clamp(1.05rem,1.6vw,1.3rem); line-height:1.55; }
.pf-hero-meta { width:100%; display:flex; align-items:flex-end; justify-content:space-between; gap:12px 24px; flex-wrap:wrap; text-align:left; margin-top:8px; }
.pf-hero-year { font:800 clamp(2.25rem,7vw,5.5rem)/.9 var(--hero); letter-spacing:-.05em; }
.pf-hero-tag { font:600 14px/1.3 var(--hero); letter-spacing:.06em; text-transform:uppercase; }
.pf-sec-head { max-width:none; }
.pf-sec-head .pf-muted { max-width:56ch; font-size:clamp(1.05rem,1.5vw,1.25rem); line-height:1.55; }
.pf-sec-row { display:flex; align-items:flex-end; justify-content:space-between; gap:20px 32px; flex-wrap:wrap; margin-bottom:40px; }
.pf-sec-row .pf-sec-head { margin-bottom:0; flex:1 1 34rem; max-width:50rem; }
.pf-root .pf-sec-row .pf-h2 { font-size:clamp(2.25rem,6vw,5rem); }
.pf-root .pf-vlink { display:inline-flex; align-items:center; gap:12px; min-height:44px; font:500 18px var(--hero); color:var(--ink); text-decoration:none; border-radius:12px; }
.pf-vlink i { display:grid; place-items:center; width:36px; height:36px; border:1.5px solid var(--ink); border-radius:10px; }
.pf-vlink svg { width:18px; height:18px; }
.pf-root .pf-vlink:hover i { background:var(--ink); color:var(--paper); }
.pf-root .pf-vlink:focus-visible { outline:none; box-shadow:0 0 0 2px var(--paper), 0 0 0 4px var(--primary); }
.pf-scene-r { height:420vh; }
.pf-scene-r .pf-sc-stick { display:grid; place-items:center; align-content:center; gap:0; }
.pf-scene-r .pf-sc-stick > * { grid-area:1/1; }
.pf-intro { display:flex; flex-direction:column; align-items:center; text-align:center; gap:clamp(20px,4vh,40px); width:min(920px,100%); }
.pf-intro-p { font:500 clamp(1.3rem,2.9vw,2.35rem)/1.3 var(--hero); letter-spacing:-.015em; }
.pf-w { color:rgba(17,17,17,.14); }
.pf-rc-wrap { width:100%; visibility:hidden; opacity:0; }
@media (max-width:860px) {
  .pf-nav .pf-link { display:none; }
  .pf-get, .pf-capability-grid, .pf-rc { grid-template-columns:minmax(0,1fr); }
  .pf-pair { grid-template-columns:minmax(0,1fr); gap:40px; }
  .pf-rl.x { display:none; }
  .pf-grid { grid-template-columns:1fr; } .pf-grid figure:first-child { grid-row:auto; }
  .pf-get { padding:32px 24px; }
  .pf-plat-row { grid-template-columns:1fr; gap:10px; padding:16px 0; } .pf-plat { padding:12px 20px; }
  .pf-scene { height:220vh; } .pf-scene .pf-stage { width:100%; }
  .pf-sc-stick { justify-content:center; }
  .pf-scene-r { height:340vh; }
}
@media (max-width:520px) {
  .pf-wrap { width:calc(100% - 32px); }
  .pf-section { padding:8vh 0 3vh; }
  .pf-get { padding:28px 20px; gap:28px; }
  .pf-get-steps li { grid-template-columns:32px minmax(0,1fr); gap:12px; }
  .pf-root .pf-get .pf-cta-row { flex-direction:column; align-items:stretch; }
  .pf-get .pf-cta-row .pf-btn { justify-content:center; width:100%; }
  .pf-root .pf-get .pf-cta-row .pf-link { align-self:center !important; justify-content:center; min-height:44px; }
  .pf-code { font-size:13px; line-height:1.8; padding:16px; white-space:pre-wrap; overflow-wrap:anywhere; }
  .pf-foot { flex-direction:column; gap:12px; padding:32px 0 40px; }
  .pf-foot nav { flex-wrap:wrap; gap:4px 20px; }
  .pf-foot .pf-link { min-height:44px; }
  .pf-pterm { font-size:11px; padding:16px; }
}
@media (max-width:380px) { .pf-pterm { font-size:10px; } }
@media (prefers-reduced-motion: reduce) {
  .pf-btn, .pf-toast, .pf-cs span { transition:none; }
  .pf-scene-r { height:auto; }
  .pf-scene-r .pf-sc-stick { position:static; height:auto; display:flex; flex-direction:column; gap:56px; padding:12vh 0 4vh; }
  .pf-w { color:var(--ink); }
}
/* @arkzen:web:style:end */

/* @arkzen:web:components:shared */

'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Download, Copy, ArrowUpRight, Home, Puzzle, Settings, Plus, Search, Building2, CodeXml, Terminal, ChevronDown, CircleCheck, Upload, Laptop, Moon, ListTree, Smartphone, Mic, Send, MoreHorizontal } from 'lucide-react'

export const REPO_URL = 'https://github.com/Mizumi250/Pluffy'
export const RELEASE_URL = 'https://github.com/Mizumi250/Pluffy/releases/tag/v1.1.0'
export const DOWNLOAD_URL = 'https://github.com/Mizumi250/Pluffy/releases/download/v1.1.0/Pluffy.Studio.Setup.0.1.0.exe'
export const CLONE_CMD = 'git clone https://github.com/Mizumi250/Pluffy.git'
export const FONTS_URL = 'https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700&family=Inter+Tight:wght@500;600;700;800&display=swap'
export const IMG_BASE = '/tatemonos/pluffy-showcase/assets/images/'
export const AZ = '@' + 'arkzen'

const PETAL = 'M0 -2.5 C -6.5 -7 -6.5 -13 -3 -14.5 L 0 -12 L 3 -14.5 C 6.5 -13 6.5 -7 0 -2.5 Z'

export const Mark = () => (
  <svg viewBox="-16 -16 32 32" aria-hidden="true">
    <g fill="#f99e9e">{[0, 72, 144, 216, 288].map((a) => <path key={a} d={PETAL} transform={`rotate(${a})`} />)}</g>
  </svg>
)

export const Logo = ({ id }: { id: string }) => (
  id === 'lynx'
    ? <span className="pf-lm" aria-hidden="true">Ly</span>
    : <img className="pf-logo" src={IMG_BASE + 'logo-' + id + '.svg'} alt="" width={20} height={20} loading="lazy" />
)

export const Chip = ({ id, label }: { id: string; label: string }) => (
  <span className="pf-chip"><Logo id={id} />{label}</span>
)

const RAIL = [['meta', 'Shared', 1, '#b0642f'], ['web:page:index', 'Web', 8, '#c2415b'], ['web:page:menu', 'Web', 19, '#c2415b'], ['web:page:booking', 'Web', 34, '#c2415b']]
const CODE: Array<Array<[string, string]>> = [
  [['t', '/* ' + AZ + ':meta']], [['k', 'name: '], ['v', 'warung-sore']], [['k', 'version: '], ['v', '1.0.0']],
  [['k', 'description: '], ['v', 'Warung menu and a table booking form']], [['k', 'auth: '], ['v', 'false']], [['', '*/']], [['', '']],
  [['t', '/* ' + AZ + ':web:page:index */']], [['t', '/* ' + AZ + ':web:page:layout:guest */']], [['', '']],
  [['', 'const IndexPage = () => (']], [['', '  <main className="menu">...</main>']], [['', ')']],
]

export const Frame = ({ children, dock, modal, active = 'home' }: { children: React.ReactNode; dock?: React.ReactNode; modal?: React.ReactNode; active?: string }) => (
  <div className="pf-win" aria-hidden="true">
    <div className="pf-w-title">
      <i style={{ background: '#ff5f57' }} /><i style={{ background: '#febc2e' }} /><i style={{ background: '#28c840' }} />
      <div className="pf-w-brand"><Mark />Pluffy Studio</div>
      <div className="pf-w-ta"><span className="pf-w-g"><CodeXml />VS Code</span><span className="pf-w-g"><Terminal />CMD</span><span className="pf-w-g pf-w-theme"><Moon /></span></div>
    </div>
    <div className="pf-w-nav" aria-hidden="true">
      <button title="Mizumi JS menu"><ListTree /></button>
      <button className={'pf-side-new' + (active === 'new' ? ' on' : '')} title="Tatemonos"><Building2 /></button>
      <button title="New tatemono"><Plus /></button>
      <button className={'pf-nav-home' + (active === 'home' ? ' on' : '')} title="Home"><Home /></button>
      <button title="Phone"><Smartphone /></button>
      <button title="Extensions"><Puzzle /></button>
      <button title="Engine"><Settings /></button>
      <button title="Terminal"><Terminal /></button>
    </div>
    <div className="pf-w-sheet">{children}</div>
    {active !== 'home' && <div className="pf-hana-float" aria-hidden="true"><i /><i /></div>}
    {dock}
    {modal}
    <svg className="pf-cursor" viewBox="0 0 24 24"><path d="M4 2 L4 19 L8.6 14.8 L11.6 21.6 L14.4 20.4 L11.5 13.8 L18 13.6 Z" fill="#212121" stroke="#fbfbfd" strokeWidth="1.5" strokeLinejoin="round" /></svg>
  </div>
)

export const HomeView = () => (
  <div className="pf-v pf-v-home">
    <div className="pf-home-chat">
      <div className="pf-home-chat-head"><span>Seol-ah Hana</span><span className="pf-home-online"><i />Offline</span></div>
      <div className="pf-home-thread">
        <strong>What shall we make?</strong>
        <span className="pf-home-idea">Make me a clinic booking app</span>
        <span className="pf-home-idea">List my tatemonos</span>
        <span className="pf-home-idea">Check my newest tatemono</span>
      </div>
      <div className="pf-w-prompt">
        <Mic className="pf-home-mic" />
        <div className="pf-composer-text"><span className="pf-typed" data-ph="Ask, describe an app, or type / for a command" /></div>
        <span className="pf-w-write"><Send /></span>
      </div>
    </div>
    <div className="pf-home-stage">
      <div className="pf-hana-status"><i /><span>Double-click to talk</span></div>
      <div className="pf-hana-face" aria-hidden="true"><i /><i /></div>
    </div>
    <div className="pf-music"><audio controls aria-label="Hana music player" /><Search /></div>
  </div>
)

export const EditorView = ({ stat = false, extra = false }: { stat?: boolean; extra?: boolean }) => (
  <div className={'pf-v pf-v-ed' + (stat ? ' pf-static' : '')}>
    <div className="pf-w-bar">
      <div><h3>warung-sore</h3><div style={{ color: 'var(--muted)', fontSize: 13 }}>v1.0.0 · Warung menu and a table booking form</div></div>
      <div className="pf-w-btns">
        <span className="pf-w-b pf-w-check"><CircleCheck />Check</span><span className="pf-w-b pf-w-export"><Upload />Export</span><span className="pf-w-b p pf-w-add"><Plus />Add block</span>
      </div>
    </div>
    <span className="pf-w-tab">core.tsx</span>
    <div className="pf-w-rail">
      {RAIL.map((r) => <div className="pf-rail-i" key={String(r[0])} style={{ ['--fam' as any]: r[3] }}><b>{r[0]}</b><span>{r[1]} · line {r[2]}</span></div>)}
      {extra && <div className="pf-rail-i pf-rail-x" style={{ ['--fam' as any]: '#b0642f' }}><b>database</b><span>Shared · line 52</span></div>}
      {extra && <div className="pf-rail-i pf-rail-x" style={{ ['--fam' as any]: '#6a4fb0' }}><b>api</b><span>Backend · line 61</span></div>}
    </div>
    <div className="pf-w-code">
      {CODE.map((ln, i) => <div className="pf-code-l" key={i}><u>{i + 1}</u>{ln.map((p, j) => <span key={j} className={p[0]}>{p[1]}</span>)}</div>)}
    </div>
  </div>
)

const DockHead = () => <div className="pf-w-dh"><span>Terminal</span><i className="pf-w-chev"><ChevronDown /></i></div>

export const TermHero = () => (
  <div className="pf-dock">
    <DockHead />
    <div className="pf-w-term">
      <div className="pf-t-l">$ mizumi check warung-sore</div>
      <div className="pf-t-l"><span className="ok">✓</span> warung-sore  0 error(s), 0 warning(s)</div>
      <div className="pf-t-l m">1/1 tatemono(s) clean of errors</div>
    </div>
  </div>
)

export const TermStack = () => (
  <div className="pf-dock pf-xl pf-open">
    <DockHead />
    <div className="pf-w-term">
      <div><span className="pf-pr">$ </span><span className="pf-tx" data-t="mizumi web react-vite" /></div>
      <div className="pf-to" data-g="0"><span className="ok">✓</span> Web stack switched: nextjs → react-vite</div>
      <div style={{ height: 10 }} />
      <div><span className="pf-pr">$ </span><span className="pf-tx" data-t="mizumi backend go" /></div>
      <div className="pf-to" data-g="1"><span className="ok">✓</span> Backend switched: laravel → go</div>
      <div className="pf-to m" data-g="1">Tatemonos without a :go variant will be inactive on this backend</div>
      <div style={{ height: 10 }} />
      <div><span className="pf-pr">$ </span><span className="pf-tx" data-t="mizumi stack" /></div>
      {['Web stack:      react-vite  React + Vite', 'App stack:      expo  Expo (SDK 58, Expo Go)', 'Desktop stack:  electron  Electron desktop (wraps the running web stack)', 'Backend:        go  :go  Go (Chi)', 'Database:       sqlite  SQLite (one .sqlite file per tatemono)'].map((l) => <div className="pf-to" data-g="2" key={l} style={{ whiteSpace: 'pre' }}>{l}</div>)}
    </div>
  </div>
)

export const TermExport = () => (
  <div className="pf-dock pf-xl">
    <DockHead />
    <div className="pf-w-term"><div><span className="pf-pr">$ </span><span className="pf-tx" data-t="mizumi export warung-sore react-vite --docker --openapi" /></div></div>
  </div>
)

const ABLOCKS = [['database', 'one table, columns, seeder'], ['api', 'model-backed CRUD resource'], ['routes', 'custom routes with handlers'], ['crud', 'a table and its api resource in one step (database + api)']]

export const AddBlockDialog = () => (
  <div className="pf-modal">
    <div className="pf-dlg pf-ab">
      <div className="pf-ab-l">
        <h4>Add block</h4>
        <div className="pf-ab-s"><Search /><span className="pf-ab-ty" data-t="crud" data-ph="Search blocks" /></div>
        <div className="pf-ab-lab">DATA + API</div>
        {ABLOCKS.map((b) => (
          <div className={'pf-ab-i' + (b[0] === 'crud' ? ' pf-ab-crud' : '')} key={b[0]}>
            {b[0] === 'crud' && <i className="pf-sel" />}<b>{b[0]}</b><span>{b[1]}</span>
          </div>
        ))}
      </div>
      <div className="pf-ab-r">
        <div className="pf-ab-ph"><b>Pick a block</b><span>The list on the left has every block this tatemono can take, with the same rules as mizumi block.</span></div>
        <div className="pf-ab-d"><code>crud</code><span>a table and its api resource in one step (database + api)</span><span className="pf-w-b p pf-ab-go" style={{ marginTop: 12 }}>Add block</span></div>
      </div>
    </div>
  </div>
)

export const ExportDialog = () => (
  <div className="pf-modal">
    <div className="pf-dlg pf-ex">
      <h4>Export project</h4>
      <span style={{ color: 'var(--muted)' }}>Write a standalone web, app, desktop, Godot, Unity or Unreal project.</span>
      <div className="pf-ex-g">
        <div className="pf-ex-f"><label>Tatemono *</label><div className="pf-ex-sel">warung-sore</div></div>
        <div className="pf-ex-f"><label>Target *</label><div className="pf-ex-sel">react-vite (web)</div><span className="pf-cb pf-cb-d"><em><i /></em>Add Dockerfile + docker-compose (web only)</span></div>
        <div className="pf-ex-f"><label>Backend</label><div className="pf-ex-sel">(default)</div><span className="pf-cb pf-cb-o"><em><i /></em>Add OpenAPI docs</span></div>
      </div>
      <div className="pf-ex-cmd">mizumi export warung-sore react-vite<span className="x x-d"> --docker</span><span className="x x-o"> --openapi</span></div>
      <div className="pf-ex-foot"><span className="pf-w-b">Cancel</span><span className="pf-w-b p pf-ex-run">Run</span></div>
    </div>
  </div>
)

export const PairTerm = () => (
  <div className="pf-pterm" id="pair-term" role="img" aria-label="What the laptop prints when the bridge starts: an address, a 6 digit pairing PIN, then a line saying the phone paired.">
    <div className="ln"><span className="m">$ </span><span className="pf-ptx" data-t="node mizumi.js bridge" /></div>
    <div className="ln pf-hid pf-pl-a"><span className="pin">{'✿'} Pluffy bridge</span>{'  '}<span className="m">v1  MIZUMI</span></div>
    <div className="ln pf-hid pf-pl-a m">Address, type one of these in the app:</div>
    <div className="ln pf-hid pf-pl-a">{'  '}<b>192.168.1.37:7471</b>{'  '}<span className="m">Wi-Fi</span></div>
    <div className="ln pf-hid pf-pl-a"><span className="m">Pairing PIN</span>{'   '}<span className="pin">482 915</span>{'   '}<span className="m">(works once, 10 minutes)</span></div>
    <div className="ln pf-hid pf-pl-b"><span className="ok">{'✓'}</span> Paired <b>Phone</b> <span className="m">(3fa9c1d2)</span></div>
  </div>
)

export const PairPhone = () => (
  <div className="pf-phone" aria-hidden="true">
    <div className="pf-ph-scr">
      <i className="pf-ph-cam" />
      <div className="pf-ph-s pf-ph-c">
        <div className="pf-ph-mark"><Mark /></div>
        <div className="pf-ph-brand">PLUFFY STUDIO</div>
        <h4>Your studio, wherever you are.</h4>
        <p>Connect your laptop to bring your projects along.</p>
        <div className="pf-ph-horizon" aria-hidden="true"><i /><i /><i /></div>
        <div className="pf-ph-group">
          <b>1&nbsp; Start the bridge</b>
          <p>In a terminal opened in the Pluffy folder.</p>
          <div className="pf-ph-in">node mizumi.js bridge</div>
        </div>
        <div className="pf-ph-group pf-ph-pair-group">
          <b>2&nbsp; Pair this phone</b>
          <p>Enter the address and one-time PIN printed by the bridge.</p>
          <div className="pf-ph-lab">Laptop address</div>
          <div className="pf-ph-in pf-ph-addr-f"><span className="pf-ph-addr" data-t="192.168.1.37:7471" data-ph="192.168.1.20:7471" /></div>
          <div className="pf-ph-probe pf-hid"><CircleCheck />Found your laptop</div>
          <div className="pf-ph-lab">Pairing PIN</div>
          <div className="pf-ph-in pf-ph-pin-f"><span className="pf-ph-pinv" data-t="482915" data-ph="000 000" /></div>
          <p className="pf-ph-hint">One-time PIN. Expires after 10 minutes.</p>
        </div>
        <div className="pf-ph-btn">Pair with laptop</div>
      </div>
      <div className="pf-ph-s pf-ph-home pf-hid">
        <div className="pf-ph-home-top"><span>Seol-ah Hana</span><span className="pf-ph-edit">Edit off <ChevronDown /></span></div>
        <div className="pf-ph-face"><i /><i /></div>
        <h4>Good evening, Master Mizumi</h4>
        <p>Describe an app and I will write the tatemono. I only touch tatemonos/ and ask before every change.</p>
        <div className="pf-ph-ideas">
          <span>Make me a clinic booking app</span>
          <span>List my tatemonos</span>
          <span>Check my newest tatemono</span>
        </div>
        <div className="pf-ph-composer"><span>Talk to Hana</span><span className="pf-ph-send"><Send /></span></div>
        <div className="pf-ph-tab"><div className="on"><Home />Home</div><div><Building2 />Tatemonos</div><div><ListTree />Commands</div><div><Terminal />Terminal</div><div><MoreHorizontal />More</div></div>
      </div>
      <i className="pf-tap" />
    </div>
  </div>
)

/* @arkzen:web:components:shared:end */

/* @arkzen:web:animation */

import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import React from 'react'

const PROMPT = 'Make me a clinic booking app'

const pluffyShowcaseAnimations = (pageRef: React.RefObject<HTMLDivElement | null>) => {
  gsap.registerPlugin(ScrollTrigger)
  const root = pageRef.current
  if (!root) return () => {}

  // Each Studio window is drawn at 1120 by 690 and scaled to its stage, so its layout never reflows.
  const stages = Array.from(root.querySelectorAll<HTMLElement>('.pf-stage'))
  const fit = () => stages.forEach((st) => { st.querySelector<HTMLElement>('.pf-win')?.style.setProperty('--s', String(st.clientWidth / 1120)); st.setAttribute('data-ready', '1') })
  fit()
  const pstages = Array.from(root.querySelectorAll<HTMLElement>('.pf-pstage'))
  const fitPhones = () => pstages.forEach((st) => { st.querySelector<HTMLElement>('.pf-phone')?.style.setProperty('--s', String(st.clientWidth / 320)); st.setAttribute('data-ready', '1') })
  fitPhones()
  const ro = new ResizeObserver(() => { fit(); fitPhones() })
  stages.forEach((st) => ro.observe(st))
  pstages.forEach((st) => ro.observe(st))
  const late = window.setTimeout(() => ScrollTrigger.refresh(), 900)

  const mm = gsap.matchMedia(root)
  const typeTo = (tl: gsap.core.Timeline, el: HTMLElement | undefined, at: number, dur: number) => {
    if (!el) return
    const full = el.dataset.t ?? '', o = { n: 0 }
    tl.fromTo(o, { n: 0 }, { n: full.length, duration: dur, ease: 'none', onUpdate: () => { el.textContent = full.slice(0, Math.round(o.n)) } }, at)
  }
  const press = (target: gsap.TweenTarget) => gsap.to(target, { scale: 0.93, duration: 0.1, yoyo: true, repeat: 1 })
  const tools = (win: HTMLElement) => {
    const q = gsap.utils.selector(win)
    const at = (sel: string, fx = 0.5, fy = 0.5) => {
      const el = win.querySelector<HTMLElement>(sel)
      if (!el) return { x: 0, y: 0 }
      const r = el.getBoundingClientRect(), w = win.getBoundingClientRect(), k = w.width / 1120
      return { x: (r.left - w.left + r.width * fx) / k, y: (r.top - w.top + r.height * fy) / k }
    }
    return { q, at }
  }
  const setActive = (win: HTMLElement, which: 'home' | 'new') => {
    win.querySelector('.pf-nav-home')?.classList.toggle('on', which === 'home')
    win.querySelector('.pf-side-new')?.classList.toggle('on', which === 'new')
  }

  mm.add('(prefers-reduced-motion: reduce)', () => {
    const hero = root.querySelector<HTMLElement>('#hero-win')
    if (hero) {
      const { q } = tools(hero)
      gsap.set(q('.pf-v-home'), { autoAlpha: 0 }); gsap.set(q('.pf-v-ed, .pf-rail-i, .pf-code-l, .pf-t-l, .pf-side-new'), { autoAlpha: 1 }); gsap.set(q('.pf-dock'), { y: 0 }); setActive(hero, 'new')
    }
    root.querySelectorAll<HTMLElement>('.pf-scene .pf-win').forEach((w) => { const { q } = tools(w); gsap.set(q('.pf-to, .pf-rail-x, .pf-ex-cmd .x'), { autoAlpha: 1 }); q('.pf-tx').forEach((t) => { (t as HTMLElement).textContent = (t as HTMLElement).dataset.t ?? '' }); gsap.set(q('.pf-dock'), { y: 0 }) })
    gsap.set('.pf-rl, .pf-rc-blk, .pf-rc-wrap', { autoAlpha: 1 }); gsap.set('.pf-rc-cover', { autoAlpha: 0 })
    root.querySelectorAll('.pf-cs span').forEach((s, i, all) => s.classList.toggle('on', i === all.length - 1))
    // Pairing: show the finished state on the phone's Home tab.
    const pr = root.querySelector<HTMLElement>('#pair-phone'), pt = root.querySelector<HTMLElement>('#pair-term')
    if (pr) { const pq = gsap.utils.selector(pr); gsap.set(pq('.pf-hid'), { autoAlpha: 1 }); gsap.set(pq('.pf-ph-c'), { autoAlpha: 0 }) }
    if (pt) { gsap.set(gsap.utils.selector(pt)('.pf-hid'), { autoAlpha: 1 }); const c = pt.querySelector<HTMLElement>('.pf-ptx'); if (c) c.textContent = c.dataset.t ?? '' }
  })

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    // Hero: the Studio window runs by itself, and pauses when it is off screen.
    const hero = root.querySelector<HTMLElement>('#hero-win')
    if (hero) {
      const { q, at } = tools(hero)
      const prompt = at('.pf-w-prompt', 0.3, 0.3), write = at('.pf-w-write'), check = at('.pf-w-check'), chev = at('.pf-w-chev'), home = at('.pf-nav-home', 0.4)
      const typed = hero.querySelector<HTMLElement>('.pf-typed')
      const status = hero.querySelector<HTMLElement>('.pf-hana-status')
      const hana = hero.querySelector<HTMLElement>('.pf-home-stage')
      const o = { n: 0 }
      const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.6, defaults: { ease: 'power2.inOut' } })
      tl.set(q('.pf-v-home'), { autoAlpha: 1 }, 0).set(q('.pf-v-ed'), { autoAlpha: 0 }, 0)
        .set(q('.pf-rail-i, .pf-code-l, .pf-t-l'), { autoAlpha: 0 }, 0).set(q('.pf-dock'), { y: 212 }, 0)
        .set(q('.pf-cursor'), { display: 'block', autoAlpha: 0, x: prompt.x + 160, y: prompt.y + 110 }, 0)
        .call(() => { if (typed) typed.textContent = ''; if (status) { status.classList.remove('thinking'); status.querySelector('span')!.textContent = 'Double-click to talk' }; hana?.classList.remove('pf-hana-busy'); setActive(hero, 'home') }, [], 0)
        .to(q('.pf-cursor'), { autoAlpha: 1, x: prompt.x, y: prompt.y, duration: 0.9 }, 0.4)
        .fromTo(o, { n: 0 }, { n: PROMPT.length, duration: 2.4, ease: 'none', onUpdate: () => { if (typed) typed.textContent = PROMPT.slice(0, Math.round(o.n)) } }, 1.5)
        .to(q('.pf-cursor'), { x: write.x, y: write.y, duration: 0.8 }, 4.2)
        .add(() => press(q('.pf-w-write')), 5.1)
        .call(() => { if (status) { status.classList.add('thinking'); status.querySelector('span')!.textContent = 'Hana is thinking' }; hana?.classList.add('pf-hana-busy') }, [], 5.2)
        .to(q('.pf-v-home'), { autoAlpha: 0, duration: 0.3 }, 5.4).to(q('.pf-v-ed'), { autoAlpha: 1, duration: 0.3 }, 5.4)
        .call(() => setActive(hero, 'new'), [], 5.4)
        .to(q('.pf-rail-i'), { autoAlpha: 1, stagger: 0.16, duration: 0.25 }, 5.7)
        .to(q('.pf-code-l'), { autoAlpha: 1, stagger: 0.15, duration: 0.15, ease: 'none' }, 5.8)
        .to(q('.pf-cursor'), { x: check.x, y: check.y, duration: 0.8 }, 7.8)
        .add(() => press(q('.pf-w-check')), 8.7)
        .to(q('.pf-dock'), { y: 0, duration: 0.55, ease: 'power3.out' }, 8.9)
        .to(q('.pf-t-l'), { autoAlpha: 1, stagger: 0.45, duration: 0.2, ease: 'none' }, 9.5)
        .to(q('.pf-cursor'), { x: chev.x, y: chev.y, duration: 0.8 }, 11.6)
        .add(() => press(q('.pf-w-chev')), 12.5)
        .to(q('.pf-dock'), { y: 212, duration: 0.5 }, 12.7)
        .to(q('.pf-cursor'), { x: home.x, y: home.y, duration: 0.8 }, 13.6)
        .to(q('.pf-v-ed'), { autoAlpha: 0, duration: 0.3 }, 14.5).to(q('.pf-v-home'), { autoAlpha: 1, duration: 0.3 }, 14.5)
        .call(() => { if (typed) typed.textContent = ''; if (status) { status.classList.remove('thinking'); status.querySelector('span')!.textContent = 'Double-click to talk' }; hana?.classList.remove('pf-hana-busy'); setActive(hero, 'home') }, [], 14.5)
        .to(q('.pf-cursor'), { autoAlpha: 0, duration: 0.3 }, 14.8)
      ScrollTrigger.create({ trigger: '#hero-win', start: 'top bottom', end: 'bottom top', onToggle: (s) => tl.paused(!s.isActive) })
    }
    gsap.from('#hero-win', { y: 36, opacity: 0, duration: 0.9, ease: 'power3.out' })
    gsap.from('.pf-h1 > span', { y: 56, opacity: 0, duration: 0.9, stagger: 0.12, ease: 'power3.out' })

    // Pairing: the laptop prints a PIN, the phone types it, then the phone drives the laptop. Loops, and pauses off screen.
    const phone = root.querySelector<HTMLElement>('#pair-phone'), pterm = root.querySelector<HTMLElement>('#pair-term')
    if (phone && pterm) {
      const scr = phone.querySelector<HTMLElement>('.pf-ph-scr')!
      const pq = gsap.utils.selector(phone), tq = gsap.utils.selector(pterm)
      const spot = (sel: string, fx = 0.5, fy = 0.5) => {
        const el = phone.querySelector<HTMLElement>(sel)
        if (!el) return { x: 0, y: 0 }
        const r = el.getBoundingClientRect(), w = scr.getBoundingClientRect(), k = w.width / 300
        return { x: (r.left - w.left + r.width * fx) / k, y: (r.top - w.top + r.height * fy) / k }
      }
      const a = spot('.pf-ph-addr-f', 0.88), p = spot('.pf-ph-pin-f', 0.88), b = spot('.pf-ph-btn', 0.7)
      const cmd = pterm.querySelector<HTMLElement>('.pf-ptx'), addr = phone.querySelector<HTMLElement>('.pf-ph-addr'), pin = phone.querySelector<HTMLElement>('.pf-ph-pinv')
      const tap = () => gsap.to(pq('.pf-tap'), { scale: 0.7, duration: 0.1, yoyo: true, repeat: 1 })
      const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.8, defaults: { ease: 'power2.inOut' } })
      tl.set(pq('.pf-hid'), { autoAlpha: 0 }, 0).set(tq('.pf-hid'), { autoAlpha: 0 }, 0)
        .set(pq('.pf-ph-c'), { autoAlpha: 1 }, 0)
        .set(pq('.pf-tap'), { autoAlpha: 0, x: 170, y: 540, scale: 1 }, 0)
        .call(() => { [cmd, addr, pin].forEach((e) => { if (e) e.textContent = '' }) }, [], 0)
      typeTo(tl, cmd ?? undefined, 0.4, 1.4)
      tl.to(tq('.pf-pl-a'), { autoAlpha: 1, stagger: 0.25, duration: 0.2, ease: 'none' }, 2.0)
        .to(pq('.pf-tap'), { autoAlpha: 1, x: a.x, y: a.y, duration: 0.7 }, 3.2)
        .add(tap, 3.95)
      typeTo(tl, addr ?? undefined, 4.1, 1.4)
      tl.to(pq('.pf-ph-probe'), { autoAlpha: 1, duration: 0.25 }, 5.6)
        .to(pq('.pf-tap'), { x: p.x, y: p.y, duration: 0.6 }, 5.9)
        .add(tap, 6.55)
      typeTo(tl, pin ?? undefined, 6.7, 1.0)
      tl.to(pq('.pf-tap'), { x: b.x, y: b.y, duration: 0.6 }, 7.9)
        .add(() => press(pq('.pf-ph-btn')), 8.55)
        .to(tq('.pf-pl-b'), { autoAlpha: 1, duration: 0.2 }, 9.0)
        .to(pq('.pf-ph-c'), { autoAlpha: 0, duration: 0.35 }, 9.1).to(pq('.pf-ph-home'), { autoAlpha: 1, duration: 0.35 }, 9.1)
        .to(pq('.pf-tap'), { autoAlpha: 0, duration: 0.2 }, 9.1)
        .to({}, { duration: 1.8 }, 9.7)
      const st = ScrollTrigger.create({ trigger: '#pair-phone', start: 'top bottom', end: 'bottom top', onToggle: (s) => tl.paused(!s.isActive) })
      tl.paused(!st.isActive)
    }

    // Scenes: a sticky stage, and a timeline the scroll position drives. The caption follows the scroll.
    const scene = (id: string, build: (tl: gsap.core.Timeline, q: ReturnType<typeof gsap.utils.selector>, at: ReturnType<typeof tools>['at']) => void) => {
      const sec = root.querySelector<HTMLElement>('#scene-' + id)
      const win = sec?.querySelector<HTMLElement>('.pf-win') ?? sec
      if (!sec || !win) return
      const { q, at } = tools(win)
      const caps = Array.from(sec.querySelectorAll('.pf-cs span'))
      const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: {
          trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true,
          onUpdate: (s) => { const i = Math.min(caps.length - 1, Math.floor(s.progress * caps.length)); caps.forEach((c, j) => c.classList.toggle('on', j === i)) },
        },
      })
      build(tl, q, at)
    }

    scene('a', (tl, q, at) => {
      const add = at('.pf-w-add'), srch = at('.pf-ab-s', 0.3), crud = at('.pf-ab-crud', 0.4), go = at('.pf-ab-go'), cur = q('.pf-cursor')
      tl.set(cur, { display: 'block', autoAlpha: 0, x: add.x + 140, y: add.y + 120 }, 0)
        .to(cur, { autoAlpha: 1, x: add.x, y: add.y, duration: 0.8 }, 0.2)
        .add(() => press(q('.pf-w-add')), 1.05)
        .to(q('.pf-modal'), { autoAlpha: 1, duration: 0.4 }, 1.25)
        .to(cur, { x: srch.x, y: srch.y, duration: 0.7 }, 1.7)
      typeTo(tl, q('.pf-ab-ty')[0] as HTMLElement, 2.5, 1)
      tl.to(cur, { x: crud.x, y: crud.y, duration: 0.7 }, 3.7)
        .to(q('.pf-sel'), { autoAlpha: 1, duration: 0.2 }, 4.4)
        .to(q('.pf-ab-ph'), { autoAlpha: 0, duration: 0.2 }, 4.4).to(q('.pf-ab-d'), { autoAlpha: 1, duration: 0.3 }, 4.6)
        .to(cur, { x: go.x, y: go.y, duration: 0.7 }, 5.2)
        .add(() => press(q('.pf-ab-go')), 5.95)
        .to(q('.pf-modal'), { autoAlpha: 0, duration: 0.35 }, 6.3)
        .to(q('.pf-rail-x'), { autoAlpha: 1, stagger: 0.25, duration: 0.3 }, 6.6)
        .to(cur, { autoAlpha: 0, duration: 0.3 }, 7.2).to({}, { duration: 0.8 }, 7.6)
    })

    scene('b', (tl, q) => {
      const tx = q('.pf-tx') as HTMLElement[]
      const out = (g: number) => q('.pf-to[data-g="' + g + '"]')
      typeTo(tl, tx[0], 0.3, 1.2); tl.to(out(0), { autoAlpha: 1, duration: 0.2, ease: 'none' }, 1.7)
      typeTo(tl, tx[1], 2.6, 1.2); tl.to(out(1), { autoAlpha: 1, stagger: 0.25, duration: 0.2, ease: 'none' }, 4.0)
      typeTo(tl, tx[2], 5.0, 0.9); tl.to(out(2), { autoAlpha: 1, stagger: 0.18, duration: 0.2, ease: 'none' }, 6.0).to({}, { duration: 1 }, 7.3)
    })

    scene('c', (tl, q, at) => {
      const ex = at('.pf-w-export'), d = at('.pf-cb-d', 0.1), ap = at('.pf-cb-o', 0.1), run = at('.pf-ex-run'), cur = q('.pf-cursor')
      tl.set(cur, { display: 'block', autoAlpha: 0, x: ex.x + 140, y: ex.y + 120 }, 0)
        .to(cur, { autoAlpha: 1, x: ex.x, y: ex.y, duration: 0.8 }, 0.2)
        .add(() => press(q('.pf-w-export')), 1.05)
        .to(q('.pf-modal'), { autoAlpha: 1, duration: 0.4 }, 1.25)
        .to(cur, { x: d.x, y: d.y, duration: 0.8 }, 1.8)
        .to(q('.pf-cb-d i'), { scale: 1, duration: 0.25, ease: 'back.out(2)' }, 2.7).to(q('.x-d'), { autoAlpha: 1, duration: 0.2 }, 2.8)
        .to(cur, { x: ap.x, y: ap.y, duration: 0.7 }, 3.4)
        .to(q('.pf-cb-o i'), { scale: 1, duration: 0.25, ease: 'back.out(2)' }, 4.2).to(q('.x-o'), { autoAlpha: 1, duration: 0.2 }, 4.3)
        .to(cur, { x: run.x, y: run.y, duration: 0.7 }, 4.9)
        .add(() => press(q('.pf-ex-run')), 5.65)
        .to(q('.pf-modal'), { autoAlpha: 0, duration: 0.35 }, 6.0)
        .to(q('.pf-dock'), { y: 0, duration: 0.55, ease: 'power3.out' }, 6.3)
        .to(cur, { autoAlpha: 0, duration: 0.3 }, 6.4)
      typeTo(tl, q('.pf-tx')[0] as HTMLElement, 7.0, 1.6)
      tl.to({}, { duration: 0.8 }, 8.6)
    })

    // Real app. First the words sit in the middle and darken as you scroll, then they leave,
    // then Kairo's own file builds up on the left and the site it made is revealed on the right.
    scene('r', (tl, q) => {
      tl.set(q('.pf-rc-wrap'), { autoAlpha: 0 }, 0)
        .to(q('.pf-w'), { color: '#111111', stagger: 0.1, duration: 0.25, ease: 'none' }, 0.3)
        .to(q('.pf-intro'), { autoAlpha: 0, y: -40, duration: 0.9 }, 6.2)
        .fromTo(q('.pf-rc-wrap'), { y: 48 }, { autoAlpha: 1, y: 0, duration: 0.9 }, 6.9)
        .from(q('.pf-rl'), { autoAlpha: 0, stagger: 0.12, duration: 0.2, ease: 'none' }, 7.6)
        .from(q('.pf-rc-blk'), { autoAlpha: 0, y: 8, stagger: 0.2, duration: 0.3 }, 9.6)
        .to(q('.pf-rc-cover'), { scaleY: 0, duration: 1.4, ease: 'power3.inOut' }, 11.4).to({}, { duration: 1 }, 13.2)
    })

    // Platform rows and capability cards arrive as they are reached.
    gsap.utils.toArray<HTMLElement>('.pf-plat-row, .pf-capability').forEach((el) => {
      gsap.from(el, { y: 28, opacity: 0, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } })
    })
    // Each screenshot card arrives on its own, when you scroll to it.
    gsap.utils.toArray<HTMLElement>('.pf-fig').forEach((el) => {
      gsap.from(el, { y: 56, opacity: 0, scale: 0.97, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } })
    })
  })

  return () => { window.clearTimeout(late); ro.disconnect(); mm.revert() }
}

export const pageVariants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
  exit:    { opacity: 0, y: -8, transition: { duration: 0.2 } },
}

/* @arkzen:web:animation:end */

/* @arkzen:web:page:index */
/* @arkzen:web:page:layout:guest */

const IndexPage = () => {
  const pageRef = useRef<HTMLDivElement>(null)
  const [toast, setToast] = useState('')
  const [menu, setMenu] = useState(false)
  const pillRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    const onDown = (e: PointerEvent) => { if (!pillRef.current?.contains(e.target as Node)) setMenu(false) }
    document.addEventListener('keydown', onKey); document.addEventListener('pointerdown', onDown)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown) }
  }, [menu])

  useEffect(() => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = FONTS_URL
    document.head.appendChild(link)
    return () => { link.remove() }
  }, [])

  useEffect(() => pluffyShowcaseAnimations(pageRef), [])

  const say = (m: string) => { setToast(m); window.setTimeout(() => setToast(''), 3800) }
  const copyClone = async (m: string) => {
    try { await navigator.clipboard.writeText(CLONE_CMD); say(m) }
    catch { say('Could not copy. Run: ' + CLONE_CMD) }
  }
  const PLAN = (f: string) => REPO_URL + '/blob/main/' + f
  const NAV = [['#platforms', 'Capabilities'], ['#pair', 'Pair your phone'], ['#built', 'Built with Pluffy']]
  const INTRO = 'This is Kairo, a 3D circuit board. All 2,298 lines live in one core.tsx. A database table, an API, the script, styles and the page sit in tagged blocks. Save, and the engine builds the site on the right.'

  const REAL: Array<[string | number, Array<[string, string]>]> = [
    [1, [['t', '/* ' + AZ + ':meta']]], [2, [['k', 'name: '], ['v', 'kairo']]], [3, [['k', 'version: '], ['v', '1.0.0']]],
    [4, [['k', 'description: '], ['v', 'Kairo, a 3D circuit board. Wire NAND gates, save the result as a chip, and reuse that chip as a part in bigger circuits.']]],
    [5, [['k', 'auth: '], ['v', 'false']]], [6, [['', '*/']]], ['\u2026', []],
    [15, [['t', '/* ' + AZ + ':database:chips']]], [16, [['k', 'table: '], ['v', 'chips']]], [17, [['k', 'timestamps: '], ['v', 'true']]],
    [18, [['k', 'softDeletes: '], ['v', 'false']]], [19, [['k', 'columns:']]], [20, [['k', '  name:']]], [21, [['k', '    type: '], ['v', 'string']]], [22, [['k', '    length: '], ['v', '60']]],
  ]
  const BLOCKS = [['meta', 1, '#b0642f'], ['meta:web', 8, '#b0642f'], ['database:chips', 15, '#b0642f'], ['api:chips', 48, '#6a4fb0'], ['web:script', 75, '#c2415b'], ['web:style', 1389, '#c2415b'], ['web:components:board', 1507, '#c2415b'], ['web:page:index', 2294, '#c2415b']]
  const platforms = [
    { t: 'Web', n: 'Ten web frameworks and stacks', c: [['nextjs', 'Next.js'], ['vite', 'React + Vite'], ['tanstack', 'TanStack Start'], ['astro', 'Astro'], ['inertia', 'React with Inertia'], ['vue', 'Vue'], ['svelte', 'Svelte'], ['inertia', 'Vue with Inertia'], ['svelte', 'SvelteKit'], ['angular', 'Angular']] },
    { t: 'Mobile', n: 'Expo, React Native, Lynx, Flutter and Android; Flutter and Android builds are not yet verified', c: [['expo', 'Expo'], ['react', 'React Native'], ['lynx', 'Lynx'], ['android', 'Android'], ['kotlin', 'Jetpack Compose']] },
    { t: 'Desktop', n: 'Tauri, Electron, Flutter, Compose Desktop and SwiftUI; Flutter and Compose builds are not yet verified', c: [['tauri', 'Tauri'], ['electron', 'Electron'], ['jetpack', 'Compose Desktop'], ['swift', 'SwiftUI']] },
    { t: 'Games', n: 'Generated from game DSLs', c: [['godot', 'Godot 4'], ['unity', 'Unity'], ['unreal', 'Unreal Engine 5']] },
    { t: 'Backend', n: 'Pick one per project', c: [['laravel', 'Laravel'], ['express', 'Express'], ['fastapi', 'FastAPI'], ['spring', 'Spring Boot'], ['dotnet', 'ASP.NET Core'], ['go', 'Go'], ['rust', 'Rust']] },
    { t: 'Database', n: 'One isolated database per tatemono', c: [['sqlite', 'SQLite'], ['postgres', 'PostgreSQL']] },
  ]
  const capabilities = [
    { t: 'Browser extensions', d: 'Generate WXT-powered Chrome and Firefox Manifest V3 extensions, including popup, side panel, pages, content scripts, background, commands, menus, network rules and translations, with an optional backend.', f: 'PLUFFY_RUN_GUIDE.md', c: [['wxt', 'WXT'], ['react', 'React'], ['vite', 'Vite']] },
    { t: 'Framework-native web pages', d: 'Generate Vue, Nuxt, Svelte, SvelteKit and Angular pages in their own syntax, alongside Vue with Inertia.', f: 'PLUFFY_RUN_GUIDE.md', c: [['vue', 'Vue'], ['nuxt', 'Nuxt'], ['svelte', 'Svelte'], ['angular', 'Angular']] },
    { t: 'Native mobile', d: 'Export Android and iOS projects, including Flutter (Dart) and Jetpack Compose (Kotlin) targets. Flutter and Android builds are generated but not yet verified.', f: 'PLUFFY_RUN_GUIDE.md', c: [['android', 'Android'], ['kotlin', 'Jetpack Compose']] },
    { t: 'Native desktop', d: 'Export Flutter desktop, Compose Desktop for Windows, macOS and Linux, and SwiftUI for macOS. Flutter and Compose builds are not yet verified.', f: 'PLUFFY_RUN_GUIDE.md', c: [['jetpack', 'Compose Desktop'], ['swift', 'SwiftUI']] },
    { t: 'Packages', d: 'Build and verify libraries, CLIs, components, SDKs, types, validators and OpenAPI specs for npm, GitHub Packages, JSR, PyPI, Rust, Go, Java, .NET and PHP.', f: 'PLUFFY_RUN_GUIDE.md', c: [['npm', 'npm'], ['pypi', 'PyPI'], ['rust', 'crates.io'], ['go', 'Go modules'], ['maven', 'Maven Central'], ['nuget', 'NuGet'], ['packagist', 'Packagist']] },
    { t: 'Terminal apps', d: 'Generate TypeScript CLIs and Ink terminal UIs, plus Python command-line programs with Click. Python terminal UIs, games and release files are still in progress.', f: 'PLUFFY_RUN_GUIDE.md', c: [['ts', 'TypeScript + Ink'], ['python', 'Python + Click']] },
    { t: 'Operating systems', d: 'Generate x86_64 Rust kernels with memory, interrupts, scheduling, userland, filesystems and an interactive shell, plus bare aarch64 and riscv64 kernels. Other OS phases remain in progress.', f: 'PLUFFY_RUN_GUIDE.md', c: [['rust', 'Rust'], ['linux', 'Linux']] },
  ]
  const scenes = [
    { id: 'a', h: 'Build the file one block at a time.', caps: ['Open Add block from any tatemono.', 'Search the list. Every block has a plain description.', 'Pick crud: a table and its API in one step.', 'Two blocks land in your file, ready to fill in.'] },
    { id: 'b', h: 'Swap the stack. The file stays put.', caps: ['One command switches the web stack.', 'Another switches the backend.', 'Check what is active. core.tsx never changed.'] },
    { id: 'c', h: 'Take it with you when it is done.', caps: ['Export opens from the editor.', 'Tick Docker for web exports.', 'Tick OpenAPI docs for Postman and Swagger.', 'Run writes a standalone project you can take anywhere.'] },
  ]
  const sceneWin = (id: string) => id === 'a'
    ? <Frame active="new" modal={<AddBlockDialog />}><EditorView stat extra /></Frame>
    : id === 'b'
      ? <Frame active="new" dock={<TermStack />}><EditorView stat /></Frame>
      : <Frame active="new" modal={<ExportDialog />} dock={<TermExport />}><EditorView stat /></Frame>

  return (
    <div ref={pageRef} className="pf-root">
      <div className="pf-wrap">
        <div className="pf-pill" ref={pillRef}>
          <div className="pf-pill-bar">
            <a className="pf-pill-brand" href="#top" onClick={() => setMenu(false)}><Mark />Pluffy</a>
            <button type="button" className="pf-pill-btn" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} aria-controls="pf-menu" onClick={() => setMenu((m) => !m)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></g></svg>
            </button>
          </div>
          {menu && (
            <nav className="pf-menu" id="pf-menu" aria-label="Main">
              {NAV.map((n) => <a key={n[0]} href={n[0]} onClick={() => setMenu(false)}>{n[1]}</a>)}
              <a href={REPO_URL} target="_blank" rel="noreferrer">Source on GitHub<ArrowUpRight /></a>
              <a className="pri" href="#download" onClick={() => setMenu(false)}>Get Studio<Download /></a>
            </nav>
          )}
        </div>

        <section className="pf-hero" id="top">
          <h1 className="pf-h1"><span>Where one idea</span>{' '}<span>becomes your</span>{' '}<span>universe.</span></h1>
          <p className="pf-muted">Pluffy turns one core.tsx, called a tatemono, into a database, a backend, web pages, mobile screens and a desktop shell. Studio is where you write it.</p>
          <div className="pf-cta">
            <div className="pf-cta-row">
              <a className="pf-btn pf-primary" href={DOWNLOAD_URL} onClick={() => { copyClone('Download started. Clone command copied too.') }}><Download />Download for Windows</a>
              <button type="button" className="pf-btn pf-ghost" onClick={() => copyClone('Clone command copied. Paste it in a terminal.')}><Copy />Copy clone command</button>
            </div>
            <p className="pf-fine">v1.1.0 Windows x64 installer.</p>
          </div>
          <div className="pf-hero-meta"><span className="pf-hero-year">&copy;2026</span><span className="pf-hero-tag">/One core.tsx, every platform</span></div>
          <div className="pf-stage" id="hero-win">
            <Frame dock={<TermHero />}><HomeView /><EditorView /></Frame>
          </div>
        </section>
      </div>

      <section className="pf-scene pf-scene-r" id="scene-r">
        <div className="pf-wrap pf-sc-stick">
          <div className="pf-intro">
            <h2 className="pf-h2">Here is a whole app, in one file.</h2>
            <p className="pf-intro-p">{INTRO.split(' ').map((w, i) => <span className="pf-w" key={i}>{w}{' '}</span>)}</p>
          </div>
          <div className="pf-rc-wrap">
          <div className="pf-rc">
            <div className="pf-card pf-rc-code" aria-label="The opening lines and block list of the Kairo tatemono">
              <div className="pf-rc-bar">tatemonos/kairo/core.tsx, 2,298 lines</div>
              <div>
                {REAL.map((r, i) => (
                  <div className={'pf-rl' + (i > 5 ? ' x' : '')} key={i}><u>{r[0]}</u>{r[1].map((p, j) => <span key={j} className={p[0]}>{p[1]}</span>)}</div>
                ))}
              </div>
              <div className="pf-rc-blocks">
                {BLOCKS.map((b) => <div className="pf-rc-blk" key={String(b[0])}><i style={{ background: String(b[2]) }} /><b>{b[0]}</b><em>{b[1]}</em></div>)}
              </div>
            </div>
            <figure className="pf-card pf-rc-shot">
              <div className="pf-rc-img"><img src={IMG_BASE + 'built-kairo.webp'} alt="The Kairo site, built from that file" /><div className="pf-rc-cover" /></div>
            </figure>
          </div>
          </div>
        </div>
      </section>

      {scenes.map((s, n) => (
        <React.Fragment key={s.id}>
          <section className="pf-scene" id={'scene-' + s.id}>
            <div className="pf-wrap pf-sc-stick">
              <div className="pf-sc-head">
                <h2 className="pf-h2">{s.h}</h2>
                <p className="pf-cs">{s.caps.map((c, i) => <span key={c} className={i === 0 ? 'on' : ''}>{c}</span>)}</p>
              </div>
              <div className="pf-stage">{sceneWin(s.id)}</div>
            </div>
          </section>

          {n === 0 && (
            <section className="pf-wrap pf-section" id="platforms">
              <div className="pf-sec-row">
                <div className="pf-sec-head">
                  <h2 className="pf-h2">One tatemono, every place it runs.</h2>
                  <p className="pf-muted">Pick a stack and the same file runs on it. Some backends are further along than others, and the repo keeps a checklist of the gaps.</p>
                </div>
                <a className="pf-vlink" href={PLAN('Documentation/Backend-Feature-Parity.md')} target="_blank" rel="noreferrer">Backend feature reference<i><ArrowUpRight /></i></a>
              </div>
              <div className="pf-card pf-plat">
                {platforms.map((p) => (
                  <div className="pf-plat-row" key={p.t}>
                    <div><h3>{p.t}</h3><p>{p.n}</p></div>
                    <div className="pf-chips">{p.c.map((c) => <Chip key={c[0] + c[1]} id={c[0]} label={c[1]} />)}</div>
                  </div>
                ))}
              </div>
              <div className="pf-capability-grid">
                <div className="pf-cap-intro">
                  <h3 className="pf-h2">More than app stacks.</h3>
                  <p className="pf-muted">Extensions, native projects, packages, terminal programs and kernels grow from the same Tatemono source.</p>
                </div>
                <div className="pf-capability-list">
                  {capabilities.map((c) => (
                    <article className="pf-card pf-capability" key={c.t}>
                      <h3 className="pf-h3">{c.t}</h3>
                      <p>{c.d}</p>
                      <div className="pf-capability-foot">
                        <div className="pf-chips">{c.c.map((chip) => <Chip key={chip[0] + chip[1]} id={chip[0]} label={chip[1]} />)}</div>
                        <a className="pf-link" href={PLAN(c.f)} target="_blank" rel="noreferrer">Run guide<ArrowUpRight /></a>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          )}

          {n === 2 && (
            <section className="pf-wrap pf-section" id="pair">
              <div className="pf-pair">
                <div className="pf-pair-l">
                  <h2 className="pf-h2">Pair your phone. Run it from across the room.</h2>
                  <p className="pf-muted">Your laptop keeps the engine and files. Pair Pluffy Mobile to run commands, chat with Hana, browse tatemonos and edit from your phone.</p>
                  <ol className="pf-pair-steps">
                    <li><span className="pf-n">1</span><span>On the laptop, run <code>node mizumi.js bridge</code>. It prints an address and a 6 digit PIN.</span></li>
                    <li><span className="pf-n">2</span><span>Type the address and the PIN into the app. The PIN works once and expires after 10 minutes.</span></li>
                    <li><span className="pf-n">3</span><span>Start commands from the phone. Output streams back as it runs, and Stop works.</span></li>
                  </ol>
                  <PairTerm />
                  <p className="pf-fine">The link is plain HTTP, so stay on your own Wi-Fi or a private network such as Tailscale.</p>
                  <a className="pf-link" href={REPO_URL + '/tree/main/PluffyStudio/mobile'} target="_blank" rel="noreferrer">How to build the app<ArrowUpRight /></a>
                </div>
                <div className="pf-pstage" id="pair-phone"><PairPhone /></div>
              </div>
            </section>
          )}
        </React.Fragment>
      ))}

      <section className="pf-built pf-wrap" id="built" aria-label="Apps built with Pluffy">
        <div className="pf-grid">
          <figure className="pf-card pf-fig"><img src={IMG_BASE + 'built-kotoba.webp'} alt="Kotoba homepage, built with Pluffy" loading="lazy" /></figure>
          <figure className="pf-card pf-fig"><img src={IMG_BASE + 'built-kairo.webp'} alt="Kairo homepage, built with Pluffy" loading="lazy" /></figure>
          <figure className="pf-card pf-fig"><img src={IMG_BASE + 'built-rubik.webp'} alt="Rubik Solver, built with Pluffy" loading="lazy" /></figure>
        </div>
      </section>

      <section className="pf-wrap" id="download">
        <div className="pf-card pf-get">
          <div>
            <h2 className="pf-h2">Get Pluffy Studio</h2>
            <ol className="pf-get-steps">
              <li><span className="pf-n">1</span><span>Download the v1.1.0 Windows installer.</span></li>
              <li><span className="pf-n">2</span><span>Run the setup file and follow the installation prompts.</span></li>
              <li><span className="pf-n">3</span><span>Launch Pluffy Studio from the installed app shortcut.</span></li>
            </ol>
            <div className="pf-cta-row" style={{ justifyContent: 'flex-start' }}>
              <a className="pf-btn pf-primary" href={DOWNLOAD_URL} onClick={() => { copyClone('Download started. Clone command copied too.') }}><Download />Download for Windows</a>
              <a className="pf-link" style={{ alignSelf: 'center' }} href={RELEASE_URL} target="_blank" rel="noreferrer">Release v1.1.0 notes<ArrowUpRight /></a>
            </div>
          </div>
          <div>
            <p className="pf-muted" style={{ marginBottom: 12 }}>On Mac or Linux, run it from source:</p>
            <div className="pf-code"><div>{CLONE_CMD}</div><div>cd Pluffy/PluffyStudio/gui</div><div>npm install</div><div>npm start</div></div>
            <div className="pf-cta-row" style={{ justifyContent: 'flex-start', marginTop: 16 }}>
              <button type="button" className="pf-btn pf-ghost" onClick={() => copyClone('Clone command copied. Paste it in a terminal.')}><Copy />Copy clone command</button>
            </div>
            <p className="pf-fine" style={{ marginTop: 12 }}>The Windows build is not code signed yet.</p>
          </div>
        </div>
      </section>

      <footer className="pf-wrap pf-foot">
        <span>Pluffy by Mizumi.</span>
        <nav aria-label="Footer"><a className="pf-link" href={REPO_URL} target="_blank" rel="noreferrer">GitHub</a><a className="pf-link" href={RELEASE_URL} target="_blank" rel="noreferrer">Releases</a><a className="pf-link" href={PLAN('PLUFF_GUIDELINES_v14.md')} target="_blank" rel="noreferrer">Language guide</a></nav>
      </footer>

      <div className={'pf-toast' + (toast ? ' on' : '')} role="status" aria-live="polite">{toast}</div>
    </div>
  )
}

/* @arkzen:web:page:index:end */
