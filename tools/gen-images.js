#!/usr/bin/env node
/**
 * প্রোসিডুরাল SVG জেনারেটর — দাওয়াত স্লাইড লাইব্রেরি
 * শৈলী: গাঢ় পটভূমি + ধাতব সোনালি জ্যোমিতিক লাইন-আর্ট, হালকা অ্যাকসেন্ট জ্বালা।
 * শুধু নতুন সূচি (বিদ্যমান ফাইল স্পর্শ করে না)। প্রতিটি ফাইল বীজ-নির্ভর, অনন্য।
 *
 * ব্যবহার:  node tools/gen-images.js
 */
"use strict";
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "..", "images", "gen");

/* ---------- বীজ-নির্ভর পাইকারি নমুনা (mulberry32) ---------- */
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];
const between = (r, a, b) => a + r() * (b - a);
const ri = (r, a, b) => Math.floor(between(r, a, b + 0.999));
const f2 = (n) => Math.round(n * 100) / 100;

/* ---------- প্যালেট (বিদ্যমান ফাইলগুলোর পরিবার) ---------- */
const GOLD = ["#c9a227", "#8a6d14", "#f4dc9a", "#e8c56a", "#a8842c", "#d9b64e"];
const ACCENT = ["#c97b3f", "#ff8fab", "#6cf0ff", "#9b8cff", "#7ce0c3", "#ffb35c"];
const DARK = ["#101018", "#12121a", "#0b0b10", "#14141e", "#0e0e16"];

const GG = `<linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a6d14"/><stop offset=".5" stop-color="#f4dc9a"/><stop offset="1" stop-color="#c9a227"/></linearGradient>`;
const GLOW = `<filter id="gl" x="-90%" y="-90%" width="280%" height="280%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

const svg = (w, h, body, defs = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>`;

/* n-তারকা বহুভুজের পথ */
function starPath(cx, cy, R, r, n, rot = 0) {
  const pts = [];
  for (let k = 0; k < n * 2; k++) {
    const ang = (Math.PI * k) / n + rot;
    const rad = k % 2 === 0 ? R : r;
    pts.push(`${f2(cx + rad * Math.cos(ang))} ${f2(cy + rad * Math.sin(ang))}`);
  }
  return `M${pts.join("L")}Z`;
}
function polyPath(cx, cy, R, n, rot = 0) {
  const pts = [];
  for (let k = 0; k < n; k++) {
    const ang = (Math.PI * 2 * k) / n + rot;
    pts.push(`${f2(cx + R * Math.cos(ang))} ${f2(cy + R * Math.sin(ang))}`);
  }
  return `M${pts.join("L")}Z`;
}

