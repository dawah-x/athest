/* ============================================================
   build-data.js — ডেটা-মাইগ্রেশন বিল্ডার
   ------------------------------------------------------------
   data-src/ এর সব পাতা-ফাইল (manifest.txt অনুযায়ী ক্রমে) এক করে
   js/data-full.js তৈরি করে — যেখানে বিশুদ্ধ JSON ডেটা থাকে:
       window.BOOKS = [ ... ];   (file:// চলে, সার্ভার লাগে না)

   নতুন ফিল্ড/কনটেন্ট এখন থেকে data-full.js-এই যোগ হবে;
   data-src/ শুধু ঐতিহ্য/পুনর্নির্মাণের জন্য সংরক্ষিত।
   পুনর্নির্মাণ: node build-data.js
   ============================================================ */
const vm = require("vm");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const manifest = fs
  .readFileSync(path.join(root, "data-src", "manifest.txt"), "utf8")
  .split("\n")
  .map((s) => s.trim())
  .filter(Boolean);

const ctx = { window: {}, console };
vm.createContext(ctx);

for (const f of manifest) {
  const code = fs.readFileSync(path.join(root, "data-src", f), "utf8");
  vm.runInContext(code, ctx, { filename: f });
}

const books = vm.runInContext("BOOKS", ctx);
const out = "window.BOOKS = " + JSON.stringify(books, null, 1) + ";\n";
fs.writeFileSync(path.join(root, "js", "data-full.js"), out);

const topics = books.reduce((a, b) => a + b.topics.length, 0);
const slides = books.reduce(
  (a, b) => a + b.topics.reduce((x, t) => x + t.slides.length, 0),
  0
);
const counts = books.map(
  (b) => `${b.id}: ${b.topics.length}t/${b.topics.reduce((x, t) => x + t.slides.length, 0)}s`
);
console.log(
  `✅ data-full.js — ${books.length} বই, ${topics} টপিক, ${slides} স্লাইড, ${(out.length / 1048576).toFixed(2)} MB`
);
console.log("   " + counts.join(" | "));
