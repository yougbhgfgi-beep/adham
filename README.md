# PINK LOVE — OUR LITTLE WORLD

تجربة رومانسية تفاعلية بالعربي (RTL) — من تصميم **Shifo Design**.
الواجهة مبنية بـ HTML + CSS + JavaScript فقط، من غير أي build tools. والحفظ الحقيقي عبر Firebase (Firestore + Storage + Auth) أو سيرفر Node اختياري مرفق.

## الرابط المباشر

**<https://yougbhgfgi-beep.github.io/basma404/>**

الموقع منشور على GitHub Pages من فرع `main`، وصورة المعاينة الخاصة باللينك موجودة في `assets/og-cover-donia.jpg`.

---

## تشغيل الموقع

الأسهل تفتح `index.html` مباشرة في المتصفح. ولو عايز تجربة أدق (وملفات الصوت تشتغل بثبات):

```bash
# من داخل مجلد المشروع
python -m http.server 5173
```

وبعدها افتح: <http://127.0.0.1:5173/>

> كلمة سر الزوار الافتراضية: **نمنم** (تقدر تغيّرها من لوحة التحكم).

### أوضاع الحفظ (بالترتيب)

1. **سيرفر محلي** — الوضع الافتراضي لو السيرفر شغال. التخزين في `data/db.json` والملفات في `uploads/`، ودخول الأدمن بكلمة المرور `1`.
2. **المتصفح** — لو مفيش سيرفر (`?mode=local` أو `file://`). التخزين في LocalStorage، ودخول الأدمن بكلمة المرور `1` (مشفّرة).
3. **Firebase (اختياري)** — متوقف افتراضيًا. لتفعيله خلي `window.FIREBASE_ENABLED = true` في `js/firebase-config.js`. المحتوى في Firestore، الملفات في Storage، والدخول عبر Firebase Auth (إيميل + باسورد 6 حروف على الأقل).

> خطوات تفعيل Firebase والقواعد الأمنية بالتفصيل في **[FIREBASE-SETUP.md](FIREBASE-SETUP.md)**.

---

## لوحة التحكم (Admin)

الموقع بقى فيه لوحة تحكم كاملة مخفية ونظام حفظ حقيقي.

### أهم حاجة: Firebase (اختياري)

- **متوقف افتراضيًا** عشان لوحة التحكم تفتح بكلمة المرور `1` من غير إيميل.
- لتفعيله: `js/firebase-config.js` → `window.FIREBASE_ENABLED = true`.
- المحتوى: **Firestore** (`site/published` للزوار، `site/draft` للمسودة).
- الملفات: **Firebase Storage** (`uploads/`).
- الدخول: **Firebase Auth** (إيميل + باسورد، 6 حروف على الأقل).
- أول مرة: 10 ضغطات → **«أول مرة؟ إنشاء حساب الأدمن»** → الإيميل والباسورد بتوعك.
- **مهم:** فعّل `firestore.rules` و`storage.rules` من Firebase Console أو بأمر `firebase deploy --only firestore:rules,storage` قبل أول استخدام. التفاصيل في **[FIREBASE-SETUP.md](FIREBASE-SETUP.md)**.

### فتح لوحة التحكم

1. اضغط على الشاشة **10 ضغطات متتالية بسرعة** (أقل من ثانية بين الضغطة واللي بعدها).
2. هتظهر نافذة دخول.
3. اكتب كلمة المرور **`1`** (أو كلمة مرور الأدمن اللي غيّرتها). لو فعّلت Firebase، هتدخل بالإيميل والباسورد بدل كده.

مفيش أي زر Admin ظاهر للزوار.

### تشغيل السيرفر المحلي (اختياري)

```bash
npm start
# أو على ويندوز: دوس دوبل كليك على start-server.bat
```

افتح: <http://localhost:4173> — وللاستخدام المحلي بدل Firebase افتح <http://localhost:4173/?mode=server>.

- قاعدة البيانات: `data/db.json` (بتتعمل أول تشغيل).
- الملفات المرفوعة: `uploads/`.
- كلمة مرور الأدمن الافتراضية: **1** (تتغير من الإعدادات، وبتتخزن مشفّرة على السيرفر).
- الجلسة HttpOnly cookie وبتنتهي بعد 30 دقيقة خمول.
- كل `api/admin/*` محمي، و`/data` و`/server` مش متاحين للزوار.

