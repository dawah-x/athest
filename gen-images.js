/* প্রোগ্রাম্যাটিক SVG জেনারেটর — মানুষ/জীবজন্তু ছাড়া জ্যামিতিক/বিশদ ছবি */
const fs = require("fs");
const DIR = "/home/user/athest/images/gen";
fs.mkdirSync(DIR, { recursive: true });
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const GOLDS = ["#c9a227", "#e8c766", "#f4dc9a", "#8a6d14"];
const ACCENTS = ["#9f8fe8", "#5fb8a8", "#c97b3f", "#e58b80", "#6cf0ff", "#7cf29c", "#ff8fab"];
const BGS = ["#0e0e14", "#12121a", "#0b0b10", "#101018"];
const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];
const f = (n) => (Math.round(n * 100) / 100).toString();
const wrap = (w, h, inner, extra) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"${extra ? " " + extra : ""}>${inner}</svg>`;

/* star-polygon path {n/k} */
function starPath(cx, cy, R, n, k, rot = 0) {
  const step = k;
  let j = 0, d = "";
  const seen = new Set();
  do {
    seen.add(j);
    const ang = (j * 2 * Math.PI) / n - Math.PI / 2 + rot;
    const x = cx + R * Math.cos(ang), y = cy + R * Math.sin(ang);
    d += (d ? "L" : "M") + f(x) + " " + f(y);
    j = (j + step) % n;
  } while (!seen.has(j) && seen.size <= n);
  return d + "Z";
}

let count = 0;
const write = (name, svg) => { fs.writeFileSync(`${DIR}/${name}.svg`, svg); count++; };

/* ---------- 1. patterns: 600 ---------- */
for (let i = 0; i < 600; i++) {
  const r = rng(1000 + i * 7);
  const n = [6, 8, 10, 12, 16][Math.floor(r() * 5)];
  const k = 2 + Math.floor(r() * Math.max(1, n / 2 - 2));
  const c1 = pick(r, GOLDS), c2 = pick(r, ACCENTS);
  const sw = f(0.7 + r() * 1.4);
  const rot = r() * Math.PI;
  let inner = `<rect width="200" height="200" fill="${pick(r, BGS)}"/>`;
  inner += `<g fill="none" stroke="${c1}" stroke-width="${sw}" opacity="0.9">`;
  inner += `<path d="${starPath(100, 100, 88, n, k, rot)}"/>`;
  inner += `<path d="${starPath(100, 100, 62, n, Math.max(2, k - 1), rot + 0.13)}"/>`;
  inner += `<circle cx="100" cy="100" r="44" stroke="${c2}"/>`;
  inner += `</g><g fill="${c2}" opacity="0.85">`;
  for (let j = 0; j < n; j++) {
    const ang = (j * 2 * Math.PI) / n - Math.PI / 2 + rot;
    inner += `<circle cx="${f(100 + 88 * Math.cos(ang))}" cy="${f(100 + 88 * Math.sin(ang))}" r="2.4"/>`;
  }
  inner += `</g>`;
  write(`pattern-${String(i).padStart(3, "0")}`, wrap(200, 200, inner));
}

/* ---------- 2. ornaments (corner flourish): 400 ---------- */
for (let i = 0; i < 400; i++) {
  const r = rng(5000 + i * 13);
  const c = pick(r, GOLDS);
  const sw = f(1.1 + r() * 1.5);
  const swirls = 2 + Math.floor(r() * 3);
  const op = f(0.5 + r() * 0.45);
  let inner = `<g fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" opacity="${op}">`;
  inner += `<path d="M8 8 C 60 10, 96 30, 112 78"/>`;
  inner += `<path d="M8 8 C 10 60, 30 96, 78 112"/>`;
  for (let s = 0; s < swirls; s++) {
    const o = 24 + s * 22;
    inner += `<path d="M${o} ${o} C ${o + 26} ${o + 4}, ${o + 30} ${o + 26}, ${o + 10} ${o + 30}"/>`;
  }
  inner += `<circle cx="16" cy="16" r="${f(3 + r() * 3)}" fill="${c}" stroke="none"/>`;
  inner += `<circle cx="${f(60 + r() * 40)}" cy="${f(60 + r() * 40)}" r="2" fill="${c}" stroke="none"/>`;
  inner += `</g>`;
  write(`ornament-${String(i).padStart(3, "0")}`, wrap(120, 120, inner));
}

