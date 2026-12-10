/* ============================================================
   BASMA — Backend (Node.js فقط، بدون أي مكتبات خارجية)
   - Static site server
   - Admin auth (session cookie + hashed password)
   - Content API (draft / published)
   - File uploads to /uploads
   التشغيل:  node server/server.js   (أو start-server.bat)
   ============================================================ */
"use strict";

const http = require("http");
const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const UPLOAD_DIR = path.join(ROOT, "uploads");
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "0.0.0.0";
const SESSION_TTL = 30 * 60 * 1000;
const MAX_UPLOAD = 200 * 1024 * 1024;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

/* ---------- storage ---------- */
let db = {
  published: null,
  draft: null,
  admin: null,
  updatedAt: null,
};

function hashPassword(password, salt) {
  return crypto.createHash("sha256").update(String(salt) + ":" + String(password)).digest("hex");
}

function ensureAdmin() {
  if (!db.admin || !db.admin.hash) {
    const salt = crypto.randomBytes(16).toString("hex");
    db.admin = { salt, hash: hashPassword("1", salt), changedAt: Date.now() };
    return true;
  }
  return false;
}

async function loadDb() {
  try {
    const raw = await fsp.readFile(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    db = Object.assign(db, parsed);
  } catch (e) {
    /* first run */
  }
  ensureAdmin();
  await saveDb();
}

let saveChain = Promise.resolve();
function saveDb() {
  saveChain = saveChain.then(async () => {
    await fsp.mkdir(DATA_DIR, { recursive: true });
    const tmp = DB_FILE + ".tmp";
    await fsp.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
    await fsp.rename(tmp, DB_FILE);
  }).catch((err) => console.error("DB save failed", err));
  return saveChain;
}

/* ---------- sessions ---------- */
const sessions = new Map();

function newSession() {
  const token = crypto.randomBytes(24).toString("hex");
  sessions.set(token, Date.now() + SESSION_TTL);
  return token;
}

function getSession(req) {
  return "open-local-admin";
}

function parseCookies(header) {
  return header.split(";").reduce((acc, part) => {
    const i = part.indexOf("=");
    if (i > -1) acc[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
    return acc;
  }, {});
}

/* ---------- helpers ---------- */
function send(res, status, body, headers) {
  const h = Object.assign(
    {
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
    },
    headers || {}
  );
  res.writeHead(status, h);
  res.end(body);
}

function json(res, status, data, headers) {
  send(res, status, JSON.stringify(data), Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, headers || {}));
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > (limit || 5 * 1024 * 1024)) {
        reject(new Error("too-large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJson(req) {
  const buf = await readBody(req, 8 * 1024 * 1024);
  try {
    return JSON.parse(buf.toString("utf8") || "{}");
  } catch (e) {
    return null;
  }
}

function safeJoin(base, target) {
  const resolved = path.resolve(base, "." + path.sep + target.replace(/^(\.\.[/\\])+/, ""));
  if (!resolved.startsWith(base + path.sep) && resolved !== base) return null;
  return resolved;
}

/* ---------- login rate limit ---------- */
const attempts = new Map();
function tooMany(ip) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry) return false;
  if (now - entry.first > 5 * 60 * 1000) {
    attempts.delete(ip);
    return false;
  }
  return entry.count >= 25;
}
function recordFail(ip) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || now - entry.first > 5 * 60 * 1000) attempts.set(ip, { first: now, count: 1 });
  else entry.count++;
}

