/* ============================================================
   PINK LOVE — APP
   Stage flow, data binding, interactions, love counter, quiz,
   memories, journey, cassette controls, finale.
   ============================================================ */

(function () {
  "use strict";

  const cfg = window.CONFIG;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const REDUCE = !!window.REDUCE_MOTION;

  const ui = window.UI;
  const fx = window.FX;
  const tw = window.TW;

  let booted = false;

  /* ==========================================================
     Utilities
     ========================================================== */
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));
  }

  function getPath(path) {
    return path.split(".").reduce((obj, key) => (obj == null ? obj : obj[key]), cfg);
  }

  function bind(root) {
    (root || document).querySelectorAll("[data-bind]").forEach((el) => {
      const value = getPath(el.dataset.bind);
      if (value != null) el.textContent = value;
    });
    (root || document).querySelectorAll("[data-bind-attr]").forEach((el) => {
      el.dataset.bindAttr.split(",").forEach((pair) => {
        const bits = pair.split(":");
        const path = bits[0].trim();
        const attr = (bits[1] || "").trim();
        const value = getPath(path);
        if (attr && value != null) el.setAttribute(attr, value);
      });
    });
  }

  function swapText(el, text) {
    if (!el) return;
    el.classList.add("is-fading");
    setTimeout(() => {
      el.textContent = text;
      el.classList.remove("is-fading");
    }, 200);
  }

  function fmtTime(seconds) {
    if (!isFinite(seconds) || seconds < 0) seconds = 0;
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  /* ==========================================================
     Stage flow
     ========================================================== */
  const loaderStage = $("#stageLoader");
  const passwordStage = $("#stagePassword");
  const introStage = $("#stageIntro");
  const site = $("#site");
  const curtain = $("#curtain");
  let transitioning = false;

  function setStage(el, name) {
    $$(".stage").forEach((s) => {
      s.classList.remove("is-active");
      s.setAttribute("aria-hidden", "true");
    });
    if (el) {
      el.classList.add("is-active");
      el.setAttribute("aria-hidden", "false");
    }
    document.body.dataset.stage = name;
  }

  function withCurtain(action, done) {
    if (transitioning) return;
    transitioning = true;
    curtain.classList.add("is-covering");
    setTimeout(() => {
      try {
        action();
      } catch (err) {
        console.error(err);
      }
      window.scrollTo(0, 0);
    }, 660);
    setTimeout(() => curtain.classList.remove("is-covering"), 800);
    setTimeout(() => {
      transitioning = false;
      if (done) done();
    }, 1650);
  }

  /* ==========================================================
     Boot
     ========================================================== */
  function boot() {
    if (booted) return;
    booted = true;

    document.title = cfg.app.name + " — " + cfg.app.tagline;
    const desc = $('meta[name="description"]');
    if (desc && cfg.app.metaDescription) desc.setAttribute("content", cfg.app.metaDescription);

    bind();
    ui.decorate();
    ui.initPetalField();
    ui.initLoaderSparkles();

    renderMemories();
    renderJourney();
    renderQuiz();
    renderVideos();
    renderPlaylist();
    bindDates();

    const track = activeTrack();
    if (track) {
      cfg.music.audioUrl = track.url;
      cfg.music.songTitle = track.title || cfg.music.songTitle;
      cfg.music.artist = track.artist || "";
      window.MusicEngine.setTrack(track.url);
      const titleEl = $("#songTitle");
      const artistEl = $("#songArtist");
      if (titleEl) titleEl.textContent = cfg.music.songTitle;
      if (artistEl) artistEl.textContent = cfg.music.artist;
    }

    setupMusic();
    setupMemories();
    setupJourney();
    setupQuiz();
    setupTeddy();

    runLoader();
    setupPassword();
    setupGift();
    setupLetter();
    setupOverlays();

    $("#heroSince").textContent = ui.fmtDate(cfg.couple.relationshipStart);
    $("#sinceChip").textContent = "من " + ui.fmtDate(cfg.couple.relationshipStart);
  }

  /* ==========================================================
     LOADER
     ========================================================== */
  function runLoader() {
    const fill = $("#loaderFill");
    const percent = $("#loaderPercent");
    const bar = $("#loaderBar");
    const phrase = $("#loaderPhrase");
    const phrases = cfg.loading.phrases && cfg.loading.phrases.length
      ? cfg.loading.phrases
      : ["ثواني ونفتح عالمنا الصغير."];
    const duration = Math.max(2800, cfg.loading.duration || 5200);
    const start = performance.now();
    let lastIndex = 0;
    let finished = false;

    phrase.textContent = phrases[0];

    function setPhrase(index) {
      if (index === lastIndex) return;
      lastIndex = index;
      swapText(phrase, phrases[index]);
    }

    function frame(now) {
      if (finished) return;
      const p = Math.min(1, (now - start) / duration);
      const pct = Math.round(p * 100);
      fill.style.width = pct + "%";
      percent.textContent = pct;
      bar.setAttribute("aria-valuenow", String(pct));
      setPhrase(Math.min(phrases.length - 1, Math.floor(p * phrases.length)));

      if (p < 1) {
        requestAnimationFrame(frame);
      } else {
        finished = true;
        percent.textContent = "100";
        bar.setAttribute("aria-valuenow", "100");
        setTimeout(() => {
          withCurtain(
            () => {
              setStage(passwordStage, "password");
            },
            () => {
              const input = $("#pwInput");
              if (input) input.focus({ preventScroll: true });
            }
          );
        }, 520);
      }
    }
    requestAnimationFrame(frame);
  }

  /* ==========================================================
     PASSWORD
     ========================================================== */
  function setupPassword() {
    const form = $("#pwForm");
    const input = $("#pwInput");
    const msg = $("#pwMsg");
    const card = form;
    const forgot = $("#pwForgot");
    const hint = $("#pwHint");
    let attempts = 0;
    let unlocked = false;

    function wrong() {
      attempts++;
      const list = cfg.password.wrongMessages || ["مش دي كلمة السر."];
      msg.textContent = list[(attempts - 1) % list.length];
      msg.classList.remove("is-error");
      void msg.offsetWidth;
      msg.classList.add("is-error");
      card.classList.remove("is-shaking");
      void card.offsetWidth;
      card.classList.add("is-shaking");
      setTimeout(() => card.classList.remove("is-shaking"), 600);
      input.setAttribute("aria-invalid", "true");
      input.select();
      fx.burstAt(input, 8, 0.55);
    }

    function success() {
      if (unlocked) return;
      unlocked = true;
      input.setAttribute("aria-invalid", "false");
      passwordStage.classList.add("is-unlocked");
      $("#pwSuccess").setAttribute("aria-hidden", "false");
      form.querySelectorAll("button, input").forEach((el) => (el.disabled = true));
      fx.celebrate();
      setTimeout(() => fx.heartsRain(16), 700);
      setTimeout(() => {
        withCurtain(
          () => {
            passwordStage.classList.remove("is-unlocked");
            setStage(introStage, "intro");
            $("#pwSuccess").setAttribute("aria-hidden", "true");
          },
          () => {
            const gift = $("#gift");
            if (gift) gift.focus({ preventScroll: true });
          }
        );
      }, 1750);
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (unlocked) return;
      const value = (input.value || "").trim().toLowerCase();
      if (!value) {
        msg.textContent = "اكتبي أي حاجة يا دنيا… بس متسيبيش الخانة فاضية 😅";
        input.focus();
        return;
      }
      if (value === String(cfg.password.value).toLowerCase()) success();
      else wrong();
    });

    input.addEventListener("input", () => {
      msg.textContent = "";
      input.removeAttribute("aria-invalid");
    });

    if (forgot) {
      forgot.addEventListener("click", () => {
        hint.textContent = cfg.password.hintReveal || cfg.password.hint;
        hint.style.color = "var(--deep-rose)";
        input.focus({ preventScroll: true });
      });
    }
  }

  /* ==========================================================
     GIFT
     ========================================================== */
  const giftHeartsMarkup = (color) =>
    '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21C6 17 1 13 1 7.5 1 3.5 4 1 7 1c2.2 0 3.8 1.3 5 3 1.2-1.7 2.8-3 5-3 3 0 6 2.5 6 6.5C23 13 18 17 12 21Z" fill="' +
    color +
    '"/></svg>';

  function spawnGiftHearts() {
    const host = $("#giftHearts");
    if (!host || REDUCE) return;
    const colors = ["#F8C8DC", "#EFA7C1", "#D96A8A", "#FCE4EC", "#D9A0A8"];
    for (let i = 0; i < 16; i++) {
      const span = document.createElement("span");
      span.className = "gift-heart";
      const size = 12 + Math.random() * 20;
      const tx = (Math.random() * 2 - 1) * 120;
      const ty = -80 - Math.random() * 160;
      span.style.setProperty("--size", size + "px");
      span.style.setProperty("--tx", tx.toFixed(0) + "px");
      span.style.setProperty("--ty", ty.toFixed(0) + "px");
      span.style.setProperty("--rot", Math.round(Math.random() * 80 - 40) + "deg");
      span.style.setProperty("--dur", (1.4 + Math.random() * 1.2).toFixed(2) + "s");
      span.style.setProperty("--delay", (Math.random() * 0.35).toFixed(2) + "s");
      span.style.setProperty("--c", colors[i % colors.length]);
      span.innerHTML = giftHeartsMarkup(colors[i % colors.length]);
      host.appendChild(span);
    }
    setTimeout(() => {
      host.innerHTML = "";
    }, 3200);
  }

  function setupGift() {
    const gift = $("#gift");
    if (!gift) return;
    let opened = false;
    const tag = $("#giftTag");
    if (tag) tag.textContent = "إلى " + cfg.gift.to;

    function open() {
      if (opened) return;
      opened = true;
      gift.classList.add("is-open");
      gift.setAttribute("aria-label", "الهدية مفتوحة — الرسالة ظهرت");
      const hint = $("#giftHint");
      if (hint) swapText(hint, cfg.gift.hintAfter || "");

      spawnGiftHearts();
      fx.burstAt(gift, 26, 1.25);
      setTimeout(() => fx.heartsRain(14), 500);

      setTimeout(() => {
        const giftStage = $("#giftStage");
        const letterStage = $("#letterStage");
        if (giftStage) giftStage.classList.add("is-dimmed");
        if (letterStage) {
          letterStage.classList.add("is-showing");
          letterStage.setAttribute("aria-hidden", "false");
        }
        startLetter();
        setTimeout(() => {
          const letter = $("#letter");
          if (letter) letter.focus({ preventScroll: true });
        }, 620);
      }, 1350);
    }

    gift.addEventListener("click", open);
    gift.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });

    // gentle 3D tilt following the pointer
    if (!REDUCE && window.matchMedia("(pointer: fine)").matches) {
      const scene = $("#giftScene");
      scene.addEventListener("pointermove", (e) => {
        if (opened) return;
        const r = scene.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        gift.style.setProperty("--ry", (x * 16).toFixed(2) + "deg");
        gift.style.setProperty("--rx", (-y * 12).toFixed(2) + "deg");
      });
      scene.addEventListener("pointerleave", () => {
        gift.style.setProperty("--ry", "0deg");
        gift.style.setProperty("--rx", "0deg");
      });
    }
  }

  /* ==========================================================
     LOVE LETTER
     ========================================================== */
  let letterStarted = false;
  let letterDone = false;

  function startLetter() {
    if (letterStarted) return;
    letterStarted = true;
    typeLetter();
  }

  function typeLetter() {
    const body = $("#letterBody");
    const sign = $("#letterSign");
    const cta = $("#letterCta");
    const hint = $("#letterHint");
    if (!body) return;

    letterDone = false;
    sign.classList.remove("is-in");
    cta.classList.remove("is-ready");
    hint.classList.remove("is-hidden");

    tw.typeInto(body, cfg.letter.paragraphs || [], {
      speed: 19,
      gap: 360,
      startDelay: 480,
      onDone: () => {
        letterDone = true;
        sign.classList.add("is-in");
        cta.classList.add("is-ready");
        hint.classList.add("is-hidden");
      },
    });
  }

  function setupLetter() {
    const letter = $("#letter");
    const cta = $("#letterCta");

    letter.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      if (!letterDone) tw.finishAll();
    });

    letter.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        if (e.target !== cta) {
          e.preventDefault();
          if (!letterDone) tw.finishAll();
        }
      }
    });

    cta.addEventListener("click", enterSite);
  }

  /* ==========================================================
     ENTER SITE
     ========================================================== */
  let siteInited = false;

  function enterSite() {
    withCurtain(
      () => {
        // إنهاء مشهد الرسالة بالكامل حتى لا يظل فوق الموقع ويحجب النقرات
        const giftStage = $("#giftStage");
        const letterStage = $("#letterStage");
        if (letterStage) {
          letterStage.classList.remove("is-showing");
          letterStage.setAttribute("aria-hidden", "true");
        }
        if (giftStage) giftStage.classList.remove("is-dimmed");
        setStage(null, "site");
        site.classList.add("is-live");
        site.setAttribute("aria-hidden", "false");
      },
      () => {
        initSite();
      }
    );
  }

  function initSite() {
    if (siteInited) return;
    siteInited = true;
    ui.observeReveals();
    startCounter();
    setupDock();
    initFinale();
    updateMusicUI();
  }

  /* ==========================================================
     DATES / COUNTER
     ========================================================== */
  const startDate = ui.parseDate(cfg.couple.relationshipStart) || new Date(2022, 1, 14, 19, 30);

  function daysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
  }

  function addMonths(date, n) {
    const d = new Date(date.getTime());
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(day, daysInMonth(d.getFullYear(), d.getMonth())));
    return d;
  }

  const WEEK = 7 * 24 * 60 * 60 * 1000;
  const DAY = 24 * 60 * 60 * 1000;
  const HOUR = 60 * 60 * 1000;
  const MIN = 60 * 1000;

  function diffParts(start, now) {
    if (now <= start) {
      return { years: 0, months: 0, weeks: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
    }
    let years = now.getFullYear() - start.getFullYear();
    let cursor = addMonths(start, years * 12);
    if (cursor > now) {
      years--;
      cursor = addMonths(start, years * 12);
    }
    let months = 0;
    while (true) {
      const next = addMonths(cursor, 1);
      if (next <= now) {
        cursor = next;
        months++;
      } else break;
    }
    let rem = now.getTime() - cursor.getTime();
    const weeks = Math.floor(rem / WEEK);
    rem -= weeks * WEEK;
    const days = Math.floor(rem / DAY);
    rem -= days * DAY;
    const hours = Math.floor(rem / HOUR);
    rem -= hours * HOUR;
    const minutes = Math.floor(rem / MIN);
    rem -= minutes * MIN;
    const seconds = Math.floor(rem / 1000);
    return { years, months, weeks, days, hours, minutes, seconds };
  }

  const counterEls = {
    years: $("#cYears"),
    months: $("#cMonths"),
    weeks: $("#cWeeks"),
    days: $("#cDays"),
    hours: $("#cHours"),
    minutes: $("#cMinutes"),
    seconds: $("#cSeconds"),
  };

  function setCounterValue(el, value) {
    if (!el) return;
    const text = String(value).padStart(2, "0");
    if (el.textContent === text) return;
    el.textContent = text;
    if (REDUCE) return;
    el.classList.remove("is-ticking");
    void el.offsetWidth;
    el.classList.add("is-ticking");
    setTimeout(() => el.classList.remove("is-ticking"), 500);
  }

  function updateCounter() {
    const parts = diffParts(startDate, new Date());
    setCounterValue(counterEls.years, parts.years);
    setCounterValue(counterEls.months, parts.months);
    setCounterValue(counterEls.weeks, parts.weeks);
    setCounterValue(counterEls.days, parts.days);
    setCounterValue(counterEls.hours, parts.hours);
    setCounterValue(counterEls.minutes, parts.minutes);
    setCounterValue(counterEls.seconds, parts.seconds);
  }

  function startCounter() {
    updateCounter();
    setInterval(() => {
      if (!document.hidden) updateCounter();
    }, 1000);
  }

  function bindDates() {
    const heroSince = $("#heroSince");
    if (heroSince) heroSince.textContent = ui.fmtDate(startDate);
    const chip = $("#sinceChip");
    if (chip) chip.textContent = "من " + ui.fmtDate(startDate);
  }

  /* ==========================================================
     MUSIC
     ========================================================== */
  let progressRaf = null;

  function updateMusicUI() {
    const playing = window.MusicEngine.isPlaying;
    const cassette = $("#cassette");
    const playBtn = $("#cassettePlay");
    const sound = $("#soundToggle");
    if (cassette) cassette.classList.toggle("is-playing", playing);
    if (playBtn) {
      playBtn.setAttribute("aria-pressed", String(playing));
      playBtn.setAttribute("aria-label", playing ? cfg.ui.pause : cfg.ui.play);
    }
    if (sound) {
      sound.classList.toggle("is-playing", playing);
      sound.setAttribute("aria-pressed", String(playing));
      sound.setAttribute("aria-label", playing ? cfg.ui.pause : cfg.ui.play);
    }
    const hint = $("#musicHint");
    if (hint) {
      const next = playing ? cfg.music.playingHint : (MusicEngineStart ? cfg.music.pausedHint : cfg.music.hint);
      if (hint.textContent !== next) swapText(hint, next);
    }
    const label = $("#cassettePlayLabel");
    if (label) label.textContent = playing ? "PAUSE" : "PLAY";
  }

  let MusicEngineStart = false;

  function startProgressLoop() {
    if (progressRaf) return;
    const fill = $("#trackFill");
    const head = $("#trackHead");
    const elapsedEl = $("#trackElapsed");
    const totalEl = $("#trackTotal");
    const progress = $("#trackProgress");

    function frame() {
      if (!window.MusicEngine.isPlaying) {
        progressRaf = null;
        return;
      }
      const d = window.MusicEngine.duration();
      const e = window.MusicEngine.elapsed();
      const ratio = d > 0 ? Math.min(1, e / d) : 0;
      const pct = ratio * 100;
      if (fill) fill.style.width = pct + "%";
      if (head) head.style.left = pct + "%";
      if (progress) progress.setAttribute("aria-valuenow", String(Math.round(pct)));
      if (elapsedEl) elapsedEl.textContent = fmtTime(e);
      if (totalEl) totalEl.textContent = fmtTime(d || window.MusicEngine.loopLength);
      progressRaf = requestAnimationFrame(frame);
    }
    progressRaf = requestAnimationFrame(frame);
  }

  async function toggleMusic() {
    try {
      await window.MusicEngine.toggle();
    } catch (err) {
      console.warn("Audio unavailable", err);
    }
    const playing = window.MusicEngine.isPlaying;
    if (playing) MusicEngineStart = true;
    updateMusicUI();
    if (playing) startProgressLoop();
    const totalEl = $("#trackTotal");
    if (totalEl) totalEl.textContent = fmtTime(window.MusicEngine.duration() || window.MusicEngine.loopLength);
  }

  function markMusicStarted() {
    MusicEngineStart = true;
    updateMusicUI();
    startProgressLoop();
    const totalEl = $("#trackTotal");
    if (totalEl) totalEl.textContent = fmtTime(window.MusicEngine.duration() || window.MusicEngine.loopLength);
  }

  function setupMusic() {
    const playBtn = $("#cassettePlay");
    const sound = $("#soundToggle");
    if (playBtn) playBtn.addEventListener("click", toggleMusic);
    if (sound) sound.addEventListener("click", toggleMusic);

    const totalEl = $("#trackTotal");
    if (totalEl) totalEl.textContent = fmtTime(window.MusicEngine.duration() || window.MusicEngine.loopLength);

    const audioCfg = cfg.music.audioUrl;
    if (audioCfg) {
      const probe = new Audio(audioCfg);
      probe.addEventListener("loadedmetadata", () => {
        if (isFinite(probe.duration)) {
          if (totalEl) totalEl.textContent = fmtTime(probe.duration);
        }
      });
    }

    updateMusicUI();

    /* Start the song on the very first touch / click / key press.
       Browsers block unmuted autoplay before a gesture, so we attempt
       immediately (some browsers allow it) and then unlock it on the
       first interaction with the page. */
    let gestureAttempt = null;
    let gestureUnlocked = false;

    function unlockMusicFromGesture(event) {
      if (gestureUnlocked || MusicEngineStart || gestureAttempt) return;
      if (event && event.target && event.target.closest && event.target.closest("#soundToggle, #cassettePlay")) return;

      try {
        gestureAttempt = Promise.resolve(window.MusicEngine.play())
          .then((ok) => {
            gestureAttempt = null;
            if (!ok) return false;
            gestureUnlocked = true;
            markMusicStarted();
            gestureEvents.forEach((name) => {
              document.removeEventListener(name, unlockMusicFromGesture, true);
            });
            return true;
          })
          .catch(() => {
            gestureAttempt = null;
            return false;
          });
      } catch (err) {
        gestureAttempt = null;
      }
    }

    const gestureEvents = ["pointerdown", "mousedown", "touchstart", "touchend", "keydown", "click"];
    gestureEvents.forEach((name) => {
      document.addEventListener(name, unlockMusicFromGesture, { capture: true, passive: true });
    });

    // Best effort: if the browser already trusts this page, play right away.
    try {
      Promise.resolve(window.MusicEngine.play())
        .then((ok) => {
          if (!ok) return;
          gestureUnlocked = true;
          markMusicStarted();
          gestureEvents.forEach((name) => {
            document.removeEventListener(name, unlockMusicFromGesture, true);
          });
        })
        .catch(() => {});
    } catch (err) {
      /* the first gesture will start it */
    }
  }

  /* ==========================================================
     VIDEOS + PLAYLIST (مُدارة من لوحة التحكم)
     ========================================================== */
  function activeTrack() {
    const tracks = ((cfg.music && cfg.music.tracks) || []).filter((t) => t && t.url);
    return tracks.find((t) => t.default) || tracks[0] || null;
  }

  function renderVideos() {
    const host = $("#videoGrid");
    const section = $("#videos");
    if (!host) return;
    const items = (cfg.videos && cfg.videos.items) || [];
    if (!items.length) {
      if (section) section.style.display = "none";
      return;
    }
    host.innerHTML = items
      .map(
        (v, i) => `
      <figure class="video-card" data-video="${i}">
        <video preload="none" controls playsinline${v.poster ? ` poster="${esc(v.poster)}"` : ""}>
          <source src="${esc(v.url)}" />
        </video>
        <figcaption>
          <strong>${esc(v.title || "ذكرى")}</strong>
          ${v.date ? `<small>${esc(ui.fmtDate(v.date))}</small>` : ""}
          ${v.description ? `<p>${esc(v.description)}</p>` : ""}
        </figcaption>
      </figure>`
      )
      .join("");
  }

  function renderPlaylist() {
    const host = $("#trackList");
    if (!host) return;
    const tracks = ((cfg.music && cfg.music.tracks) || []).filter((t) => t && t.url);
    if (tracks.length < 2) {
      host.innerHTML = "";
      host.hidden = true;
      return;
    }
    host.hidden = false;
    const current = activeTrack();
    host.innerHTML =
      '<p class="playlist__title">قائمة الأغاني</p>' +
      tracks
        .map(
          (t, i) => `
      <button class="playlist__item${t === current ? " is-active" : ""}" type="button" data-track="${i}">
        <span class="playlist__cover">${t.cover ? `<img src="${esc(t.cover)}" alt="" loading="lazy" />` : "♪"}</span>
        <span class="playlist__meta">
          <strong>${esc(t.title || "أغنية")}</strong>
          <small>${esc(t.artist || "")}</small>
        </span>
        <span class="playlist__play" aria-hidden="true">▶</span>
      </button>`
        )
        .join("");

    host.querySelectorAll("[data-track]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const track = tracks[Number(btn.dataset.track)];
        if (!track) return;
        const wasPlaying = window.MusicEngine.isPlaying;
        window.MusicEngine.setTrack(track.url);
        cfg.music.songTitle = track.title || cfg.music.songTitle;
        cfg.music.artist = track.artist || "";
        cfg.music.audioUrl = track.url;
        $("#songTitle").textContent = cfg.music.songTitle;
        $("#songArtist").textContent = cfg.music.artist;
        host.querySelectorAll(".playlist__item").forEach((el) => el.classList.remove("is-active"));
        btn.classList.add("is-active");
        const label = $("#cassettePlayLabel");
        try {
          if (!wasPlaying) await window.MusicEngine.play();
          MusicEngineStart = true;
          updateMusicUI();
          startProgressLoop();
          const totalEl = $("#trackTotal");
          if (totalEl) totalEl.textContent = fmtTime(window.MusicEngine.duration() || window.MusicEngine.loopLength);
        } catch (err) {
          console.warn("audio", err);
        }
        if (label) label.textContent = window.MusicEngine.isPlaying ? "PAUSE" : "PLAY";
      });
    });
  }


  function renderMemories() {
    const host = $("#albumItems");
    if (!host) return;
    const items = ((cfg.memories && cfg.memories.items) || [])
      .map((m, index) => ({ m, index }))
      .filter(({ m }) => !m.section || m.section === "memories");
    host.innerHTML = items
      .map(
        ({ m, index: i }) => `
      <button class="polaroid" type="button" data-memory="${i}" aria-label="${esc(cfg.ui.openMemory)}: ${esc(m.title)} ${esc(ui.fmtDate(m.date))} ${esc(m.caption)}">
        <span class="polaroid__clip" aria-hidden="true"></span>
        <span class="polaroid__frame">
          <span class="polaroid__photo">
            <img src="${esc(m.image)}" alt="${esc(m.alt || m.title)}" loading="lazy" decoding="async" />
          </span>
          <span class="polaroid__caption">
            <strong>${esc(m.title)}</strong>
            <small>${esc(ui.fmtDate(m.date))}</small>
            <em>${esc(m.caption)}</em>
          </span>
        </span>
        <span class="polaroid__open" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </span>
      </button>`
      )
      .join("");
  }

  let lastFocusedMemory = null;

  function setupMemories() {
    const host = $("#albumItems");
    const modal = $("#memoryModal");
    const closeBtn = $("#memoryClose");
    const img = $("#memoryImg");
    const dateEl = $("#memoryDate");
    const titleEl = $("#memoryTitle");
    const captionEl = $("#memoryCaption");
    const storyEl = $("#memoryStory");

    if (!host || !modal) return;

    host.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-memory]");
      if (!btn) return;
      const index = Number(btn.dataset.memory);
      const m = cfg.memories.items[index];
      if (!m) return;
      lastFocusedMemory = btn;
      img.src = m.image;
      img.alt = m.alt || m.title;
      dateEl.textContent = ui.fmtDate(m.date);
      titleEl.textContent = m.title;
      captionEl.textContent = m.caption;
      storyEl.textContent = m.story;
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      document.body.classList.add("is-locked");
      site.setAttribute("inert", "");
      closeBtn.focus({ preventScroll: true });
    });

    function close() {
      if (!modal.classList.contains("is-open")) return;
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      document.body.classList.remove("is-locked");
      site.removeAttribute("inert");
      if (lastFocusedMemory) lastFocusedMemory.focus({ preventScroll: true });
    }

    closeBtn.addEventListener("click", close);
    modal.addEventListener("click", (e) => {
      if (e.target.closest("[data-close]")) close();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("is-open")) close();
    });
  }

  /* ==========================================================
     JOURNEY
     ========================================================== */
  function renderJourney() {
    const list = $("#journeyList");
    if (!list) return;
    const stations = (cfg.journey && cfg.journey.stations) || [];
    list.innerHTML = stations
      .map((s, i) => {
        const controlId = "station-detail-" + i;
        return `
        <li class="station" data-station="${i}">
          <button class="station__node" type="button" aria-expanded="false" aria-controls="${controlId}" aria-label="${esc(s.title)}">
            ${ui.icon(s.icon)}
            <span class="station__pulse" aria-hidden="true"></span>
          </button>
          <div class="station__card">
            <button class="station__summary" type="button" aria-expanded="false" aria-controls="${controlId}">
              <span class="station__date">${esc(ui.fmtDate(s.date))}</span>
              <h3>${esc(s.title)}</h3>
              <p>${esc(s.summary)}</p>
              <span class="station__plus" aria-hidden="true">+</span>
            </button>
            <div class="station__detail" id="${controlId}" aria-hidden="true">
              <div class="station__detail-inner"><p>${esc(s.text)}</p></div>
            </div>
          </div>
        </li>`;
      })
      .join("");
  }

  function setupJourney() {
    const list = $("#journeyList");
    if (!list) return;

    list.addEventListener("click", (e) => {
      const trigger = e.target.closest(".station__node, .station__summary");
      if (!trigger) return;
      const li = trigger.closest(".station");
      const wasOpen = li.classList.contains("is-open");

      $$(".station", list).forEach((other) => {
        other.classList.remove("is-open");
        const detail = $(".station__detail", other);
        if (detail) detail.setAttribute("aria-hidden", "true");
        $$("[aria-expanded]", other).forEach((b) => b.setAttribute("aria-expanded", "false"));
      });

      if (!wasOpen) {
        li.classList.add("is-open");
        const detail = $(".station__detail", li);
        if (detail) detail.setAttribute("aria-hidden", "false");
        $$("[aria-expanded]", li).forEach((b) => b.setAttribute("aria-expanded", "true"));
        if (window.innerWidth < 760) {
          setTimeout(() => {
            li.scrollIntoView({ behavior: REDUCE ? "auto" : "smooth", block: "center" });
          }, 260);
        }
      }
    });
  }

  /* ==========================================================
     QUIZ
     ========================================================== */
  let quizIndex = 0;
  let quizScore = 0;
  let quizAnswered = false;

  function renderQuizCount() {
    const countEl = $("#quizCount");
    const scoreEl = $("#quizScore");
    const bar = $("#quizBar");
    const total = cfg.quiz.questions.length;
    if (countEl) countEl.textContent = `سؤال ${Math.min(quizIndex + 1, total)} من ${total}`;
    if (scoreEl) scoreEl.textContent = `♥ ${quizScore}`;
    if (bar) bar.style.width = ((quizIndex + (quizAnswered ? 1 : 0.35)) / total) * 100 + "%";
  }

  function renderQuestion() {
    const body = $("#quizBody");
    const q = cfg.quiz.questions[quizIndex];
    if (!body || !q) return;
    quizAnswered = false;
    renderQuizCount();

    body.innerHTML = `
      <div class="quiz__question-wrap">
        <h3 class="quiz__question">${esc(q.q)}</h3>
        <div class="quiz__options" role="group" aria-label="${esc(q.q)}">
          ${q.options
            .map(
              (opt, i) => `
            <button class="quiz__option" type="button" data-option="${i}">
              <span class="quiz__key">${["أ", "ب", "ج", "د"][i] || i + 1}</span>
              <span>${esc(opt)}</span>
            </button>`
            )
            .join("")}
        </div>
      </div>
      <div class="quiz__feedback-slot" aria-live="polite"></div>
      <div class="quiz__actions" style="display:flex;justify-content:flex-start;"></div>
    `;
  }

  function answerQuestion(optionIndex, btn) {
    if (quizAnswered) return;
    quizAnswered = true;
    const q = cfg.quiz.questions[quizIndex];
    const isRight = optionIndex === q.correct;
    const options = $$(".quiz__option", $("#quizBody"));
    options.forEach((el, i) => {
      el.disabled = true;
      if (i === q.correct) el.classList.add("is-correct");
      else if (i === optionIndex) el.classList.add("is-wrong");
      else el.classList.add("is-dimmed");
    });

    if (isRight) quizScore++;
    const scoreEl = $("#quizScore");
    if (scoreEl) scoreEl.textContent = `♥ ${quizScore}`;

    const slot = $(".quiz__feedback-slot");
    if (slot) {
      slot.innerHTML = `
        <div class="quiz__feedback ${isRight ? "is-right" : "is-wrong"}">
          <svg viewBox="0 0 24 24" aria-hidden="true">${
            isRight
              ? '<path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
              : '<path d="M7 7l10 10M17 7L7 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
          }</svg>
          <span>${esc(isRight ? q.right : q.wrong)}${
            isRight ? "" : `<br><span style="opacity:.75">الإجابة الصح: ${esc(q.options[q.correct])}</span>`
          }</span>
        </div>`;
    }

    if (isRight && btn) {
      fx.burstAt(btn, 20, 1);
      setTimeout(() => fx.burstAt(btn, 10, 0.8), 220);
    }

    const last = quizIndex === cfg.quiz.questions.length - 1;
    const actions = $(".quiz__actions");
    if (actions) {
      const nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = "btn btn--primary quiz__next";
      nextBtn.textContent = last ? cfg.quiz.seeResultLabel : cfg.quiz.nextLabel;
      nextBtn.addEventListener("click", () => {
        if (last) showQuizResult();
        else {
          quizIndex++;
          renderQuestion();
        }
      });
      actions.appendChild(nextBtn);
      nextBtn.focus({ preventScroll: true });
    }

    renderQuizCount();
  }

  function showQuizResult() {
    const body = $("#quizBody");
    const total = cfg.quiz.questions.length;
    const results = (cfg.quiz.results || []).slice().sort((a, b) => b.min - a.min);
    const result = results.find((r) => quizScore >= r.min) || results[results.length - 1];

    const countEl = $("#quizCount");
    if (countEl) countEl.textContent = "النتيجة";
    const bar = $("#quizBar");
    if (bar) bar.style.width = "100%";

    if (!body) return;
    body.innerHTML = `
      <div class="quiz__result">
        <div class="quiz__result-score">${quizScore}<small> / ${total}</small></div>
        <h3>${esc(result.title)}</h3>
        <p>${esc(result.text)}</p>
        <button class="btn btn--primary" type="button" data-restart-quiz>${esc(cfg.quiz.restartLabel)}</button>
      </div>`;

    if (quizScore >= total - 1) fx.celebrate();
    else fx.heartsRain(quizScore * 2 + 4);

    const restart = $("[data-restart-quiz]", body);
    if (restart) {
      restart.addEventListener("click", () => {
        quizIndex = 0;
        quizScore = 0;
        quizAnswered = false;
        renderQuestion();
      });
    }
  }

  function setupQuiz() {
    const body = $("#quizBody");
    if (!body) return;
    body.addEventListener("click", (e) => {
      const btn = e.target.closest(".quiz__option");
      if (!btn || quizAnswered) return;
      answerQuestion(Number(btn.dataset.option), btn);
    });
  }

  function renderQuiz() {
    quizIndex = 0;
    quizScore = 0;
    quizAnswered = false;
    renderQuestion();
  }

  /* ==========================================================
     TEDDY
     ========================================================== */
  function setupTeddy() {
    const btn = $("#teddyBtn");
    const wrap = $("#teddyWrap");
    const msg = $("#teddyMsg");
    const hint = $("#teddyHint");
    if (!btn || !wrap) return;

    const messages =
      cfg.teddy.messages && cfg.teddy.messages.length
        ? cfg.teddy.messages
        : [cfg.teddy.message || "أنا مش غيران… خليكي معايا ❤️"];
    let index = 0;

    btn.addEventListener("click", () => {
      msg.textContent = messages[index % messages.length];
      index++;
      wrap.classList.add("is-talking");
      hint.textContent = "دوسي تاني… عنده كلام كتير 😄";
      fx.burstAt(btn, 16, 1);
    });
  }

  /* ==========================================================
     DOCK / NAV ACTIVE
     ========================================================== */
  function setupDock() {
    if (!("IntersectionObserver" in window)) return;
    const links = $$(".dock a[data-dock], .nav a");
    const map = new Map();
    links.forEach((a) => {
      const id = a.getAttribute("href").slice(1);
      if (!map.has(id)) map.set(id, []);
      map.get(id).push(a);
    });
    const sections = $$("main section[id]");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          links.forEach((a) => a.classList.remove("is-active", "is-current"));
          (map.get(entry.target.id) || []).forEach((a) => {
            a.classList.add(a.classList.contains("dock__link") || a.closest(".dock") ? "is-active" : "is-current");
          });
        });
      },
      { rootMargin: "-42% 0px -48% 0px", threshold: 0 }
    );
    sections.forEach((s) => observer.observe(s));
  }

  /* ==========================================================
     FINALE
     ========================================================== */
  let finaleInited = false;
  let heartRaf = null;
  let heartParticles = [];
  let heartSettled = false;
  let heartCtx = null;
  let heartCanvas = null;
  let heartSize = { w: 0, h: 0 };
  let heartStart = 0;

  const HEART_PALETTE = ["#F8C8DC", "#EFA7C1", "#D96A8A", "#F5B6CC", "#D9A0A8", "#FFFFFF"];

  function heartPoint(t) {
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y =
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t);
    return { x, y };
  }

  function initFinale() {
    const section = $("#finale");
    if (!section) return;

    if (!("IntersectionObserver" in window)) {
      bloomFinale();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            bloomFinale();
            observer.disconnect();
          }
        });
      },
      { threshold: 0.3 }
    );
    observer.observe(section);
  }

  function bloomFinale() {
    if (finaleInited) return;
    finaleInited = true;
    const section = $("#finale");
    if (section) section.classList.add("is-bloomed");
    document.body.classList.add("finale-mode");
    buildHeartCanvas();
    window.addEventListener("resize", debounceHeartResize, { passive: true });
  }

  let heartResizeTimer = null;
  function debounceHeartResize() {
    clearTimeout(heartResizeTimer);
    heartResizeTimer = setTimeout(() => {
      if (finaleInited) buildHeartCanvas(true);
    }, 220);
  }

  function buildHeartCanvas(keepSettled) {
    heartCanvas = $("#heartCanvas");
    if (!heartCanvas) return;
    const stage = heartCanvas.parentElement;
    const rect = stage.getBoundingClientRect();
    const w = Math.max(200, rect.width);
    const h = Math.max(200, rect.height);
    heartSize = { w, h };
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    heartCanvas.width = Math.floor(w * dpr);
    heartCanvas.height = Math.floor(h * dpr);
    heartCtx = heartCanvas.getContext("2d");
    heartCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = w < 480 ? 46 : 64;
    const scale = Math.min(w / 40, h / 37);
    const cx = w / 2;
    const cy = h / 2 + scale * 1.5;

    const particles = [];
    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 2;
      const p = heartPoint(t);
      const tx = cx + p.x * scale;
      const ty = cy - (p.y + 1) * scale;
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.max(w, h) * (0.55 + Math.random() * 0.5);
      particles.push({
        tx,
        ty,
        sx: cx + Math.cos(angle) * radius,
        sy: cy + Math.sin(angle) * radius,
        size: 5 + Math.random() * 9,
        color: HEART_PALETTE[i % HEART_PALETTE.length],
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.03,
        delay: Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
      });
    }
    heartParticles = particles;
    heartStart = performance.now();
    heartSettled = !!keepSettled && heartSettled;

    if (REDUCE) {
      heartSettled = true;
      drawHeartCanvasFrame(0, true);
      showFinaleNames();
      return;
    }

    if (!heartRaf) heartRaf = requestAnimationFrame(heartLoop);
    setTimeout(showFinaleNames, 2450);
  }

  function showFinaleNames() {
    const names = $("#finaleNames");
    if (names) names.classList.add("is-visible");
  }

  function drawHeartCanvasFrame(elapsed, staticMode) {
    if (!heartCtx) return;
    const { w, h } = heartSize;
    heartCtx.clearRect(0, 0, w, h);
    const settleTime = 1700;

    heartParticles.forEach((p) => {
      let progress;
      if (staticMode) progress = 1;
      else progress = Math.min(1, Math.max(0, (elapsed - p.delay * 1000) / settleTime));
      const eased = 1 - Math.pow(1 - progress, 3);
      const breathe = heartSettled ? Math.sin(elapsed * 0.0012 + p.phase) * 1.6 : 0;
      const x = p.sx + (p.tx - p.sx) * eased + breathe;
      const y = p.sy + (p.ty - p.sy) * eased + Math.cos(elapsed * 0.001 + p.phase) * 1.2;
      const alpha = 0.25 + 0.75 * eased;
      const rot = p.rot + elapsed * 0.00012 * p.vr * 60;

      heartCtx.save();
      heartCtx.translate(x, y);
      heartCtx.rotate(rot);
      const k = p.size / 16;
      heartCtx.scale(k, k);
      heartCtx.globalAlpha = alpha;
      heartCtx.fillStyle = p.color;
      heartCtx.beginPath();
      heartCtx.moveTo(0, 5);
      heartCtx.bezierCurveTo(-7, -1, -7, -8, -2.5, -8);
      heartCtx.bezierCurveTo(-0.9, -8, 0, -7, 0, -5.8);
      heartCtx.bezierCurveTo(0, -7, 0.9, -8, 2.5, -8);
      heartCtx.bezierCurveTo(7, -8, 7, -1, 0, 5);
      heartCtx.closePath();
      heartCtx.fill();
      heartCtx.restore();
    });
  }

  let lastHeartFrame = 0;
  function heartLoop(now) {
    if (document.hidden) {
      heartRaf = requestAnimationFrame(heartLoop);
      return;
    }
    if (now - lastHeartFrame > 24) {
      lastHeartFrame = now;
      const elapsed = now - heartStart;
      if (elapsed >= 2350) heartSettled = true;
      drawHeartCanvasFrame(elapsed, false);
    }
    heartRaf = requestAnimationFrame(heartLoop);
  }

  /* ==========================================================
     OVERLAYS (finale + restart)
     ========================================================== */
  function setupOverlays() {
    const overlay = $("#finaleOverlay");
    const openBtn = $("#finaleBtn");
    const closeBtn = $("#finaleClose");
    const restart = $("#restartBtn");
    let finaleTyped = false;
    let restarting = false;

    if (openBtn && overlay) {
      openBtn.addEventListener("click", () => {
        overlay.classList.add("is-open");
        overlay.setAttribute("aria-hidden", "false");
        document.body.classList.add("is-locked");
        site.setAttribute("inert", "");
        fx.startPetals();
        fx.heartsRain(12);
        if (!finaleTyped) {
          finaleTyped = true;
          tw.typeInto($("#finaleBody"), cfg.finale.paragraphs || [], {
            speed: 18,
            gap: 340,
            startDelay: 650,
          });
        }
        setTimeout(() => closeBtn.focus({ preventScroll: true }), 700);
      });
    }

    function closeOverlay() {
      if (!overlay || !overlay.classList.contains("is-open")) return;
      overlay.classList.remove("is-open");
      overlay.setAttribute("aria-hidden", "true");
      document.body.classList.remove("is-locked");
      site.removeAttribute("inert");
      fx.stopPetals();
      tw.finishAll();
      if (openBtn) openBtn.focus({ preventScroll: true });
    }

    if (closeBtn) closeBtn.addEventListener("click", closeOverlay);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && overlay && overlay.classList.contains("is-open")) closeOverlay();
    });

    if (restart) {
      restart.addEventListener("click", () => {
        if (restarting) return;
        restarting = true;
        fx.stopPetals();
        curtain.classList.add("is-covering");
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      });
    }
  }

  /* ==========================================================
     START
     ========================================================== */
  function start() {
    const ready = window.ContentStore && window.ContentStore.ready ? window.ContentStore.ready : Promise.resolve();
    ready.then(boot).catch(() => boot());
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