/* ---------- 3. icons: 15 templates × 20 variants = 300 ---------- */
const iconTpl = [
  (a, b) => `<circle cx="32" cy="32" r="20" fill="none" stroke="${a}" stroke-width="4"/><circle cx="32" cy="32" r="7" fill="${b}"/>`,                       /* target */
  (a, b) => `<path d="M12 44 L32 12 L52 44 Z" fill="none" stroke="${a}" stroke-width="4" stroke-linejoin="round"/><circle cx="32" cy="36" r="4" fill="${b}"/>`, /* mountain/pyramid */
  (a, b) => `<rect x="12" y="14" width="40" height="36" rx="4" fill="none" stroke="${a}" stroke-width="4"/><path d="M12 26 H52" stroke="${a}" stroke-width="4"/><circle cx="32" cy="40" r="5" fill="${b}"/>`, /* book/doc */
  (a, b) => `<path d="M32 10 L38 26 L54 26 L41 36 L46 52 L32 42 L18 52 L23 36 L10 26 L26 26 Z" fill="none" stroke="${a}" stroke-width="3.4" stroke-linejoin="round"/>`, /* star */
  (a, b) => `<circle cx="32" cy="32" r="8" fill="${b}"/><ellipse cx="32" cy="32" rx="24" ry="10" fill="none" stroke="${a}" stroke-width="3.4"/><ellipse cx="32" cy="32" rx="24" ry="10" fill="none" stroke="${a}" stroke-width="3.4" transform="rotate(60 32 32)"/><ellipse cx="32" cy="32" rx="24" ry="10" fill="none" stroke="${a}" stroke-width="3.4" transform="rotate(120 32 32)"/>`, /* atom */
  (a, b) => `<path d="M14 50 V26 M14 26 L32 14 L50 26 V50" fill="none" stroke="${a}" stroke-width="4" stroke-linejoin="round"/><path d="M26 50 V36 H38 V50" fill="none" stroke="${a}" stroke-width="3.4"/>`, /* house/kaaba-abstract */
  (a, b) => `<circle cx="32" cy="32" r="22" fill="none" stroke="${a}" stroke-width="4"/><path d="M32 18 V32 L42 40" fill="none" stroke="${a}" stroke-width="4" stroke-linecap="round"/>`, /* clock */
  (a, b) => `<path d="M16 40 A20 20 0 0 1 48 40" fill="none" stroke="${a}" stroke-width="4"/><path d="M32 40 L44 22" stroke="${b}" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="40" r="4" fill="${b}"/>`, /* gauge */
  (a, b) => `<path d="M12 46 Q32 6 52 46" fill="none" stroke="${a}" stroke-width="4"/><path d="M20 46 Q32 22 44 46" fill="none" stroke="${b}" stroke-width="3.4"/>`, /* arch/rainbow */
  (a, b) => `<path d="M14 50 L32 14 L50 50" fill="none" stroke="${a}" stroke-width="4" stroke-linejoin="round"/><path d="M22 40 H42" stroke="${a}" stroke-width="3.4"/>`, /* A/peak */
  (a, b) => `<circle cx="24" cy="24" r="12" fill="none" stroke="${a}" stroke-width="4"/><circle cx="42" cy="42" r="12" fill="none" stroke="${b}" stroke-width="4"/>`, /* linked circles */
  (a, b) => `<rect x="12" y="12" width="18" height="18" fill="none" stroke="${a}" stroke-width="3.6"/><rect x="34" y="34" width="18" height="18" fill="none" stroke="${a}" stroke-width="3.6"/><rect x="34" y="12" width="18" height="18" fill="${b}" opacity="0.75"/>`, /* matrix */
  (a, b) => `<path d="M12 50 H52 M18 50 V34 M30 50 V22 M42 50 V14" stroke="${a}" stroke-width="5" stroke-linecap="round"/><circle cx="42" cy="14" r="4" fill="${b}"/>`, /* bars */
  (a, b) => `<path d="M32 12 L52 24 V40 L32 52 L12 40 V24 Z" fill="none" stroke="${a}" stroke-width="4" stroke-linejoin="round"/><circle cx="32" cy="32" r="6" fill="${b}"/>`, /* hex */
  (a, b) => `<path d="M14 32 H50 M38 20 L50 32 L38 44" fill="none" stroke="${a}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="32" r="4" fill="${b}"/>`, /* arrow */
];
for (let i = 0; i < 300; i++) {
  const r = rng(9000 + i * 17);
  const a = pick(r, GOLDS.concat(ACCENTS));
  const b = pick(r, ACCENTS.concat(GOLDS));
  const bg = pick(r, BGS);
  const rot = Math.floor(r() * 4) * 90;
  const tpl = iconTpl[i % iconTpl.length];
  const inner = `<rect width="64" height="64" rx="14" fill="${bg}"/><g transform="rotate(${rot} 32 32)">${tpl(a, b)}</g>`;
  write(`icon-${String(i).padStart(3, "0")}`, wrap(64, 64, inner));
}

