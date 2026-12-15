// Usage: node animator/render.js animator/episodes/01-ekspozitsiya.json [output/01.mp4]
// Renders an episode JSON to a 1080x1920 30fps MP4 (Instagram Reels format).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

(async () => {
  const epPath = process.argv[2];
  if (!epPath) { console.error('episode json kerak'); process.exit(1); }
  const ep = JSON.parse(fs.readFileSync(epPath, 'utf8'));
  const out = process.argv[3] || path.join(__dirname, '..', 'output', path.basename(epPath, '.json') + '.mp4');
  const FPS = 30;
  const epNum = parseInt(path.basename(epPath), 10) || 0;
  if (ep.theme == null) ep.theme = epNum; // har kuni boshqa rang
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'frames-'));

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(__dirname, 'template.html'));
  const total = await page.evaluate(ep => window.init(ep), ep);
  const n = Math.round(total * FPS);
  for (let i = 0; i < n; i++) {
    await page.evaluate(t => window.render(t), i / FPS);
    await page.screenshot({ path: path.join(tmp, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (i % 60 === 0) process.stdout.write(`\r${i}/${n}`);
  }
  await browser.close();
  fs.mkdirSync(path.dirname(out), { recursive: true });
  // Music: ep.music (file name in animator/music) or rotate by episode name
  const musicDir = path.join(__dirname, 'music');
  const tracks = fs.existsSync(musicDir) ? fs.readdirSync(musicDir).filter(f => f.endsWith('.mp3')).sort() : [];
  let track = ep.music ? path.join(musicDir, ep.music) : null;
  if (!track && tracks.length) {
    track = path.join(musicDir, tracks[epNum % tracks.length]);
  }
  const args = ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, 'f%05d.jpg')];
  if (track && fs.existsSync(track)) {
    const fo = Math.max(0, total - 1.5).toFixed(2);
    args.push('-i', track, '-filter_complex', `[1:a]atrim=0:${total},afade=t=in:d=0.3,afade=t=out:st=${fo}:d=1.5,volume=0.85[a]`,
      '-map', '0:v', '-map', '[a]', '-c:a', 'aac', '-b:a', '192k', '-shortest');
    console.log(`\nMusiqa: ${path.basename(track)}`);
  }
  args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', '-movflags', '+faststart', out);
  execFileSync('ffmpeg', args);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\nTayyor: ${out} (${total}s)`);
})();
