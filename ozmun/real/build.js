// Real-footage version of the contest video.
// Usage: node ozmun/real/build.js [fetch|overlays|edit|all]  (default all)
// Footage: Pexels API (free licence). Key is injected by the environment's network secret.
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const shots = JSON.parse(fs.readFileSync(path.join(__dirname, 'shots.json'), 'utf8'));
const WORK = process.env.WORK || path.join(os.tmpdir(), 'ozmun-real');
const FOOT = path.join(WORK, 'footage'), OVL = path.join(WORK, 'overlays');
const OUT = path.join(ROOT, 'output', 'nasli-ogoh-real.mp4');
const XF = 0.6; // crossfade between shots
[FOOT, OVL].forEach(d => fs.mkdirSync(d, { recursive: true }));
const sh = (cmd, args, o = {}) => execFileSync(cmd, args, { maxBuffer: 1 << 28, ...o }).toString();

function fetchFootage() {
  const used = new Set(), credits = [];
  shots.forEach((s, i) => {
    const file = path.join(FOOT, `s${String(i).padStart(2, '0')}.mp4`);
    const metaF = file + '.json';
    if (fs.existsSync(file) && fs.existsSync(metaF)) { const m = JSON.parse(fs.readFileSync(metaF)); used.add(m.id); credits.push(m); return; }
    const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(s.q)}&orientation=landscape&size=medium&per_page=30`;
    const res = JSON.parse(sh('curl', ['-s', '-m', '30', url]));
    if (!res.videos) throw new Error(`Pexels: ${JSON.stringify(res).slice(0, 200)}`);
    const pick = res.videos.find(v => !used.has(v.id) && v.duration >= s.dur + 1 && v.width >= 1280)
              || res.videos.find(v => !used.has(v.id));
    if (!pick) throw new Error('no video for ' + s.q);
    const f = pick.video_files.filter(x => x.file_type === 'video/mp4' && x.width >= 1280)
      .sort((a, b) => Math.abs(a.width - 1920) - Math.abs(b.width - 1920))[0] || pick.video_files[0];
    sh('curl', ['-s', '-L', '-m', '300', '-o', file, f.link]);
    const m = { id: pick.id, q: s.q, url: pick.url, author: pick.user && pick.user.name, duration: pick.duration };
    fs.writeFileSync(metaF, JSON.stringify(m));
    used.add(pick.id); credits.push(m);
    console.log(`${i} ${s.q} -> ${pick.id} (${pick.duration}s, ${f.width}x${f.height}) by ${m.author}`);
  });
  const md = '# Footage credits (Pexels, free licence)\n\n' + credits.map((c, i) => `${i + 1}. ${c.url} — ${c.author}`).join('\n') + '\n';
  fs.writeFileSync(path.join(__dirname, 'CREDITS.md'), md);
}

async function renderOverlays() {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto('file://' + path.join(__dirname, 'overlay.html'));
  for (let i = 0; i < shots.length; i++) {
    await p.evaluate(s => window.show(s), shots[i]);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(OVL, `o${String(i).padStart(2, '0')}.png`), omitBackground: true });
  }
  await b.close();
}

function edit() {
  const seg = path.join(WORK, 'seg'); fs.mkdirSync(seg, { recursive: true });
  const segs = shots.map((s, i) => {
    const n = String(i).padStart(2, '0'), out = path.join(seg, `g${n}.mp4`);
    const src = path.join(FOOT, `s${n}.mp4`), ov = path.join(OVL, `o${n}.png`);
    const srcDur = parseFloat(sh('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]));
    const ss = Math.max(0, Math.min(1, srcDur - s.dur)).toFixed(2);       // skip the first second when possible
    const slow = srcDur - +ss < s.dur ? (s.dur / (srcDur - +ss)) : 1;      // stretch short clips
    const zoom = `scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1`;
    const grade = `eq=contrast=1.06:saturation=0.78:brightness=-0.03,vignette=PI/4.5`;
    const fc = `[0:v]setpts=${slow.toFixed(3)}*(PTS-STARTPTS),fps=30,${zoom},${grade},` +
      `zoompan=z='1+0.04*on/(${s.dur}*30)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=30[v];` +
      `[1:v]format=rgba,fade=t=in:st=0.5:d=0.6:alpha=1[o];[v][o]overlay=0:0,trim=0:${s.dur},format=yuv420p[out]`;
    sh('ffmpeg', ['-y', '-loglevel', 'error', '-ss', ss, '-i', src, '-loop', '1', '-t', String(s.dur), '-i', ov,
      '-filter_complex', fc, '-map', '[out]', '-an', '-c:v', 'libx264', '-crf', '17', '-preset', 'fast', '-r', '30', out]);
    console.log('segment', n);
    return { out, dur: s.dur };
  });
  // crossfade chain
  const ins = segs.flatMap(s => ['-i', s.out]);
  let fc = '', prev = '[0:v]', t = 0;
  for (let i = 1; i < segs.length; i++) {
    t += segs[i - 1].dur - XF;
    fc += `${prev}[${i}:v]xfade=transition=fade:duration=${XF}:offset=${t.toFixed(2)}[x${i}];`;
    prev = `[x${i}]`;
  }
  const total = t + segs[segs.length - 1].dur;
  fc += `${prev}fade=t=in:d=1,fade=t=out:st=${(total - 1.5).toFixed(2)}:d=1.5[v]`;
  const silent = path.join(WORK, 'silent.mp4');
  sh('ffmpeg', ['-y', '-loglevel', 'error', ...ins, '-filter_complex', fc, '-map', '[v]', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', silent]);
  // music bed (looped with crossfades)
  const track = path.join(ROOT, 'animator', 'music', process.env.MUSIC || 'lofi-cinematic.mp3');
  const len = parseFloat(sh('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', track]));
  const AX = 4, copies = Math.ceil((total - AX) / (len - AX)) + 1, ain = [], ach = [];
  for (let c = 0; c < copies; c++) ain.push('-i', track);
  let ap = '[1:a]';
  for (let c = 1; c < copies; c++) { ach.push(`${ap}[${c + 1}:a]acrossfade=d=${AX}[a${c}]`); ap = `[a${c}]`; }
  ach.push(`${ap}atrim=0:${total},afade=t=in:d=1.5,afade=t=out:st=${(total - 3).toFixed(2)}:d=3,volume=0.85[a]`);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, ...ain, '-filter_complex', ach.join(';'), '-map', '0:v', '-map', '[a]',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT]);
  console.log(`Tayyor: ${OUT} (${total.toFixed(1)}s)`);
}

(async () => {
  const step = process.argv[2] || 'all';
  if (step === 'fetch' || step === 'all') fetchFootage();
  if (step === 'overlays' || step === 'all') await renderOverlays();
  if (step === 'edit' || step === 'all') edit();
})();