/* ---------- 4. diagrams: 10 templates × 30 = 300 ---------- */
const diaTpl = [
  (r, a, b) => { /* timeline */
    let s = `<path d="M30 100 H370" stroke="${a}" stroke-width="4"/>`;
    const n = 4 + Math.floor(r() * 3);
    for (let j = 0; j < n; j++) { const x = 30 + (j * 340) / (n - 1);
      s += `<circle cx="${f(x)}" cy="100" r="9" fill="${j === n - 1 ? b : a}"/><path d="M${f(x)} 100 V${52 - (j % 2) * 18}" stroke="${b}" stroke-width="3"/>`; }
    return s;
  },
  (r, a, b) => { /* flow arrows */
    let s = ""; const n = 3 + Math.floor(r() * 2);
    for (let j = 0; j < n; j++) { const x = 24 + j * 96;
      s += `<rect x="${x}" y="70" width="72" height="56" rx="10" fill="none" stroke="${a}" stroke-width="4"/>`;
      if (j < n - 1) s += `<path d="M${x + 76} 98 H${x + 92}" stroke="${b}" stroke-width="4"/><path d="M${x + 86} 90 L${x + 94} 98 L${x + 86} 106" fill="none" stroke="${b}" stroke-width="4"/>`; }
    return s;
  },
  (r, a, b) => `<rect x="24" y="40" width="164" height="120" rx="12" fill="none" stroke="${a}" stroke-width="4"/><rect x="212" y="40" width="164" height="120" rx="12" fill="none" stroke="${b}" stroke-width="4"/><path d="M188 100 H212" stroke="${a}" stroke-width="4"/><path d="M206 92 L214 100 L206 108" fill="none" stroke="${a}" stroke-width="4"/>`, /* compare */
  (r, a, b) => `<circle cx="200" cy="100" r="76" fill="none" stroke="${a}" stroke-width="4"/><circle cx="200" cy="100" r="52" fill="none" stroke="${b}" stroke-width="3.4"/><circle cx="200" cy="100" r="28" fill="none" stroke="${a}" stroke-width="3"/><circle cx="200" cy="100" r="8" fill="${b}"/>`, /* concentric */
  (r, a, b) => { /* cycle */
    let s = `<path d="M200 30 A70 70 0 1 1 130 100" fill="none" stroke="${a}" stroke-width="5"/><path d="M124 88 L130 102 L144 96" fill="none" stroke="${a}" stroke-width="5"/>`;
    for (let j = 0; j < 4; j++) { const ang = (j * Math.PI) / 2 - 0.5;
      s += `<circle cx="${f(200 + 70 * Math.cos(ang))}" cy="${f(100 + 70 * Math.sin(ang))}" r="9" fill="${b}"/>`; }
    return s;
  },
  (r, a, b) => { /* pyramid */
    let s = `<path d="M200 34 L316 166 H84 Z" fill="none" stroke="${a}" stroke-width="4"/>`;
    s += `<path d="M142 100 H258 M112 133 H288" stroke="${b}" stroke-width="3"/>`; return s;
  },
  (r, a, b) => { /* spectrum bars */
    let s = ""; const n = 5 + Math.floor(r() * 3);
    for (let j = 0; j < n; j++) { const h = 30 + r() * 110;
      s += `<rect x="${f(30 + j * (340 / n))}" y="${f(166 - h)}" width="${f(340 / n - 14)}" height="${f(h)}" rx="6" fill="${j % 2 ? b : a}" opacity="0.85"/>`; }
    return s;
  },
  (r, a, b) => { /* funnel */
    let s = `<path d="M60 40 H340 L236 110 V160 L164 140 V110 Z" fill="none" stroke="${a}" stroke-width="4" stroke-linejoin="round"/>`;
    s += `<circle cx="200" cy="70" r="7" fill="${b}"/><circle cx="200" cy="128" r="6" fill="${b}"/>`; return s;
  },
  (r, a, b) => { /* matrix 2x2 */
    let s = `<rect x="60" y="30" width="280" height="140" rx="10" fill="none" stroke="${a}" stroke-width="4"/><path d="M200 30 V170 M60 100 H340" stroke="${a}" stroke-width="3"/>`;
    s += `<circle cx="130" cy="65" r="10" fill="${b}"/><circle cx="270" cy="135" r="10" fill="${b}"/>`; return s;
  },
  (r, a, b) => { /* waves */
    let s = `<path d="M30 70 Q85 30 140 70 T250 70 T360 70" fill="none" stroke="${a}" stroke-width="4"/>`;
    s += `<path d="M30 120 Q85 80 140 120 T250 120 T360 120" fill="none" stroke="${b}" stroke-width="3.4"/>`; return s;
  },
];
for (let i = 0; i < 300; i++) {
  const r = rng(20000 + i * 23);
  const a = pick(r, GOLDS), b = pick(r, ACCENTS);
  const bg = pick(r, BGS);
  const inner = `<rect width="400" height="200" rx="14" fill="${bg}"/>${diaTpl[i % diaTpl.length](r, a, b)}`;
  write(`diagram-${String(i).padStart(3, "0")}`, wrap(400, 200, inner));
}

