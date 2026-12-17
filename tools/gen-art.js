#!/usr/bin/env node
/**
 * প্রোসিডুরাল দৃশ্য-আর্ট জেনারেটর — স্লাইড-ব্যাকগ্রাউন্ড (৪০০×২৫০)
 * ১০ পরিবার × ৫২০ = ৫২০০ অনন্য দৃশ্য: পাহাড়, মরু, সমুদ্র, মহাবিশ্ব,
 * খিলান-স্তম্ভ, মোজাইক, আলোকরশ্মি, বাগান, চাঁদ, জ্যোতির্কণা — গাঢ়-সোনালি টোনে।
 *
 * ব্যবহার:  node tools/gen-art.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const OUT = path.join(__dirname, "..", "images", "gen");
const OLD_PER = 140; /* পুরনো ১৪০০টির পরিবার-বিভাজন (অক্ষত থাকবে) */
const OLD_TOTAL = 1400;
const TOTAL = 5200; /* মোট দৃশ্য-আর্ট — স্লাইডে স্বতন্ত্র ছবি ≥ ৫০০০ */
/* পরিবার-নিয়ম (tools/art-manifest.json-এও একই): পুরনো = floor(i/১৪০), নতুন = (i-১৪০০)%১০ */
const familyOf = (i) => (i < OLD_TOTAL ? Math.floor(i / OLD_PER) : (i - OLD_TOTAL) % 10);

function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (r, a, b) => a + r() * (b - a);
const ri = (r, a, b) => Math.floor(between(r, a, b + 0.999));
const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];
const f2 = (n) => Math.round(n * 100) / 100;

const SKIES = [
  ["#0b1026", "#233055", "#c97b3f"], /* সন্ধ্যা-নীল */
  ["#101018", "#2a2140", "#e8a54b"], /* সোনালি-গাঢ় */
  ["#071018", "#123040", "#6cf0ff"], /* জল-নীল */
  ["#140f1c", "#3a2440", "#ff8fab"], /* গোলাপি-সন্ধ্যা */
  ["#0a0f1a", "#1c2c4c", "#f4dc9a"], /* রাত-সোনালি */
];
const GOLD = ["#c9a227", "#e8c56a", "#f4dc9a", "#a8842c"];
const ACC = ["#6cf0ff", "#ff8fab", "#9b8cff", "#7ce0c3", "#ffb35c"];
const Darks = ["#0b0b10", "#101018", "#0e1220", "#12101a"];

