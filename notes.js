// Notes that relatives leave on the site: comments, corrections, new information.
//
// Stored as one append-only file, notes.jsonl, in a directory that must survive
// a redeploy. On Railway that means an attached volume (Railway announces it as
// RAILWAY_VOLUME_MOUNT_PATH). With no volume there, notes stay switched off:
// taking a note and then losing it at the next deploy would be worse.
//
// Nothing is ever erased from the file. Removing a note appends a line saying
// so, which means a mistaken removal can be undone by hand.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ON_RAILWAY = Object.keys(process.env).some((k) => k.startsWith("RAILWAY_"));
const DIR =
  process.env.NOTES_DIR ||
  process.env.RAILWAY_VOLUME_MOUNT_PATH ||
  (ON_RAILWAY ? "" : path.join(__dirname, "data"));
const FILE = DIR && path.join(DIR, "notes.jsonl");

const KINDS = ["comment", "correction", "information"];
const MAX_BODY = 32 * 1024;
const MAX_NOTES = 5000;

const notes = new Map(); // id -> note, in the order they were written
let enabled = false;

function apply(entry) {
  if (entry.op === "add") notes.set(entry.note.id, entry.note);
  else if (entry.op === "remove") notes.delete(entry.id);
  else if (entry.op === "done" && notes.has(entry.id)) notes.get(entry.id).done = entry.done;
}

if (FILE) {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.closeSync(fs.openSync(FILE, "a"));
    for (const line of fs.readFileSync(FILE, "utf8").split("\n")) {
      if (!line) continue;
      try {
        apply(JSON.parse(line));
      } catch {
        console.error("notes: skipped an unreadable line");
      }
    }
    enabled = true;
  } catch (err) {
    console.error("notes: switched off, cannot use " + DIR + " (" + err.code + ")");
  }
}

function record(entry) {
  const fd = fs.openSync(FILE, "a");
  try {
    // The leading newline keeps one torn write from swallowing the next note.
    fs.writeSync(fd, "\n" + JSON.stringify(entry) + "\n");
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  apply(entry);
}

const hash = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");

function clean(value, max, multiline) {
  if (typeof value !== "string") return "";
  let s = value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ");
  if (!multiline) s = s.replace(/\s+/g, " ");
  return s.trim().slice(0, max);
}

// What a reader's browser is given: everything except the key that lets the
// note's own author take it back.
function visible({ key, ...note }) {
  return note;
}

function reply(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((ok, fail) => {
    const parts = [];
    let size = 0;
    req.on("data", (part) => {
      size += part.length;
      if (size <= MAX_BODY) parts.push(part);
    });
    req.on("end", () => (size > MAX_BODY ? fail(new Error("too big")) : ok(Buffer.concat(parts).toString("utf8"))));
    req.on("error", fail);
  });
}

// The browser sends the family password along by itself, even on a request
// another website triggers. So writes must be JSON and must come from our pages.
function fromOurPages(req) {
  if (!/^application\/json\b/i.test(req.headers["content-type"] || "")) return false;
  try {
    return new URL(req.headers.origin).host === req.headers.host;
  } catch {
    return false;
  }
}

async function handle(req, res, editor) {
  if (req.method === "GET" || req.method === "HEAD") {
    return reply(res, 200, { enabled, editor, notes: [...notes.values()].map(visible) });
  }
  if (req.method !== "POST") return reply(res, 405, { error: "Method not allowed" });
  if (!enabled) return reply(res, 503, { error: "Notes are not switched on yet." });
  if (!fromOurPages(req)) return reply(res, 403, { error: "Please use the form on the site." });

  let input;
  try {
    input = JSON.parse(await readBody(req));
  } catch {
    return reply(res, 400, { error: "That note could not be read. It may be too long." });
  }
  if (!input || typeof input !== "object") return reply(res, 400, { error: "That note could not be read." });

  if (input.op === "add") {
    const name = clean(input.name, 80);
    const text = clean(input.text, 4000, true);
    if (!name) return reply(res, 400, { error: "Please add your name, so the family knows who wrote it." });
    if (!text) return reply(res, 400, { error: "Please write something first." });
    if (notes.size >= MAX_NOTES) return reply(res, 507, { error: "The notes are full. Please tell Shawn." });
    const key = crypto.randomBytes(16).toString("hex");
    const note = {
      id: crypto.randomBytes(8).toString("hex"),
      at: new Date().toISOString(),
      page: /^[a-z0-9-]{1,40}$/.test(input.page) ? input.page : "home",
      spot: /^[a-z0-9-]{1,120}$/.test(input.spot) ? input.spot : "",
      about: clean(input.about, 160),
      kind: KINDS.includes(input.kind) ? input.kind : "comment",
      name,
      text,
      source: clean(input.source, 400),
      key: hash(key),
    };
    record({ op: "add", note });
    return reply(res, 201, { note: visible(note), key });
  }

  const note = notes.get(input.id);
  if (!note) return reply(res, 404, { error: "That note is no longer here." });

  if (input.op === "remove") {
    if (!editor && hash(input.key) !== note.key) {
      return reply(res, 403, { error: "Only the person who wrote it, or Shawn, can remove a note." });
    }
    record({ op: "remove", id: note.id, at: new Date().toISOString() });
    return reply(res, 200, { ok: true });
  }
  if (input.op === "done" && editor) {
    record({ op: "done", id: note.id, done: input.done === true, at: new Date().toISOString() });
    return reply(res, 200, { ok: true });
  }
  return reply(res, 403, { error: "Not allowed." });
}

module.exports = { handle };
