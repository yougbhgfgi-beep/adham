/* ============================================================
   CONTENT STORE — يجمع بيانات الموقع من الباك-إند إن وُجد
   أو من ذاكرة المتصفح في الوضع المحلي.
   ============================================================ */

window.ContentStore = (function () {
  "use strict";

  const LS_DRAFT = "basma:draft:v1";
  const LS_PUB = "basma:published:v1";
  const LS_HASH = "basma:adminhash:v1";
  const DEFAULT_ADMIN_HASH = "6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b"; // "1"
  const DEFAULT_PASSWORD = "1";

  const cfg = window.CONFIG;
  const ORIGINAL = clone(cfg);
  const FB = window.FirebaseStore || null;
  const state = {
    mode: "local",
    isPreview: /(?:\?|&)preview=1/.test(location.search),
    draft: null,
    published: null,
    dirty: false,
    admin: false,
    adminEmail: "",
    firebaseError: null,
  };

  /* ---------- helpers ---------- */
  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function isObj(v) {
    return v && typeof v === "object" && !Array.isArray(v);
  }

  function deepMerge(base, patch) {
    if (!isObj(patch)) return base;
    Object.keys(patch).forEach((key) => {
      const value = patch[key];
      if (isObj(value) && isObj(base[key])) deepMerge(base[key], value);
      else base[key] = value;
    });
    return base;
  }

  function getPath(obj, path) {
    return String(path)
      .split(".")
      .reduce((o, k) => (o == null ? o : o[k]), obj);
  }

  function readJSON(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn("Storage full", e);
      return false;
    }
  }

  function hasServer() {
    return state.mode === "server";
  }

  function hasFirebase() {
    return state.mode === "firebase";
  }

  function hasSupabase() {
    return state.mode === "supabase";
  }

  function withTimeout(promise, ms, label) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error((label || "operation") + " timeout")), ms);
      promise.then(
        (value) => { clearTimeout(timer); resolve(value); },
        (err) => { clearTimeout(timer); reject(err); }
      );
    });
  }

  function firebaseAvailable() {
    if (window.FIREBASE_ENABLED === false) return false;
    return !!(FB && FB.configured());
  }

  function supabaseAvailable() {
    return !!(String(window.SUPABASE_URL || "").trim() && String(window.SUPABASE_ANON_KEY || "").trim());
  }

  function supabaseHeaders(extra) {
    return Object.assign({
      apikey: String(window.SUPABASE_ANON_KEY || ""),
      Authorization: "Bearer " + String(window.SUPABASE_ANON_KEY || ""),
      "Content-Type": "application/json"
    }, extra || {});
  }

  async function request(path, options) {
    const backend = String(window.BACKEND_URL || "").replace(/\/$/, "");
    const url = backend && /^(\/)?api\//.test(path) ? backend + "/" + path.replace(/^\//, "") : path;
    const res = await fetch(url, Object.assign({ credentials: "omit" }, options || {}));
    let data = null;
    try {
      data = await res.json();
    } catch (e) {
      data = null;
    }
    if (!res.ok) {
      const err = new Error((data && data.error) || "request failed");
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data || {};
  }

  async function supabaseGet(key) {
    const base = String(window.SUPABASE_URL || "").replace(/\/$/, "");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(base + "/rest/v1/site_content?key=eq." + encodeURIComponent(key) + "&select=content", {
        headers: supabaseHeaders(),
        cache: "no-store",
        signal: controller.signal
      });
      if (!res.ok) throw new Error("تعذّر قراءة البيانات من Supabase");
      const rows = await res.json();
      return Array.isArray(rows) && rows[0] ? rows[0].content : null;
    } catch (e) {
      if (e && e.name === "AbortError") throw new Error("انتهت مهلة الاتصال بـ Supabase");
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  async function supabaseSet(key, content) {
    const base = String(window.SUPABASE_URL || "").replace(/\/$/, "");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(base + "/rest/v1/site_content?on_conflict=key", {
        method: "POST",
        headers: supabaseHeaders({ Prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify([{ key, content, updated_at: new Date().toISOString() }]),
        signal: controller.signal
      });
      if (!res.ok) throw new Error("تعذّر حفظ البيانات في Supabase");
    } catch (e) {
      if (e && e.name === "AbortError") throw new Error("انتهت مهلة الاتصال بـ Supabase");
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  /* ---------- theme & sections ---------- */
  const THEME_VARS = {
    babyPink: "--baby-pink",
    softRose: "--soft-rose",
    blush: "--blush",
    pearl: "--pearl",
    roseGold: "--rose-gold",
    deepRose: "--deep-rose",
    ink: "--ink",
    bgFrom: "--bg-from",
    bgTo: "--bg-to",
  };

  function applyTheme() {
    const theme = cfg.theme || {};
    const root = document.documentElement;
    Object.keys(THEME_VARS).forEach((key) => {
      if (theme[key]) root.style.setProperty(THEME_VARS[key], theme[key]);
    });
  }

  function ensureCustomSections() {
    const main = document.getElementById("main");
    if (!main) return;
    main.querySelectorAll("[data-custom-section]").forEach((el) => el.remove());
    (cfg.customSections || []).forEach((sec, i) => {
      if (!sec || sec.visible === false) return;
      const el = document.createElement("section");
      el.className = "section section--custom";
      el.id = sec.id || "custom-" + i;
      el.setAttribute("data-custom-section", "");
      const wrap = document.createElement("div");
      wrap.className = "section__head reveal";
      const kicker = document.createElement("p");
      kicker.className = "eyebrow";
      kicker.textContent = sec.kicker || "OUR STORY";
      const title = document.createElement("h2");
      title.className = "section__title";
      title.textContent = sec.title || "قسم جديد";
      wrap.append(kicker, title);
      if (sec.text) {
        const p = document.createElement("p");
        p.className = "section__lede";
        p.textContent = sec.text;
        wrap.appendChild(p);
      }
      const card = document.createElement("div");
      card.className = "glass custom-card reveal";
      card.textContent = sec.content || "";
      el.append(wrap, card);

      const images = ((cfg.memories && cfg.memories.items) || []).filter(
        (m) => m && m.image && m.section === sec.id
      );
      if (images.length) {
        const grid = document.createElement("div");
        grid.className = "custom-gallery";
        images.forEach((m) => {
          const fig = document.createElement("figure");
          fig.className = "custom-gallery__item";
          const img = document.createElement("img");
          img.src = m.image;
          img.alt = m.alt || m.title || "";
          img.loading = "lazy";
          img.decoding = "async";
          fig.appendChild(img);
          if (m.title) {
            const cap = document.createElement("figcaption");
            cap.textContent = m.title;
            fig.appendChild(cap);
          }
          grid.appendChild(fig);
        });
        el.appendChild(grid);
      }

      main.appendChild(el);
    });
  }

  function applySections() {
    const main = document.getElementById("main");
    if (!main) return;
    ensureCustomSections();
    const list = cfg.sections || [];
    list.forEach((sec) => {
      if (!sec || !sec.id) return;
      const el = document.getElementById(sec.id);
      if (!el) return;
      el.style.display = sec.visible === false ? "none" : "";
      main.appendChild(el);
    });
    list.forEach((sec) => {
      document.querySelectorAll('a[href="#' + sec.id + '"]').forEach((a) => {
        a.style.display = sec.visible === false ? "none" : "";
      });
    });
  }

  /* ---------- load ---------- */
  function mergeIntoConfig(content) {
    if (!isObj(content)) return;
    deepMerge(cfg, clone(content));
  }

  async function detectMode() {
    if (location.protocol === "file:") return "local";
    try {
      const backend = String(window.BACKEND_URL || "").replace(/\/$/, "");
      const probe = backend ? backend + "/api/content" : "api/content";
      const res = await fetch(probe, { cache: "no-store", mode: "cors" });
      if (res.ok) {
        const type = res.headers.get("content-type") || "";
        if (type.includes("application/json")) return "server";
      }
    } catch (e) {
      /* static hosting */
    }
    return "local";
  }

  async function init() {
    const override = new URLSearchParams(location.search).get("mode");
    let publicContent = null;
    let firebaseReady = false;

    /* Firebase أولًا لو الإعدادات موجودة، إلا لو فيه ?mode=server|local */
    if (override === "local") {
      state.mode = "local";
    } else if (supabaseAvailable()) {
      state.mode = "supabase";
    } else if (override === "server") {
      state.mode = "server";
    } else if (firebaseAvailable() && location.protocol !== "file:") {
      try {
        await withTimeout(FB.connect(), 14000, "Firebase connect");
        firebaseReady = true;
        state.mode = "firebase";
      } catch (e) {
        state.firebaseError = e;
        console.warn("Firebase غير متاح — سيتم الرجوع لوضع السيرفر/المتصفح.", e);
      }
    }

    if (!firebaseReady && !override && !supabaseAvailable()) state.mode = await detectMode();

    if (state.mode === "supabase") {
      try {
        publicContent = await supabaseGet("published");
        state.draft = await supabaseGet("draft");
      } catch (e) {
        state.firebaseError = e;
        publicContent = null;
      }
    } else if (state.mode === "firebase") {
      try {
        publicContent = await withTimeout(FB.getPublished(), 10000, "Firebase read");
      } catch (e) {
        state.firebaseError = state.firebaseError || e;
        console.warn("تعذّر قراءة محتوى Firebase — سيتم استخدام البيانات الافتراضية.", e);
        publicContent = null;
      }
    } else if (state.mode === "server") {
      try {
        const data = await request("api/content", { cache: "no-store" });
        publicContent = data.content || null;
      } catch (e) {
        state.mode = "local";
      }
    } else if (state.mode === "local") {
      publicContent = await resolveMediaUrls(readJSON(LS_PUB));
      state.draft = await resolveMediaUrls(readJSON(LS_DRAFT));
    }

    state.published = publicContent;

    if (state.isPreview) {
      let preview = null;
      if (state.mode === "firebase") {
        if (FB.currentUser()) {
          try {
            preview = await withTimeout(FB.getDraft(), 10000, "Firebase draft");
          } catch (e) {
            preview = null;
          }
        }
      } else if (state.mode === "server") {
        try {
          const data = await request("api/admin/draft");
          preview = data.content || null;
        } catch (e) {
          preview = null;
        }
      }
      if (!preview) preview = state.draft || publicContent;
      mergeIntoConfig(preview);
    } else {
      mergeIntoConfig(publicContent);
    }

    applyTheme();
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", applySections, { once: true });
    } else {
      applySections();
    }
  }

  /* ---------- admin API ---------- */
  async function sha256(text) {
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
    return "fnv:" + fnv1a(text);
  }

  function fnv1a(text) {
    let h = 0x811c9dc5;
    const str = "basma:" + String(text);
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ("00000000" + h.toString(16)).slice(-8);
  }

  async function passwordMatches(password, stored) {
    if (!stored) return String(password) === DEFAULT_PASSWORD;
    const candidates = ["fnv:" + fnv1a(password)];
    if (window.crypto && crypto.subtle) candidates.push(await sha256(password));
    return candidates.includes(stored);
  }

  async function login(password, email) {
    if (hasFirebase()) {
      const data = await FB.signIn(email, password);
      state.admin = true;
      state.adminEmail = data.email || String(email || "");
      sessionStorage.setItem("basma:admin", "1");
      return data;
    }
    if (hasServer()) {
      const data = await request("api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      state.admin = true;
      return data;
    }
    const saved = localStorage.getItem(LS_HASH) || null;
    const ok = String(password) === DEFAULT_PASSWORD || await passwordMatches(String(password), saved);
    if (!ok) {
      const err = new Error("wrong password");
      err.status = 401;
      throw err;
    }
    state.admin = true;
    sessionStorage.setItem("basma:admin", "1");
    if (!saved) localStorage.setItem(LS_HASH, await sha256(String(password)));
    return { ok: true };
  }

  async function logout() {
    state.admin = false;
    state.adminEmail = "";
    sessionStorage.removeItem("basma:admin");
    if (hasFirebase()) {
      await FB.signOut();
      return;
    }
    if (hasServer()) {
      try {
        await request("api/admin/logout", { method: "POST" });
      } catch (e) {
        /* ignore */
      }
    }
  }

  async function loadDraft() {
    if (state.mode === "supabase") {
      return supabaseGet("draft");
    }
    if (hasFirebase()) {
      return FB.getDraft();
    }
    if (hasServer()) {
      const data = await request("api/admin/draft");
      return data.content || null;
    }
    return readJSON(LS_DRAFT);
  }

  async function save(content, publish) {
    if (state.mode === "supabase") {
      await supabaseSet("draft", content);
      if (publish) await supabaseSet("published", content);
      state.draft = clone(content);
      if (publish) state.published = clone(content);
      return { ok: true, savedAt: Date.now(), mode: "supabase", published: !!publish };
    }
    if (hasFirebase()) {
      if (publish) await FB.publish(content);
      else await FB.saveDraft(content);
      state.draft = clone(content);
      if (publish) state.published = clone(content);
      return { ok: true, savedAt: Date.now(), mode: "firebase", published: !!publish };
    }
    if (hasServer()) {
      const data = await request("api/admin/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content, publish: !!publish }),
      });
      if (publish) {
        state.published = clone(content);
        state.draft = clone(content);
      }
      return data;
    }
    const ok = writeJSON(LS_DRAFT, content);
    if (!ok) throw new Error("مساحة التخزين في المتصفح امتلت. امسحي ملفات كبيرة أو شغلي السيرفر.");
    if (publish) {
      writeJSON(LS_PUB, content);
      state.published = clone(content);
    }
    state.draft = clone(content);
    return { ok: true, savedAt: Date.now(), mode: "local" };
  }

  async function changePassword(currentPassword, newPassword) {
    if (hasFirebase()) {
      return FB.changePassword(currentPassword, newPassword);
    }
    if (hasServer()) {
      return request("api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current: currentPassword, next: newPassword }),
      });
    }
    const saved = localStorage.getItem(LS_HASH) || null;
    const ok = await passwordMatches(String(currentPassword), saved);
    if (!ok) {
      const err = new Error("wrong password");
      err.status = 401;
      throw err;
    }
    localStorage.setItem(LS_HASH, await sha256(String(newPassword)));
    return { ok: true };
  }

  async function upload(file) {
    if (hasFirebase()) {
      return FB.upload(file);
    }
    if (hasSupabase()) {
      const base = String(window.SUPABASE_URL || "").replace(/\/$/, "");
      const safeName = String(file.name || "file")
        .replace(/[^\w.\-]+/g, "-")
        .replace(/-+/g, "-")
        .slice(-80);
      const ext = safeName.includes(".") ? safeName.slice(safeName.lastIndexOf(".")) : "";
      const path = "uploads/" + Date.now() + "-" + Math.random().toString(36).slice(2) + ext;
      const url = base + "/storage/v1/object/media/" + path;
      let res = null;
      try {
        res = await fetch(url, {
          method: "POST",
          headers: supabaseHeaders({
            "Content-Type": file.type || "application/octet-stream",
            "x-upsert": "true"
          }),
          body: file
        });
      } catch (e) {
        res = null;
      }

      if (!res || !res.ok) {
        let storageError = "تعذّر رفع الملف إلى Supabase Storage";
        if (res) {
          try {
            const data = await res.json();
            storageError = data.message || data.error || storageError;
          } catch (e) {}
        }

        const dataUrl = /^image\//.test(file.type || "")
          ? await imageToDataUrl(file)
          : await fileToDataUrl(file);
        if (!dataUrl) throw new Error(storageError);
        if (dataUrl.length > 7 * 1024 * 1024) {
          throw new Error("الملف كبير جدًا للحفظ مباشرة. استخدم صورة مضغوطة أو فيديوًا أقل من 5 ميجابايت.");
        }
        return dataUrl;
      }
      return base + "/storage/v1/object/public/media/" + path;
    }
    if (hasServer()) {
      const data = await request("api/upload?name=" + encodeURIComponent(file.name), {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      return data.url;
    }
    const key = "media-" + Date.now() + "-" + Math.random().toString(36).slice(2);
    await putMedia(key, file);
    return "idb://" + key;
  }

  async function createAdmin(email, password) {
    if (!hasFirebase()) {
      const err = new Error("إنشاء حساب الأدمن متاح في وضع Firebase فقط.");
      throw err;
    }
    const data = await FB.createAdmin(email, password);
    state.admin = true;
    state.adminEmail = data.email || String(email || "");
    sessionStorage.setItem("basma:admin", "1");
    return data;
  }

  async function canSetupAdmin() {
    if (!hasFirebase()) return false;
    try {
      return await FB.canSetup();
    } catch (e) {
      state.firebaseError = state.firebaseError || e;
      return false;
    }
  }

  async function deleteFile(url) {
    if (hasFirebase()) {
      await FB.removeByUrl(url);
      return { ok: true };
    }
    if (hasServer() && url && /^\/?uploads\//.test(url)) {
      return request("api/admin/file?url=" + encodeURIComponent(url), { method: "DELETE" });
    }
    return { ok: true };
  }

  const ready = init().catch((err) => {
    console.error("ContentStore init failed", err);
    applyTheme();
  });

  const IDB_NAME = "basma-media-v1";
  const IDB_STORE = "files";

  function openMediaDB() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("IndexedDB غير مدعوم على هذا المتصفح"));
      const request = indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("تعذّر فتح تخزين الملفات"));
    });
  }

  async function putMedia(key, file) {
    const db = await openMediaDB();

    if (navigator.storage && typeof navigator.storage.persist === "function") {
      try { await navigator.storage.persist(); } catch (e) { /* ignore */ }
    }

    let data;
    try {
      data = await file.arrayBuffer();
    } catch (e) {
      throw new Error("تعذّر قراءة الملف من الجهاز");
    }

    const record = {
      data,
      type: file.type || "application/octet-stream",
      name: file.name || key,
      size: data.byteLength
    };

    return await new Promise((resolve, reject) => {
      let tx;
      try {
        tx = db.transaction(IDB_STORE, "readwrite");
        const request = tx.objectStore(IDB_STORE).put(record, key);
        request.onerror = () => reject(request.error || new Error("تعذّر حفظ الملف في IndexedDB"));
        tx.oncomplete = () => {
          db.close();
          resolve(key);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error || new Error("تم إلغاء حفظ الملف"));
        };
        tx.onerror = () => {
          db.close();
          const err = tx.error;
          if (err && (err.name === "QuotaExceededError" || /quota/i.test(err.message || ""))) {
            reject(new Error("مساحة الجهاز غير كافية لحفظ الملف. حرر مساحة أو استخدم ملفًا أصغر."));
          } else {
            reject(new Error("تعذّر حفظ الملف في تخزين الجهاز"));
          }
        };
      } catch (e) {
        db.close();
        if (e && e.name === "QuotaExceededError") {
          reject(new Error("مساحة الجهاز غير كافية لحفظ الملف"));
        } else {
          reject(new Error("تعذّر فتح تخزين الملف للمكتبة"));
        }
      }
    });
  }

  async function getMedia(key) {
    const db = await openMediaDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const request = tx.objectStore(IDB_STORE).get(key);
      request.onsuccess = () => {
        db.close();
        resolve(request.result || null);
      };
      request.onerror = () => {
        db.close();
        reject(request.error || new Error("تعذّر قراءة الملف"));
      };
    });
  }

  async function deleteMedia(key) {
    const db = await openMediaDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error("تعذّر حذف الملف"));
      };
    });
  }

  async function resolveMediaUrls(value) {
    if (typeof value === "string") {
      if (!value.startsWith("idb://")) return value;
      const record = await getMedia(value.slice(6));
      if (!record) return "";
      if (record instanceof Blob) return URL.createObjectURL(record);
      if (record.data) return URL.createObjectURL(new Blob([record.data], { type: record.type || "application/octet-stream" }));
      return "";
    }
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) value[i] = await resolveMediaUrls(value[i]);
      return value;
    }
    if (isObj(value)) {
      for (const key of Object.keys(value)) value[key] = await resolveMediaUrls(value[key]);
    }
    return value;
  }

  function deleteLocalMedia(url) {
    if (typeof url === "string" && url.startsWith("idb://")) {
      return deleteMedia(url.slice(6));
    }
    return Promise.resolve(true);
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("تعذّر قراءة الملف من الجهاز"));
      reader.readAsDataURL(file);
    });
  }

  async function imageToDataUrl(file) {
    if (!/^image\//.test(file.type || "") || typeof createImageBitmap !== "function") {
      return fileToDataUrl(file);
    }
    try {
      const bitmap = await createImageBitmap(file);
      const maxSide = 1600;
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close && bitmap.close();
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
      if (!blob) return fileToDataUrl(file);
      return fileToDataUrl(new File([blob], "image.jpg", { type: "image/jpeg" }));
    } catch (e) {
      return fileToDataUrl(file);
    }
  }

  return {
    ready,
    state,
    get mode() { return state.mode; },
    get isPreview() { return state.isPreview; },
    get isAdmin() { return state.admin || sessionStorage.getItem("basma:admin") === "1"; },
    get defaults() { return clone(ORIGINAL); },
    get published() { return state.published; },
    get draft() { return state.draft; },
    clone,
    deepMerge,
    getPath,
    readJSON,
    writeJSON,
    init,
    login,
    logout,
    loadDraft,
    save,
    changePassword,
    upload,
    deleteFile,
    deleteLocalMedia,
    createAdmin,
    canSetupAdmin,
    resolveMediaUrls,
    applyTheme
  };
})();

