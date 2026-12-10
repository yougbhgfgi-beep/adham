/* ============================================================
   PINK LOVE — EFFECTS & SHARED UI
   Butterfly & rose signatures · canvas particles · typewriter
   ============================================================ */

(function () {
  "use strict";

  window.REDUCE_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ==========================================================
     Signature butterfly (pink, carries a little heart)
     ========================================================== */
  let uid = 0;

  function butterflySVG(extraClass) {
    const id = "bf" + ++uid;
    return `
<svg class="butterfly ${extraClass || ""}" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFF8FB"/>
      <stop offset=".38" stop-color="#F8C8DC"/>
      <stop offset=".78" stop-color="#EFA7C1"/>
      <stop offset="1" stop-color="#D97395"/>
    </linearGradient>
    <radialGradient id="${id}b" cx=".32" cy=".28" r=".8">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity=".95"/>
      <stop offset=".6" stop-color="#FFFFFF" stop-opacity=".2"/>
      <stop offset="1" stop-color="#D9A0A8" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${id}h" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#F3A9C1"/>
      <stop offset="1" stop-color="#B85C7A"/>
    </linearGradient>
  </defs>
  <g class="b-wing b-wing--l">
    <path d="M58 56C45 28 19 8 9 26 0 43 21 62 58 56Z" fill="url(#${id}a)"/>
    <path d="M58 58C41 73 25 98 38 104 50 109 57 82 58 58Z" fill="url(#${id}a)" opacity=".8"/>
    <path d="M51 44C38 32 27 27 21 34" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M48 70C40 82 35 93 40 96" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="31" cy="39" r="7" fill="url(#${id}b)"/>
    <circle cx="41" cy="84" r="4.4" fill="url(#${id}b)"/>
  </g>
  <g class="b-wing b-wing--r">
    <g transform="translate(120 0) scale(-1 1)">
      <path d="M58 56C45 28 19 8 9 26 0 43 21 62 58 56Z" fill="url(#${id}a)"/>
      <path d="M58 58C41 73 25 98 38 104 50 109 57 82 58 58Z" fill="url(#${id}a)" opacity=".8"/>
      <path d="M51 44C38 32 27 27 21 34" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M48 70C40 82 35 93 40 96" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round"/>
      <circle cx="31" cy="39" r="7" fill="url(#${id}b)"/>
      <circle cx="41" cy="84" r="4.4" fill="url(#${id}b)"/>
    </g>
  </g>
  <g class="b-body">
    <path d="M58 34C54 25 48 20 43 18" stroke="#A9526D" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <path d="M62 34C66 25 72 20 77 18" stroke="#A9526D" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <ellipse cx="60" cy="59" rx="3.6" ry="18" fill="#B85C7A"/>
    <circle cx="60" cy="38" r="5.2" fill="#A9526D"/>
    <path d="M60 77c-.4 5-.4 8 0 11" stroke="#D9A0A8" stroke-width="1" fill="none"/>
    <path d="M60 102c-5-6-14-6-14 1.6 0 5.4 9 9.4 14 12.4 5-3 14-7 14-12.4 0-7.6-9-7.6-14-1.6Z" fill="url(#${id}h)"/>
    <ellipse cx="54" cy="98" rx="2.4" ry="1.5" fill="#fff" opacity=".55" transform="rotate(-24 54 98)"/>
  </g>
</svg>`;
  }

  /* ==========================================================
     Rose illustration (used across all stages)
     ========================================================== */
  function roseSVG() {
    const id = "rs" + ++uid;
    const petalsOuter = [];
    const petalsMid = [];
    for (let i = 0; i < 8; i++) {
      petalsOuter.push(
        `<ellipse cx="60" cy="33" rx="20" ry="31" fill="url(#${id}p1)" transform="rotate(${i * 45 + 8} 60 60)" opacity=".96"/>`
      );
    }
    for (let i = 0; i < 6; i++) {
      petalsMid.push(
        `<ellipse cx="60" cy="44" rx="14.5" ry="23" fill="url(#${id}p2)" transform="rotate(${i * 60 + 26} 60 60)"/>`
      );
    }
    return `
<svg class="rose" viewBox="0 0 120 124" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="${id}p1" x1="0" y1="0" x2="0.9" y2="1">
      <stop offset="0" stop-color="#FFEAF2"/>
      <stop offset=".45" stop-color="#F8C8DC"/>
      <stop offset="1" stop-color="#D97395"/>
    </linearGradient>
    <linearGradient id="${id}p2" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFF4F8"/>
      <stop offset=".5" stop-color="#F4B3C9"/>
      <stop offset="1" stop-color="#C96884"/>
    </linearGradient>
    <radialGradient id="${id}p3" cx=".38" cy=".34" r=".8">
      <stop offset="0" stop-color="#C96884"/>
      <stop offset=".55" stop-color="#A84E69"/>
      <stop offset="1" stop-color="#7E3A50"/>
    </radialGradient>
    <linearGradient id="${id}l" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#D8B7A8"/>
      <stop offset="1" stop-color="#B98F86"/>
    </linearGradient>
  </defs>
  <g class="rose__leaves">
    <path d="M60 74C44 88 30 108 42 116c10 7 22-12 24-30Z" fill="url(#${id}l)" opacity=".55"/>
    <path d="M60 76C78 88 94 104 84 113c-9 8-23-10-27-26Z" fill="url(#${id}l)" opacity=".45"/>
    <path d="M60 70c-2 12-2 26 0 40" stroke="#A77C72" stroke-width="2" stroke-linecap="round" opacity=".6" fill="none"/>
  </g>
  ${petalsOuter.join("")}
  ${petalsMid.join("")}
  <circle cx="60" cy="60" r="18" fill="url(#${id}p3)"/>
  <path d="M60 44c9 0 16 7 16 16 0 8-6 14-14 15" fill="none" stroke="#F8C8DC" stroke-opacity=".55" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M60 51c6 0 10 4 10 9 0 5-3 8-8 9" fill="none" stroke="#FBD6E3" stroke-opacity=".5" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="53" cy="55" r="2" fill="#fff" opacity=".5"/>
  <circle cx="66" cy="63" r="1.4" fill="#fff" opacity=".35"/>
</svg>`;
  }

  /* Decorate placeholders */
  function decorate(root) {
    (root || document).querySelectorAll("[data-butterfly]").forEach((el) => {
      if (!el.dataset.decorated) {
        el.innerHTML = butterflySVG();
        el.dataset.decorated = "1";
      }
    });
    (root || document).querySelectorAll("[data-rose]").forEach((el) => {
      if (!el.dataset.decorated) {
        el.innerHTML = roseSVG();
        el.dataset.decorated = "1";
      }
    });
  }

  /* Ambient falling petals */
  function initPetalField() {
    const host = document.getElementById("bgPetals");
    if (!host || REDUCE_MOTION) return;
    const count = window.innerWidth < 720 ? 7 : 12;
    for (let i = 0; i < count; i++) {
      const p = document.createElement("span");
      p.className = "petal";
      p.style.left = Math.random() * 100 + "%";
      p.style.setProperty("--dur", 16 + Math.random() * 18 + "s");
      p.style.setProperty("--delay", -Math.random() * 30 + "s");
      p.style.setProperty("--drift", (Math.random() * 120 - 50).toFixed(0) + "px");
      p.style.setProperty("--spin", Math.round(160 + Math.random() * 320) + "deg");
      const scale = 0.6 + Math.random() * 0.9;
      p.style.width = 12 * scale + "px";
      p.style.height = 16 * scale + "px";
      p.style.opacity = 0;
      host.appendChild(p);
    }
  }

  function initLoaderSparkles() {
    const host = document.getElementById("loaderSparkles");
    if (!host) return;
    const count = window.innerWidth < 600 ? 14 : 22;
    for (let i = 0; i < count; i++) {
      const s = document.createElement("span");
      s.className = "spark";
      s.style.left = Math.random() * 100 + "%";
      s.style.top = Math.random() * 100 + "%";
      s.style.setProperty("--dur", (2 + Math.random() * 3).toFixed(2) + "s");
      s.style.setProperty("--delay", (-Math.random() * 4).toFixed(2) + "s");
      const size = 2 + Math.random() * 3.5;
      s.style.width = size + "px";
      s.style.height = size + "px";
      host.appendChild(s);
    }
  }

  /* ==========================================================
     Canvas particle system
     ========================================================== */
  const HEART_COLORS = ["#F8C8DC", "#EFA7C1", "#D96A8A", "#FCE4EC", "#D9A0A8", "#FFFFFF"];

  const FX = (() => {
    const canvas = document.getElementById("fx");
    if (!canvas) return { burst() {}, celebrate() {}, hearts() {}, startPetals() {}, stopPetals() {} };
    const ctx = canvas.getContext("2d");

    let W = 0;
    let H = 0;
    let dpr = 1;
    let raf = null;
    let last = 0;
    let petalsOn = false;
    let petalAcc = 0;
    const parts = [];

    function resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener("resize", resize, { passive: true });
    resize();

    function ensureLoop() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    function rnd(min, max) {
      return min + Math.random() * (max - min);
    }

    function drawHeart(x, y, size, rot, alpha, color) {
      const k = size / 16;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(k, k);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.bezierCurveTo(-7, -1, -7, -8, -2.5, -8);
      ctx.bezierCurveTo(-0.9, -8, 0, -7, 0, -5.8);
      ctx.bezierCurveTo(0, -7, 0.9, -8, 2.5, -8);
      ctx.bezierCurveTo(7, -8, 7, -1, 0, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function drawPetal(x, y, size, rot, alpha, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.48, size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.5;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(-size * 0.12, -size * 0.22, size * 0.16, size * 0.38, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawSpark(x, y, size, rot, alpha, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const next = ((i + 1) / 4) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
        ctx.lineTo(Math.cos((a + next) / 2) * size * 0.28, Math.sin((a + next) / 2) * size * 0.28);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function add(p) {
      if (REDUCE_MOTION) return;
      if (parts.length > 220) parts.shift();
      parts.push(p);
      ensureLoop();
    }

    function spawnHeart(x, y, opts) {
      const o = opts || {};
      add({
        type: "heart",
        x,
        y,
        vx: o.vx != null ? o.vx : rnd(-2.4, 2.4),
        vy: o.vy != null ? o.vy : rnd(-5.5, -1.5),
        g: o.g != null ? o.g : 0.045,
        drag: 0.992,
        rot: rnd(-0.5, 0.5),
        vr: rnd(-0.05, 0.05),
        size: o.size != null ? o.size : rnd(9, 22),
        color: o.color || HEART_COLORS[(Math.random() * HEART_COLORS.length) | 0],
        life: 0,
        maxLife: o.maxLife || rnd(70, 130),
        alpha: 1,
      });
    }

    function spawnPetal(x, y, opts) {
      const o = opts || {};
      add({
        type: "petal",
        x,
        y,
        vx: o.vx != null ? o.vx : rnd(-1.4, 1.4),
        vy: o.vy != null ? o.vy : rnd(0.6, 2),
        g: o.g != null ? o.g : 0.003,
        drag: 0.999,
        rot: rnd(0, Math.PI * 2),
        vr: rnd(-0.02, 0.02),
        size: o.size != null ? o.size : rnd(5, 11),
        color: o.color || HEART_COLORS[(Math.random() * 5) | 0],
        sway: rnd(0, Math.PI * 2),
        life: 0,
        maxLife: o.maxLife || rnd(200, 400),
        alpha: 0.9,
      });
    }

    function frame(now) {
      const dt = Math.min(2.4, (now - last) / 16.67);
      last = now;
      ctx.clearRect(0, 0, W, H);

      if (petalsOn) {
        petalAcc += dt;
        if (petalAcc > 6) {
          petalAcc = 0;
          spawnPetal(rnd(0, W), -20, { vy: rnd(0.8, 1.8), size: rnd(5, 10) });
        }
      }

      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += dt;
        p.vy += p.g * dt;
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.type === "petal") {
          p.sway += 0.03 * dt;
          p.x += Math.sin(p.sway) * 0.7;
        }
        const lifeRatio = p.life / p.maxLife;
        const alpha = Math.max(0, (1 - lifeRatio) * p.alpha);
        if (p.type === "heart") drawHeart(p.x, p.y, p.size, p.rot, alpha, p.color);
        else if (p.type === "petal") drawPetal(p.x, p.y, p.size, p.rot, alpha, p.color);
        else if (p.type === "spark") drawSpark(p.x, p.y, p.size, p.rot, alpha, p.color);
        if (lifeRatio >= 1 || p.y > H + 60 || p.y < -120) {
          parts.splice(i, 1);
        }
      }

      if (parts.length || petalsOn) {
        raf = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, W, H);
        raf = null;
      }
    }

    function burst(x, y, count, power) {
      if (REDUCE_MOTION) return;
      const n = count || 18;
      const pw = power || 1;
      for (let i = 0; i < n; i++) {
        const a = rnd(-Math.PI, 0);
        const speed = rnd(2, 7) * pw;
        spawnHeart(x, y, {
          vx: Math.cos(a) * speed * 1.2,
          vy: Math.sin(a) * speed,
          g: 0.05,
          size: rnd(8, 18),
          maxLife: rnd(60, 110),
        });
      }
      for (let i = 0; i < Math.round(n / 2); i++) {
        const a = rnd(0, Math.PI * 2);
        const speed = rnd(2, 6) * pw;
        add({
          type: "spark",
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          g: 0.02,
          drag: 0.97,
          rot: rnd(0, 6),
          vr: rnd(-0.08, 0.08),
          size: rnd(4, 9),
          color: "#FFFFFF",
          life: 0,
          maxLife: rnd(30, 60),
          alpha: 0.95,
        });
      }
    }

    function burstAt(el, count, power) {
      if (!el) return;
      const r = el.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, count, power);
    }

    function celebrate() {
      if (REDUCE_MOTION) return;
      burst(W / 2, H * 0.55, 26, 1.4);
      setTimeout(() => burst(W * 0.16, H * 0.5, 16, 1), 160);
      setTimeout(() => burst(W * 0.84, H * 0.5, 16, 1), 300);
      for (let i = 0; i < 26; i++) {
        setTimeout(() => spawnHeart(rnd(0, W), -20, { vy: rnd(1.4, 3.2), g: 0.008, size: rnd(8, 16) }), i * 45);
      }
    }

    function heartsRain(count) {
      if (REDUCE_MOTION) return;
      const n = count || 18;
      for (let i = 0; i < n; i++) {
        setTimeout(() => spawnHeart(rnd(0, W), -20, { vy: rnd(1.6, 3.4), g: 0.006, size: rnd(8, 17) }), i * 70);
      }
    }

    function startPetals() {
      petalsOn = true;
      ensureLoop();
    }
    function stopPetals() {
      petalsOn = false;
    }

    return { burst, burstAt, celebrate, heartsRain, startPetals, stopPetals };
  })();

  /* ==========================================================
     Typewriter
     ========================================================== */
  const TW = (() => {
    const active = new Set();

    function typeInto(container, paragraphs, opts) {
      const o = opts || {};
      const speed = o.speed || 24;
      const gap = o.gap || 420;
      const startDelay = o.startDelay != null ? o.startDelay : 260;
      container.innerHTML = "";
      container.classList.add("is-typing");
      const nodes = paragraphs.map(() => {
        const p = document.createElement("p");
        container.appendChild(p);
        return p;
      });

      let pi = 0;
      let ci = 0;
      let timer = null;
      let done = false;

      function complete() {
        if (done) return;
        done = true;
        clearTimeout(timer);
        nodes.forEach((p, i) => {
          p.textContent = paragraphs[i];
        });
        container.classList.remove("is-typing");
        active.delete(complete);
        if (o.onDone) o.onDone();
      }

      if (REDUCE_MOTION) {
        complete();
        return complete;
      }

      function step() {
        if (done) return;
        if (pi >= paragraphs.length) {
          complete();
          return;
        }
        const text = paragraphs[pi];
        ci++;
        nodes[pi].textContent = text.slice(0, ci);
        if (ci >= text.length) {
          pi++;
          ci = 0;
          timer = setTimeout(step, gap);
        } else {
          const ch = text[ci - 1];
          const delay = /[،.!؟…]/.test(ch) ? speed * 6 : speed;
          timer = setTimeout(step, delay);
        }
      }

      active.add(complete);
      timer = setTimeout(step, startDelay);
      return complete;
    }

    function finishAll() {
      Array.from(active).forEach((fn) => fn());
    }

    return { typeInto, finishAll };
  })();

  /* ==========================================================
     Reveal on scroll
     ========================================================== */
  let revealObserver = null;
  function observeReveals(root) {
    const els = (root || document).querySelectorAll(".reveal:not(.is-in)");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-in"));
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-in");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
      );
    }
    els.forEach((el) => revealObserver.observe(el));
  }

  /* ==========================================================
     Toast
     ========================================================== */
  let toastTimer = null;
  function toast(message, duration) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("is-show");
    }, duration || 3200);
  }

  /* ==========================================================
     Small helpers
     ========================================================== */
  const MONTHS_AR = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
  ];

  function parseDate(value) {
    if (value instanceof Date) return value;
    if (typeof value === "number") return new Date(value);
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }

  function fmtDate(value, withYear) {
    const d = parseDate(value);
    if (!d) return "";
    const showYear = withYear !== false;
    return `${d.getDate()} ${MONTHS_AR[d.getMonth()]}${showYear ? " " + d.getFullYear() : ""}`;
  }

  function fmtMonthYear(value) {
    const d = parseDate(value);
    if (!d) return "";
    return `${MONTHS_AR[d.getMonth()]} ${d.getFullYear()}`;
  }

  /* Public API */
  window.UI = {
    butterfly: butterflySVG,
    rose: roseSVG,
    decorate,
    initPetalField,
    initLoaderSparkles,
    observeReveals,
    toast,
    fmtDate,
    fmtMonthYear,
    parseDate,
    icon(name) {
      const icons = {
        chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v11H10l-5 4v-4H4Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="8.5" cy="11" r="1" fill="currentColor"/><circle cx="12" cy="11" r="1" fill="currentColor"/><circle cx="15.5" cy="11" r="1" fill="currentColor"/></svg>',
        heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20c-4.3-3.2-8-6.2-8-10.2A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8 3.1c0 4-3.7 7-8 10.2Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
        star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.5 5.5 6 .7-4.5 4.1 1.2 6-5.2-3-5.2 3 1.2-6L3.5 9.7l6-.7Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
        sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
        ring: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="14.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.8 9.5L12 4l3.2 5.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
      };
      return icons[name] || icons.heart;
    },
  };
  window.FX = FX;
  window.TW = TW;
})();