/* ---------- কভার 320×200 ---------- */
function cover(i) {
  const r = rng(0xc0fe0000 + i * 2654435761);
  const u = ((i * 2246822519) >>> 0) / 4294967296; /* অবিচ্ছিন্ন সূচি-জিটার: প্রতিটি ফাইল দৃশ্যত অনন্য */
  const bg = pick(r, DARK);
  const gold = pick(r, GOLD);
  const acc = pick(r, ACCENT);
  const n = pick(r, [6, 8, 10, 12]);
  const R = between(r, 44, 60) + u * 3;
  const cx = 160 + between(r, -14, 14);
  const cy = 100 + between(r, -8, 8);
  const off = r() < 0.35; /* কখনো মার্জিন-প্রান্তে সজ্জা */
  const rad = `<radialGradient id="vg" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="${gold}" stop-opacity=".14"/><stop offset="1" stop-color="${bg}" stop-opacity="0"/></radialGradient>`;
  const b = [];
  b.push(`<rect width="320" height="200" fill="${bg}"/>`);
  b.push(`<rect width="320" height="200" fill="url(#vg)"/>`);
  /* কেন্দ্রীয় মেডেলিয়ন */
  const g = [];
  g.push(`<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(R)}" fill="none" stroke="url(#gg)" stroke-width="1.5" opacity=".9"/>`);
  g.push(`<path d="${starPath(cx, cy, R - 7, (R - 7) * 0.55, n, between(r, 0, 0.5) + u * 6.283)}" fill="none" stroke="${gold}" stroke-width="1.3" opacity=".85"/>`);
  g.push(`<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(R * 0.42)}" fill="none" stroke="${gold}" stroke-width="1" opacity=".7"/>`);
  g.push(`<circle cx="${f2(cx)}" cy="${f2(cy)}" r="4.5" fill="${acc}" filter="url(#gl)"/>`);
  if (off) {
    /* বিকল্প: প্রান্ত-মেডেলিয়ন সজ্জা */
    g.push(`<path d="${starPath(56, 100, 34, 19, 8, 0.2)}" fill="none" stroke="url(#gg)" stroke-width="1.3" opacity=".8"/>`);
    g.push(`<circle cx="56" cy="100" r="14" fill="none" stroke="${gold}" stroke-width="1" opacity=".65"/>`);
    g.push(`<circle cx="56" cy="100" r="3.4" fill="${acc}" filter="url(#gl)"/>`);
  }
  b.push(g.join("")); /* মেডেলিয়ন-গ্রুমুখে মূল ক্যানভাসে ঢোকানো */
  /* পাশ-ফ্লুরিশ (প্রতিসম বেজিয়ে) */
  const fl = (s) =>
    `<path d="M${s > 0 ? 20 : 300} 60 Q${s > 0 ? 64 : 256} 78 ${s > 0 ? 70 : 250} 100 Q${s > 0 ? 64 : 256} 122 ${s > 0 ? 20 : 300} 140" fill="none" stroke="${gold}" stroke-width="1.2" opacity=".6"/>` +
    `<circle cx="${s > 0 ? 74 : 246}" cy="100" r="2.6" fill="${gold}" opacity=".85"/>`;
  b.push(fl(1), fl(-1));
  /* কোণ-ব্র্যাকেট */
  const br = (x, y, sx, sy) =>
    `<path d="M${x} ${y + sy * 22} L${x} ${y} L${x + sx * 22} ${y}" fill="none" stroke="${gold}" stroke-width="1.4" opacity=".75" stroke-linecap="round"/>`;
  b.push(br(10, 10, 1, 1), br(310, 10, -1, 1), br(10, 190, 1, -1), br(310, 190, -1, -1));
  /* নিচের রেখা + হীরক */
  b.push(`<path d="M120 182 H200" stroke="${gold}" stroke-width="1" opacity=".55"/>`);
  b.push(`<path d="${starPath(210, 182, 5, 2.4, 4, Math.PI / 4)}" fill="${gold}" opacity=".8"/>`);
  b.push(`<path d="${starPath(110, 182, 5, 2.4, 4, Math.PI / 4)}" fill="${gold}" opacity=".8"/>`);
  return svg(320, 200, b.join(""), GG + GLOW + rad);
}

