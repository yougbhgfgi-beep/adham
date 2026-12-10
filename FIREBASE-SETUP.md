# إعداد Firebase (Firestore + Storage + Auth)

المشروع مربوط بمشروع Firebase: **gooo-98acd** من ملف `js/firebase-config.js`.
المحتوى بيتحفظ في Firestore، والصور/الأغاني/الفيديوهات في Storage، ودخول الأدمن عبر Firebase Auth.

> **Firebase متوقف افتراضيًا** عشان لوحة التحكم تفتح بكلمة المرور `1` من غير إيميل.
> للتفعيل: افتح `js/firebase-config.js` وخلي `window.FIREBASE_ENABLED = true`، وبعدها اتبع الخطوات تحت.

> مهم: لحد ما تفعّل قواعد الأمان (خطوة 3 و 4)، Firebase بيرفض القراءة والكتابة، والموقع هيشتغل بالبيانات الافتراضية من `js/config.js` بس.

---

## 1) تفعيل تسجيل الدخول

Firebase Console → **Authentication** → **Sign-in method** → فعّل **Email/Password**.

- مفيش تسجيل حساب للزوار. حساب الأدمن هو الوحيد المطلوب.
- أول مرة: افتح الموقع → 10 ضغطات → زر **«أول مرة؟ إنشاء حساب الأدمن»** → اكتب إيميل وكلمة مرور (6 حروف على الأقل).
- الحساب الأول بياخد ملكية الموقع تلقائيًا (`site/meta`)، وبعد كده زر الإنشاء بيختفي.

### الدومينات المسموحة

Authentication → **Settings** → **Authorized domains**، ضيف:

- `localhost` (موجود افتراضيًا)
- دومين Firebase Hosting (`gooo-98acd.web.app` / `.firebaseapp.com`)
- دومين GitHub Pages بتاعك لو هتستضيف هناك (مثال: `yougbhgfgi-beep.github.io`)

---

## 2) تفعيل Firestore و Storage

من Firebase Console:

- **Firestore Database** → Create database → Production mode (أو Test mode مؤقتًا).
- **Storage** → Get started.

---

## 3) قواعد Firestore

انسخ محتوى `firestore.rules` والصقه في:
**Firestore Database → Rules → Publish**.

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function metaPath() {
      return /databases/$(database)/documents/site/meta;
    }
    function isAdmin() {
      return request.auth != null
        && exists(metaPath())
        && get(metaPath()).data.adminUid == request.auth.uid;
    }
    match /site/{doc} {
      allow read: if doc == 'published' || doc == 'meta' || isAdmin();
      allow create: if isAdmin()
        || (doc == 'meta' && request.auth != null && !exists(metaPath()));
      allow update, delete: if isAdmin();
    }
  }
}
```

- الزوار يقرأوا `site/published` بس.
- `site/draft` و`site/meta` الكتابة فيهم للأدمن فقط.
- `site/meta` بيتكتب مرة واحدة وقت إنشاء أول أدمن.

## 4) قواعد Storage

انسخ محتوى `storage.rules` في: **Storage → Rules → Publish**.

```js
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    function isAdmin() {
      return request.auth != null
        && firestore.get(/databases/(default)/documents/site/meta).data.adminUid == request.auth.uid;
    }
    match /uploads/{allPaths=**} {
      allow read: if true;
      allow write, delete: if isAdmin();
    }
  }
}
```

---

## 5) النشر بأوامر Firebase (اختياري)

لو عندك Firebase CLI:

```bash
npm i -g firebase-tools
firebase login
firebase use gooo-98acd
firebase deploy --only firestore:rules,storage
```

وللنشر على Firebase Hosting:

```bash
firebase deploy --only hosting
```

`firebase.json` جاهز، وبيمنع رفع `server/` و`data/` و`uploads/` والملفات الحساسة.

---

## طريقة الشغل

| الإجراء | النتيجة |
|---|---|
| **حفظ** | بيتكتب في `site/draft` (مسودة) — مش ظاهر للزوار |
| **معاينة مباشرة** | بيفتح الموقع بالمسودة لنفس حساب الأدمن |
| **نشر** | بيتكتب في `site/draft` و`site/published` — يظهر للزوار |
| **رفع صورة/أغنية/فيديو** | بيتحفظ في Storage تحت `uploads/` واللينك بيتحفظ في المحتوى |

- كلمة مرور لوحة التحكم في وضع Firebase لازم **6 حروف على الأقل** (شرط Firebase Auth)، وبتتغير من: الإعدادات → كلمة مرور لوحة التحكم (بيطلب الباسورد الحالي).
- في وضع Firebase مفيش باسورد `1`. الباسورد `1` باقي شغال في وضع السيرفر المحلي والمتصفح بس.
- عايز ترجع للسيرفر المحلي مؤقتًا؟ افتح `?mode=server`. وللمتصفح: `?mode=local`.

## استكشاف الأخطاء

- **الموقع بيظهر بالبيانات الافتراضية:** القواعد مش متفعلة أو الـ Auth مش مفعّل. افتح Console وشوف الأخطاء.
- **`auth/operation-not-allowed` أو `auth/configuration-not-found`:** فعّل Email/Password من Authentication.
- **`auth/unauthorized-domain`:** ضيف الدومين في Authorized domains.
- **`permission-denied` عند الحفظ/الرفع:** سجّل دخول الأدمن، وتأكد إن `site/meta.adminUid` مطابق لـ uid الحساب، وإن `storage.rules` متفعّلة.
- **زر إنشاء حساب الأدمن مش ظاهر:** معناه إن `site/meta` موجود بالفعل — سجّل دخول بالحساب اللي أنشأته.