const svg = (defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">${defs}${body}</svg>`;
const lg = (id, c1, c2, c3) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset=".62" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient>`;
const rg = (id, c, o) =>
  `<radialGradient id="${id}" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
const stars = (r, n, w = 400, h = 160) => {
  let s = "";
  for (let k = 0; k < n; k++)
    s += `<circle cx="${f2(between(r, 0, w))}" cy="${f2(between(r, 0, h))}" r="${f2(between(r, 0.4, 1.5))}" fill="#fff" opacity="${f2(between(r, 0.25, 0.9))}"/>`;
  return s;
};
/* পাহাড়-সারির সাইলুয়েট */
function ridge(r, y, amp, color, op) {
  let d = `M0 250 L0 ${f2(y)}`;
  const steps = ri(r, 5, 9);
  for (let k = 0; k <= steps; k++) {
    const x = (400 / steps) * k;
    const yy = y + between(r, -amp, amp);
    d += ` L${f2(x)} ${f2(yy)}`;
  }
  d += ` L400 250 Z`;
  return `<path d="${d}" fill="${color}" opacity="${op}"/>`;
}
function dune(r, y, color, op) {
  let d = `M0 250 L0 ${f2(y)}`;
  const n = ri(r, 2, 4);
  let x = 0, cy = y;
  for (let k = 0; k < n; k++) {
    const nx = x + between(r, 90, 200);
    const ny = y + between(r, -26, 30);
    d += ` Q${f2((x + nx) / 2)} ${f2(ny + between(r, -34, 12))} ${f2(nx)} ${f2(ny)}`;
    x = nx; cy = ny;
  }
  d += ` L400 250 Z`;
  return `<path d="${d}" fill="${color}" opacity="${op}"/>`;
}

/* ---------- ১০ পরিবার ---------- */
function mountain(r, u) {
  const [c1, c2, c3] = pick(r, SKIES);
  const b = [`<rect width="400" height="250" fill="url(#sky)"/>`];
  const sunX = between(r, 60, 340), sunY = between(r, 70, 130);
  b.push(`<circle cx="${f2(sunX)}" cy="${f2(sunY)}" r="${f2(between(r, 14, 30))}" fill="${c3}" opacity=".9" filter="url(#gl)"/>`);
  if (r() < 0.55) b.push(stars(r, ri(r, 14, 34)));
  b.push(ridge(r, between(r, 130, 165), between(r, 26, 52), "#1b2438", 0.9));
  b.push(ridge(r, between(r, 165, 195), between(r, 20, 40), "#131a2b", 0.95));
  b.push(ridge(r, between(r, 195, 220), between(r, 12, 26), "#0c111c", 1));
  if (u > 0.6) b.push(`<rect x="0" y="${f2(between(r, 150, 185))}" width="400" height="${f2(between(r, 8, 18))}" fill="#ffffff" opacity=".08"/>`);
  return { defs: lg("sky", c1, c2, c3), body: b.join("") };
}
function desert(r, u) {
  const [c1, c2, c3] = pick(r, SKIES);
  const b = [`<rect width="400" height="250" fill="url(#sky)"/>`];
  const sunX = between(r, 50, 350), sunY = between(r, 60, 120);
  b.push(`<circle cx="${f2(sunX)}" cy="${f2(sunY)}" r="${f2(between(r, 18, 38))}" fill="#ffd98a" opacity=".95" filter="url(#gl)"/>`);
  if (r() < 0.4) b.push(stars(r, ri(r, 10, 24)));
  b.push(dune(r, between(r, 145, 175), "#6b4a26", 0.9));
  b.push(dune(r, between(r, 170, 200), "#4a3218", 0.95));
  b.push(dune(r, between(r, 198, 224), "#2e1f10", 1));
  /* বালির রেখা-সজ্জা */
  for (let k = 0; k < ri(r, 3, 6); k++)
    b.push(`<path d="M0 ${f2(between(r, 205, 244))} Q200 ${f2(between(r, 195, 244))} 400 ${f2(between(r, 205, 244))}" fill="none" stroke="#c9a227" stroke-width=".8" opacity=".25"/>`);
  return { defs: lg("sky", c1, c2, c3), body: b.join("") };
}
function ocean(r, u) {
  const [c1, c2, c3] = pick(r, SKIES);
  const b = [`<rect width="400" height="250" fill="url(#sky)"/>`];
  if (r() < 0.7) b.push(stars(r, ri(r, 16, 40)));
  const mx = between(r, 60, 340), my = between(r, 30, 90);
  b.push(`<circle cx="${f2(mx)}" cy="${f2(my)}" r="${f2(between(r, 12, 26))}" fill="#f7f3e0" opacity=".95" filter="url(#gl)"/>`);
  /* জলের প্রতিফলন-দমকা */
  for (let k = 0; k < 7; k++)
    b.push(`<rect x="${f2(mx - 24 + between(r, -14, 14))}" y="${f2(150 + k * 13)}" width="${f2(between(r, 8, 44))}" height="3" rx="1.5" fill="#f7f3e0" opacity="${f2(0.5 - k * 0.06)}"/>`);
  b.push(`<rect x="0" y="150" width="400" height="100" fill="#0a1622" opacity=".82"/>`);
  for (let k = 0; k < ri(r, 4, 7); k++) {
    const y = 156 + k * 15;
    b.push(`<path d="M0 ${y} Q100 ${f2(y + between(r, -6, 8))} 200 ${y} T400 ${y}" fill="none" stroke="${k % 2 ? "#6cf0ff" : "#8fb8d8"}" stroke-width="1" opacity="${f2(0.5 - k * 0.06)}"/>`);
  }
  return { defs: lg("sky", c1, c2, c3), body: b.join("") };
}
function cosmos(r, u) {
  const dark = pick(r, Darks);
  const acc = pick(r, ACC);
  const b = [`<rect width="400" height="250" fill="${dark}"/>`];
  b.push(`<ellipse cx="${f2(between(r, 80, 320))}" cy="${f2(between(r, 60, 190))}" rx="${f2(between(r, 90, 170))}" ry="${f2(between(r, 40, 90))}" fill="url(#neb)" transform="rotate(${f2(between(r, -30, 30))} 200 125)"/>`);
  b.push(stars(r, ri(r, 50, 110), 400, 250));
  const px = between(r, 60, 340), py = between(r, 50, 160), pr = between(r, 16, 40);
  b.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(pr)}" fill="${acc}" opacity=".9" filter="url(#gl)"/>`);
  b.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(pr)}" fill="none" stroke="#f4dc9a" stroke-width="1.4" opacity=".85"/>`);
  if (u > 0.5) b.push(`<ellipse cx="${f2(px)}" cy="${f2(py)}" rx="${f2(pr * 2)}" ry="${f2(pr * 0.5)}" fill="none" stroke="#e8c56a" stroke-width="1.6" opacity=".8" transform="rotate(-18 ${f2(px)} ${f2(py)})"/>`);
  if (u < 0.4) b.push(`<path d="M${f2(between(r, 20, 140))} ${f2(between(r, 20, 90))} L${f2(between(r, 240, 380))} ${f2(between(r, 90, 170))}" stroke="#fff" stroke-width="1.4" opacity=".8" filter="url(#gl)"/>`);
  return { defs: rg("neb", acc, 0.35), body: b.join("") };
}
function arches(r, u) {
  const dark = pick(r, Darks);
  const glow = pick(r, ACC);
  const b = [`<rect width="400" height="250" fill="${dark}"/>`];
  b.push(`<rect x="0" y="0" width="400" height="250" fill="url(#glow)"/>`);
  const n = ri(r, 3, 5);
  const w = 400 / n;
  for (let k = -1; k <= n; k++) {
    const x = k * w + between(r, -6, 6);
    const aw = w * 0.72, top = between(r, 70, 105);
    b.push(`<path d="M${f2(x)} 250 L${f2(x)} ${f2(top + aw / 2)} Q${f2(x + aw / 2)} ${f2(top - 10)} ${f2(x + aw)} ${f2(top + aw / 2)} L${f2(x + aw)} 250 Z" fill="${dark}" stroke="${pick(r, GOLD)}" stroke-width="1.5" opacity=".96"/>`);
    /* খিলানের ভেতরে আলো */
    b.push(`<path d="M${f2(x + 8)} 250 L${f2(x + 8)} ${f2(top + aw / 2)} Q${f2(x + aw / 2)} ${f2(top + 4)} ${f2(x + aw - 8)} ${f2(top + aw / 2)} L${f2(x + aw - 8)} 250 Z" fill="${glow}" opacity="${f2(between(r, 0.14, 0.34))}"/>`);
  }
  b.push(`<rect x="0" y="232" width="400" height="18" fill="#000" opacity=".45"/>`);
  return { defs: rg("glow", glow, 0.3), body: b.join("") };
}
function mosaic(r, u) {
  const dark = pick(r, Darks);
  const g1 = pick(r, GOLD), g2 = pick(r, GOLD), ac = pick(r, ACC);
  const b = [`<rect width="400" height="250" fill="${dark}"/>`];
  const s = between(r, 46, 74);
  const rot = between(r, 0, 90);
  b.push(`<g transform="rotate(${f2(rot)} 200 125)" opacity=".95">`);
  for (let row = -2; row < 7; row++) {
    for (let col = -2; col < 9; col++) {
      const x = col * s + (row % 2 ? s / 2 : 0), y = row * s * 0.9 + 10;
      const kind = (row + col + ri(r, 0, 1)) % 3;
      if (kind === 0)
        b.push(`<path d="M${f2(x)} ${f2(y - s * 0.42)} L${f2(x + s * 0.42)} ${f2(y)} L${f2(x)} ${f2(y + s * 0.42)} L${f2(x - s * 0.42)} ${f2(y)}Z" fill="none" stroke="${g1}" stroke-width="1.6"/>`);
      else if (kind === 1)
        b.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(s * 0.3)}" fill="none" stroke="${g2}" stroke-width="1.3" opacity=".85"/>`);
      else
        b.push(`<path d="M${f2(x - s * 0.3)} ${f2(y + s * 0.3)} L${f2(x + s * 0.3)} ${f2(y - s * 0.3)} M${f2(x - s * 0.3)} ${f2(y - s * 0.3)} L${f2(x + s * 0.3)} ${f2(y + s * 0.3)}" stroke="${ac}" stroke-width="1.2" opacity=".7"/>`);
      if ((row * 7 + col) % 5 === 0) b.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="2.4" fill="${ac}" opacity=".9"/>`);
    }
  }
  b.push(`</g>`);
  return { defs: "", body: b.join("") };
}
function rays(r, u) {
  const dark = pick(r, Darks);
  const beam = pick(r, ["#f4dc9a", "#ffe9b0", "#cfe9ff", "#ffd9e8"]);
  const b = [`<rect width="400" height="250" fill="${dark}"/>`];
  const srcX = between(r, 60, 340);
  for (let k = 0; k < ri(r, 4, 7); k++) {
    const w0 = between(r, 10, 30);
    const ex = between(r, -80, 480);
    b.push(`<path d="M${f2(srcX - w0 / 2)} -10 L${f2(srcX + w0 / 2)} -10 L${f2(ex + w0 * 2.2)} 260 L${f2(ex - w0 * 0.6)} 260 Z" fill="${beam}" opacity="${f2(between(r, 0.05, 0.16))}"/>`);
  }
  b.push(`<ellipse cx="${f2(srcX)}" cy="248" rx="${f2(between(r, 90, 170))}" ry="26" fill="${beam}" opacity=".2" filter="url(#gl)"/>`);
  for (let k = 0; k < ri(r, 16, 34); k++)
    b.push(`<circle cx="${f2(between(r, 0, 400))}" cy="${f2(between(r, 0, 250))}" r="${f2(between(r, 0.7, 2.2))}" fill="${beam}" opacity="${f2(between(r, 0.2, 0.75))}"/>`);
  b.push(`<rect x="0" y="226" width="400" height="24" fill="#000" opacity=".4"/>`);
  return { defs: "", body: b.join("") };
}
function garden(r, u) {
  const [c1, c2, c3] = pick(r, SKIES);
  const b = [`<rect width="400" height="250" fill="url(#sky)"/>`];
  b.push(`<circle cx="${f2(between(r, 60, 340))}" cy="${f2(between(r, 40, 90))}" r="${f2(between(r, 12, 24))}" fill="#ffe9b0" filter="url(#gl)"/>`);
  b.push(ridge(r, between(r, 140, 168), 14, "#17301f", 0.9));
  /* সিপ্রেস-গাছের সারি (গাছ — জীবজন্তু নয়) */
  const n = ri(r, 4, 8);
  for (let k = 0; k < n; k++) {
    const x = between(r, 14, 386), h = between(r, 46, 92), y = between(r, 158, 196);
    b.push(`<path d="M${f2(x)} ${f2(y - h)} Q${f2(x + 7)} ${f2(y - h * 0.4)} ${f2(x + 5)} ${f2(y)} L${f2(x - 5)} ${f2(y)} Q${f2(x - 7)} ${f2(y - h * 0.4)} ${f2(x)} ${f2(y - h)}Z" fill="#0e2418" opacity=".95"/>`);
  }
  /* জল-নালির প্রতিফলন */
  b.push(`<path d="M170 250 L192 176 L214 250 Z" fill="#9fd4e8" opacity=".55"/>`);
  b.push(`<path d="M178 250 L194 196 L208 250 Z" fill="#e8f6ff" opacity=".5"/>`);
  b.push(`<rect x="0" y="228" width="400" height="22" fill="#0a1a12" opacity=".7"/>`);
  for (let k = 0; k < ri(r, 8, 18); k++)
    b.push(`<circle cx="${f2(between(r, 6, 394))}" cy="${f2(between(r, 216, 246))}" r="${f2(between(r, 1.6, 3.4))}" fill="${pick(r, ACC)}" opacity=".9"/>`);
  return { defs: lg("sky", c1, c2, c3), body: b.join("") };
}
function moon(r, u) {
  const c1 = "#060a18", c2 = "#101a36", c3 = "#24325c";
  const b = [`<rect width="400" height="250" fill="url(#sky)"/>`];
  b.push(stars(r, ri(r, 30, 70)));
  const mx = between(r, 70, 330), my = between(r, 40, 120), mr = between(r, 26, 52);
  b.push(`<circle cx="${f2(mx)}" cy="${f2(my)}" r="${f2(mr)}" fill="#f6f1dc" filter="url(#gl)"/>`);
  for (let k = 0; k < ri(r, 3, 6); k++)
    b.push(`<circle cx="${f2(mx + between(r, -mr * 0.6, mr * 0.6))}" cy="${f2(my + between(r, -mr * 0.6, mr * 0.6))}" r="${f2(between(r, 3, mr * 0.24))}" fill="#d9d2b8" opacity=".55"/>`);
  if (u > 0.4)
    for (let k = 0; k < ri(r, 2, 4); k++)
      b.push(`<ellipse cx="${f2(between(r, 0, 400))}" cy="${f2(between(r, 90, 190))}" rx="${f2(between(r, 60, 130))}" ry="${f2(between(r, 9, 20))}" fill="#aab6d8" opacity=".16"/>`);
  b.push(ridge(r, between(r, 195, 225), 16, "#080c16", 1));
  return { defs: lg("sky", c1, c2, c3), body: b.join("") };
}
function particles(r, u) {
  const dark = pick(r, Darks);
  const g = pick(r, GOLD), ac = pick(r, ACC);
  const b = [`<rect width="400" height="250" fill="${dark}"/>`];
  b.push(`<ellipse cx="${f2(between(r, 90, 310))}" cy="${f2(between(r, 70, 180))}" rx="${f2(between(r, 80, 150))}" ry="${f2(between(r, 50, 100))}" fill="url(#halo)"/>`);
  for (let k = 0; k < ri(r, 34, 64); k++) {
    const c = r() < 0.72 ? g : ac;
    b.push(`<circle cx="${f2(between(r, 0, 400))}" cy="${f2(between(r, 0, 250))}" r="${f2(between(r, 1.4, 7))}" fill="${c}" opacity="${f2(between(r, 0.16, 0.8))}" filter="url(#gl)"/>`);
  }
  if (u > 0.5) b.push(`<path d="M${f2(between(r, 0, 140))} 0 L${f2(between(r, 260, 400))} 250" stroke="${g}" stroke-width="1.4" opacity=".35"/>`);
  return { defs: rg("halo", g, 0.3), body: b.join("") };
}

const FAMILIES = [mountain, desert, ocean, cosmos, arches, mosaic, rays, garden, moon, particles];
const NAMES = ["mountain", "desert", "ocean", "cosmos", "arches", "mosaic", "rays", "garden", "moon", "particles"];
const GLOW = `<filter id="gl" x="-90%" y="-90%" width="280%" height="280%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

let made = 0, skipped = 0;
const seen = new Set();
for (let i = 0; i < TOTAL; i++) {
  const fam = familyOf(i);
  const file = `art-${String(i).padStart(4, "0")}.svg`;
  const p = path.join(OUT, file);
  if (fs.existsSync(p)) { skipped++; continue; }
  const r = rng(0xa7100000 + i * 2654435761);
  const u = ((i * 2246822519) >>> 0) / 4294967296;
  const out = FAMILIES[fam](r, u);
  const content = svg(GLOW + out.defs, out.body);
  const h = crypto.createHash("sha1").update(content).digest("hex");
  if (seen.has(h)) throw new Error(`ডুপ্লিকেট: ${file}`);
  seen.add(h);
  fs.writeFileSync(p, content);
  made++;
}
/* পরিবার-ম্যানিফেস্ট — অ্যাসাইনমেন্ট স্ক্রিপ্ট এটিই পড়ে */
const manifest = { families: NAMES, files: {} };
for (let i = 0; i < TOTAL; i++)
  manifest.files[`art-${String(i).padStart(4, "0")}.svg`] = familyOf(i);
fs.writeFileSync(path.join(__dirname, "art-manifest.json"), JSON.stringify(manifest));
console.log(`art: +${made} (skipped ${skipped}) — মোট ${TOTAL} · পরিবার: ${NAMES.join(", ")} × ${TOTAL / 10}`);
