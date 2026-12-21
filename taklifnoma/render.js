// Ishlatish: node taklifnoma/render.js [chiqish.mp4] [--tpl template2.html] [--audio audio3.wav] [--frames 0,5,9,15]
// template.html ni 1080x1920 30fps MP4 ga aylantiradi (Instagram Stories).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
(async () => {
  const args = process.argv.slice(2);
  const fi = args.indexOf('--frames');
  const stills = fi >= 0 ? args[fi + 1].split(',').map(Number) : null;
  const ti = args.indexOf('--tpl');
  const tpl = ti >= 0 ? args[ti + 1] : 'template.html';
  const ai = args.indexOf('--audio');
  const audioIn = ai >= 0 ? ['-i', path.resolve(args[ai + 1])] : ['-f', 'lavfi', '-t', String(0), '-i', 'anullsrc=r=44100:cl=stereo'];
  const out = (args[0] && !args[0].startsWith('--') ? args[0] : null) || path.join(__dirname, '..', 'output', 'taklifnoma-temurbek-malika.mp4');
  const FPS = 30;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(__dirname, tpl));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const total = await page.evaluate(() => window.init());
  if (stills) {
    for (const t of stills) {
      await page.evaluate(t => window.render(t), t);
      await page.screenshot({ path: path.join(__dirname, `kadr-${t}.png`) });
    }
    await browser.close(); return;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tk-'));
  const n = Math.round(total * FPS);
  for (let i = 0; i < n; i++) {
    await page.evaluate(t => window.render(t), i / FPS);
    await page.screenshot({ path: path.join(tmp, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 93 });
    if (i % 60 === 0) process.stdout.write(`\r${i}/${n}`);
  }
  await browser.close();
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, 'f%05d.jpg'),
    ...(ai >= 0 ? audioIn : ['-f', 'lavfi', '-t', String(total), '-i', 'anullsrc=r=44100:cl=stereo']),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'medium', '-c:a', 'aac', '-b:a', '192k', '-shortest',
    '-movflags', '+faststart', out]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\nTayyor: ${out} (${total}s)`);
})();
