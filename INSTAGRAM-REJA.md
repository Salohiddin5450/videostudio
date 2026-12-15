# @salohiddin.photo — Instagram kontent rejasi

**Maqsad:** foto va videoga endi kirib kelayotganlar uchun foydali sahifa bo'lish. Oddiy narsalardan boshlab, asta-sekin murakkabroq mavzularga o'tamiz.

**Auditoriya:** telefonda yoki birinchi kamerasida suratga oluvchi yoshlar, montajni o'rganmoqchi bo'lganlar, kelajakdagi mijozlar (to'y, portret, reklama).

---

## 1. Kontent turlari (haftalik aralashma)

| Tur | Kim qiladi | Haftada | Nima uchun |
|---|---|---|---|
| **Animatsion dars (Reels)** | Claude — `animator/` orqali | 3–4 ta | Saqlash (save) va ulashishni oshiradi, sahifani "foydali" qiladi |
| **Kadr ortida / jarayon** | Siz — kamera yoki iPhone | 1–2 ta | Ishonch: siz haqiqiy amaliyotchisiz |
| **Oldin / keyin (montaj, rang)** | Siz | 1 ta | Mahoratingizni ko'rsatadi, mijoz olib keladi |
| **Karusel (rasmlar + qisqa maslahat)** | Siz rasm, Claude matn | 1 ta | Saqlanadi, qidiruvda chiqadi |
| **Story (so'rovnoma, savol)** | Siz | har kuni | Faol obunachilar, algoritm |

**Qoida:** har bir video 1 ta aniq g'oya, 15–30 soniya, birinchi 2 soniyada muammo ("Rasmlaring xira?").

---

## 2. Yangi boshlovchilar uchun 30 kunlik reja

**1-hafta — Asoslar (kamera)**
1. Ekspozitsiya uchburchagi ✅ *(tayyor: `output/01-ekspozitsiya.mp4`)*
2. Fokus rejimlari: AF-S va AF-C
3. Uchdan bir qoida (kompozitsiya)
4. *Siz:* bir xil joyda f/1.8 va f/11 bilan olingan 2 rasm (oldin/keyin)
5. Oq balans: nega rasmlar sariq yoki ko'k chiqadi
6. RAW va JPEG farqi
7. *Siz:* kadr ortidan video — bugungi suratga olish

**2-hafta — Yorug'lik**
8. Oltin soat va ko'k soat
9. Derazadan tushgan yorug'lik bilan portret
10. Qattiq va yumshoq yorug'lik
11. *Siz:* reflektor (qaytargich) bilan va usiz portret
12. Kontrjur (orqa yorug'lik) siri
13. Kechasi telefon bilan suratga olish
14. *Siz:* bitta rasmning montaji — Lightroom'da oldin/keyin

**3-hafta — Video**
15. 180 graduslik qoida: zatvor = 2 × kadr tezligi
16. 24, 30, 60 fps — qachon qaysi biri
17. iPhone'da kinematik video sozlamalari
18. *Siz:* bitta sahna kamera va iPhone'da — farqi
19. B-roll nima va qanday olinadi
20. Qo'lda olishda titrashni kamaytirish
21. *Siz:* montaj jarayoni (ekran yozuvi, tezlashtirilgan)

**4-hafta — Montaj va rang**
22. Montajning 5 asosiy kesish (cut) turi
23. Rang tuzatish va rang grading farqi
24. Musiqa ritmiga kesish
25. *Siz:* bitta videoning rangini o'zgartirish — oldin/keyin
26. Yangi boshlovchilarning 5 xatosi
27. Birinchi kamera uchun nima olish kerak
28. *Siz:* savol-javob (Story'dagi savollarga Reels)
29. Portfolio qanday yig'iladi
30. Oylik natija: eng ko'p saqlangan dars takrori

---

## 3. 1-video uchun tayyor caption

```
Rasmlaring qorong'i yoki xira chiqyaptimi? 📷
Sabab — 3 ta sozlama: diafragma, zatvor va ISO.

1️⃣ Diafragma (f/) — fon xiraligi va yorug'lik
2️⃣ Zatvor tezligi — harakatni muzlatadi yoki xiralashtiradi
3️⃣ ISO — qorong'ida yordam beradi, lekin don qo'shadi

Qoida: avval ISO'ni past qo'y, keyin diafragma va zatvorni tanla.

📌 Saqlab qo'y — suratga olishda kerak bo'ladi.
Keyingi dars: fokus rejimlari (AF-S / AF-C).

#fotografiya #fotograf #fotodarslar #kamera #ekspozitsiya #fotomaslahat #yangiboshlovchi #uzbekistan #toshkent #fotografuz #videograf #montaj #photographytips #beginnerphotography
```

**Hashtaglar:** 8–15 ta, aralash: o'zbekcha (#fotografuz, #toshkent) + umumiy (#photographytips). Har postda bir xil to'plamni takrorlamang.

---

## 4. Joylash tartibi

- **Vaqt:** 19:00–21:00 (Toshkent vaqti) — odamlar ishdan keyin telefonda. Statistikadan (Insights) 2 haftadan keyin aniqlab olamiz.
- **Musiqa:** videolar musiqasiz chiqadi — Instagram'da **trenddagi audio**ni qo'shing, bu ko'rishlarni oshiradi.
- **Muqova (cover):** videoning 2-sahnasi (sarlavha) — profilda chiroyli to'r (grid) hosil qiladi.
- **Izohlarga** birinchi soatda javob bering.
- **Pinned (mahkamlangan) postlar:** 1) siz haqingizda video, 2) eng yaxshi ishingiz, 3) eng ko'p saqlangan dars.

## 5. Profil uchun bio namunasi

```
Salohiddin | Fotograf & Videograf 📍Toshkent
📷 Yangi boshlovchilar uchun foto/video darslar
🎬 To'y • Portret • Reklama
👇 Buyurtma va savollar uchun
```

---

## 6. Yangi animatsion video qanday qilinadi

```bash
npm install playwright          # bir marta
node animator/render.js animator/episodes/01-ekspozitsiya.json
# natija: output/01-ekspozitsiya.mp4  (1080×1920, 30fps — Reels formati)
```

Yangi dars uchun `animator/episodes/` ichida JSON yarating. Sahna turlari:
`hook` (jalb qiluvchi savol), `title` (sarlavha), `tip` (raqamli maslahat, `icon`: `aperture` | `shutter` | `iso`), `cta` (saqlash/obuna).
Brauzerda ko'rish: `animator/template.html?ep=episodes/01-ekspozitsiya.json`
