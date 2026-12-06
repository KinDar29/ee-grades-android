const fs = require('fs');
const PAGES = require('./gens.js');
const lib = fs.readFileSync(__dirname + '/lib.js', 'utf8');
const engine = fs.readFileSync(__dirname + '/engine.js', 'utf8');
const gensSrc = fs.readFileSync(__dirname + '/gens.js', 'utf8');
const TNET = `<div class="fig"><svg viewBox="0 0 520 200" role="img" aria-label="T-network">
<path class="wire" d="M60,40 H150 M230,40 H290 M290,40 H370 M450,40 H480 V80 M480,120 V170 H60 V120 M60,80 V40 M290,40 V70 M290,150 V170"/>
<rect class="box" x="150" y="26" width="80" height="28" rx="3"/><text class="lbl" x="190" y="45" text-anchor="middle">Z₁</text>
<rect class="box" x="370" y="26" width="80" height="28" rx="3"/><text class="lbl" x="410" y="45" text-anchor="middle">Z₂</text>
<rect class="box" x="276" y="70" width="28" height="80" rx="3"/><text class="lbl" x="318" y="115">Z₃</text>
<circle class="src" cx="60" cy="100" r="20"/><text class="lbl" x="60" y="96" text-anchor="middle">+</text><text class="lbl" x="60" y="114" text-anchor="middle">−</text><text class="lbl" x="22" y="105">V₁</text>
<circle class="src" cx="480" cy="100" r="20"/><text class="lbl" x="480" y="96" text-anchor="middle">+</text><text class="lbl" x="480" y="114" text-anchor="middle">−</text><text class="lbl" x="506" y="105">V₂</text>
<circle class="node" cx="290" cy="40" r="4"/><text class="lbl" x="290" y="28" text-anchor="middle">a</text>
<circle class="node" cx="290" cy="170" r="4"/><text class="val" x="290" y="192" text-anchor="middle">reference</text>
<path class="ma" d="M150,95 a32,32 0 1,1 0.1,0"/><text class="mb" x="178" y="132">I₁ ↻</text>
<path class="ma" d="M380,95 a32,32 0 1,1 0.1,0"/><text class="mb" x="408" y="132">I₂ ↻</text>
</svg></div>`;
const CSS = `
  :root { --bg:#fff; --text:#1d2420; --muted:#5d6b63; --line:#d9e1dc; --soft:#f3f7f4; --accent:#1f6b45; --accent-soft:#e3f1e8; --blue:#1f5fa8; --red:#b3392f; --gold:#9a6a00; --wire:#26302b; }
  @media (prefers-color-scheme: dark) { :root { --bg:#121815; --text:#e6ece8; --muted:#9aa9a0; --line:#2c3a32; --soft:#18211c; --accent:#6fcf97; --accent-soft:#1b2c22; --blue:#7fb2ef; --red:#f08a80; --gold:#e2b44c; --wire:#d5ddd8; } }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: var(--bg); color: var(--text); }
  body { font: 15.5px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; padding: 4px 2px 24px; }
  .wrap { max-width: 860px; margin: 0 auto; }
  h1 { font-size: 24px; line-height: 1.25; margin: 4px 0 6px; }
  .kicker { color: var(--accent); font-weight: 700; font-size: 12.5px; letter-spacing: .04em; text-transform: uppercase; }
  .muted { color: var(--muted); }
  p { margin: 8px 0; }
  .fig { border: 1px solid var(--line); border-radius: 10px; padding: 10px; margin: 12px 0; }
  .fig svg { width: 100%; max-width: 560px; height: auto; display: block; margin: 0 auto; }
  .wire { stroke: var(--wire); stroke-width: 2.4; fill: none; } .box, .src { fill: var(--bg); stroke: var(--wire); stroke-width: 2.4; }
  .lbl { fill: var(--text); font: 600 15px system-ui, sans-serif; } .val { fill: var(--muted); font: 13px system-ui, sans-serif; }
  .ma { stroke: var(--blue); stroke-width: 2; fill: none; } .mb { fill: var(--blue); font: 700 14px system-ui, sans-serif; } .node { fill: var(--wire); }
  .cq { border: 1px solid var(--line); border-radius: 10px; padding: 12px 14px; margin: 12px 0; }
  .cq.good-q { border-color: var(--accent); } .cq.bad-q { border-color: var(--red); }
  .cq-q { display: flex; gap: 10px; } .cq-no { flex: none; width: 26px; height: 26px; border-radius: 50%; background: var(--accent-soft); color: var(--accent); font-weight: 700; display: grid; place-items: center; font-size: 13px; }
  .cq-ch { display: grid; gap: 6px; margin: 10px 0 4px 36px; }
  .cq-opt { display: flex; gap: 10px; align-items: flex-start; padding: 7px 10px; border: 1px solid var(--line); border-radius: 8px; cursor: pointer; }
  .cq-opt:hover { background: var(--soft); } .cq-opt input { margin-top: 5px; }
  .cq-l { font-weight: 700; color: var(--muted); min-width: 14px; }
  .show-ans .cq-opt.is-key { border-color: var(--accent); background: var(--accent-soft); }
  .st { margin-left: 36px; font-size: 14px; min-height: 4px; } .why { display: none; margin: 6px 0 0 36px; font-size: 14px; background: var(--soft); border-radius: 8px; padding: 8px 10px; }
  .show-ans .why { display: block; }
  .good { color: var(--accent); font-weight: 700; } .bad { color: var(--red); font-weight: 700; }
  .score { font-size: 16px; font-weight: 700; margin: 8px 0; }
  .tools { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 12px 0 4px; }
  button { font: inherit; font-size: 14px; padding: 7px 14px; border-radius: 8px; border: 1px solid var(--line); background: var(--soft); color: var(--text); cursor: pointer; }
  button.primary { background: var(--accent); border-color: var(--accent); color: var(--bg); font-weight: 600; }`;
fs.mkdirSync(__dirname + '/out', { recursive: true });
const keys = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PAGES);
for (const key of keys) {
  const pg = PAGES[key];
  // only this page's generators go into the file
  const gens = `var PAGES = {}; var sub = function (a, b) { return a + '<sub>' + b + '</sub>'; }; var Ohm = ' Ω';\n` +
    gensSrc.split(/\n(?=\/\* -{10,})/).filter(b => b.includes(`PAGES['${key}']`)).join('\n') +
    `\nvar GENS = PAGES['${key}'].gens;`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${pg.title.replace(/<[^>]+>/g, '')}</title>
<style>${CSS}
</style>
</head>
<body>
<div class="wrap">
  <div class="kicker">${pg.kicker}</div>
  <h1>${pg.title}</h1>
  <p>${pg.intro}</p>
  ${pg.figure === 'tnet' ? TNET : ''}
  <p class="muted" style="font-size:14px">Concept check: five questions drawn at random, with new numbers each set. Choose an answer for each, then press ✓ Check. Your answers are not saved or graded; this is for practice.</p>
  <div id="questions"></div>
  <div class="score" id="score"></div>
  <div class="tools">
    <button class="primary" id="btnCheck">✓ Check</button>
    <button id="btnShow">Show answers</button>
    <button id="btnNew">🎲 New set</button>
  </div>
</div>
<script>
${lib}
${gens}
${engine}
</script>
</body>
</html>
`;
  fs.writeFileSync(__dirname + '/out/' + key + '.html', html);
}
console.log('built', keys.length);