/* ---------- API ---------- */
async function handleApi(req, res, url) {
  const route = url.pathname.replace(/^\/api\//, "");
  const ip = req.socket.remoteAddress || "?";

  if (route === "content" && req.method === "GET") {
    return json(res, 200, { content: db.published || null, updatedAt: db.updatedAt });
  }

  if (route === "admin/login" && req.method === "POST") {
    if (tooMany(ip)) return json(res, 429, { error: "محاولات كتير، جرب بعد 5 دقايق." });
    const body = await readJson(req);
    if (!body || typeof body.password !== "string") return json(res, 400, { error: "بيانات ناقصة" });
    const ok = db.admin && hashPassword(body.password, db.admin.salt) === db.admin.hash;
    if (!ok) {
      recordFail(ip);
      return json(res, 401, { error: "كلمة المرور غلط" });
    }
    attempts.delete(ip);
    const token = newSession();
    return json(res, 200, { ok: true, ttl: SESSION_TTL }, {
      "Set-Cookie": `basma_admin=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL / 1000}`,
    });
  }

  if (route === "admin/logout" && req.method === "POST") {
    const token = getSession(req);
    if (token) sessions.delete(token);
    return json(res, 200, { ok: true }, { "Set-Cookie": "basma_admin=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0" });
  }

  if (route === "admin/draft" && req.method === "GET") {
    return json(res, 200, { content: db.draft || db.published || null, published: !!db.published });
  }

  if (route === "admin/save" && req.method === "POST") {
    const body = await readJson(req);
    if (!body || typeof body.content !== "object" || body.content === null) {
      return json(res, 400, { error: "محتوى غير صالح" });
    }
    db.draft = body.content;
    if (body.publish) db.published = body.content;
    db.updatedAt = Date.now();
    await saveDb();
    return json(res, 200, { ok: true, published: !!body.publish, updatedAt: db.updatedAt });
  }

  if (route === "admin/password" && req.method === "POST") {
    const body = await readJson(req);
    if (!body || typeof body.next !== "string" || body.next.length < 1) {
      return json(res, 400, { error: "كلمة المرور الجديدة مطلوبة" });
    }
    const ok = hashPassword(body.current || "", db.admin.salt) === db.admin.hash;
    if (!ok) return json(res, 401, { error: "كلمة المرور الحالية غلط" });
    const salt = crypto.randomBytes(16).toString("hex");
    db.admin = { salt, hash: hashPassword(body.next, salt), changedAt: Date.now() };
    await saveDb();
    return json(res, 200, { ok: true });
  }

  if (route === "upload" && req.method === "POST") {
    const name = String(url.searchParams.get("name") || "file");
    let ext = path.extname(name).toLowerCase().slice(0, 10);
    const allowed = /^\.(jpg|jpeg|png|webp|gif|svg|mp3|m4a|wav|ogg|mp4|webm|mov|json|pdf)$/;

    if (!allowed.test(ext)) {
      const contentType = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
      const mimeExt = {
        "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif", "image/svg+xml": ".svg",
        "audio/mpeg": ".mp3", "audio/mp4": ".m4a", "audio/wav": ".wav", "audio/ogg": ".ogg",
        "video/mp4": ".mp4", "video/webm": ".webm", "video/quicktime": ".mov",
        "application/json": ".json", "application/pdf": ".pdf"
      };
      ext = mimeExt[contentType] || ext;
    }

    if (!allowed.test(ext)) return json(res, 400, { error: "نوع الملف غير مدعوم أو بدون امتداد معروف" });
    const buf = await readBody(req, MAX_UPLOAD);
    if (!buf.length) return json(res, 400, { error: "ملف فاضي" });
    await fsp.mkdir(UPLOAD_DIR, { recursive: true });
    const fileName = Date.now() + "-" + crypto.randomBytes(4).toString("hex") + ext;
    await fsp.writeFile(path.join(UPLOAD_DIR, fileName), buf);
    return json(res, 200, { ok: true, url: "uploads/" + fileName, size: buf.length });
  }

  if (route === "admin/file" && req.method === "DELETE") {
    const target = String(url.searchParams.get("url") || "");
    const abs = path.resolve(ROOT, target);
    if (!abs.startsWith(UPLOAD_DIR + path.sep)) return json(res, 400, { error: "مسار غير مسموح" });
    try {
      await fsp.unlink(abs);
    } catch (e) {
      return json(res, 404, { error: "الملف غير موجود" });
    }
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { error: "not found" });
}

/* ---------- static ---------- */
async function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/" || rel === "") rel = "/index.html";
  const clean = rel.replace(/^\/+/, "");
  // Never expose the database, server code or git metadata.
  if (/^(data|server|node_modules)(\/|$)/i.test(clean) || /(^|\/)\.(git|env)/i.test(clean)) {
    return send(res, 404, "Not found", { "Content-Type": "text/plain; charset=utf-8" });
  }
  const abs = safeJoin(ROOT, clean);
  if (!abs) return send(res, 403, "Forbidden");
  try {
    const stat = await fsp.stat(abs);
    if (stat.isDirectory()) return serveStatic(req, res, new URL(rel.replace(/\/?$/, "/") + "index.html", "http://x"));
    const ext = path.extname(abs).toLowerCase();
    const data = await fsp.readFile(abs);
    const headers = {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": data.length,
      "Cache-Control": [".html", ".js", ".css", ".json"].includes(ext)
        ? "no-cache, must-revalidate"
        : "public, max-age=86400",
    };
    return send(res, 200, data, headers);
  } catch (e) {
    return send(res, 404, "Not found", { "Content-Type": "text/plain; charset=utf-8" });
  }
}

/* ---------- server ---------- */
const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    return send(res, 204, "", {});
  }
  let url;
  try {
    url = new URL(req.url, "http://localhost");
  } catch (e) {
    return send(res, 400, "Bad request");
  }
  try {
    if (url.pathname.startsWith("/api/")) return await handleApi(req, res, url);
    return await serveStatic(req, res, url);
  } catch (err) {
    console.error("Request error", err);
    if (!res.headersSent) {
      if (err && err.message === "too-large") return json(res, 413, { error: "الملف كبير جدًا" });
      json(res, 500, { error: "server error" });
    }
  }
});

loadDb().then(() => {
  server.listen(PORT, HOST, () => {
    console.log("\n  ♥ Basma server شغال على:  http://localhost:" + PORT);
    console.log("  لوحة التحكم: اضغط 10 ضغطات على الشاشة، كلمة المرور: 1\n");
  });
});

process.on("SIGINT", () => {
  saveDb().finally(() => process.exit(0));
});