/* ---------- বিভাজক 800×64 ---------- */
function divider(i) {
  const r = rng(0xd1e00000 + i * 40503);
  const u = ((i * 2246822519) >>> 0) / 4294967296;
  const bg = pick(r, DARK);
  const gold = pick(r, GOLD);
  const acc = pick(r, ACCENT);
  const step = pick(r, [56, 64, 72]);
  const b = [];
  b.push(`<rect width="800" height="64" fill="${bg}"/>`);
  b.push(`<path d="M0 7 H800" stroke="${gold}" stroke-width=".8" opacity=".28"/>`);
  b.push(`<path d="M0 57 H800" stroke="${gold}" stroke-width=".8" opacity=".28"/>`);
  const motif = (x, k) => {
    const m = (k + i) % 4;
    if (m === 0)
      return `<path d="${starPath(x, 32, 13, 6, 4, Math.PI / 4)}" fill="none" stroke="url(#gg)" stroke-width="1.3" opacity=".9"/>`;
    if (m === 1)
      return `<path d="${starPath(x, 32, 12, 6.5, 8, 0)}" fill="none" stroke="${gold}" stroke-width="1.1" opacity=".85"/><circle cx="${x}" cy="32" r="2.2" fill="${acc}" filter="url(#gl)"/>`;
    if (m === 2)
      return `<circle cx="${x}" cy="32" r="9.5" fill="none" stroke="${gold}" stroke-width="1.2" opacity=".85"/><path d="M${x - 16} 32 H${x - 11} M${x + 11} 32 H${x + 16}" stroke="${gold}" stroke-width="1.2" opacity=".7"/>`;
    return `<path d="M${x - 11} 40 Q${x} 20 ${x + 11} 40" fill="none" stroke="${gold}" stroke-width="1.2" opacity=".85"/><path d="M${x - 11} 24 Q${x} 44 ${x + 11} 24" fill="none" stroke="${gold}" stroke-width="1.2" opacity=".55"/>`;
  };
  let k = 0;
  for (let x = 36; x <= 764; x += step) {
    if (Math.abs(x - 400) < 44) continue; /* কেন্দ্র-মেডেলিয়নের জায়গা রাখা */
    b.push(motif(x, k));
    k++;
  }
  /* কেন্দ্রীয় মেডেলিয়ন */
  b.push(`<circle cx="400" cy="32" r="24" fill="none" stroke="url(#gg)" stroke-width="1.6" opacity=".95"/>`);
  b.push(`<path d="${starPath(400, 32, 18 + u * 4, 9, pick(r, [6, 8, 12]), u * 6.283)}" fill="none" stroke="${gold}" stroke-width="1.2" opacity=".9"/>`);
  b.push(`<circle cx="400" cy="32" r="4" fill="${acc}" filter="url(#gl)"/>`);
  /* প্রান্ত-ম্লান পর্দা */
  const fd1 = `<linearGradient id="fd1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${bg}" stop-opacity="0"/></linearGradient>`;
  const fd2 = `<linearGradient id="fd2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${bg}" stop-opacity="0"/><stop offset="1" stop-color="${bg}"/></linearGradient>`;
  b.push(`<rect x="0" y="0" width="130" height="64" fill="url(#fd1)"/>`);
  b.push(`<rect x="670" y="0" width="130" height="64" fill="url(#fd2)"/>`);
  return svg(800, 64, b.join(""), GG + GLOW + fd1 + fd2);
}

