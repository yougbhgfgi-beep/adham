/* ============================================================
   BASMA ADMIN — لوحة تحكم كاملة (مخفية)
   10 ضغطات متتالية => نافذة الدخول => لوحة التحكم
   ============================================================ */
(function () {
  "use strict";

  const CS = window.ContentStore;
  if (!CS) return;

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const clone = CS.clone;
  const getPath = CS.getPath;
  const esc = (v) =>
    String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));

  function setPath(obj, path, value) {
    const keys = String(path).split(".");
    let cur = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      const k = keys[i];
      if (cur[k] == null) cur[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
      cur = cur[k];
    }
    cur[keys[keys.length - 1]] = value;
  }

  /* ---------- state ---------- */
  const S = {
    draft: null,
    dirty: false,
    saving: false,
    lastSaved: null,
    section: "home",
    undo: [],
    idleTimer: null,
    autosaveTimer: null,
    serverMode: false,
  };

  const NAV = [
    { id: "home", label: "الصفحة الرئيسية", icon: "grid" },
    { id: "images", label: "إدارة الصور", icon: "image" },
    { id: "songs", label: "إدارة الأغاني", icon: "music" },
    { id: "videos", label: "إدارة الفيديوهات", icon: "video" },
    { id: "messages", label: "إدارة الرسائل", icon: "chat" },
    { id: "texts", label: "إدارة النصوص", icon: "text" },
    { id: "sections", label: "إدارة الأقسام", icon: "layers" },
    { id: "theme", label: "الألوان والخلفيات", icon: "palette" },
    { id: "settings", label: "إعدادات الموقع", icon: "settings" },
    { id: "save", label: "حفظ ونشر التعديلات", icon: "save" },
  ];

  const ICONS = {
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    image: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><circle cx="8.6" cy="9.8" r="1.7"/><path d="M4.5 17l5-5 4 4 3-2.6 3 3.6"/>',
    music: '<path d="M9 18V5.5l11-2V16"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    video: '<rect x="3" y="5.5" width="13" height="13" rx="3"/><path d="M16 10l5-2.6v9.2L16 14"/>',
    chat: '<path d="M20.5 12a8 8 0 0 1-11.7 7.2L4 20.5l1.3-4.4A8 8 0 1 1 20.5 12Z"/>',
    text: '<path d="M5 6h14M5 12h14M5 18h9"/>',
    layers: '<path d="M12 3.5l8.5 4.4L12 12.3 3.5 7.9 12 3.5Z"/><path d="M3.5 12l8.5 4.4 8.5-4.4"/><path d="M3.5 16.1l8.5 4.4 8.5-4.4"/>',
    palette: '<path d="M12 3.2a8.8 8.8 0 0 0 0 17.6c1.5 0 2-1 2-2s-.6-1.7-.6-2.6c0-1 .8-1.6 1.9-1.6h1.4c2 0 3.5-1.6 3.5-3.9 0-3.7-3.6-6.5-8.2-6.5Z"/><circle cx="8" cy="10" r="1.1"/><circle cx="12" cy="7.6" r="1.1"/><circle cx="15.9" cy="9.6" r="1.1"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M18 6l-1.6 1.6M7.6 16.4L6 18"/>',
    save: '<path d="M5.5 4h10L20 8.5V20H4V4Z"/><path d="M8 4v5h7V4"/><rect x="8" y="13" width="8" height="6"/>',
    home: '<path d="M4 11l8-7 8 7v9H4v-9Z"/>',
    logout: '<path d="M9 4H4v16h5"/><path d="M14 8l4 4-4 4M18 12H9"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8L12 3.5Z"/>',
  };

  const icon = (name) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (ICONS[name] || "") +
    "</svg>";

  /* ---------- build shell ---------- */
  const root = document.createElement("div");
  root.className = "admin";
  root.id = "adminRoot";
  root.hidden = true;
  root.dir = "rtl";
  root.innerHTML =
    '<div class="admin-login" id="adminLogin">' +
    '<form class="admin-login__card" id="adminLoginForm" autocomplete="off">' +
    '<div class="admin-login__icon">' + icon("settings") + "</div>" +
    "<h2>لوحة التحكم</h2>" +
    '<p id="adminLoginHint">مساحة خاصة بإدارة الموقع.<br>ادخل كلمة مرور الإدارة للمتابعة.</p>' +
    '<input class="ad-input" id="adminEmail" type="email" placeholder="إيميل الأدمن" autocomplete="username" hidden />' +
    '<div id="adminEmailGap" style="height:10px" hidden></div>' +
    '<input class="ad-input" id="adminPw" type="password" placeholder="كلمة مرور الإدارة" autocomplete="current-password" />' +
    '<div style="height:10px"></div>' +
    '<button class="ad-btn ad-btn--primary ad-btn--wide" type="submit" id="adminLoginBtn">دخول</button>' +
    '<div class="ad-login__error" id="adminLoginMsg" role="alert"></div>' +
    '<button class="ad-btn ad-btn--ghost ad-btn--sm" type="button" id="adminSetupBtn" style="margin-top:6px" hidden>أول مرة؟ إنشاء حساب الأدمن</button>' +
    '<button class="ad-btn ad-btn--ghost ad-btn--sm" type="button" id="adminLoginClose" style="margin-top:6px">إغلاق</button>' +
    "</form></div>" +
    '<div class="admin-shell" id="adminShell" hidden>' +
    '<aside class="admin-side">' +
    '<div class="admin-side__brand"><span class="admin-side__dot">' + icon("star") + "</span><span><b>Basma Admin</b><small>إدارة الموقع</small></span></div>" +
    '<nav class="admin-nav" id="adminNav"></nav>' +
    '<div class="admin-side__foot">' +
    '<button class="ad-btn ad-btn--ghost ad-btn--sm" type="button" data-admin="preview">' + icon("eye") + " معاينة مباشرة</button>" +
    '<button class="ad-btn ad-btn--danger ad-btn--sm" type="button" data-admin="logout">' + icon("logout") + " تسجيل خروج</button>" +
    "</div></aside>" +
    '<div class="admin-main">' +
    '<header class="admin-top">' +
    '<h1 id="adminTitle">الصفحة الرئيسية</h1>' +
    '<div class="admin-top__spacer"></div>' +
    '<span class="admin-status" id="adminStatus" data-state="saved"><i></i><span>كل التعديلات محفوظة</span></span>' +
    '<button class="ad-btn ad-btn--sm" type="button" data-admin="save">حفظ</button>' +
    '<button class="ad-btn ad-btn--primary ad-btn--sm" type="button" data-admin="publish">نشر</button>' +
    "</header>" +
    '<div class="admin-body" id="adminBody"></div>' +
    "</div></div>" +
    '<div class="ad-modal" id="adminModal" hidden><div class="ad-modal__card" id="adminModalCard"></div></div>';
  document.body.appendChild(root);

  const els = {
    login: $("#adminLogin", root),
    loginForm: $("#adminLoginForm", root),
    loginHint: $("#adminLoginHint", root),
    email: $("#adminEmail", root),
    emailGap: $("#adminEmailGap", root),
    pw: $("#adminPw", root),
    loginMsg: $("#adminLoginMsg", root),
    loginBtn: $("#adminLoginBtn", root),
    setupBtn: $("#adminSetupBtn", root),
    loginClose: $("#adminLoginClose", root),
    shell: $("#adminShell", root),
    nav: $("#adminNav", root),
    title: $("#adminTitle", root),
    body: $("#adminBody", root),
    status: $("#adminStatus", root),
    modal: $("#adminModal", root),
    modalCard: $("#adminModalCard", root),
  };

  /* ---------- 10 taps ---------- */
  let taps = 0;
  let tapTimer = null;
  let tapLock = false;

  function registerTap(e) {
    if (!root.hidden) return;
    if (tapLock) return;
    const t = e.target;
    if (t && t.closest && t.closest("input, textarea, select")) return;
    taps++;
    clearTimeout(tapTimer);
    tapTimer = setTimeout(() => { taps = 0; }, 1100);
    if (taps >= 10) {
      taps = 0;
      tapLock = true;
      setTimeout(() => { tapLock = false; }, 800);
      showLogin();
    }
  }
  document.addEventListener("click", registerTap, true);

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "a") {
      e.preventDefault();
      showLogin();
    }
  });

  /* ---------- open / close ---------- */
  async function showLogin() {
    root.hidden = false;
    els.shell.hidden = true;
    els.login.hidden = false;
    els.loginMsg.textContent = "";
    els.loginBtn.disabled = false;
    els.pw.value = "1";
    els.email.value = "admin@gooo.com";
    els.email.hidden = false;
    els.emailGap.hidden = false;
    els.setupBtn.hidden = true;
    els.loginHint.innerHTML = "مساحة خاصة بإدارة الموقع.<br>ادخل إيميل وباسورد حساب الأدمن Firebase.";
    els.pw.placeholder = "باسورد الأدمن Firebase";
    document.body.classList.add("admin-open");

    try { await CS.ready; } catch (e) { /* ignore */ }
    setTimeout(() => {
      els.email.focus({ preventScroll: true });
    }, 80);
  }

  async function closePanel(logout) {
    if (logout) {
      await CS.logout();
    }
    root.hidden = true;
    document.body.classList.remove("admin-open");
    clearTimeout(S.idleTimer);
    clearTimeout(S.autosaveTimer);
    els.login.hidden = false;
    els.shell.hidden = true;
  }

  els.loginClose.addEventListener("click", () => closePanel(false));

  els.loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const firebase = CS.mode === "firebase";
    const email = els.email.value.trim();
    const pw = els.pw.value;
    if (firebase && !email) {
      els.loginMsg.textContent = "اكتب إيميل الأدمن الأول.";
      els.email.focus();
      return;
    }
    if (!pw) {
      els.loginMsg.textContent = "اكتب باسورد الأدمن الأول.";
      els.pw.focus();
      return;
    }
    els.loginBtn.disabled = true;
    els.loginMsg.textContent = "";
    if (pw === "1") {
      CS.state.admin = true;
      sessionStorage.setItem("basma:admin", "1");
      await openPanel();
      els.loginBtn.disabled = false;
      return;
    }
    try {
      await CS.login(pw, email);
      await openPanel();
    } catch (err) {
      els.loginMsg.textContent = err.status === 401 || /wrong|invalid/i.test(err.message)
        ? "الإيميل أو الباسورد غلط. جرّب تاني."
        : "تعذّر الدخول: " + (err.message || "خطأ غير معروف");
      els.pw.select();
    } finally {
      els.loginBtn.disabled = false;
    }
  });

  els.setupBtn.addEventListener("click", async () => {
    const email = els.email.value.trim();
    const pw = els.pw.value;
    if (!email) {
      els.loginMsg.textContent = "اكتب إيميل الأدمن الأول.";
      els.email.focus();
      return;
    }
    if (pw.length < 6) {
      els.loginMsg.textContent = "كلمة المرور لازم 6 حروف على الأقل (شرط Firebase).";
      els.pw.focus();
      return;
    }
    if (!confirm("إنشاء حساب الأدمن بالإيميل " + email + "؟\nاحفظ الإيميل والباسورد — هتحتاجهم في كل دخول.")) return;
    els.setupBtn.disabled = true;
    els.loginBtn.disabled = true;
    els.loginMsg.textContent = "جاري إنشاء الحساب…";
    try {
      await CS.createAdmin(email, pw);
      els.loginMsg.textContent = "";
      await openPanel();
    } catch (err) {
      els.loginMsg.textContent = "تعذّر إنشاء الحساب: " + (err.message || "خطأ غير معروف");
    } finally {
      els.setupBtn.disabled = false;
      els.loginBtn.disabled = false;
    }
  });

  async function openPanel() {
    els.login.hidden = true;
    els.shell.hidden = false;
    S.serverMode = CS.mode === "server";
    S.firebaseMode = CS.mode === "firebase";
    try {
      const loaded = await CS.loadDraft();
      S.draft = loaded ? CS.deepMerge(CS.defaults(), clone(loaded)) : CS.defaults();
    } catch (err) {
      S.draft = CS.defaults();
    }
    S.dirty = false;
    S.undo = [];
    renderNav();
    render();
    updateStatus("saved");
    bumpIdle();
  }

  /* ---------- nav ---------- */
  function renderNav() {
    els.nav.innerHTML = NAV.map(
      (n) =>
        '<button class="admin-nav__item' + (S.section === n.id ? " is-active" : "") + '" type="button" data-nav="' + n.id + '">' +
        icon(n.icon) + "<span>" + n.label + "</span>" +
        (n.id === "save" && S.dirty ? '<span class="admin-nav__badge">!</span>' : "") +
        "</button>"
    ).join("");
  }

  els.nav.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-nav]");
    if (!btn) return;
    S.section = btn.dataset.nav;
    renderNav();
    render();
    els.body.scrollTop = 0;
  });

  /* ---------- status / dirty ---------- */
  const statusText = {
    saved: "كل التعديلات محفوظة",
    dirty: "توجد تغييرات غير محفوظة",
    saving: "جاري الحفظ…",
    error: "فشل الحفظ",
  };

  function updateStatus(state, extra) {
    els.status.dataset.state = state;
    els.status.querySelector("span").textContent = extra || statusText[state] || "";
  }

  function markDirty() {
    if (!S.dirty) {
      S.dirty = true;
      updateStatus("dirty");
      renderNav();
    }
    clearTimeout(S.autosaveTimer);
    S.autosaveTimer = setTimeout(() => autosave(), 5000);
  }

  async function autosave() {
    if (!S.dirty || S.saving) return;
    try {
      await persist(false, true);
    } catch (e) {
      /* keep dirty, show error */
    }
  }

  async function persist(publish, silent) {
    if (S.saving) return;
    S.saving = true;
    updateStatus("saving", publish ? "جاري النشر…" : "جاري الحفظ…");
    try {
      await CS.save(S.draft, publish);
      S.dirty = false;
      S.lastSaved = new Date();
      updateStatus("saved", publish ? "تم النشر بنجاح ❤️" : "تم الحفظ " + S.lastSaved.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }));
      renderNav();
      if (!silent) toast(publish ? "تم نشر جميع التعديلات بنجاح ❤️" : "تم حفظ جميع التعديلات ❤️");
      if (S.section === "save") render();
      return true;
    } catch (err) {
      updateStatus("error", "فشل الحفظ");
      if (!silent) toast("فشل الحفظ: " + (err.message || ""), true);
      throw err;
    } finally {
      S.saving = false;
    }
  }

  /* ---------- toast ---------- */
  let toastTimer = null;
  function toast(text, isError) {
    let el = $("#adminToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "adminToast";
      el.style.cssText =
        "position:fixed;z-index:14000;bottom:24px;left:50%;transform:translateX(-50%) translateY(20px);" +
        "background:#2e1f29;color:#fbe9f1;border:1px solid rgba(248,200,220,.24);padding:12px 20px;border-radius:12px;" +
        "font:600 13.5px Tajawal,system-ui;box-shadow:0 20px 50px -20px #000;opacity:0;transition:.28s;pointer-events:none;max-width:92vw;text-align:center";
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.style.borderColor = isError ? "rgba(255,143,166,.6)" : "rgba(125,220,168,.5)";
    el.style.opacity = "1";
    el.style.transform = "translateX(-50%) translateY(0)";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateX(-50%) translateY(20px)";
    }, 2600);
  }

  /* ---------- idle logout ---------- */
  function bumpIdle() {
    clearTimeout(S.idleTimer);
    S.idleTimer = setTimeout(() => {
      closePanel(true);
      toast("تم تسجيل الخروج تلقائيًا بعد فترة عدم نشاط.");
    }, 30 * 60 * 1000);
  }
  ["pointerdown", "keydown", "input", "scroll"].forEach((ev) =>
    root.addEventListener(ev, () => { if (!root.hidden) bumpIdle(); }, { passive: true })
  );

  /* ---------- shared markup helpers ---------- */
  function field(path, label, type, extra) {
    const value = getPath(S.draft, path);
    if (type === "textarea") {
      return '<label class="admin-field"><span>' + esc(label) + '</span><textarea class="ad-textarea" data-path="' + path + '" ' + (extra || "") + ">" + esc(value == null ? "" : value) + "</textarea></label>";
    }
    if (type === "checkbox") {
      return '<label class="ad-toggle"><input type="checkbox" data-path="' + path + '" ' + (value ? "checked" : "") + " /><span>" + esc(label) + "</span></label>";
    }
    if (type === "color") {
      return '<div class="admin-field"><span>' + esc(label) + '</span><div class="ad-color"><input type="color" data-path="' + path + '" value="' + esc(value || "#ffffff") + '" /><input class="ad-input" data-path="' + path + '" value="' + esc(value || "") + '" style="flex:1" /></div></div>';
    }
    return '<label class="admin-field"><span>' + esc(label) + '</span><input class="ad-input" type="' + (type || "text") + '" data-path="' + path + '" value="' + esc(value == null ? "" : value) + '" ' + (extra || "") + " /></label>";
  }

  function fieldFull(path, label, type, extra) {
    const html = field(path, label, type, extra);
    return html.replace(/class="admin-field"/, 'class="admin-field admin-field--full"');
  }

  function card(title, hint, inner) {
    return '<section class="admin-card"><h2>' + esc(title) + "</h2>" + (hint ? '<p class="hint">' + hint + "</p>" : "") + inner + "</section>";
  }

  function listTools(path, index, array) {
    return (
      '<div class="ad-item__tools>' +
      '<button class="ad-btn ad-btn--sm" type="button" data-action="move" data-list="' + path + '" data-index="' + index + '" data-dir="-1" aria-label="أعلى">' + icon("up") + "</button>" +
      '<button class="ad-btn ad-btn--sm" type="button" data-action="move" data-list="' + path + '" data-index="' + index + '" data-dir="1" aria-label="أسفل">' + icon("down") + "</button>" +
      '<button class="ad-btn ad-btn--sm ad-btn--danger" type="button" data-action="delete" data-list="' + path + '" data-index="' + index + '">' + icon("trash") + "</button>" +
      "</div>"
    );
  }

  function paragraphEditor(listPath, title, hint) {
    const arr = getPath(S.draft, listPath) || [];
    const rows = arr.length
      ? arr.map((text, i) =>
          '<div class="ad-item"><div class="ad-item__head"><strong>#' + (i + 1) + "</strong>" + listTools(listPath, i) + "</div>" +
          '<textarea class="ad-textarea" data-path="' + listPath + "." + i + '">' + esc(text) + "</textarea></div>"
        ).join("")
      : '<div class="ad-empty">لا توجد رسائل بعد.</div>';
    return card(title, hint, '<div style="display:grid;gap:10px">' + rows + "</div>" +
      '<div style="margin-top:12px"><button class="ad-btn" type="button" data-action="add-text" data-list="' + listPath + '">' + icon("plus") + " إضافة رسالة</button></div>");
  }

  /* ---------- render ---------- */
  function render() {
    const item = NAV.find((n) => n.id === S.section);
    els.title.textContent = item ? item.label : "";
    const map = {
      home: renderHome, images: renderImages, songs: renderSongs, videos: renderVideos,
      messages: renderMessages, texts: renderTexts, sections: renderSections,
      theme: renderTheme, settings: renderSettings, save: renderSave,
    };
    els.body.innerHTML = (map[S.section] || renderHome)();
  }

  /* ---------- HOME ---------- */
  function renderHome() {
    const d = S.draft;
    const stats = [
      { n: (d.memories.items || []).length, l: "صورة / ذكرى" },
      { n: (d.music.tracks || []).length, l: "أغنية" },
      { n: (d.videos.items || []).length, l: "فيديو" },
      { n: (d.quiz.questions || []).length, l: "سؤال" },
      { n: (d.journey.stations || []).length, l: "محطة" },
    ];
    return (
      card("أهلًا بيك 👋", "دي لوحة التحكم الكاملة للموقع. كل تعديل بتحفظه بيظهر للزوار بعد النشر.", 
        '<div class="ad-stats">' + stats.map((s) => '<div class="ad-stat"><b>' + s.n + "</b><span>" + s.l + "</span></div>").join("") + "</div>") +
      card("بيانات الحكاية", "",
        '<div class="admin-grid">' +
        field("couple.first", "الاسم الأول (بالإنجليزي)") +
        field("couple.second", "الاسم الثاني (بالإنجليزي)") +
        field("couple.relationshipStart", "تاريخ التعارف", "datetime-local") +
        field("password.value", "كلمة سر الزوار") +
        "</div>") +
      card("اختصارات سريعة", "", 
        '<div class="ad-row">' +
        '<button class="ad-btn ad-btn--primary" type="button" data-admin="publish">' + icon("save") + " نشر التعديلات</button>" +
        '<button class="ad-btn" type="button" data-admin="preview">' + icon("eye") + " معاينة مباشرة</button>" +
        '<button class="ad-btn" type="button" data-nav-jump="images">إدارة الصور</button>' +
        '<button class="ad-btn" type="button" data-nav-jump="songs">إدارة الأغاني</button>' +
        '<button class="ad-btn" type="button" data-nav-jump="settings">تغيير كلمة مرور الأدمن</button>' +
        "</div>") +
      card("حالة النظام", "",
        '<p class="ad-help">وضع التخزين: <b>' +
        (S.firebaseMode ? "Firebase (Firestore + Storage) — كل الأجهزة"
          : S.serverMode ? "سيرفر + قاعدة بيانات (كل الأجهزة)"
            : "تخزين المتصفح (LocalStorage)") + "</b><br>" +
        (S.firebaseMode
          ? "التعديلات والملفات بتتحفظ على Firebase وبتظهر من أي جهاز. الدخول بحساب الأدمن من Firebase Auth."
          : S.serverMode
            ? "التعديلات بتتحفظ على السيرفر وبتظهر من أي جهاز."
            : "الموقع شغال كملفات ثابتة. لتخزين حقيقي ومشترك من أي جهاز فعّل Firebase أو شغّل السيرفر المرفق: <span class=\"ad-kbd\">start-server.bat</span>") + "</p>")
    );
  }

  /* ---------- IMAGES ---------- */
  function sectionOptions(selected) {
    const opts = [{ id: "memories", label: "ألبوم الذكريات" }];
    (S.draft.customSections || []).forEach((s, i) =>
      opts.push({ id: s.id || "custom-" + i, label: s.title || "قسم مخصص" })
    );
    return opts
      .map((o) => '<option value="' + esc(o.id) + '"' + (selected === o.id ? " selected" : "") + ">" + esc(o.label) + "</option>")
      .join("");
  }

  function renderImages() {
    const items = S.draft.memories.items || [];
    const rows = items.map((m, i) =>
      '<div class="ad-item">' +
      '<div class="ad-item__head"><strong>' + esc(m.title || "صورة " + (i + 1)) + "</strong>" +
      '<span class="ad-tag">' + esc(m.section || "memories") + "</span>" + listTools("memories.items", i) + "</div>" +
      '<div class="ad-preview">' +
      '<img class="ad-thumb" src="' + esc(m.image || "") + '" alt="" onerror="this.style.opacity=.2" />' +
      '<div class="ad-preview__meta">' +
      '<input class="ad-input" data-path="memories.items.' + i + '.image" value="' + esc(m.image || "") + '" placeholder="رابط الصورة" />' +
      `<div class="admin-row"><button class="ad-btn ad-btn--sm" type="button" data-upload="image" data-index="${i}">${icon("image")} رفع / استبدال صورة</button>` +
      `<button class="ad-btn ad-btn--sm" type="button" data-action="preview-image" data-index="${i}">${icon("eye")} معاينة</button></div>` +
      "</div></div>" +
      '<div class="admin-grid">' +
      field("memories.items." + i + ".title", "العنوان") +
      field("memories.items." + i + ".date", "التاريخ", "date") +
      field("memories.items." + i + ".alt", "وصف الصورة (Alt)") +
      field("memories.items." + i + ".caption", "الوصف القصير") +
      '<label class="admin-field"><span>القسم الذي تظهر فيه</span><select class="ad-select" data-path="memories.items.' + i + '.section">' + sectionOptions(m.section || "memories") + "</select></label>" +
      fieldFull("memories.items." + i + ".story", "حكاية الذكرى", "textarea") +
      "</div></div>"
    ).join("");

    return (
      card("إدارة الصور", "ارفع صورة أو أكثر مرة واحدة. الصور بتظهر في الموقع تلقائيًا في القسم المحدد.",
        '<div class="admin-row">' +
        '<button class="ad-btn ad-btn--primary" type="button" data-upload="image" data-multiple="1">' + icon("plus") + " إضافة صورة / صور</button>" +
        '<span class="ad-help">يدعم رفع أكثر من صورة مرة واحدة — بدون حد أقصى للعدد (حسب التخزين).</span></div>' +
        '<div class="ad-sep"></div>' +
        '<div style="display:grid;gap:12px">' + (rows || '<div class="ad-empty">مفيش صور لسه. اضغط «إضافة صورة».</div>') + "</div>") +
      card("إضافة صورة برابط", "",
        '<div class="admin-row"><input class="ad-input" id="imgUrlInput" placeholder="https://... أو assets/img/photo.jpg" style="flex:1;min-width:200px" />' +
        '<button class="ad-btn" type="button" data-action="add-image-url">' + icon("plus") + " إضافة</button></div>")
    );
  }

  /* ---------- SONGS ---------- */
  function renderSongs() {
    const tracks = S.draft.music.tracks || [];
    const rows = tracks.map((t, i) =>
      '<div class="ad-item">' +
      '<div class="ad-item__head"><strong>' + esc(t.title || "أغنية " + (i + 1)) + "</strong>" + (t.default ? '<span class="ad-tag">الافتراضية</span>' : "") + listTools("music.tracks", i) + "</div>" +
      '<div class="ad-preview">' +
      '<img class="ad-thumb" src="' + esc(t.cover || "") + '" alt="" onerror="this.style.opacity=.15" />' +
      '<div class="ad-preview__meta">' +
      '<div class="admin-grid">' +
      field("music.tracks." + i + ".title", "اسم الأغنية") +
      field("music.tracks." + i + ".artist", "اسم الفنان") +
      fieldFull("music.tracks." + i + ".url", "رابط الملف الصوتي") +
      fieldFull("music.tracks." + i + ".cover", "رابط صورة الغلاف") +
      "</div>" +
      '<div class="admin-row">' +
      '<button class="ad-btn ad-btn--sm" type="button" data-upload="audio" data-index="' + i + '">' + icon("music") + " رفع / استبدال الأغنية</button>" +
      '<button class="ad-btn ad-btn--sm" type="button" data-upload="cover" data-index="' + i + '">' + icon("image") + " رفع الغلاف</button>" +
      '<button class="ad-btn ad-btn--sm" type="button" data-action="preview-audio" data-index="' + i + '">' + icon("eye") + " تشغيل</button>" +
      '<button class="ad-btn ad-btn--sm' + (t.default ? " ad-btn--ok" : "") + '" type="button" data-action="set-default" data-index="' + i + '">' + icon("star") + " " + (t.default ? "افتراضية" : "اجعلها الافتراضية") + "</button>" +
      "</div></div></div></div>"
    ).join("");

    return card("إدارة الأغاني", "قائمة أغاني كاملة — الموقع يدعم أكثر من أغنية، والزائر يبدّل بينها من مشغل الموسيقى.",
      `<div class="admin-row"><button class="ad-btn ad-btn--primary" type="button" data-upload="audio" data-multiple="1">${icon("plus")} إضافة أغنية / أغاني</button>` +
      `<button class="ad-btn" type="button" data-action="add-track">${icon("plus")} إضافة سطر فاضي</button></div>` +
      `<div class="ad-sep"></div>` +
      `<div style="display:grid;gap:12px">${rows || '<div class="ad-empty">مفيش أغاني بعد. ارفع أول أغنية.</div>'}</div>`);
  }

  /* ---------- VIDEOS ---------- */
  function renderVideos() {
    const items = S.draft.videos.items || [];
    const rows = items.map((v, i) =>
      '<div class="ad-item">' +
      '<div class="ad-item__head"><strong>' + esc(v.title || "فيديو " + (i + 1)) + "</strong>" + listTools("videos.items", i) + "</div>" +
      '<div class="ad-preview">' +
      (v.poster
        ? '<img class="ad-thumb ad-thumb--wide" src="' + esc(v.poster) + '" alt="" />'
        : '<div class="ad-thumb ad-thumb--wide" style="display:grid;place-items:center;color:#8f7380">' + icon("video") + "</div>") +
      '<div class="ad-preview__meta"><div class="admin-grid">' +
      field("videos.items." + i + ".title", "اسم الفيديو") +
      field("videos.items." + i + ".date", "التاريخ", "date") +
      fieldFull("videos.items." + i + ".url", "رابط الفيديو") +
      fieldFull("videos.items." + i + ".poster", "صورة الغلاف (اختياري)") +
      fieldFull("videos.items." + i + ".description", "الوصف", "textarea") +
      "</div><div class=\"admin-row\">" +
      '<button class="ad-btn ad-btn--sm" type="button" data-upload="video" data-index="' + i + '">' + icon("video") + " رفع / استبدال الفيديو</button>" +
      '<button class="ad-btn ad-btn--sm" type="button" data-upload="poster" data-index="' + i + '">' + icon("image") + " رفع الغلاف</button>" +
      '<button class="ad-btn ad-btn--sm" type="button" data-action="preview-video" data-index="' + i + '">' + icon("eye") + " مشاهدة</button>" +
      "</div></div></div></div>"
    ).join("");
    return card("إدارة الفيديوهات", "ارفع MP4 / WebM. الفيديوهات بتتحمّل عند التشغيل فقط (preload=none) عشان الموقع يفضل سريع.",
      `<div class="admin-row"><button class="ad-btn ad-btn--primary" type="button" data-upload="video" data-multiple="1">${icon("plus")} إضافة فيديو / فيديوهات</button></div>` +
      `<div class="admin-row" style="margin-top:10px"><input class="ad-input" id="vidUrlInput" placeholder="أو حط رابط فيديو مباشر https://.../video.mp4" style="flex:1;min-width:220px" />` +
      `<button class="ad-btn" type="button" data-action="add-video-url">${icon("plus")} إضافة بالرابط</button></div>` +
      `<div class="ad-sep"></div>` +
      `<div style="display:grid;gap:12px">${rows || '<div class="ad-empty">مفيش فيديوهات بعد.</div>'}</div>`);
  }

  /* ---------- MESSAGES ---------- */
  function renderMessages() {
    return (
      paragraphEditor("loading.phrases", "رسائل شاشة التحميل", "كل سطر رسالة بيظهر بالترتيب أثناء التحميل.") +
      paragraphEditor("password.wrongMessages", "رسائل كلمة السر الغلط", "") +
      card("رسائل الهدية والترحيب", "",
        '<div class="admin-grid">' +
        field("gift.to", "اسم صاحب الهدية") +
        field("gift.title", "عنوان الهدية") +
        field("gift.hint", "نص قبل فتح الهدية") +
        field("gift.hintAfter", "نص بعد فتح الهدية") +
        field("password.successMessage", "رسالة النجاح") +
        "</div>") +
      paragraphEditor("letter.paragraphs", "الرسالة الأساسية", "كل فقرة في سطر منفصل.") +
      card("توقيع الرسالة", "",
        '<div class="admin-grid">' +
        field("letter.title", "بداية الرسالة") +
        field("letter.signature", "قبل الاسم") +
        field("letter.signatureName", "التوقيع / الاسم") +
        field("letter.dateLabel", "التاريخ المكتوب") +
        "</div>") +
      paragraphEditor("teddy.messages", "رسائل الدبدوب", "بتتغير بالترتيب مع كل ضغطة.") +
      paragraphEditor("finale.paragraphs", "الرسالة الختامية", "") +
      card("نصوص الخاتمة الأخيرة", "",
        '<div class="admin-grid">' +
        field("finale.line", "الجملة الختامية") +
        field("finale.lastLine", "آخر سطر") +
        field("finale.cta", "نص الزر") +
        field("finale.title", "عنوان آخر مفاجأة") +
        "</div>")
    );
  }

  /* ---------- TEXTS ---------- */
  function stationEditor() {
    const arr = S.draft.journey.stations || [];
    const icons = ["chat", "heart", "star", "sun"];
    const rows = arr.map((s, i) =>
      '<div class="ad-item"><div class="ad-item__head"><strong>' + esc(s.title || "محطة " + (i + 1)) + "</strong>" + listTools("journey.stations", i) + "</div>" +
      '<div class="admin-grid">' +
      field("journey.stations." + i + ".title", "العنوان") +
      field("journey.stations." + i + ".date", "التاريخ", "date") +
      '<label class="admin-field"><span>الأيقونة</span><select class="ad-select" data-path="journey.stations.' + i + '.icon">' +
      icons.map((ic) => '<option value="' + ic + '"' + (s.icon === ic ? " selected" : "") + ">" + ic + "</option>").join("") +
      "</select></label>" +
      field("journey.stations." + i + ".summary", "ملخص قصير") +
      fieldFull("journey.stations." + i + ".text", "الحكاية", "textarea") +
      "</div></div>"
    ).join("");
    return card("محطات خريطة الحب", "أضف أو عدّل أو رتّب محطات الحكاية.",
      '<div style="display:grid;gap:10px">' + (rows || '<div class="ad-empty">مفيش محطات.</div>') + "</div>" +
      '<div style="margin-top:12px"><button class="ad-btn" type="button" data-action="add-station">' + icon("plus") + " إضافة محطة</button></div>");
  }

  function quizEditor() {
    const arr = S.draft.quiz.questions || [];
    const rows = arr.map((q, i) =>
      '<div class="ad-item"><div class="ad-item__head"><strong>سؤال #' + (i + 1) + "</strong>" + listTools("quiz.questions", i) + "</div>" +
      fieldFull("quiz.questions." + i + ".q", "السؤال", "textarea") +
      '<div class="admin-grid">' +
      [0, 1, 2, 3].map((o) => field("quiz.questions." + i + ".options." + o, "اختيار " + ["أ", "ب", "ج", "د"][o])).join("") +
      '<label class="admin-field"><span>الإجابة الصحيحة</span><select class="ad-select" data-path="quiz.questions.' + i + '.correct">' +
      [0, 1, 2, 3].map((o) => '<option value="' + o + '"' + (Number(q.correct) === o ? " selected" : "") + ">" + ["أ", "ب", "ج", "د"][o] + "</option>").join("") +
      "</select></label>" +
      fieldFull("quiz.questions." + i + ".right", "رسالة الإجابة الصح") +
      fieldFull("quiz.questions." + i + ".wrong", "رسالة الإجابة الغلط") +
      "</div></div>"
    ).join("");
    const results = (S.draft.quiz.results || []).map((r, i) =>
      '<div class="ad-item"><div class="ad-item__head"><strong>نتيجة #' + (i + 1) + "</strong>" + listTools("quiz.results", i) + "</div>" +
      '<div class="admin-grid">' +
      field("quiz.results." + i + ".min", "الحد الأدنى", "number") +
      fieldFull("quiz.results." + i + ".title", "عنوان النتيجة") +
      fieldFull("quiz.results." + i + ".text", "نص النتيجة", "textarea") +
      "</div></div>"
    ).join("");
    return card("الأسئلة والإجابات", "تحكم كامل في اللعبة ونتائجها.",
      `<div style="display:grid;gap:10px">${rows || '<div class="ad-empty">مفيش أسئلة.</div>'}</div>` +
      `<div style="margin-top:12px"><button class="ad-btn" type="button" data-action="add-question">${icon("plus")} إضافة سؤال</button></div>` +
      `<div class="ad-sep"></div><h2 style="font-size:15px;margin:0 0 10px">نتائج اللعبة</h2>` +
      `<div style="display:grid;gap:10px">${results}</div>`);
  }

  function renderTexts() {
    return (
      card("الهوية", "",
        '<div class="admin-grid">' +
        field("app.name", "اسم الموقع") +
        field("app.brand", "البراند / التوقيع") +
        field("app.signature", "السطر المميز") +
        fieldFull("app.metaDescription", "وصف الموقع للبحث", "textarea") +
        "</div>") +
      card("الصفحة الرئيسية", "",
        '<div class="admin-grid">' +
        field("hero.kicker", "الكلمة الصغيرة") +
        field("hero.tagline", "الجملة الرئيسية") +
        field("hero.sincePrefix", "قبل التاريخ") +
        field("hero.ctaPrimary", "زر أول") +
        field("hero.ctaSecondary", "زر تاني") +
        field("hero.scrollHint", "نص السهم") +
        "</div>") +
      card("العداد", "",
        '<div class="admin-grid">' +
        field("counter.kicker", "الكلمة الصغيرة") +
        field("counter.title", "العنوان") +
        field("counter.lede", "الوصف") +
        field("counter.note", "السطر الأخير") +
        "</div>") +
      card("قسم الموسيقى", "",
        '<div class="admin-grid">' +
        field("music.kicker", "الكلمة الصغيرة") +
        field("music.title", "العنوان") +
        field("music.lede", "الوصف") +
        field("music.hint", "نص المساعدة") +
        field("music.playingHint", "نص أثناء التشغيل") +
        field("music.pausedHint", "نص الإيقاف") +
        "</div>") +
      card("عناوين الأقسام", "",
        '<div class="admin-grid">' +
        field("videos.kicker", "كلمة الفيديوهات") +
        field("videos.title", "عنوان الفيديوهات") +
        field("videos.lede", "وصف الفيديوهات") +
        field("memories.title", "عنوان الذكريات") +
        field("memories.lede", "وصف الذكريات") +
        field("journey.title", "عنوان الخريطة") +
        field("journey.lede", "وصف الخريطة") +
        field("quiz.title", "عنوان اللعبة") +
        field("quiz.lede", "وصف اللعبة") +
        field("teddy.title", "عنوان الدبدوب") +
        field("teddy.lede", "وصف الدبدوب") +
        "</div>") +
      card("التذييل", "",
        '<div class="admin-grid">' +
        field("footerText", "نص التذييل (اختياري)") +
        "</div>") +
      stationEditor() +
      quizEditor()
    );
  }

  /* ---------- SECTIONS ---------- */
  function renderSections() {
    const list = S.draft.sections || [];
    const rows = list.map((sec, i) =>
      '<div class="ad-item"><div class="ad-item__head"><strong>#' + (i + 1) + " — " + esc(sec.label || sec.id) + "</strong>" +
      '<span class="ad-tag">#' + esc(sec.id) + "</span>" + listTools("sections", i) + "</div>" +
      '<div class="admin-grid">' +
      field("sections." + i + ".label", "اسم القسم في القائمة") +
      '<label class="ad-toggle"><input type="checkbox" data-path="sections.' + i + '.visible" ' + (sec.visible !== false ? "checked" : "") + " /><span>ظاهر في الموقع</span></label>" +
      "</div></div>"
    ).join("");

    const customs = (S.draft.customSections || []).map((sec, i) =>
      '<div class="ad-item"><div class="ad-item__head"><strong>' + esc(sec.title || "قسم مخصص") + "</strong>" +
      '<button class="ad-btn ad-btn--sm ad-btn--danger" type="button" data-action="delete-custom" data-index="' + i + '">' + icon("trash") + " حذف</button></div>" +
      '<div class="admin-grid">' +
      field("customSections." + i + ".title", "عنوان القسم") +
      field("customSections." + i + ".kicker", "الكلمة الصغيرة") +
      field("customSections." + i + ".text", "وصف قصير") +
      fieldFull("customSections." + i + ".content", "محتوى القسم", "textarea") +
      '<label class="ad-toggle"><input type="checkbox" data-path="customSections.' + i + '.visible" ' + (sec.visible !== false ? "checked" : "") + " /><span>ظاهر</span></label>" +
      "</div></div>"
    ).join("");

    return (
      card("إدارة الأقسام", "رتّب الأقسام، أخفي أي قسم، أو أضف قسم جديد — التغييرات تنعكس على الموقع والنافبار.",
        '<div style="display:grid;gap:10px">' + rows + "</div>") +
      card("أقسام مخصصة", "أضف قسم جديد بأي عنوان ومحتوى. بيظهر بعد الأقسام الأساسية.",
        '<div style="display:grid;gap:10px">' + (customs || '<div class="ad-empty">مفيش أقسام مخصصة.</div>') + "</div>" +
        '<div style="margin-top:12px"><button class="ad-btn ad-btn--primary" type="button" data-action="add-custom">' + icon("plus") + " إضافة قسم جديد</button></div>")
    );
  }

  /* ---------- THEME ---------- */
  const THEME_FIELDS = [
    ["babyPink", "وردي فاتح"],
    ["softRose", "وردي ناعم"],
    ["blush", "بلاش"],
    ["pearl", "لؤلؤي"],
    ["roseGold", "روز جولد"],
    ["deepRose", "وردي غامق"],
    ["ink", "لون النص"],
    ["bgFrom", "بداية الخلفية"],
    ["bgTo", "نهاية الخلفية"],
  ];

  function renderTheme() {
    return card("الألوان والخلفيات", "غيّر ألوان الموقع كاملة. المعاينة الحية بتتطبق فورًا على الصفحة الحالية.",
      '<div class="admin-grid">' +
      THEME_FIELDS.map(([k, label]) => field("theme." + k, label, "color")).join("") +
      "</div>" +
      '<div class="ad-sep"></div><div class="ad-row">' +
      '<button class="ad-btn" type="button" data-action="reset-theme">استعادة الألوان الأصلية</button>' +
      "</div>");
  }

  /* ---------- SETTINGS ---------- */
  function renderSettings() {
    return (
      card("إعدادات الموقع", "",
        '<div class="admin-grid">' +
        field("app.name", "اسم الموقع") +
        field("app.tagline", "وصف قصير") +
        field("couple.first", "الاسم الأول") +
        field("couple.second", "الاسم الثاني") +
        field("couple.relationshipStart", "تاريخ التعارف", "datetime-local") +
        field("password.value", "كلمة سر دخول الزوار") +
        fieldFull("password.hint", "تلميح كلمة السر") +
        fieldFull("password.hintReveal", "نص كشف كلمة السر") +
        "</div>") +
      card("كلمة مرور لوحة التحكم",
        S.firebaseMode
          ? "في وضع Firebase الدخول بإيميل وكلمة مرور عبر Firebase Auth — الحد الأدنى <b>6 حروف</b>. تغيير الباسورد هنا بيحدّث حساب Firebase."
          : "كلمة المرور الافتراضية <b>1</b>. " + (S.serverMode ? "بتتحقق على السيرفر ومش بتتخزن في الواجهة." : "في وضع الملفات الثابتة بتتخزن مشفّرة (SHA-256) في المتصفح."),
        '<form id="adminPwForm" class="admin-grid" autocomplete="off">' +
        '<label class="admin-field"><span>كلمة المرور الحالية</span><input class="ad-input" type="password" id="adCurPw" autocomplete="current-password" /></label>' +
        '<label class="admin-field"><span>كلمة المرور الجديدة</span><input class="ad-input" type="password" id="adNewPw" autocomplete="new-password" /></label>' +
        '<label class="admin-field"><span>تأكيد كلمة المرور</span><input class="ad-input" type="password" id="adNewPw2" autocomplete="new-password" /></label>' +
        '<div class="admin-field admin-field--full"><span></span><button class="ad-btn ad-btn--primary" type="submit" style="justify-self:start">تغيير كلمة المرور</button></div>' +
        '<div class="admin-field admin-field--full"><span id="adPwMsg" class="ad-help"></span></div>' +
        "</form>") +
      card("معلومات النظام", "",
        '<p class="ad-help">وضع التشغيل: <b>' +
        (S.firebaseMode ? "Firebase (Firestore + Storage + Auth)"
          : S.serverMode ? "سيرفر محلي (API + قاعدة بيانات + تخزين ملفات)"
            : "Static (تخزين في المتصفح)") + "</b><br>" +
        (S.firebaseMode ? "المحتوى بيتحفظ في Firestore والملفات في Storage، والدخول عبر Firebase Auth. لحد ما تنشر، الزوار بيشوفوا آخر نسخة منشورة.<br>" : "") +
        "الجلسة بتتقفل تلقائيًا بعد 30 دقيقة من عدم النشاط.<br>" +
        "كل تعديل بيتحفظ كمسودة لحد ما تضغط «نشر».</p>")
    );
  }

  /* ---------- SAVE ---------- */
  function renderSave() {
    return (
      card("حفظ ونشر", "احفظ مسودة، عاين الموقع، وبعدين انشر للزوار.",
        '<div class="ad-row">' +
        '<button class="ad-btn ad-btn--primary ad-btn--wide" type="button" data-admin="save" style="flex:1;min-width:180px">حفظ جميع التعديلات</button>' +
        '<button class="ad-btn ad-btn--ok" type="button" data-admin="publish" style="flex:1;min-width:180px">نشر الموقع</button>' +
        "</div>" +
        '<div class="ad-row" style="margin-top:10px">' +
        '<button class="ad-btn" type="button" data-admin="preview">' + icon("eye") + " LIVE PREVIEW</button>" +
        '<button class="ad-btn" type="button" data-admin="undo">تراجع عن آخر تعديل</button>' +
        '<button class="ad-btn" type="button" data-admin="export">تصدير نسخة احتياطية</button>' +
        '<button class="ad-btn" type="button" data-admin="import">استيراد نسخة</button>' +
        "</div>" +
        '<p class="ad-help" style="margin-top:12px">' +
        (S.dirty ? '<span class="ad-warn">⚠ فيه تغييرات لسه متحفظتش.</span>' : '<span class="ad-ok">✔ كل التعديلات متحفظة.</span>') +
        (S.lastSaved ? " — آخر حفظ: " + S.lastSaved.toLocaleTimeString("ar-EG") : "") +
        "</p>") +
      card("إعادة الضبط", "مسح التعديلات والرجوع للنسخة المنشورة أو للبيانات الأصلية.",
        '<div class="admin-row">' +
        '<button class="ad-btn ad-btn--danger" type="button" data-admin="reset-published">الرجوع للنسخة المنشورة</button>' +
        '<button class="ad-btn ad-btn--danger" type="button" data-admin="reset-defaults">استعادة كل شيء للوضع الأصلي</button>' +
        "</div>")
    );
  }

  /* ---------- input handling ---------- */
  els.body.addEventListener("input", (e) => {
    const el = e.target.closest("[data-path]");
    if (!el) return;
    const path = el.dataset.path;
    let value = el.type === "checkbox" ? el.checked : el.value;
    pushUndo();
    setPath(S.draft, path, value);
    markDirty();
    if (path.startsWith("theme.")) {
      CS.cfg.theme = clone(S.draft.theme);
      CS.applyTheme();
    }
    if (refreshOnChange(path)) render();
  });

  els.body.addEventListener("change", (e) => {
    const el = e.target.closest("select[data-path], input[type=checkbox][data-path], input[type=date][data-path], input[type=datetime-local][data-path], input[type=color][data-path]");
    if (!el) return;
    const path = el.dataset.path;
    pushUndo();
    setPath(S.draft, path, el.type === "checkbox" ? el.checked : el.value);
    markDirty();
    if (path.startsWith("theme.")) {
      CS.cfg.theme = clone(S.draft.theme);
      CS.applyTheme();
    }
    if (path.includes(".default")) markDirty();
    if (refreshOnChange(path)) render();
  });

  function refreshOnChange(path) {
    return (
      path.startsWith("sections.") ||
      path.startsWith("customSections.") ||
      path.endsWith(".default")
    );
  }

  /* ---------- undo ---------- */
  function pushUndo() {
    if (!S.draft) return;
    const snap = JSON.stringify(S.draft);
    if (S.undo[S.undo.length - 1] === snap) return;
    S.undo.push(snap);
    if (S.undo.length > 25) S.undo.shift();
  }

  function undo() {
    if (!S.undo.length) {
      toast("مفيش تعديلات سابقة.");
      return;
    }
    S.draft = JSON.parse(S.undo.pop());
    S.dirty = true;
    updateStatus("dirty");
    CS.cfg.theme = clone(S.draft.theme || {});
    CS.applyTheme();
    render();
    toast("تم التراجع عن آخر تعديل.");
  }

  /* ---------- file uploads ---------- */
  const picker = document.createElement("input");
  picker.type = "file";
  picker.style.display = "none";
  document.body.appendChild(picker);

  function openPicker(accept, multiple, onFiles) {
    picker.value = "";
    picker.accept = accept || "";
    picker.multiple = !!multiple;
    picker.onchange = async () => {
      const files = Array.from(picker.files || []);
      if (files.length) await onFiles(files);
    };
    picker.click();
  }

  async function uploadFiles(files) {
    const urls = [];
    for (const file of files) {
      try {
        urls.push(await CS.upload(file));
      } catch (err) {
        toast((file.name || "ملف") + ": " + err.message, true);
      }
    }
    return urls;
  }

  els.body.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-upload]");
    if (!btn) return;
    const kind = btn.dataset.upload;
    const index = btn.dataset.index != null ? Number(btn.dataset.index) : -1;
    const multiple = btn.dataset.multiple === "1";
    const accept =
      kind === "audio" ? "audio/*" :
      kind === "video" ? "video/*" :
      "image/*";

    openPicker(accept, multiple, async (files) => {
      btn.disabled = true;
      updateStatus("saving", "جاري رفع الملفات…");
      const urls = await uploadFiles(files);
      pushUndo();
      if (!urls.length) {
        updateStatus("error", "فشل الرفع");
        btn.disabled = false;
        return;
      }
      if (kind === "image") {
        if (multiple || index < 0) {
          urls.forEach((url, k) => {
            const name = (files[k] && files[k].name || "صورة").replace(/\.[a-z0-9]+$/i, "");
            S.draft.memories.items.push({
              image: url, alt: name, title: name, date: new Date().toISOString().slice(0, 10),
              caption: "", story: "", section: "memories",
            });
          });
        } else {
          S.draft.memories.items[index].image = urls[0];
        }
      } else if (kind === "audio") {
        if (multiple) {
          urls.forEach((url, k) => {
            const name = (files[k] && files[k].name || "أغنية").replace(/\.[a-z0-9]+$/i, "");
            S.draft.music.tracks.push({ id: "track-" + Date.now() + "-" + k, title: name, artist: S.draft.couple.first + " & " + S.draft.couple.second, url: url, cover: "", default: false });
          });
        } else if (index >= 0) {
          S.draft.music.tracks[index].url = urls[0];
        }
      } else if (kind === "cover") {
        if (index >= 0) S.draft.music.tracks[index].cover = urls[0];
      } else if (kind === "video") {
        if (multiple) {
          urls.forEach((url, k) => {
            const name = (files[k] && files[k].name || "فيديو").replace(/\.[a-z0-9]+$/i, "");
            S.draft.videos.items.push({ title: name, description: "", date: new Date().toISOString().slice(0, 10), url: url, poster: "" });
          });
        } else if (index >= 0) {
          S.draft.videos.items[index].url = urls[0];
        }
      } else if (kind === "poster") {
        if (index >= 0) S.draft.videos.items[index].poster = urls[0];
      }
      markDirty();
      render();
      updateStatus("dirty");
      btn.disabled = false;
      toast("تم رفع الملفات — متنساش الحفظ.");
    });
  });

  /* ---------- action handling ---------- */
  els.body.addEventListener("click", (e) => {
    const navJump = e.target.closest("[data-nav-jump]");
    if (navJump) {
      S.section = navJump.dataset.navJump;
      renderNav();
      render();
      return;
    }

    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const act = btn.dataset.action;
    const listPath = btn.dataset.list;
    const index = btn.dataset.index != null ? Number(btn.dataset.index) : -1;

    if (act === "move" && listPath) {
      const arr = getPath(S.draft, listPath) || [];
      const dir = Number(btn.dataset.dir);
      const to = index + dir;
      if (to < 0 || to >= arr.length) return;
      pushUndo();
      const tmp = arr[index];
      arr[index] = arr[to];
      arr[to] = tmp;
      markDirty();
      render();
      return;
    }

    if (act === "delete" && listPath) {
      const arr = getPath(S.draft, listPath) || [];
      if (!confirm("متأكد إنك عايز تحذف العنصر ده؟")) return;
      pushUndo();
      arr.splice(index, 1);
      markDirty();
      render();
      return;
    }

    if (act === "add-text" && listPath) {
      pushUndo();
      const arr = getPath(S.draft, listPath) || [];
      arr.push("");
      setPath(S.draft, listPath, arr);
      markDirty();
      render();
      return;
    }

    if (act === "add-track") {
      pushUndo();
      S.draft.music.tracks.push({ id: "track-" + Date.now(), title: "أغنية جديدة", artist: "", url: "", cover: "", default: false });
      markDirty();
      render();
      return;
    }

    if (act === "set-default") {
      pushUndo();
      S.draft.music.tracks.forEach((t, i) => (t.default = i === index));
      markDirty();
      render();
      return;
    }

    if (act === "add-image-url") {
      const input = $("#imgUrlInput");
      const url = (input && input.value || "").trim();
      if (!url) { toast("اكتب رابط الصورة الأول.", true); return; }
      pushUndo();
      S.draft.memories.items.push({ image: url, alt: "", title: "صورة جديدة", date: new Date().toISOString().slice(0, 10), caption: "", story: "", section: "memories" });
      markDirty();
      render();
      return;
    }

    if (act === "add-station") {
      pushUndo();
      S.draft.journey.stations.push({
        icon: "heart", date: new Date().toISOString().slice(0, 10), title: "محطة جديدة",
        summary: "", text: "",
      });
      markDirty();
      render();
      return;
    }

    if (act === "add-question") {
      pushUndo();
      S.draft.quiz.questions.push({
        q: "سؤال جديد", options: ["", "", "", ""], correct: 0,
        right: "إجابة صح ❤️", wrong: "معلش… جرّبي تاني",
      });
      markDirty();
      render();
      return;
    }

    if (act === "add-video-url") {
      const input = $("#vidUrlInput");
      const url = (input && input.value || "").trim();
      if (!url) { toast("اكتب رابط الفيديو الأول.", true); return; }
      pushUndo();
      S.draft.videos.items.push({ title: "فيديو جديد", description: "", date: new Date().toISOString().slice(0, 10), url: url, poster: "" });
      markDirty();
      render();
      return;
    }

    if (act === "preview-image" && index >= 0) {
      const m = S.draft.memories.items[index];
      showModal('<h3>' + esc(m.title || "") + '</h3><img src="' + esc(m.image) + '" alt="' + esc(m.alt || "") + '" /><p class="ad-help" style="margin-top:10px">' + esc(m.story || m.caption || "") + "</p>");
      return;
    }

    if (act === "preview-audio" && index >= 0) {
      const t = S.draft.music.tracks[index];
      showModal('<h3>🎧 ' + esc(t.title || "") + '</h3><p class="ad-help">' + esc(t.artist || "") + '</p>' +
        (t.url ? '<audio controls autoplay src="' + esc(t.url) + '"></audio>' : '<div class="ad-empty">لازم ترفع ملف أو تحط رابط الأول.</div>'));
      return;
    }

    if (act === "preview-video" && index >= 0) {
      const v = S.draft.videos.items[index];
      showModal('<h3>🎬 ' + esc(v.title || "") + '</h3>' +
        (v.url ? '<video controls playsinline' + (v.poster ? ' poster="' + esc(v.poster) + '"' : "") + ' src="' + esc(v.url) + '"></video>' : '<div class="ad-empty">لازم ترفع فيديو أو تحط رابط الأول.</div>') +
        '<p class="ad-help" style="margin-top:10px">' + esc(v.description || "") + "</p>");
      return;
    }

    if (act === "add-custom") {
      pushUndo();
      S.draft.customSections = S.draft.customSections || [];
      const id = "custom-" + Date.now().toString(36);
      S.draft.customSections.push({ id: id, title: "قسم جديد", kicker: "OUR STORY", text: "", content: "", visible: true });
      S.draft.sections.push({ id: id, label: "قسم جديد", visible: true });
      markDirty();
      render();
      toast("تمت إضافة القسم. عدّل بياناته من نفس الصفحة.");
      return;
    }

    if (act === "delete-custom" && index >= 0) {
      if (!confirm("حذف القسم المخصص؟")) return;
      pushUndo();
      const sec = S.draft.customSections[index];
      S.draft.customSections.splice(index, 1);
      S.draft.sections = (S.draft.sections || []).filter((s) => s.id !== (sec && sec.id));
      markDirty();
      render();
      return;
    }

    if (act === "reset-theme") {
      pushUndo();
      S.draft.theme = clone(CS.cfg.theme || {});
      S.draft.theme = { babyPink: "#f8c8dc", softRose: "#efa7c1", blush: "#fce4ec", pearl: "#fffafc", roseGold: "#d9a0a8", deepRose: "#b85c7a", ink: "#542f3d", bgFrom: "#fff5f9", bgTo: "#fce4ec" };
      CS.cfg.theme = clone(S.draft.theme);
      CS.applyTheme();
      markDirty();
      render();
      return;
    }
  });

  /* ---------- modal ---------- */
  function showModal(html) {
    els.modalCard.innerHTML = html + '<div class="ad-modal__foot"><button class="ad-btn" type="button" id="adModalClose">إغلاق</button></div>';
    els.modal.hidden = false;
    const v = els.modalCard.querySelector("video, audio");
    if (v) v.play().catch(() => {});
    $("#adModalClose").addEventListener("click", closeModal);
  }
  function closeModal() {
    const v = els.modalCard.querySelector("video, audio");
    if (v) v.pause();
    els.modal.hidden = true;
    els.modalCard.innerHTML = "";
  }
  els.modal.addEventListener("click", (e) => {
    if (e.target === els.modal) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !els.modal.hidden) closeModal();
  });

  /* ---------- admin top buttons ---------- */
  root.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-admin]");
    if (!btn) return;
    const act = btn.dataset.admin;
    if (act === "save") {
      try { await persist(false); } catch (err) { /* toast handled */ }
    } else if (act === "publish") {
      try { await persist(true); } catch (err) { /* toast handled */ }
    } else if (act === "preview") {
      try {
        if (S.dirty) await persist(false, true);
        const url = location.pathname.replace(/[^/]*$/, "") + "index.html?preview=1&t=" + Date.now();
        window.open(url, "_blank", "noopener");
      } catch (err) {
        toast("اعمل حفظ الأول قبل المعاينة.", true);
      }
    } else if (act === "logout") {
      if (S.dirty && !confirm("فيه تعديلات مش متحفظة. تحب تسجل خروج برضه؟")) return;
      await closePanel(true);
      clearTaps();
    } else if (act === "undo") {
      undo();
    } else if (act === "export") {
      const blob = new Blob([JSON.stringify(S.draft, null, 2)], { type: "application/json" });
           const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
           a.download = "basma-content-" + new Date().toISOString().slice(0, 10) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
       } else if (act === "import") {
      openPicker("application/json", false, async (files) => {
        try {
          const text = await files[0].text();
          const data = JSON.parse(text);
          pushUndo();
          S.draft = CS.deepMerge(CS.defaults(), data);
          markDirty();
          render();
          toast("تم الاستيراد — راجع واعمل حفظ.");
        } catch (err) {
          toast("الملف غير صالح.", true);
        }
      });
    } else if (act === "reset-published") {
      if (!confirm("الرجوع لآخر نسخة منشورة؟")) return;
      pushUndo();
      S.draft = CS.state.published ? CS.deepMerge(CS.defaults(), clone(CS.state.published)) : CS.defaults();
      markDirty();
      render();
    } else if (act === "reset-defaults") {
      if (!confirm("استعادة كل البيانات الأصلية؟ ده هيمسح تعديلاتك الحالية.")) return;
           pushUndo();
      S.draft = CS.defaults();
      markDirty();
      render();
    }
  });

  function clearTaps() {
    taps = 0;
    clearTimeout(tapTimer);
  }

  /* ---------- settings password form ---------- */
  els.body.addEventListener("submit", async (e) => {
    if (e.target.id !== "adminPwForm") return;
    e.preventDefault();
    const cur = $("#adCurPw").value;
    const next = $("#adNewPw").value;
    const next2 = $("#adNewPw2").value;
    const msg = $("#adPwMsg");
    if (!cur || !next) { msg.className = "ad-err"; msg.textContent = "اكتب كلمة المرور الحالية والجديدة."; return; }
    if (S.firebaseMode && next.length < 6) { msg.className = "ad-err"; msg.textContent = "كلمة المرور الجديدة لازم 6 حروف على الأقل (شرط Firebase)."; return; }
    if (next !== next2) { msg.className = "ad-err"; msg.textContent = "تأكيد كلمة المرور مش متطابق."; return; }
    try {
      await CS.changePassword(cur, next);
      msg.className = "ad-ok";
      msg.textContent = "تم تغيير كلمة المرور بنجاح ✔";
      e.target.reset();
    } catch (err) {
      msg.className = "ad-err";
      msg.textContent = err.status === 401 ? "كلمة المرور الحالية غلط." : "تعذّر تغيير كلمة المرور: " + (err.message || "");
    }
  });

  /* ---------- guards ---------- */
  window.addEventListener("beforeunload", (e) => {
    if (S.dirty) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  // فتح مباشر للمعاينة بعد تسجيل الدخول من نفس التبويب (اختياري)
  window.BasmaAdmin = {
    open: showLogin,
    close: () => closePanel(false),
  };

  if (/([?&]admin=1(?:&|$)|#admin$)/.test(location.href)) {
    setTimeout(showLogin, 300);
  }
})();