### الفرق بين Save و Publish

- **حفظ**: التعديلات بتتحفظ كمسودة (Draft) + حفظ تلقائي كل 5 ثواني.
- **LIVE PREVIEW**: يفتح الموقع بالمسودة في تاب جديد.
- **نشر**: التعديلات بتظهر لكل الزوار بعد إعادة تحميل الموقع.

> على GitHub Pages (استضافة ثابتة) Firebase بيشتغل عادي، فالتعديلات بتتحفظ على السحابة وتظهر من أي جهاز. لو Firebase مش متاح، اللوحة بترجع تلقائيًا لتخزين المتصفح (LocalStorage) عشان تفضل قادرة تشتغل.

---

## الملفات المهمة

| الملف | وظيفته |
|---|---|
| `index.html` | هيكل الصفحة وكل المشاهد |
| `js/config.js` | **كل البيانات الشخصية** — الأسماء، التواريخ، الكلمة، الرسائل، الأسئلة، الأغنية… |
| `js/app.js` | تشغيل المشاهد، العداد، الذكريات، اللعبة، الخاتمة، التحكم في الموسيقى |
| `js/audio.js` | مشغل الأغنية (مع لحن مولّد كبديل لو مفيش ملف) |
| `js/effects.js` | الفراشات، الورود، جزيئات الخلفية، الآلة الكاتبة |
| `js/store.js` | تحميل المحتوى من Firebase/السيرفر/المتصفح وتطبيق الألوان والأقسام |
| `js/firebase-config.js` | إعدادات مشروع Firebase |
| `js/firebase.js` | جسر Firestore + Storage + Auth |
| `js/admin.js` | لوحة التحكم المخفية (10 ضغطات) وإدارة كل المحتوى |
| `firestore.rules` / `storage.rules` | قواعد الأمان — لازم تتفعّل من Firebase |
| `FIREBASE-SETUP.md` | خطوات تفعيل Firebase والقواعد بالتفصيل |
| `css/admin.css` | تصميم لوحة التحكم + مشغل قائمة الأغاني + الفيديوهات |
| `server/server.js` | Backend اختياري: API + Auth + حفظ المحتوى + رفع الملفات |
| `start-server.bat` | تشغيل السيرفر على ويندوز بضغطة |
| `css/base.css` | الألوان، الخطوط، الزجاج، الستارة، الحركات |
| `css/stages.css` | شاشات التحميل / كلمة السر / الهدية / الرسالة |
| `css/site.css` | أقسام الموقع الداخلية والريسبونسيف |
| `assets/img/` | صور الذكريات |
| `assets/audio/` | ملف الأغنية |

---

## تعديل البيانات الشخصية

كل حاجة تقريبًا من `js/config.js`:

- **الأسماء:** `couple.first` و `couple.second` (وكذلك النسخة اللاتينية).
- **تاريخ بداية الحكاية:** `couple.relationshipStart` بصيغة `YYYY-MM-DDTHH:MM:SS`.
- **كلمة السر:** `password.value` (الافتراضي `نمنم`)، ومعاها نصوص التلميح والرسائل.
- **الرسالة:** `letter.paragraphs` و `letter.signatureName`.
- **الذكريات:** `memories.items` — لكل ذكرى صورة وعنوان وتاريخ ونص.
- **خريطة الحكاية:** `journey.stations`.
- **الأسئلة:** `quiz.questions` — وكل سؤال فيه `correct` (رقم الإجابة الصحيحة يبدأ من 0).
- **الدبدوب:** `teddy.messages`.
- **الخاتمة:** `finale.paragraphs` و `finale.lastLine`.
- **الأغنية:** `music.audioUrl` و `music.songTitle` و `music.artist`.

مش محتاج تلمس `index.html` عشان تغيّر أي كلام شخصي.

---

## تغيير صور الذكريات

1. حطّ صورك في `assets/img/` (أي اسم، لكن يفضّل أسماء إنجليزية بسيطة).
2. افتح `js/config.js` وعدّل `image` و `alt` جوه `memories.items`.

