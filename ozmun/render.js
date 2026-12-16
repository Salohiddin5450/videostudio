// Usage: node ozmun/render.js [output/nasli-ogoh.mp4] [--preview t1,t2,...]
// Renders ozmun/template.html to a 1920x1080 30fps MP4 with a looped music bed.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');

(async () => {
  const args = process.argv.slice(2);
  const pi = args.indexOf('--preview');
  const preview = pi >= 0 ? args.splice(pi, 2)[1].split(',').map(Number) : null;
  const out = args[0] || path.join(__dirname, '..', 'output', 'nasli-ogoh.mp4');
  const FPS = 30;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(__dirname, 'template.html'));
  await page.evaluate(() => document.fonts.ready);
  const total = await page.evaluate(() => window.init());

  if (preview) {
    const dir = path.join(os.tmpdir(), 'ozmun-preview');
    fs.mkdirSync(dir, { recursive: true });
    for (const t of preview) {
      await page.evaluate(t => window.render(t), t);
      await page.screenshot({ path: path.join(dir, `t${String(t).padStart(6, '0')}.jpg`), type: 'jpeg', quality: 85 });
    }
    await browser.close();
    console.log('preview ->', dir);
    return;
  }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ozmun-frames-'));
  const n = Math.round(total * FPS);
  for (let i = 0; i < n; i++) {
    await page.evaluate(t => window.render(t), i / FPS);
    await page.screenshot({ path: path.join(tmp, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (i % 150 === 0) console.log(`${i}/${n}`);
  }
  await browser.close();

  // Music bed: loop the track with crossfades until it covers the whole video
  const track = path.join(__dirname, '..', 'animator', 'music', process.env.MUSIC || 'lofi-cinematic.mp3');
  const len = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', track]).toString());
  const XF = 4, copies = Math.ceil((total - XF) / (len - XF)) + 1;
  const ins = [], chain = [];
  for (let c = 0; c < copies; c++) ins.push('-i', track);
  let prev = '[0:a]';
  for (let c = 1; c < copies; c++) { chain.push(`${prev}[${c}:a]acrossfade=d=${XF}:c1=tri:c2=tri[x${c}]`); prev = `[x${c}]`; }
  const fo = (total - 3).toFixed(2);
  chain.push(`${prev}atrim=0:${total},afade=t=in:d=1.5,afade=t=out:st=${fo}:d=3,volume=0.8[a]`);
  const bed = path.join(tmp, 'bed.m4a');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...ins, '-filter_complex', chain.join(';'), '-map', '[a]', '-c:a', 'aac', '-b:a', '192k', bed]);

  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, 'f%05d.jpg'), '-i', bed,
    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium',
    '-c:a', 'copy', '-shortest', '-movflags', '+faststart', out]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`Tayyor: ${out} (${total}s)`);
})();
