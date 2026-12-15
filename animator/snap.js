// Tekshirish uchun: node animator/snap.js <episode.json> <out.png> t1 t2 ... -> kadrlarni bitta varaqqa yig'adi
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const [epPath, out, ...ts] = process.argv.slice(2); const ep = JSON.parse(fs.readFileSync(epPath, 'utf8'));
  ep.theme ??= parseInt(path.basename(epPath), 10) || 0;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file://' + path.join(__dirname, 'template.html'));
  const total = await p.evaluate(ep => window.init(ep), ep);
  const shots = [];
  for (const t of ts) { await p.evaluate(t => window.render(t), +t); shots.push((await p.screenshot({ type: 'jpeg', quality: 80 })).toString('base64')); }
  const sheet = await b.newPage({ viewport: { width: 360 * Math.min(ts.length, 5), height: 640 * Math.ceil(ts.length / 5) } });
  await sheet.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;background:#000">${shots.map((s, i) => `<div style="position:relative"><img src="data:image/jpeg;base64,${s}" width=360 height=640><b style="position:absolute;top:4px;left:6px;color:#0f0;font:20px sans-serif">${ts[i]}</b></div>`).join('')}</body>`);
  await sheet.screenshot({ path: out }); await b.close();
  console.log('total', total, errs.length ? 'ERR ' + errs.join(' | ') : 'ok');
})();