مثال:

```js
{
  image: "assets/img/our-first-photo.jpg",
  alt: "أول صورة لينا مع بعض",
  title: "أول مرة شوفتك",
  date: "2022-03-01",
  caption: "كان قلبي بيرقص… ومحدش شايف.",
  story: "…"
}
```

> الصور الحالية `memory-1.jpg` … `memory-4.jpg` هي صورك الشخصية، وتقدر تبدّلها في أي وقت بنفس الطريقة.
> يفضّل صور بعرض 800–1200 بكسل ومضغوطة عشان الموقع يفضل سريع.

---

## تغيير الأغنية

- الأغنية الحالية: `assets/audio/baeit-maah.mp3` (بيت معاه).
- لو عندك أغنية تانية:
  1. حطّها في `assets/audio/` (MP3 أفضل للتوافق).
  2. عدّل `music.audioUrl` و `music.songTitle` و `music.artist` في `js/config.js`.

```js
audioUrl: "assets/audio/our-song.mp3",
songTitle: "اسم الأغنية",
artist: "اسم الفنان",
```

- **الموسيقى بتبدأ أول ما الزائر يلمس الصفحة** (لمسة أو كليك أو أول حرف في كلمة السر)، لأن المتصفحات بتمنع التشغيل التلقائي قبل أي تفاعل. ولو المتصفح سمح، بتشتغل فورًا من غير لمس. زر التشغيل/الإيقاف موجود دايمًا للتحكم.
- لو `audioUrl` فاضي `""`، الموقع هيعزف لحن رومانسي مولّد من المتصفح كبديل.
- بعد تغيير أي ملف، اعمل Hard Refresh (`Ctrl + F5`) عشان المتصفح ما يستخدم نسخة قديمة.

---

## ملاحظات تقنية

- تصميم Mobile-first ومتوافق مع الشاشات الصغيرة والكبيرة.
- دعم `prefers-reduced-motion` لتقليل الحركة لمن يحتاجها.
- كل الأزرار شغالة، وفيه حالات للتحميل والفراغ والخطأ.
- الواجهة static بالكامل، والحفظ عبر Firebase أو سيرفر Node اختياري خفيف (بدون مكتبات). لو الاتنين مش متاحين، لوحة التحكم بترجع لوضع LocalStorage.
- Firebase SDK بيحمّل من CDN وقت الحاجة، ولو النت قطع الموقع بيفضل شغال بالبيانات الافتراضية.
- الصفحة الرئيسية بتستخدم خطوط عربية من Google Fonts، ولو النت قطع أثناء التحميل الخط هيتحول لخط النظام.

---

## بنية المشروع

```text
.
├── index.html
├── README.md
├── FIREBASE-SETUP.md     # خطوات تفعيل Firebase
├── firebase.json         # إعدادات النشر
├── firestore.rules       # قواعد Firestore
├── storage.rules         # قواعد Storage
├── package.json          # npm start
├── start-server.bat      # تشغيل السيرفر على ويندوز
├── css/
│   ├── base.css
│   ├── stages.css
│   ├── site.css
│   └── admin.css         # لوحة التحكم + الفيديوهات + قائمة الأغاني
├── js/
│   ├── config.js         # كل البيانات الافتراضية
│   ├── firebase-config.js
│   ├── firebase.js       # Firestore + Storage + Auth
│   ├── store.js          # تحميل/حفظ المحتوى + الألوان + الأقسام
│   ├── admin.js          # لوحة التحكم المخفية
│   ├── effects.js
│   ├── audio.js
│   └── app.js
├── server/
│   └── server.js         # API + Auth + رفع الملفات
├── data/                 # db.json (بيتعمل تلقائيًا — مش بيتنشر)
├── uploads/              # الملفات المرفوعة (بتتعمل تلقائيًا — مش بتتنشر)
└── assets/
    ├── favicon.svg
    ├── img/
    │   ├── memory-1.jpg
    │   ├── memory-2.jpg
    │   ├── memory-3.jpg
    │   └── memory-4.jpg
    └── audio/
        └── baeit-maah.mp3
```

---

صنع بحب — **Shifo Design** ♡
