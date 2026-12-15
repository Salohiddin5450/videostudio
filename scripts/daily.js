// Har kuni navbatdagi epizodni render qilib, Telegram botga caption bilan yuboradi.
// Env: TELEGRAM_BOT_TOKEN (majburiy), TELEGRAM_CHAT_ID (ixtiyoriy — bo'lmasa botga oxirgi yozgan chat),
//      EPISODE (ixtiyoriy — aniq epizod nomi, masalan 05-kinematik-rejim)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const START = '2026-12-16'; // queue.txt dagi 1-epizod shu kuni yuboriladi (Toshkent vaqti)
const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
if (!TOKEN) { console.error('TELEGRAM_BOT_TOKEN yo\'q'); process.exit(1); }
const api = (m) => `https://api.telegram.org/bot${TOKEN}/${m}`;

async function call(method, body) {
  const r = await fetch(api(method), body instanceof FormData ? { method: 'POST', body }
    : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  const j = await r.json();
  if (!j.ok) throw new Error(`${method}: ${j.description}`);
  return j.result;
}

async function chatId() {
  if (process.env.TELEGRAM_CHAT_ID) return process.env.TELEGRAM_CHAT_ID;
  const ups = await call('getUpdates', { limit: 100 });
  const last = ups.reverse().find(u => (u.message || u.channel_post));
  if (!last) throw new Error('Chat topilmadi: botga Telegram\'da /start yozing yoki TELEGRAM_CHAT_ID secretini qo\'shing');
  return (last.message || last.channel_post).chat.id;
}

(async () => {
  const queue = fs.readFileSync(path.join(ROOT, 'animator', 'queue.txt'), 'utf8')
    .split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#'));
  const today = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10); // Asia/Tashkent = UTC+5
  const day = Math.max(0, Math.round((Date.parse(today) - Date.parse(START)) / 864e5));
  const chat = await chatId();
  const name = process.env.EPISODE || queue[day];
  if (!name) {
    await call('sendMessage', { chat_id: chat, text: `⚠️ Rolik navbati tugadi (${queue.length} ta). Claude'dan yangi darslar so'rang — animator/episodes ga qo'shib, queue.txt ni to'ldiradi.` });
    return console.log('Navbat tugadi');
  }
  const epFile = path.join(ROOT, 'animator', 'episodes', name + '.json');
  const ep = JSON.parse(fs.readFileSync(epFile, 'utf8'));
  const out = path.join(ROOT, 'output', name + '.mp4');
  execFileSync('node', [path.join(ROOT, 'animator', 'render.js'), epFile, out], { stdio: 'inherit' });

  if (process.env.WAIT_UNTIL_UTC) { // jadval bo'yicha: 08:00 Toshkent vaqtigacha kutish
    const [h, m] = process.env.WAIT_UNTIL_UTC.split(':').map(Number);
    const t = new Date(); t.setUTCHours(h, m, 0, 0);
    const ms = t - Date.now();
    if (ms > 0 && ms < 3600e3) { console.log(`Kutilmoqda ${Math.round(ms / 1000)} s`); await new Promise(r => setTimeout(r, ms)); }
  }
  const fd = new FormData();
  fd.append('chat_id', String(chat));
  fd.append('video', new Blob([fs.readFileSync(out)], { type: 'video/mp4' }), name + '.mp4');
  fd.append('width', '1080'); fd.append('height', '1920'); fd.append('supports_streaming', 'true');
  fd.append('caption', `🎬 ${day + 1}-kun · ${ep.title}`);
  await call('sendVideo', fd);
  // Caption alohida xabar — nusxalash oson bo'lsin
  await call('sendMessage', { chat_id: chat, text: ep.caption || ep.title });
  console.log(`Yuborildi: ${name}`);
})().catch(e => { console.error(e.message); process.exit(1); });
