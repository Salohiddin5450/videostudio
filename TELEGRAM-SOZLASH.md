# Telegram: "Salohiddin Photo" yopiq kanalini ulash (5 daqiqa)

Bot o'zi kanal ocha olmaydi (Telegram qoidasi). Kanalni siz ochasiz — qolgan hammasi avtomatik.

## 1. Bot yarating (1 daqiqa)
1. Telegram'da **@BotFather** ni oching → **Start**.
2. `/newbot` yozing.
3. Nomi: `Salohiddin Photo Bot`
4. Username (oxiri `bot` bilan tugashi shart): masalan `salohiddin_photo_bot`
5. BotFather uzun **token** beradi (`123456789:AA...`). Nusxalang. **Hech kimga yubormang.**

## 2. Yopiq kanal oching (1 daqiqa)
1. Telegram → ✏️ (yangi xabar) → **New Channel / Yangi kanal**.
2. Nomi: **Salohiddin Photo**
3. Turi: **Private / Shaxsiy (yopiq)** → Next.
4. Kanal → ⚙️ **Administrators → Add Admin** → botingiz username'ini qidiring → qo'shing.
   **Post Messages / Xabar joylash** ruxsati yoqilgan bo'lsin → Saqlash.

## 3. Tokenni GitHub'ga qo'shing (2 daqiqa)
1. Brauzerda: `github.com/salohiddin5450/videostudio`
2. **Settings → Secrets and variables → Actions → New repository secret**
3. Name: `TELEGRAM_BOT_TOKEN` · Secret: BotFather bergan token → **Add secret**.

## 4. Hamma roliklarni kanalga yuborish
1. Repo → **Actions** → chapda **"Kunlik rolik → Telegram"** → **Run workflow**.
2. "Aniq epizod" maydoniga: `all` → **Run workflow**.
3. 2–5 daqiqada kanalga **16 ta rolik** keladi, har biridan keyin tayyor caption.
4. Bot kanal **ID** sini ham yuboradi (masalan `-100...`). Uni yana bitta secret qilib saqlang:
   Name: `TELEGRAM_CHAT_ID` · Secret: o'sha raqam. (Telegram 24 soatdan keyin unutadi, shuning uchun kerak.)

## 5. Har kuni 08:00
Hech narsa qilish shart emas — har kuni ertalab 08:00 (Toshkent) navbatdagi rolik kanalga keladi.

---
**Muammo bo'lsa:** Actions'dagi qizil ❌ ni bosib, xatoni Claude'ga ko'rsating.
- `Unauthorized` → token noto'g'ri nusxalangan.
- `Chat topilmadi` → bot kanalga **admin** qilinmagan.
- `not enough rights` → botga "Post Messages" ruxsati berilmagan.