/* ---------- 5. covers (topic medallions): 200 ---------- */
for (let i = 0; i < 200; i++) {
  const r = rng(30000 + i * 29);
  const c1 = pick(r, GOLDS), c2 = pick(r, ACCENTS);
  const bg1 = pick(r, BGS), bg2 = pick(r, BGS);
  const n = [8, 10, 12, 16][Math.floor(r() * 4)];
  let inner = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>`;
  inner += `<rect width="320" height="200" fill="url(#g)"/>`;
  inner += `<g fill="none" stroke="${c1}" stroke-width="1.6" opacity="0.9">`;
  inner += `<path d="${starPath(160, 100, 74, n, 2 + Math.floor(r() * 3), r())}"/>`;
  inner += `<circle cx="160" cy="100" r="52" stroke="${c2}"/><circle cx="160" cy="100" r="30"/>`;
  inner += `</g><circle cx="160" cy="100" r="7" fill="${c2}"/>`;
  write(`cover-${String(i).padStart(3, "0")}`, wrap(320, 200, inner));
}

/* ---------- 6. dividers (star strip): 200 ---------- */
for (let i = 0; i < 200; i++) {
  const r = rng(40000 + i * 31);
  const c = pick(r, GOLDS), c2 = pick(r, ACCENTS);
  const n = [6, 8, 12][Math.floor(r() * 3)];
  const step = 60 + Math.floor(r() * 30);
  let inner = `<rect width="800" height="64" fill="${pick(r, BGS)}"/>`;
  for (let x = 30; x < 800; x += step) {
    inner += `<g fill="none" stroke="${c}" stroke-width="1.4" opacity="0.85"><path d="${starPath(x, 32, 18, n, 2, r() * 0.5)}"/></g><circle cx="${x}" cy="32" r="2.4" fill="${c2}"/>`;
  }
  write(`divider-${String(i).padStart(3, "0")}`, wrap(800, 64, inner));
}

console.log("generated:", count, "files in", DIR);