/* ---------- অলঙ্কার 120×120 (৪ পরিবার) ---------- */
function ornament(i) {
  const r = rng(0x04a00000 + i * 2246822519);
  const u = ((i * 2246822519) >>> 0) / 4294967296;
  const gold = pick(r, GOLD);
  const acc = r() < 0.18 ? pick(r, ACCENT) : gold;
  const fam = i % 4;
  const op = f2(between(r, 0.55, 0.92));
  const sw = f2(between(r, 1.4, 2.1));
  const b = [];
  const st = `fill="none" stroke="${gold}" stroke-width="${sw}" stroke-linecap="round" opacity="${op}"`;
  if (fam === 0) {
    /* কোণ-ফ্লুরিশ */
    const c = between(r, 44, 64) + u * 8;
    b.push(`<path d="M6 6 C ${f2(c)} 10, ${f2(c + 20)} 30, ${f2(c + 26)} ${f2(c + 26)}" ${st}/>`);
    b.push(`<path d="M6 24 C ${f2(c - 14)} 26, ${f2(c - 6)} 44, ${f2(c + 6)} ${f2(c + 6)}" ${st} opacity="${f2(op * 0.8)}"/>`);
    b.push(`<path d="M24 6 C 26 ${f2(c - 14)}, 44 ${f2(c - 6)}, ${f2(c + 6)} ${f2(c + 6)}" ${st} opacity="${f2(op * 0.8)}"/>`);
    b.push(`<circle cx="14" cy="14" r="3" fill="${acc}"/>`);
    b.push(`<circle cx="${f2(c + 34)}" cy="${f2(c + 34)}" r="2.2" fill="${gold}"/>`);
    if (r() < 0.5) b.push(`<circle cx="${f2(c * 0.6)}" cy="${f2(c * 0.62)}" r="1.7" fill="${acc}" opacity=".9"/>`);
  } else if (fam === 1) {
    /* রোজেট */
    const n = pick(r, [8, 10, 12]);
    const R1 = between(r, 34, 44) + u * 4, R2 = R1 - between(r, 10, 16);
    b.push(`<circle cx="60" cy="60" r="${f2(R1)}" ${st}/>`);
    b.push(`<circle cx="60" cy="60" r="${f2(R2)}" ${st} opacity="${f2(op * 0.7)}"/>`);
    for (let k = 0; k < n; k++) {
      const a = (Math.PI * 2 * k) / n + between(r, 0, 0.3);
      const x1 = 60 + R2 * Math.cos(a), y1 = 60 + R2 * Math.sin(a);
      const x2 = 60 + R1 * Math.cos(a), y2 = 60 + R1 * Math.sin(a);
      b.push(`<path d="M${f2(x1)} ${f2(y1)} L${f2(x2)} ${f2(y2)}" ${st} opacity="${f2(op * 0.75)}"/>`);
      b.push(`<circle cx="${f2(x2)}" cy="${f2(y2)}" r="2" fill="${gold}" opacity=".9"/>`);
    }
    b.push(`<circle cx="60" cy="60" r="5" fill="${acc}"/>`);
  } else if (fam === 2) {
    /* তারকা-জাল */
    const R = between(r, 30, 42) + u * 5;
    b.push(`<path d="${starPath(60, 60, R, R * 0.62, pick(r, [6, 8, 12]), between(r, 0, 0.5) + u * 6.283)}" ${st}/>`);
    b.push(`<path d="${starPath(60, 60, R * 0.66, R * 0.36, pick(r, [4, 6, 8]), between(r, 0, 0.8))}" ${st} opacity="${f2(op * 0.75)}"/>`);
    b.push(`<circle cx="60" cy="60" r="${f2(R * 0.3)}" ${st} opacity=".7"/>`);
    b.push(`<circle cx="60" cy="60" r="3.4" fill="${acc}"/>`);
    [[60 - R, 60 - R], [60 + R, 60 - R], [60 - R, 60 + R], [60 + R, 60 + R]].forEach(([x, y]) => {
      if (x > 6 && x < 114 && y > 6 && y < 114)
        b.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="2" fill="${gold}" opacity=".85"/>`);
    });
  } else {
    /* খোলা-তীর সজ্জা (চাপ-সমষ্টি) */
    const n = ri(r, 3, 5);
    for (let k = 0; k < n; k++) {
      const o = k * between(r, 9, 13) * (1 + u * 0.16);
      b.push(`<path d="M${f2(8 + o)} ${f2(112 - o * 0.4)} Q60 ${f2(24 + o * 0.8)} ${f2(112 - o * 0.4)} ${f2(8 + o)}" ${st} opacity="${f2(op * (1 - k * 0.12))}"/>`);
    }
    b.push(`<circle cx="60" cy="60" r="4" fill="${acc}"/>`);
    b.push(`<circle cx="18" cy="18" r="2.4" fill="${gold}" opacity=".9"/>`);
    b.push(`<circle cx="102" cy="102" r="2.4" fill="${gold}" opacity=".9"/>`);
  }
  return svg(120, 120, b.join(""));
}

/* ---------- প্যাটার্ন 200×200 (৫ পরিবার, টাইলযোগ্য) ---------- */
function pattern(i) {
  const r = rng(0x9a770000 + i * 3266489917);
  const u = ((i * 2246822519) >>> 0) / 4294967296;
  const bg = pick(r, DARK);
  const gold = pick(r, GOLD);
  const acc = pick(r, ACCENT);
  const fam = i % 5;
  const b = [`<rect width="200" height="200" fill="${bg}"/>`];
  const st = `fill="none" stroke="${gold}" stroke-width="${f2(between(r, 0.7, 1.05))}" opacity="${f2(between(r, 0.7, 0.95))}"`;
  const dot = (x, y, c = acc, rr = 2.3) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${rr}" fill="${c}" opacity=".9"/>`;
  if (fam === 0) {
    /* আট-তারকা জাল */
    const R = between(r, 34, 46) + u * 6;
    [[50, 50], [150, 150], [150, 50], [50, 150], [0, 0], [200, 0], [0, 200], [200, 200], [100, 0], [100, 200], [0, 100], [200, 100]].forEach(([x, y], k) => {
      b.push(`<path d="${starPath(x, y, R, R * 0.55, 8, 0)}" ${st}/>`);
      if (k % 3 === 0) b.push(dot(x, y));
    });
  } else if (fam === 1) {
    /* মধু-কক্ষ ল্যাটিস */
    const s = between(r, 26, 34) + u * 5;
    for (let row = -1; row < 9; row++) {
      for (let col = -1; col < 8; col++) {
        const x = col * s * 1.5, y = row * s * 1.732 + (col % 2 ? s * 0.866 : 0);
        const hex = [];
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k + Math.PI / 6;
          hex.push(`${f2(x + (s * 0.92) / 2 * Math.cos(a))} ${f2(y + (s * 0.92) / 2 * Math.sin(a))}`);
        }
        b.push(`<path d="M${hex.join("L")}Z" ${st}/>`);
      }
    }
    b.push(dot(100, 100, acc, 3), dot(30, 160, gold, 2.4), dot(170, 44, gold, 2.4));
  } else if (fam === 2) {
    /* ফুল-জাল (সংকলিত বৃত্ত) */
    const R = between(r, 34, 44) + u * 6;
    [[100, 100], [100 - R, 100], [100 + R, 100], [100, 100 - R], [100, 100 + R],
     [100 - R * 0.7, 100 - R * 0.7], [100 + R * 0.7, 100 - R * 0.7], [100 - R * 0.7, 100 + R * 0.7], [100 + R * 0.7, 100 + R * 0.7],
     [0, 0], [200, 0], [0, 200], [200, 200]].forEach(([x, y]) => {
      b.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(R * 0.62)}" ${st}/>`);
    });
    b.push(dot(100, 100, acc, 3.2));
  } else if (fam === 3) {
    /* মরক্কান ট্রেলিশ */
    const s = between(r, 40, 54) + u * 6;
    for (let row = -1; row < 7; row++) {
      for (let col = -1; col < 7; col++) {
        const x = col * s + (row % 2 ? s / 2 : 0), y = row * s;
        b.push(`<path d="${starPath(x, y, s * 0.52, s * 0.3, 4, Math.PI / 4)}" ${st}/>`);
        b.push(`<path d="${starPath(x, y, s * 0.3, s * 0.16, 4, 0)}" ${st} opacity=".7"/>`);
        if ((row + col) % 3 === 0) b.push(dot(x, y, acc, 2));
      }
    }
  } else {
    /* ছুরি-বোনা জ্যামি */
    const s = between(r, 24, 32) + u * 4;
    const zig = (y, dir) => {
      let d = `M0 ${f2(y)}`;
      for (let x = 0; x < 200; x += s) d += ` L${f2(x + s / 2)} ${f2(y + dir * s * 0.55)} L${f2(x + s)} ${f2(y)}`;
      return `<path d="${d}" ${st}/>`;
    };
    for (let y = 8; y < 208; y += s * 1.35) b.push(zig(y, (y / s) % 2 < 1 ? 1 : -1));
    for (let k = 0; k < 6; k++) b.push(dot(between(r, 12, 188), between(r, 12, 188), k % 2 ? acc : gold, 2.2));
  }
  return svg(200, 200, b.join(""));
}

/* ---------- চালাও ---------- */
const JOBS = [
  ["cover", 200, 700, cover],
  ["divider", 200, 700, divider],
  ["ornament", 400, 1800, ornament],
  ["pattern", 600, 1800, pattern],
];
const pad3 = (n) => String(n).padStart(3, "0");
const crypto = require("crypto");

let total = 0;
const seen = new Map();
for (const [name, from, to, fn] of JOBS) {
  let made = 0;
  for (let i = from; i < to; i++) {
    const file = `${name}-${pad3(i)}.svg`;
    const p = path.join(OUT, file);
    if (fs.existsSync(p)) continue; /* বিদ্যমান ফাইল স্পর্শ নয় */
    const content = fn(i);
    const h = crypto.createHash("sha1").update(content).digest("hex");
    if (seen.has(h)) throw new Error(`ডুপ্লিকেট কনটেন্ট: ${file} ≡ ${seen.get(h)}`);
    seen.set(h, file);
    fs.writeFileSync(p, content);
    made++;
  }
  total += made;
  console.log(`${name}: +${made} (${from}..${to - 1})`);
}
console.log(`মোট নতুন: ${total}`);
