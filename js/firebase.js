/* ============================================================
   FIREBASE BRIDGE — Firestore (محتوى) + Storage (ملفات) + Auth (أدمن)
   بيحمّل SDK من CDN وقت الحاجة، ولو فشل يرجع لوضع السيرفر/المتصفح.
   ============================================================ */

window.FirebaseStore = (function () {
  "use strict";

  const cfg = window.FIREBASE_CONFIG || null;
  const SDK_VERSION = "10.14.1";
  const SDK_BASE = "https://www.gstatic.com/firebasejs/" + SDK_VERSION + "/";
  const COLLECTION = "site";

  const state = {
    app: null,
    auth: null,
    db: null,
    storage: null,
    analytics: null,
    connected: false,
    error: null,
  };

  function configured() {
    return !!(cfg && cfg.apiKey && cfg.projectId);
  }

  function loadScript(src, timeout) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src="' + src + '"]');
      if (existing && existing.dataset.loaded === "1") return resolve();
      const script = existing || document.createElement("script");
      script.src = src;
      script.async = false;
      script.dataset.loaded = "0";
      let done = false;
      const finish = (err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (err) reject(err);
        else {
          script.dataset.loaded = "1";
          resolve();
        }
      };
      const timer = setTimeout(() => finish(new Error("انتهت مهلة تحميل Firebase SDK")), timeout || 9000);
      script.onload = () => finish();
      script.onerror = () => finish(new Error("تعذّر تحميل Firebase SDK — اتأكد من الإنترنت."));
      if (!existing) document.head.appendChild(script);
    });
  }

  async function loadSdk() {
    if (window.firebase && window.firebase.firestore && window.firebase.auth && window.firebase.storage) {
      return window.firebase;
    }
    if (!window.firebase) await loadScript(SDK_BASE + "firebase-app-compat.js");
    await Promise.all([
      loadScript(SDK_BASE + "firebase-firestore-compat.js"),
      loadScript(SDK_BASE + "firebase-auth-compat.js"),
      loadScript(SDK_BASE + "firebase-storage-compat.js"),
    ]);
    if (!window.firebase) throw new Error("Firebase SDK مش متاح.");
    return window.firebase;
  }

  async function connect() {
    if (!configured()) throw new Error("إعدادات Firebase ناقصة.");
    if (state.connected) return state;
    const fb = await loadSdk();
    state.app = fb.apps && fb.apps.length ? fb.app() : fb.initializeApp(cfg);
    state.auth = fb.auth();
    state.db = fb.firestore();
    state.storage = fb.storage();
    // استنى استرجاع جلسة الأدمن من التخزين المحلي قبل تحديد الوضع
    try {
      if (typeof state.auth.authStateReady === "function") {
        await state.auth.authStateReady();
      } else {
        await new Promise((resolve) => {
          let done = false;
          let unsub = function () {};
          const finish = () => { if (done) return; done = true; try { unsub(); } catch (e) { /* ignore */ } resolve(); };
          unsub = state.auth.onAuthStateChanged(finish);
          setTimeout(finish, 2500);
        });
      }
    } catch (e) {
      /* ignore */
    }
    try {
      if (cfg.measurementId && fb.analytics && fb.analytics.isSupported) {
        const supported = await fb.analytics.isSupported();
        if (supported) state.analytics = fb.analytics();
      }
    } catch (e) {
      /* analytics اختياري */
    }
    state.connected = true;
    return state;
  }

  function ref(path) {
    return state.db.collection(COLLECTION).doc(path);
  }

  function friendly(err) {
    const code = err && err.code ? String(err.code) : "";
    const map = {
      "permission-denied": "مفيش صلاحية. اتأكد إنك مسجّل دخول الأدمن وإن قواعد Firestore/Storage متفعلة.",
      "auth/invalid-email": "الإيميل مش صحيح.",
      "auth/user-not-found": "الإيميل أو كلمة المرور غلط.",
      "auth/wrong-password": "الإيميل أو كلمة المرور غلط.",
      "auth/invalid-credential": "الإيميل أو كلمة المرور غلط.",
      "auth/invalid-login-credentials": "الإيميل أو كلمة المرور غلط.",
      "auth/too-many-requests": "محاولات كتير. استنى شوية وجرّب تاني.",
      "auth/weak-password": "كلمة المرور لازم 6 حروف على الأقل.",
      "auth/email-already-in-use": "الإيميل ده مستخدم بالفعل.",
      "auth/network-request-failed": "مشكلة في الشبكة. جرّب تاني.",
      "auth/operation-not-allowed": "تسجيل الدخول بالإيميل مش مفعّل. فعّل Email/Password من Firebase Console → Authentication → Sign-in method.",
      "auth/configuration-not-found": "تسجيل الدخول بالإيميل مش مفعّل. فعّل Email/Password من Firebase Console → Authentication → Sign-in method.",
      "auth/unauthorized-domain": "الدومين ده مش مسموح في Firebase. ضيفه من Authentication → Settings → Authorized domains.",
      "auth/requires-recent-login": "لازم تسجّل دخول تاني قبل تغيير كلمة المرور.",
      "storage/unauthorized": "مفيش صلاحية رفع الملفات. سجّل دخول الأدمن الأول.",
      "storage/retry-limit-exceeded": "الرفع خد وقت طويل. جرّب ملف أصغر أو اتصال أفضل.",
    };
    const e = new Error(map[code] || (err && err.message) || "حصل خطأ غير متوقع.");
    e.code = code;
    e.status = /auth\/(wrong-password|invalid-credential|invalid-login-credentials|user-not-found)/.test(code)
      ? 401
      : /permission-denied|unauthorized/.test(code)
        ? 403
        : 0;
    e.original = err;
    return e;
  }

  async function getDocContent(name) {
    if (!state.connected) throw new Error("Firebase مش متصل.");
    try {
      const snap = await ref(name).get();
      if (!snap.exists) return null;
      const data = snap.data() || {};
      return data.content || null;
    } catch (err) {
      throw friendly(err);
    }
  }

  function getPublished() {
    return getDocContent("published");
  }

  function getDraft() {
    return getDocContent("draft");
  }

  async function getMeta() {
    if (!state.connected) return null;
    try {
      const snap = await ref("meta").get();
      return snap.exists ? snap.data() || null : null;
    } catch (err) {
      if (err && err.code === "permission-denied") return null;
      throw friendly(err);
    }
  }

  async function writeContent(name, content) {
    if (!state.connected) throw new Error("Firebase مش متصل.");
    if (!state.auth.currentUser) {
      const err = new Error("سجّل دخول الأدمن الأول.");
      err.status = 401;
      throw err;
    }
    try {
      await ref(name).set({
        content: content || {},
        updatedAt: window.firebase.firestore.FieldValue.serverTimestamp(),
        updatedBy: state.auth.currentUser.uid,
      });
    } catch (err) {
      throw friendly(err);
    }
  }

  function saveDraft(content) {
    return writeContent("draft", content);
  }

  async function publish(content) {
    await writeContent("published", content);
    await writeContent("draft", content);
  }

  async function claimAdmin(user) {
    const meta = await getMeta();
    if (meta && meta.adminUid) {
      if (meta.adminUid !== user.uid) {
        const err = new Error("الحساب ده مش حساب الأدمن للموقع.");
        err.status = 403;
        throw err;
      }
      return meta;
    }
    try {
      await ref("meta").set({
        adminUid: user.uid,
        createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
      });
    } catch (err) {
      throw friendly(err);
    }
    return { adminUid: user.uid };
  }

  async function signIn(email, password) {
    if (!state.connected) throw new Error("Firebase مش متصل.");
    try {
      const cred = await state.auth.signInWithEmailAndPassword(String(email || "").trim(), String(password || ""));
      await claimAdmin(cred.user);
      return { ok: true, email: cred.user.email, uid: cred.user.uid };
    } catch (err) {
      if (state.auth.currentUser) {
        try { await state.auth.signOut(); } catch (e) { /* ignore */ }
      }
      throw friendly(err);
    }
  }

  async function createAdmin(email, password) {
    if (!state.connected) throw new Error("Firebase مش متصل.");
    const meta = await getMeta();
    if (meta && meta.adminUid) {
      const err = new Error("حساب الأدمن موجود بالفعل. سجّل دخولك.");
      err.status = 409;
      throw err;
    }
    let cred = null;
    try {
      cred = await state.auth.createUserWithEmailAndPassword(String(email || "").trim(), String(password || ""));
      await claimAdmin(cred.user);
      return { ok: true, email: cred.user.email, uid: cred.user.uid };
    } catch (err) {
      // لو الملكية فشلت (قواعد مش متفعلة) نمسح الحساب الجديد عشان ميفضلش حساب يتيم
      if (cred && cred.user) {
        try { await cred.user.delete(); } catch (e) { /* ignore */ }
      }
      if (state.auth.currentUser) {
        try { await state.auth.signOut(); } catch (e) { /* ignore */ }
      }
      throw friendly(err);
    }
  }

  async function canSetup() {
    if (!state.connected) return false;
    try {
      const snap = await ref("meta").get();
      return !(snap.exists && snap.data() && snap.data().adminUid);
    } catch (err) {
      throw friendly(err);
    }
  }

  async function signOut() {
    if (!state.connected || !state.auth) return;
    try { await state.auth.signOut(); } catch (e) { /* ignore */ }
  }

  function currentUser() {
    return state.connected && state.auth ? state.auth.currentUser : null;
  }

  function onAuth(cb) {
    if (!state.connected || !state.auth) return function () {};
    return state.auth.onAuthStateChanged(cb);
  }

  function safeName(name) {
    return String(name || "file")
      .replace(/[^\w.\-]+/g, "-")
      .replace(/-+/g, "-")
      .slice(-80);
  }

  async function upload(file) {
    if (!state.connected) throw new Error("Firebase مش متصل.");
    if (!state.auth.currentUser) {
      const err = new Error("سجّل دخول الأدمن الأول قبل رفع الملفات.");
      err.status = 401;
      throw err;
    }
    const path =
      "uploads/" +
      Date.now() +
      "-" +
      Math.random().toString(36).slice(2, 8) +
      "-" +
      safeName(file.name);
    try {
      const snap = await state.storage.ref(path).put(file, { contentType: file.type || undefined });
      return await snap.ref.getDownloadURL();
    } catch (err) {
      throw friendly(err);
    }
  }

  async function removeByUrl(url) {
    if (!state.connected || !url) return;
    try {
      await state.storage.refFromURL(url).delete();
    } catch (e) {
      /* الملف ممكن يكون خارج Firebase أو اتحذف قبل كده */
    }
  }

  async function changePassword(currentPassword, newPassword) {
    if (!state.connected) throw new Error("Firebase مش متصل.");
    const user = state.auth.currentUser;
    if (!user) {
      const err = new Error("سجّل دخول الأدمن الأول.");
      err.status = 401;
      throw err;
    }
    if (String(newPassword || "").length < 6) {
      const err = new Error("كلمة المرور الجديدة لازم 6 حروف على الأقل.");
      throw err;
    }
    try {
      if (user.email) {
        const cred = window.firebase.auth.EmailAuthProvider.credential(user.email, String(currentPassword || ""));
        await user.reauthenticateWithCredential(cred);
      }
      await user.updatePassword(String(newPassword));
      return { ok: true };
    } catch (err) {
      throw friendly(err);
    }
  }

  return {
    configured,
    connect,
    get state() { return state; },
    getPublished,
    getDraft,
    saveDraft,
    publish,
    signIn,
    createAdmin,
    canSetup,
    signOut,
    currentUser,
    onAuth,
    upload,
    removeByUrl,
    changePassword,
    friendly,
  };
})();
