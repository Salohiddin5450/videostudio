// Har kuni navbatdagi epizodni render qilib, Telegram botga caption bilan yuboradi.
// Env: TELEGRAM_BOT_TOKEN (majburiy), TELEGRAM_CHAT_ID (ixtiyoriy — bo'lmasa botga oxirgi yozgan chat),
//      EPISODE (ixtiyoriy — aniq epizod nomi, masalan 05-kinematik-rejim; "all" = hamma tayyor roliklar birdaniga)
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
  if (process.env.TELEGRAM_CHAT_ID) return { id: process.env.TELEGRAM_CHAT_ID, found: false };
  // Secret yo'q bo'lsa: bot admin qilingan kanalni (yoki guruhni / botga yozgan chatni) getUpdates'dan topamiz.
  const ups = await call('getUpdates', { limit: 100, allowed_updates: ['message', 'my_chat_member', 'channel_post'] });
  const chats = ups.map(u => (u.my_chat_member || u.message || u.channel_post || {}).chat).filter(Boolean).reverse();
  const chat = chats.find(c => c.type === 'channel') || chats.find(c => c.type === 'group' || c.type === 'supergroup') || chats[0];
  if (!chat) throw new Error("Chat topilmadi: botni yopiq kanalga admin qilib qo'shing (yoki TELEGRAM_CHAT_ID secretini qo'shing)");
  return { id: chat.id, found: true };
}

(async () => {
  const queue = fs.readFileSync(path.join(ROOT, 'animator', 'queue.txt'), 'utf8')
    .split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#'));
  const today = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10); // Asia/Tashkent = UTC+5
  const day = Math.max(0, Math.round((Date.parse(today) - Date.parse(START)) / 864e5));
  const c = await chatId();
  const chat = c.id;
  if (c.found) {
    console.log(`Topilgan chat ID: ${chat}`);
    await call('sendMessage', { chat_id: chat, text: `✅ Bot ulandi. Bu chat ID si: ${chat}\nUni GitHub'da TELEGRAM_CHAT_ID secreti sifatida saqlang — shunda har kuni aniq shu kanalga keladi.` });
  }
  const sendOne = async (name, label, render) => {
    const epFile = path.join(ROOT, 'animator', 'episodes', name + '.json');
    const ep = JSON.parse(fs.readFileSync(epFile, 'utf8'));
    const out = path.join(ROOT, 'output', name + '.mp4');
    if (render || !fs.existsSync(out))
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
    fd.append('caption', `🎬 ${label} · ${ep.title}`);
    await call('sendVideo', fd);
    // Caption alohida xabar — nusxalash oson bo'lsin
    await call('sendMessage', { chat_id: chat, text: ep.caption || ep.title });
    console.log(`Yuborildi: ${name}`);
  };

  if (process.env.EPISODE === 'all') { // hamma roliklar navbat tartibida, tayyor MP4 bo'lsa qayta render qilinmaydi
    await call('sendMessage', { chat_id: chat, text: `📦 Hamma tayyor roliklar: ${queue.length} ta. Har biridan keyin caption keladi.` });
    for (let k = 0; k < queue.length; k++) {
      await sendOne(queue[k], `${k + 1}/${queue.length}`, false);
      await new Promise(r => setTimeout(r, +(process.env.GAP||4000))); // Telegram limitlari uchun
    }
    return;
  }
  const name = process.env.EPISODE || queue[day];
  if (!name) {
    await call('sendMessage', { chat_id: chat, text: `⚠️ Rolik navbati tugadi (${queue.length} ta). Claude'dan yangi darslar so'rang — animator/episodes ga qo'shib, queue.txt ni to'ldiradi.` });
    return console.log('Navbat tugadi');
  }
  await sendOne(name, `${day + 1}-kun`, true);
})().catch(e => { console.error(e.message); process.exit(1); });
