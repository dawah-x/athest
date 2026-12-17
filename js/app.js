/* ============================================================
   দাওয়াত স্লাইড লাইব্রেরি — অ্যাপ লজিক
   ============================================================ */
(function () {
  "use strict";

  /* ---------- Helpers ---------- */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const BN_DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  const bn = (n) => String(n).replace(/\d/g, (d) => BN_DIGITS[+d]);
  const esc = (s) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  /* স্ট্রিং থেকে স্থির hash — ছবি নির্বাচন (জেনারেটরের সূত্রের সাথে মিল) */
  const strHash = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  const pad3 = (n) => String(n).padStart(3, "0");
  const CAT_IMG = {
    "god-existence": "images/ai-cat-1.jpg",
    "existence-series": "images/ai-cat-2.jpg",
    "islam-science": "images/ai-cat-3.jpg",
    "opponents-response": "images/ai-cat-4.jpg",
    "comparative-religion": "images/ai-cat-5.jpg",
  };

  const SLIDE_TYPE_LABEL = {
    points: "মূল পয়েন্ট",
    verse: "আয়াত / উদ্ধৃতি",
    qa: "আপত্তি ও জবাব",
    compare: "তুলনা",
    quote: "উক্তি",
    conclusion: "উপসংহার",
    intro: "রোডম্যাপ",
    refs: "উৎস তালিকা",
    stat: "সংখ্যা",
    timeline: "ইতিহাসের ধারা",
    objections: "প্রত্যাশিত প্রশ্ন"
  };

  /* টপিক-আইডি → শিরোনাম ম্যাপ (crossRefs লিংকের জন্য) */
  const TOPIC_INDEX = {};
  function topicTitleById(id) {
    if (!(id in TOPIC_INDEX)) {
      TOPIC_INDEX[id] = "";
      BOOKS.forEach((b) =>
        b.topics.forEach((t) => {
          if (t.id === id) TOPIC_INDEX[id] = t.title;
        })
      );
    }
    return TOPIC_INDEX[id];
  }

  /* আরবি ব্লক — আরবি টেক্সট + উচ্চারণ + অনুবাদ + রেফারেন্স */
  function arabicBlock(a, withTranslation) {
    if (!a || !a.text) return "";
    return `<div class="arabic-box">
      <p class="arabic-text" dir="rtl" lang="ar">${a.text}</p>
      ${a.translit ? `<p class="arabic-translit">উচ্চারণ (আনুমানিক): ${a.translit}</p>` : ""}
      ${withTranslation && a.translation ? `<p class="arabic-translation">${a.translation}</p>` : ""}
      ${a.ref ? `<p class="arabic-ref">— ${a.ref}</p>` : ""}
      ${a.grade ? `<p class="arabic-grade">গ্রেড/তাখরিজ: ${a.grade}</p>` : ""}
    </div>`;
  }

  /* ---------- State ---------- */
  let currentBook = null;
  let currentTopic = null;
  let currentSlide = 0;
  let notesVisible = false;

  /* ---------- Stats ---------- */
  function totalTopics() {
    return BOOKS.reduce((a, b) => a + b.topics.length, 0);
  }
  function totalSlides() {
    return BOOKS.reduce(
      (a, b) => a + b.topics.reduce((x, t) => x + t.slides.length, 0),
      0
    );
  }

  /* ---------- পয়েন্ট-ব্যাখ্যা: নিজস্ব উপাত্ত → টপিকের অন্য স্লাইড → কাঠামোগত ফ্রেম ---------- */
  const EXP_STOP = new Set([
    "থেকে","জন্য","করে","হয়ে","দিয়ে","সঙ্গে","মধ্যে","একটি","একটা","তারা","করেন","হলো","আরও","ইত্যাদি","মতো","মত","হিসেবে","ছাড়া","সবার","কোনো","কোন","থাকে","দেয়া","করার","হওয়া","যাওয়া","হয়েছে","ছিলেন","বলেছে","দেখায়","দেখে","নিয়ে","এখানে","সেখানে","যেকোনো","প্রতিটি","আমাদের","আপনাদের",
  ]);
  const expTok = (s) =>
    String(s).replace(/<[^>]+>/g, " ").split(/[^\u0980-\u09FF]+/).filter((w) => w.length >= 4 && !EXP_STOP.has(w));
  const expScore = (a, b) => {
    const ta = expTok(a);
    const tb = expTok(b);
    if (!ta.length || !tb.length) return { v: 0, ok: false };
    const setB = new Set(tb);
    let sc = 0, rare = 0;
    for (const w of ta) {
      let hit = setB.has(w);
      if (!hit && w.length >= 5) {
        for (const v of setB) {
          if (v.length >= 5 && w.slice(0, 5) === v.slice(0, 5)) { hit = true; break; }
        }
      }
      if (hit) { sc++; if (w.length >= 6) rare++; }
    }
    return { v: sc + rare * 2, ok: rare >= 1 || sc >= 2 };
  };
  const expSplit = (s) =>
    String(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
      .split(/।\s*/).map((x) => x.trim()).filter((x) => x.length >= 25);
  const expClean = (s, cap = 330) => {
    let t = String(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
      .replace(/^(বলার\s*সময়\s*মনে\s*রাখুন|→\s*সেতু|দৃষ্টান্ত|সীমা)\s*[:：-]\s*/, "");
    if (t.length > cap) t = t.slice(0, cap - 3).replace(/\s+\S*$/, "") + "…";
    return /[।!?…]$/.test(t) ? t : t + "।";
  };
  /* প্রশ্নোত্তরের উত্তর — কমা-ভাগ করা তালিকা */
  const expSplitAns = (s) =>
    String(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
      .split(/[,;]\s*|।\s*/).map((x) => x.trim()).filter((x) => x.length >= 25);
  const expLabel = (t) => {
    const m = String(t).replace(/<[^>]+>/g, "").match(/^\s*([^\s:]{2,32}[:：])\s*/);
    return m ? m[1].replace(/[:：]/g, "").trim() : "";
  };
  /* ভাগ-করার সাফিক্স (1/2) ছাড়া শিরোনাম — ব্যাখ্যায় ব্যবহারের জন্য */
  const expHead = (s) =>
    String(s || "").replace(/\s*\(\d+\/\d+\)\s*$/, "").trim().slice(0, 70);
  /* প্রি-টোকেনাইজড ক্যান্ডিডেট */
  const expMkCand = (text) => ({ t: expClean(text), toks: new Set(expTok(text)), label: expLabel(text) });
  const expMatch = (ptToks, ptLabel, c) => {
    let sc = 0, rare = 0;
    for (const w of ptToks) {
      let hit = c.toks.has(w);
      if (!hit && w.length >= 5) {
        for (const v of c.toks) {
          if (v.length >= 5 && w.slice(0, 5) === v.slice(0, 5)) { hit = true; break; }
        }
      }
      if (hit) { sc++; if (w.length >= 6) rare++; }
    }
    const labelHit = ptLabel && c.label && ptLabel === c.label;
    if (labelHit) { sc += 2; rare += 1; }
    const ok = labelHit || (rare >= 1 && sc >= 2) || rare >= 2 || sc >= 4;
    return { v: sc + rare * 2 + (labelHit ? 6 : 0), ok, sc, rare, labelHit: !!labelHit };
  };
  const expIdxCache = new Map();
  function topicExpIndex(topic) {
    if (expIdxCache.has(topic.id)) return expIdxCache.get(topic.id);
    const raw = [];
    topic.slides.forEach((s, si) => {
      if (s.type === "refs" || (s.heading || "").startsWith("রেফারেন্স")) return;
      if (s.fallback) expSplit(s.fallback).forEach((t) => raw.push([t, -1]));
      if (s.claim) expSplit(s.claim).forEach((t) => raw.push([t, si]));
      if (s.type === "qa" && s.answer)
        expSplitAns(s.answer).forEach((t) => raw.push([t, si]));
      if (s.type === "quote" && s.text)
        expSplit(s.text).forEach((t) => raw.push([t, si]));
      if (s.type === "compare") {
        (s.leftPoints || [])
          .concat(s.rightPoints || [])
          .forEach((p) => expSplit(String(p)).forEach((t) => raw.push([t, si])));
      }
      if (s.analogy)
        expSplit(typeof s.analogy === "object" ? s.analogy.text || "" : s.analogy)
          .forEach((t) => raw.push([t, si]));
      if (s.type === "conclusion" || s.type === "intro") {
        (s.points || []).forEach((p) => expSplit(p).forEach((t) => raw.push([t, si])));
      }
      (s.points || []).forEach((p) => {
        const t = expClean(p, 300);
        if (t.length >= 25) raw.push([t, si]);
      });
    });
    const seen = new Set();
    const uniq = [];
    raw.forEach(([t, si]) => {
      if (uniq.length >= 900) return;
      if (seen.has(t)) return;
      seen.add(t);
      uniq.push({ ...expMkCand(t), si, ord: -1 });
    });
    /* একই স্লাইডের বাক্যগুলোর ধারাবাহিকতা-ক্রম — প্রতিবেশী বাক্য
       (সম্পূর্ণ প্রসঙ্গ) পরে যোগ করার জন্য */
    const bySi = new Map();
    uniq.forEach((c) => {
      if (c.si < 0) return;
      if (!bySi.has(c.si)) bySi.set(c.si, []);
      bySi.get(c.si).push(c);
    });
    bySi.forEach((list) => list.forEach((c, i) => (c.ord = i)));
    expIdxCache.set(topic.id, uniq);
    return uniq;
  }
  const EXP_TPL = [
    (h) => `«${h}» আলোচনার একটি স্বতন্ত্র ধাপ — এখানে যে কথাটি তোলা হয়েছে তার পেছনের যুক্তিটি পরের স্লাইডগুলোতে প্রমাণ ও উদাহরণসহ ধাপে ধাপে বিশদভাবে দেখানো হয়। ক্রমানুসারে এগিয়ে গেলে পুরো টপিকের চিত্রটি স্পষ্ট হয়ে যায়।`,
    (h) => `এই পয়েন্টটি «${h}»-এর মূল দাবির দিকনির্দেশক; প্রসঙ্গটি পুরোপুরি বোঝার জন্য সংশ্লিষ্ট তথ্য, প্রমাণ ও প্রয়োগ পরবর্তী স্লাইডগুলোতে বিস্তারিত আলোচনা করা হয়েছে। একই ধারায় পরের পয়েন্টগুলো পড়লে বিষয়টি জোড়ায় বোঝা যায়।`,
    (h) => `সংক্ষেপে: «${h}» এই ধাপটি থেকেই পরবর্তী প্রমাণ-ধারার ভিত্তি তৈরি হয় — পরের স্লাইডগুলোতে যুক্তির বিশদ বিশ্লেষণ, প্রতিউত্তর ও সারসংক্ষেপ দেওয়া আছে, সেগুলো মিলিয়ে পুরো বিষয়টি একটানা পড়ে অকুণ্ঠে বুঝে ফেলা যায়।`,
  ];
  function pointExplanation(slide, topic, pt, used) {
    const ptToks = new Set(expTok(pt));
    const ptLabel = expLabel(pt);
    const ptT = expClean(pt);
    const slideIdx = topic.slides.indexOf(slide);
    const cands = [];
    if (slide.fallback) expSplit(slide.fallback).forEach((t) => cands.push({ c: expMkCand(t), own: true }));
    topicExpIndex(topic).forEach((c) => {
      if (c.si === slideIdx) return; /* একই স্লাইডের পয়েন্ট — বাদ */
      cands.push({ c, own: false });
    });
    const scored = [];
    for (const { c, own } of cands) {
      /* প্রায় অভিন্ন লেখা = পুনরাবৃত্তি, ব্যাখ্যা নয় */
      if (c.t === ptT) continue;
      if (ptT.length >= 30 && c.t.includes(ptT.slice(0, 30))) continue;
      if (c.t.length >= 30 && ptT.includes(c.t.slice(0, 30))) continue;
      const r = expMatch(ptToks, ptLabel, c);
      const loose = r.labelHit || r.rare >= 1 || r.sc >= 2;
      if (r.ok || loose)
        scored.push({
          t: c.t,
          v: r.v + (own ? 4 : 0),
          src: own ? "own" : "topic",
          toks: c.toks,
          strict: r.ok,
          si: own ? -2 : c.si,
          ord: own ? -1 : c.ord,
        });
    }
    scored.sort((a, b) => b.v - a.v);
    /* সর্বোচ্চ ৪টি পারস্পরিক-ভিন্ন বাক্য মিলিয়ে বিস্তারিত অনুচ্ছেদ;
       প্রথমটি কড়া মিল হতে হবে, পরেরগুলো তুলনামূলক ঢিলে মিলেও চলবে */
    const picked = [];
    for (const s of scored) {
      if (picked.length >= 4) break;
      if (picked.length === 0 && !s.strict) continue;
      if (used && used.has(s.t)) continue;
      let tooSimilar = false;
      for (const p of picked) {
        let shared = 0;
        for (const w of s.toks) if (p.toks.has(w)) shared++;
        const mn = Math.min(s.toks.size, p.toks.size) || 1;
        if (shared >= 4 && shared / mn > 0.62) {
          tooSimilar = true;
          break;
        }
      }
      if (tooSimilar) continue;
      picked.push(s);
    }
    if (picked.length) {
      let text = picked[0].t;
      let src = picked[0].src;
      if (used) used.add(picked[0].t);
      for (let i = 1; i < picked.length; i++) {
        if ((text + " " + picked[i].t).length > 640) break;
        text += " " + picked[i].t;
        if (picked[i].src === "own") src = "own";
        if (used) used.add(picked[i].t);
      }
      /* বাছাই হওয়া বাক্যের প্রতিবেশী বাক্য (একই উৎস-স্লাইডের আরেক অংশ)
         যোগ করে প্রসঙ্গ সম্পূর্ণ করা — ধারাবাহিক পাঠ হিসেবে */
      if (picked.length && text.length < 560) {
        const idxList = topicExpIndex(topic);
        const siSet = new Set(picked.map((p) => p.si).filter((x) => x >= 0));
        const ordSet = new Set(picked.map((p) => p.ord).filter((x) => x >= 0));
        if (siSet.size) {
          for (const c of idxList) {
            if (text.length >= 640) break;
            if (!siSet.has(c.si)) continue;
            if (!ordSet.has(c.ord - 1) && !ordSet.has(c.ord + 1)) continue;
            if (ordSet.has(c.ord)) continue;
            if (used && used.has(c.t)) continue;
            if (c.t === ptT) continue;
            if (ptT.length >= 30 && c.t.includes(ptT.slice(0, 30))) continue;
            if (c.t.length >= 30 && ptT.includes(c.t.slice(0, 30))) continue;
            if ((text + " " + c.t).length > 640) continue;
            text += " " + c.t;
            ordSet.add(c.ord);
            if (used) used.add(c.t);
          }
        }
      }
      /* এক বাক্যেই থেকে গেলে শিরোনাম-ভিত্তিক প্রসঙ্গ যোগ করে বিস্তারিত করা */
      if (text.length < 420) {
        const h = expHead(slide.heading);
        let k = 0;
        for (const ch of String(pt)) k = (k + ch.charCodeAt(0) + text.length) % 997;
        let add = EXP_TPL[k % EXP_TPL.length](h);
        if (used) {
          let g = 0;
          while (used.has(add) && g < 3) {
            k++;
            add = EXP_TPL[k % EXP_TPL.length](h);
            g++;
          }
          used.add(add);
        }
        if ((text + " " + add).length <= 640) text += " " + add;
      }
      return { text, src };
    }
    const h = expHead(slide.heading);
    let k = 0;
    for (const ch of String(pt)) k = (k + ch.charCodeAt(0)) % 997;
    let tpl = EXP_TPL[k % EXP_TPL.length](h);
    if (used) {
      let guard = 0;
      while (used.has(tpl) && guard < 3) {
        k++;
        tpl = EXP_TPL[k % EXP_TPL.length](h);
        guard++;
      }
      used.add(tpl);
    }
    return { text: tpl, src: "tpl" };
  }

  /* ---------- Slide HTML ---------- */
  function slideInnerHTML(slide, topic, idx) {
    const kicker = SLIDE_TYPE_LABEL[slide.type] || "স্লাইড";
    let body = "";

    /* আরবি ব্লক — verse হলে অনুবাদ আলাদা লাইনে নয় (verse-textই অনুবাদ) */
    if (slide.arabic) body += arabicBlock(slide.arabic, slide.type !== "verse");

    if (slide.type === "verse") {
      body += `<div class="verse-box">
        <p class="verse-text">${slide.text}</p>
        <p class="verse-ref">— ${esc(slide.ref || "")}</p>
      </div>`;
      if (slide.points) {
        body += `<ul class="slide-points">${slide.points.map((p) => `<li>${p}</li>`).join("")}</ul>`;
      }
    } else if (slide.type === "refs") {
      body += `<ul class="slide-points">${(slide.refs || [])
        .map((r) => `<li><b>${esc(r.book || "")}</b>${r.author ? " — " + esc(r.author) : ""}${r.page ? ", " + esc(r.page) : ""}</li>`)
        .join("")}</ul>`;
      if (slide.points) {
        body += `<ul class="slide-points">${slide.points.map((p) => `<li>${p}</li>`).join("")}</ul>`;
      }
    } else if (slide.type === "stat") {
      const st = (slide.stats && slide.stats[0]) || null;
      if (st) {
        body += `<div class="big-stat"><b>${esc(String(st.value))}${st.unit ? " " + esc(st.unit) : ""}</b><span>${esc(st.label || "")}</span></div>`;
      }
      body += `<ul class="slide-points">${(slide.points || []).map((p) => `<li>${p}</li>`).join("")}</ul>`;
    } else if (slide.type === "qa") {
      body += `<div class="qa-question">
        <p class="qa-label">❓ প্রতিপক্ষের আপত্তি</p>
        <p>${slide.question}</p>
      </div>`;
      const ans = Array.isArray(slide.answer)
        ? `<ul>${slide.answer.map((a) => `<li>${a}</li>`).join("")}</ul>`
        : `<p>${slide.answer}</p>`;
      body += `<div class="qa-answer">
        <p class="qa-label">✅ জবাব</p>${ans}
      </div>`;
      const oppIdx = BOOKS.findIndex((b) => b.id === "opponents-response");
      if (oppIdx >= 0 && BOOKS.indexOf(currentBook) !== oppIdx) {
        body += `<a href="#" class="qa-more" data-open-book="${oppIdx}">এই আপত্তির আরও জবাব: ${BOOKS[oppIdx].title} →</a>`;
      }
    } else if (slide.type === "compare") {
      body += `<div class="compare-grid">
        <div class="compare-col">
          <h5>${esc(slide.leftTitle)}</h5>
          <ul>${slide.leftPoints.map((p) => `<li>${p}</li>`).join("")}</ul>
        </div>
        <div class="compare-col">
          <h5>${esc(slide.rightTitle)}</h5>
          <ul>${slide.rightPoints.map((p) => `<li>${p}</li>`).join("")}</ul>
        </div>
      </div>`;
    } else if (slide.type === "quote") {
      body += `<div class="quote-box">
        <p class="quote-text">"${slide.text}"</p>
        <p class="quote-by">— ${esc(slide.by || "")}</p>
      </div>`;
      if (slide.points) {
        body += `<ul class="slide-points">${slide.points.map((p) => `<li>${p}</li>`).join("")}</ul>`;
      }
    } else {
      body += `<ul class="slide-points">${(slide.points || []).map((p) => `<li>${p}</li>`).join("")}</ul>`;
    }

    /* স্ক্রিন-টিয়ার: দাবি → প্রমাণ → উদাহরণ → সূত্র → বিস্তারিত (নোট নয়) */
    const claimHtml = slide.claim ? `<p class="slide-claim">${slide.claim}</p>` : "";

    const statRow =
      slide.stats && slide.stats.length
        ? `<div class="stat-row">${slide.stats
            .map(
              (s) =>
                `<span class="stat-chip-sm"><b>${esc(String(s.value))}</b>${s.unit ? " " + esc(s.unit) : ""}<i>${esc(s.label || "")}${s.source ? " · " + esc(s.source) : ""}</i></span>`
            )
            .join("")}</div>`
        : "";

    const analogyHtml = slide.analogy
      ? `<div class="analogy-box"><b>দৃষ্টান্ত: ${esc(slide.analogy.title)}</b><p>${slide.analogy.text}</p>${slide.analogy.limit ? `<p class="analogy-limit"><b>সীমা:</b> ${slide.analogy.limit}</p>` : ""}</div>`
      : "";

    const refsList = slide.refs || [];
    const refsShort = refsList
      .map((r) => [r.book, r.author, r.page].filter(Boolean).join(" — "))
      .join("; ");
    // refs-টাইপ স্লাইডে তালিকা মূল কনটেন্ট — আলাদা লাইন/প্যানেলে পুনরাবৃত্তি নয়
    const isRefsType = slide.type === "refs";
    const refsLine = refsShort && !isRefsType ? `<p class="slide-refs-line">▸ উৎস: ${refsShort}</p>` : "";

    const glossaryHtml = (slide.glossary || [])
      .map((g) => `<li><b>${esc(g.term)}</b> — ${esc(g.meaning)}</li>`)
      .join("");
    const crossRefsHtml = (slide.crossRefs || [])
      .map((x) => {
        // গাইড ফরম্যাট: ["topic-id"] — অবজেক্ট {id,title} ভাবেও চলবে
        const xid = typeof x === "string" ? x : x.id;
        const xtitle = (typeof x === "object" && x.title) || topicTitleById(xid) || xid;
        return `<a href="#" class="xref-link" data-xref="${esc(xid)}">${esc(xtitle)} →</a>`;
      })
      .join(" ");

    const detailsHtml =
      slide.fallback || (!isRefsType && refsList.length) || glossaryHtml || crossRefsHtml
        ? `<details class="slide-details">
            <summary>অতিরিক্ত ডিটেলস ও উৎস</summary>
            <div class="slide-details-body">
              ${slide.fallback ? `<p class="slide-fallback"><b>যদি না মানে:</b> ${slide.fallback}</p>` : ""}
              ${
                !isRefsType && refsList.length
                  ? `<ul class="slide-refs">${refsList
                      .map(
                        (r) =>
                          `<li>${[r.book, r.author, r.page].filter(Boolean).join(" — ")}${r.edition && r.edition !== "—" ? ` · ${esc(r.edition)}` : ""}${r.url ? ` · <a href="${esc(r.url)}" target="_blank" rel="noopener">লিংক</a>` : ""}</li>`
                      )
                      .join("")}</ul>`
                  : ""
              }
              ${glossaryHtml ? `<div class="slide-glossary"><b>শব্দার্থ:</b><ul>${glossaryHtml}</ul></div>` : ""}
              ${crossRefsHtml ? `<p class="slide-xrefs"><b>সম্পর্কিত:</b> ${crossRefsHtml}</p>` : ""}
            </div>
          </details>`
        : "";

    body = `${claimHtml}${body}${statRow}${analogyHtml}${refsLine}${detailsHtml}`;

    // ছবি থাকলে কনটেন্টের পাশে দেখান
    if (slide.image) {
      const fig = `<figure class="slide-figure">
        <img src="${esc(slide.image)}" alt="${esc(slide.alt || slide.heading)}" loading="lazy" decoding="async">
        ${slide.caption ? `<figcaption>${esc(slide.caption)}</figcaption>` : ""}
      </figure>`;
      body = `<div class="slide-grid has-img"><div class="slide-text">${body}</div>${fig}</div>`;
    } else {
      body = `<div class="slide-grid"><div class="slide-text">${body}</div></div>`;
    }

    const bgart =
      slide.bg && !slide.image
        ? `<img class="slide-bgart" src="${esc(slide.bg)}" alt="" aria-hidden="true" loading="lazy" decoding="async">`
        : "";
    let out = `${bgart}<p class="slide-kicker type-${slide.type}">${kicker} · স্লাইড ${bn(idx + 1)}/${bn(topic.slides.length)}</p>
      <h3>${slide.heading}</h3>
      ${body}
      <img class="slide-orn" src="images/gen/ornament-${pad3(strHash((topic ? topic.id : "") + "|" + idx) % 1800)}.svg" alt="" aria-hidden="true">`;

    /* প্রতিটি পয়েন্টের নিচে তার বিস্তারিত ব্যাখ্যা — রেফারেন্স-তালিকা ব্যতীত */
    if (slide.type !== "refs" && !(slide.heading || "").startsWith("রেফারেন্স")) {
      out = out.replace(/<ul class="slide-points">([\s\S]*?)<\/ul>/g, (m, inner) => {
        const used = new Set();
        const withExp = inner.replace(/<li>([\s\S]*?)<\/li>/g, (mm, pt) => {
          const ex = pointExplanation(slide, topic, pt, used);
          return `<li>${pt}<span class="pt-exp" data-src="${ex.src}">${ex.text}</span></li>`;
        });
        return `<ul class="slide-points">${withExp}</ul>`;
      });
    }
    return out;
  }

  function slidePreviewText(slide) {
    if (slide.type === "verse" || slide.type === "quote") return slide.text;
    if (slide.type === "qa") return slide.question;
    if (slide.type === "compare") return `${slide.leftTitle} বনাম ${slide.rightTitle}`;
    if (slide.type === "refs" && slide.refs && slide.refs[0])
      return slide.refs[0].book || slide.heading;
    if (slide.type === "stat" && slide.stats && slide.stats[0])
      return `${slide.stats[0].value} ${slide.stats[0].label || ""}`.trim();
    return (
      (slide.points && slide.points[0]) ||
      slide.claim ||
      slide.heading
    );
  }

  /* ---------- Views ---------- */
  function showView(id) {
    $$(".view").forEach((v) => v.classList.add("hidden"));
    $(id).classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }

  /* ---------- Home ---------- */
  function animateCount(el, target) {
    const dur = 900;
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = bn(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function renderHome() {
    $("#heroStats").innerHTML = `
      <div class="stat-chip"><b data-count="${BOOKS.length}">${bn(0)}</b><span>ক্যাটাগরি</span></div>
      <div class="stat-chip"><b data-count="${totalTopics()}">${bn(0)}</b><span>টপিক</span></div>
      <div class="stat-chip"><b data-count="${totalSlides()}">${bn(0)}</b><span>স্লাইড</span></div>`;
    $$("#heroStats b[data-count]").forEach((el) =>
      animateCount(el, +el.dataset.count)
    );

    $("#bookGrid").innerHTML = BOOKS.map(
      (b, i) => `
      <button class="book-card" style="--book-accent:${b.accent}" data-book="${i}">
        <span class="shine"></span>
        <img class="book-cover" src="${CAT_IMG[b.id] || ""}" alt="" loading="lazy">
        <span class="book-num">${b.num}</span>
        <h3>${b.title}</h3>
        <p class="book-sub">${b.subtitle}</p>
        <p class="book-desc">${b.description}</p>
        <div class="book-meta">
          <span class="meta-pill">${bn(b.topics.length)}টি টপিক</span>
          <span class="meta-pill">${bn(b.topics.reduce((a, t) => a + t.slides.length, 0))}টি স্লাইড</span>
        </div>
        <span class="book-cta">টপিক দেখুন →</span>
      </button>`
    ).join("");
    $("#bookGrid").setAttribute("aria-busy", "false");

    $$("#bookGrid .book-card").forEach((el) => {
      el.addEventListener("click", () => openBook(+el.dataset.book));
      // 3D টিল্ট ইফেক্ট
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(800px) rotateY(${x * 7}deg) rotateX(${-y * 7}deg) translateY(-4px)`;
      });
      el.addEventListener("mouseleave", () => {
        el.style.transform = "";
      });
    });
  }

  /* ---------- Book view ---------- */
  function openBook(i) {
    currentBook = BOOKS[i];
    $("#bookEyebrow").textContent = `${currentBook.num} · ${currentBook.subtitle}`;
    const bookHead = $("#view-book .page-head");
    if (bookHead) {
      /* ক্যাটাগরি-আলোকচিত্র ব্যানার — লেখার নিচে গাঢ় প্রতিবেশন (CSS ::before) */
      const photo = CAT_IMG[currentBook.id];
      if (photo) {
        bookHead.style.backgroundImage = `url(${photo})`;
        bookHead.style.backgroundSize = "cover";
        bookHead.style.backgroundPosition = "center 42%";
        bookHead.style.backgroundRepeat = "no-repeat";
        bookHead.style.backgroundBlendMode = "multiply";
        bookHead.style.backgroundColor = "rgba(7, 7, 10, 0.55)";
      } else {
        bookHead.style.backgroundImage = `url(images/gen/divider-${pad3(strHash(currentBook.id) % 700)}.svg)`;
      }
    }
    $("#bookCrumb").textContent = currentBook.title;
    $("#bookTitle").textContent = currentBook.title;
    $("#bookDesc").textContent = currentBook.description;

    $("#topicGrid").innerHTML = currentBook.topics
      .map(
        (t, ti) => `
        <button class="topic-card" data-topic="${ti}">
          <img class="topic-cover" src="images/gen/cover-${pad3(strHash(t.id) % 700)}.svg" alt="" loading="lazy" decoding="async">
          <span class="topic-index">টপিক ${bn(ti + 1)}</span>
          <h3>${t.title}</h3>
          <p class="topic-source">${t.source}</p>
          <div class="topic-meta">
            <span class="meta-pill">${bn(t.slides.length)}টি স্লাইড</span>
            <span class="topic-cta">স্লাইড দেখুন →</span>
          </div>
        </button>`
      )
      .join("");

    $$("#topicGrid .topic-card").forEach((el) =>
      el.addEventListener("click", () => openTopic(+el.dataset.topic))
    );
    showView("#view-book");
  }

  /* ---------- Topic view ---------- */
  function openTopic(ti, startSlide) {
    currentTopic = currentBook.topics[ti];
    currentSlide = startSlide || 0;
    $("#topicEyebrow").textContent = `${currentBook.title} · টপিক ${bn(ti + 1)}/${bn(currentBook.topics.length)}`;
    $("#crumbBook").textContent = currentBook.title;
    $("#topicCrumb").textContent = currentTopic.title;
    $("#topicTitle").textContent = currentTopic.title;
    $("#topicSource").textContent = currentTopic.source;

    $("#slideList").innerHTML = currentTopic.slides
      .map(
        (s, si) => `
        <button class="slide-row" data-slide="${si}">
          <span class="slide-no">${bn(si + 1)}</span>
          <span class="slide-row-body">
            <span class="slide-type type-${s.type}">${SLIDE_TYPE_LABEL[s.type] || "স্লাইড"}</span>
            <h4>${s.heading}</h4>
            <p>${slidePreviewText(s)}</p>
          </span>
          <span class="slide-go">›</span>
        </button>`
      )
      .join("");

    $$("#slideList .slide-row").forEach((el) =>
      el.addEventListener("click", () => startPresentation(+el.dataset.slide))
    );
    showView("#view-topic");
  }

  /* ---------- Presentation ---------- */
  function startPresentation(slideIdx) {
    currentSlide = slideIdx || 0;
    $("#present").classList.remove("hidden");
    document.body.style.overflow = "hidden";
    const bookIdx = BOOKS.indexOf(currentBook);
    const topicNo =
      BOOKS.slice(0, bookIdx).reduce((a, b) => a + b.topics.length, 0) +
      currentBook.topics.indexOf(currentTopic) +
      1;
    $("#presentTopic").textContent = `${currentTopic.title} · টপিক ${bn(topicNo)}/${bn(totalTopics())}`;
    renderSlide("next");
    renderPresentOverview();
  }

  function renderSlide(dir) {
    const slide = currentTopic.slides[currentSlide];
    const card = $("#slideCard");
    card.className =
      "slide-card type-" +
      slide.type +
      (slide.type === "conclusion" ? " conclusion-card" : "") +
      (dir === "prev" ? " anim-prev" : " anim-next");
    card.innerHTML = slideInnerHTML(slide, currentTopic, currentSlide);
    /* অ্যানোটেশন ওভারলে কার্ডের ভিতরে ফিরিয়ে বসান — স্ক্রল হলে আঁকাও সাথে যায় */
    if (annOvNode) card.appendChild(annOvNode);
    card.scrollTop = 0;
    // স্লাইড অ্যানিমেশন আবার চালু করুন
    card.style.animation = "none";
    void card.offsetWidth;
    card.style.animation = "";
    $("#slideCounter").textContent = `স্লাইড ${bn(currentSlide + 1)} / ${bn(currentTopic.slides.length)}`;
    $("#progressBar").style.width =
      ((currentSlide + 1) / currentTopic.slides.length) * 100 + "%";
    $("#prevSlide").disabled = currentSlide === 0;
    $("#nextSlide").disabled = currentSlide === currentTopic.slides.length - 1;

    updateNoteDisplay();
    applyDetailsState();
    fitSlideCard(); /* আগে ফিট, তারপর রিড্র — কানভাস সবসময় চূড়ান্ত জ্যামিতিতে */
    redrawAnn();
    renderPresentOverview();
  }

  /* স্পিকার নোট: ডিফল্ট লুকানো, শুধু বক্তা N চাপলে দেখেন — দর্শক কখনো দেখে না */
  function updateNoteDisplay() {
    const note = $("#presentNote");
    if (!note || !currentTopic) return;
    const slide = currentTopic.slides[currentSlide];
    const parts = [];
    if (slide.note) parts.push(`<b>বলার সময় মনে রাখুন:</b> ${slide.note}`);
    if (slide.transition) parts.push(`<b>→ সেতু:</b> ${slide.transition}`);
    if (notesVisible && parts.length) {
      note.innerHTML = parts.join("<br>");
      note.classList.remove("hidden");
    } else {
      note.classList.add("hidden");
    }
    const btn = $("#noteToggleBtn");
    if (btn) btn.classList.toggle("active", notesVisible);
  }

  function toggleNotes() {
    notesVisible = !notesVisible;
    updateNoteDisplay();
  }

  function nextSlide() {
    if (currentSlide < currentTopic.slides.length - 1) {
      currentSlide++;
      renderSlide("next");
    }
  }
  function prevSlide() {
    if (currentSlide > 0) {
      currentSlide--;
      renderSlide("prev");
    }
  }

  function exitPresentation() {
    $("#present").classList.add("hidden");
    $("#presentOverview").classList.add("hidden");
    document.body.style.overflow = "";
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  function renderPresentOverview() {
    $("#presentOverviewGrid").innerHTML = currentTopic.slides
      .map(
        (s, si) => `
        <button class="ov-slide-thumb ${si === currentSlide ? "current" : ""}" data-slide="${si}">
          <span class="thumb-no"><i class="t-dot type-${s.type}"></i>স্লাইড ${bn(si + 1)}</span>
          ${s.heading}
        </button>`
      )
      .join("");
    $$("#presentOverviewGrid .ov-slide-thumb").forEach((el) =>
      el.addEventListener("click", () => {
        const target = +el.dataset.slide;
        const dir = target >= currentSlide ? "next" : "prev";
        currentSlide = target;
        $("#presentOverview").classList.add("hidden");
        renderSlide(dir);
      })
    );
  }
  function scrollOvToCurrent() {
    const cur = $("#presentOverviewGrid .ov-slide-thumb.current");
    if (cur && cur.scrollIntoView)
      requestAnimationFrame(() => cur.scrollIntoView({ block: "center" }));
  }

  /* ---------- Overview modal ---------- */
  function renderOverview() {
    $("#overviewBody").innerHTML = BOOKS.map(
      (b, bi) => `
      <div class="overview-book">
        <h4>${b.num} · ${b.title}</h4>
        ${b.topics
          .map(
            (t, ti) => `
          <div class="overview-topic">
            <button data-book="${bi}" data-topic="${ti}">${t.title}</button>
            <div class="ov-slides">
              ${t.slides
                .map(
                  (s, si) =>
                    `<button class="ov-chip" data-book="${bi}" data-topic="${ti}" data-slide="${si}">${bn(si + 1)}. ${s.heading}${
                      s.claim ? `<small class="ov-claim">${s.claim}</small>` : ""
                    }</button>`
                )
                .join("")}
            </div>
          </div>`
          )
          .join("")}
      </div>`
    ).join("");

    $$("#overviewBody [data-book]").forEach((el) =>
      el.addEventListener("click", () => {
        const bi = +el.dataset.book;
        const ti = +el.dataset.topic;
        const si = el.dataset.slide !== undefined ? +el.dataset.slide : 0;
        closeOverview();
        openBook(bi);
        openTopic(ti, si);
        if (el.dataset.slide !== undefined) startPresentation(si);
      })
    );
  }

  function openOverview() {
    renderOverview();
    $("#overviewModal").classList.remove("hidden");
  }
  function closeOverview() {
    $("#overviewModal").classList.add("hidden");
  }

  /* ---------- Search ---------- */
  function runSearch(q) {
    q = q.trim().replace(/[\u09e6-\u09ef]/g, (d) => String("\u09e6\u09e7\u09e8\u09e9\u09ea\u09eb\u09ec\u09ed\u09ee\u09ef".indexOf(d)));
    if (!q) {
      showView("#view-home");
      return;
    }
    const results = [];
    BOOKS.forEach((b, bi) =>
      b.topics.forEach((t, ti) => {
        const hay = `${t.title} ${t.source} ${t.slides
          .map((s) =>
            [
              s.heading,
              s.claim,
              s.note,
              s.text,
              s.fallback,
              (s.refs || [])
                .map((r) => [r.book, r.author, r.page].filter(Boolean).join(" "))
                .join(" "),
              s.arabic
                ? `${s.arabic.translation || ""} ${s.arabic.ref || ""}`
                : ""
            ]
              .filter(Boolean)
              .join(" ")
          )
          .join(" ")}`.toLowerCase();
        if (hay.includes(q.toLowerCase())) results.push({ b, bi, t, ti });
      })
    );

    $("#searchTitle").textContent = `“${q}” — ${bn(results.length)}টি টপিক পাওয়া গেছে`;
    $("#searchDesc").textContent =
      results.length > 0
        ? "টপিকে ক্লিক করে স্লাইডগুলো দেখুন"
        : "অন্য কোনো শব্দ দিয়ে খুঁজুন";
    if (results.length === 0) {
      $("#searchGrid").innerHTML = `<div class="empty-state"><span class="empty-mark">۞</span><h4>কোনো ফল পাওয়া যায়নি</h4><p>«${esc(q)}» নিয়ে কোনো টপিক নেই। অন্য শব্দ চেষ্টা করুন — যেমন <b>যুক্তি</b>, <b>প্রমাণ</b>, <b>আয়াত</b>, <b>নাস্তিকতা</b>।</p></div>`;
    } else {
      $("#searchGrid").innerHTML = results
        .map(
          ({ b, bi, t, ti }) => `
        <button class="topic-card" data-book="${bi}" data-topic="${ti}">
          <img class="topic-cover" src="images/gen/cover-${pad3(strHash(t.id) % 700)}.svg" alt="" loading="lazy" decoding="async">
          <span class="topic-index">${b.num} · ${b.title}</span>
          <h3>${t.title}</h3>
          <p class="topic-source">${t.source}</p>
          <div class="topic-meta">
            <span class="meta-pill">${bn(t.slides.length)}টি স্লাইড</span>
            <span class="topic-cta">স্লাইড দেখুন →</span>
          </div>
        </button>`
        )
        .join("");

      $$("#searchGrid .topic-card").forEach((el) =>
        el.addEventListener("click", () => {
          openBook(+el.dataset.book);
          openTopic(+el.dataset.topic);
        })
      );
    }
    showView("#view-search");
  }

  /* ---------- Print / PDF: পুরো টপিক এক ডেকে, details খোলা অবস্থায় ---------- */
  function printTopic() {
    if (!currentTopic) return;
    const deck = $("#printDeck");
    deck.innerHTML =
      `<header class="print-head">
        <p class="print-eyebrow">${currentBook ? currentBook.title : ""}</p>
        <h2>${currentTopic.title}</h2>
        <p>${currentTopic.source || ""}</p>
      </header>` +
      currentTopic.slides
        .map(
          (s, i) =>
            `<section class="print-slide">
              <h4><span class="print-no">${bn(i + 1)}</span> ${s.heading} <em>${SLIDE_TYPE_LABEL[s.type] || "স্লাইড"}</em></h4>
              ${slideInnerHTML(s, currentTopic, i)}
            </section>`
        )
        .join("");
    deck.querySelectorAll("details").forEach((d) => {
      d.open = true;
    });
    deck.querySelectorAll("a").forEach((a) => {
      a.removeAttribute("href");
    });
    window.print();
  }
  window.addEventListener("afterprint", () => {
    const deck = $("#printDeck");
    if (deck) deck.innerHTML = "";
  });

  /* ---------- Events ---------- */
  $("#brandBtn").addEventListener("click", () => showView("#view-home"));
  $("#overviewBtn").addEventListener("click", openOverview);
  $$("[data-back]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      showView("#view-home");
    })
  );
  $("#crumbBook").addEventListener("click", (e) => {
    e.preventDefault();
    showView("#view-book");
  });
  $("#presentBtn").addEventListener("click", () => startPresentation(0));
  $("#printBtn").addEventListener("click", printTopic);

  $("#prevSlide").addEventListener("click", prevSlide);
  $("#nextSlide").addEventListener("click", nextSlide);
  $("#presentExitBtn").addEventListener("click", exitPresentation);
  $("#presentOverviewBtn").addEventListener("click", () => {
    const ov = $("#presentOverview");
    ov.classList.toggle("hidden");
    if (!ov.classList.contains("hidden")) scrollOvToCurrent();
  });
  $("#presentFullscreenBtn").addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else $("#present").requestFullscreen().catch(() => {});
  });
  $("#noteToggleBtn").addEventListener("click", toggleNotes);

  /* আপত্তি-স্লাইডের লিংক → আপত্তি ও প্রতিবাদের জবাব ক্যাটাগরি খুলুন */
  $("#slideCard").addEventListener("click", (e) => {
    const bookLink = e.target.closest("[data-open-book]");
    if (bookLink) {
      e.preventDefault();
      exitPresentation();
      openBook(+bookLink.dataset.openBook);
      return;
    }
    const link = e.target.closest("[data-xref]");
    if (!link) return;
    e.preventDefault();
    const id = link.dataset.xref;
    let found = null;
    BOOKS.forEach((b, bi) =>
      b.topics.forEach((t, ti) => {
        if (t.id === id && !found) found = { bi, ti };
      })
    );
    if (found) {
      exitPresentation();
      openBook(found.bi);
      openTopic(found.ti, 0);
    }
  });

  $$("[data-close]").forEach((el) =>
    el.addEventListener("click", closeOverview)
  );

  let searchTimer;
  $("#searchInput").addEventListener("input", (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runSearch(e.target.value), 250);
  });
  $("#searchInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") runSearch(e.target.value);
    if (e.key === "Escape") {
      e.target.value = "";
      showView("#view-home");
      e.target.blur();
    }
  });

  /* Keyboard navigation */
  let wbOnKey = null; /* হোয়াইট বোর্ড খোলা থাকলে কী-বোর্ড বোর্ডের হাতে */
  document.addEventListener("keydown", (e) => {
    const wbEl = $("#whiteboard");
    if (wbEl && !wbEl.classList.contains("hidden") && typeof wbOnKey === "function") {
      wbOnKey(e);
      return;
    }
    const presentOpen = !$("#present").classList.contains("hidden");
    const overviewOpen = !$("#overviewModal").classList.contains("hidden");
    const overviewGridOpen = !$("#presentOverview").classList.contains("hidden");

    if (e.key === "Escape") {
      const tbA = $("#annToolbar");
      if (tbA && !tbA.classList.contains("hidden")) {
        tbA.classList.add("hidden");
        setAnnTool(null);
        return;
      }
      if (overviewGridOpen) $("#presentOverview").classList.add("hidden");
      else if (overviewOpen) closeOverview();
      else if (presentOpen) exitPresentation();
      return;
    }
    if (!presentOpen || overviewOpen || overviewGridOpen) return;

    /* আঁকাআঁকির শর্টকাট — টুলবার খোলা থাকলে */
    const tbAnn = $("#annToolbar");
    const annOpen = tbAnn && !tbAnn.classList.contains("hidden");
    if (annOpen) {
      if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) {
        e.preventDefault();
        if (e.shiftKey) annRedoFn();
        else annUndoFn();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "y" || e.key === "Y")) {
        e.preventDefault();
        annRedoFn();
        return;
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const k = e.key.toLowerCase();
        const km = {
          p: "pen", h: "highlighter", l: "line", a: "arrow",
          r: "rect", c: "ellipse", e: "eraser",
        };
        if (km[k]) {
          setAnnTool(km[k]);
          return;
        }
        if (k === "1" || k === "2" || k === "3") {
          annWidth = +k - 1;
          $$("#annToolbar .ann-width").forEach((x) =>
            x.classList.toggle("active", +x.dataset.w === annWidth)
          );
          if (!annTool || annTool === "laser") setAnnTool("pen");
          return;
        }
      }
    }

    if (e.key === "f" || e.key === "F") {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else $("#present").requestFullscreen().catch(() => {});
      return;
    }
    if (e.key === "o" || e.key === "O") {
      const ov = $("#presentOverview");
      ov.classList.toggle("hidden");
      if (!ov.classList.contains("hidden")) scrollOvToCurrent();
      return;
    }
    if (e.key === "n" || e.key === "N") {
      toggleNotes();
      return;
    }
    if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
      e.preventDefault();
      nextSlide();
    } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
      e.preventDefault();
      prevSlide();
    } else if (e.key === "Home") {
      currentSlide = 0;
      renderSlide();
    } else if (e.key === "End") {
      currentSlide = currentTopic.slides.length - 1;
      renderSlide();
    }
  });

  /* Touch swipe */
  let touchX = null;
  $("#presentStage").addEventListener("touchstart", (e) => {
    touchX = e.touches[0].clientX;
  });
  $("#presentStage").addEventListener("touchend", (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) (dx < 0 ? nextSlide() : prevSlide());
    touchX = null;
  });

  /* ---------- Scroll effects ---------- */
  // উপরে ফিরে যাওয়ার বাটন
  const backTop = $("#backTop");
  if (backTop) {
    window.addEventListener(
      "scroll",
      () => backTop.classList.toggle("show", window.scrollY > 640),
      { passive: true }
    );
    backTop.addEventListener("click", () =>
      window.scrollTo({ top: 0, behavior: "smooth" })
    );
  }
  // হেডারে স্ক্রল ছায়া
  let scrollRaf = 0;
  window.addEventListener("scroll", () => {
    /* এক ফ্রেমে একবার — স্ক্রল স্মুথ থাকে, পুনরায়-রেন্ডার কম হয় */
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      $("#siteHeader").classList.toggle("scrolled", window.scrollY > 10);
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
      const bar = $("#scrollProgress");
      if (bar) bar.style.width = pct + "%";
      /* গ্রন্থ-ব্যানারে সূক্ষ্ম স্ক্রল-ড্রিফট — শুধু গ্রন্থ-দৃশ্য খোলা থাকলে */
      const bv = $("#view-book");
      const bh = bv && document.querySelector("#view-book .page-head");
      if (bh && !bv.classList.contains("hidden")) {
        const drift = Math.min(10, Math.round(window.scrollY * 0.012));
        bh.style.backgroundPosition = "center " + (42 + drift) + "%";
      }
    });
  }, { passive: true });

  // স্ক্রল রিভিল অ্যানিমেশন
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add("visible");
          revealObserver.unobserve(en.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  $$(".reveal").forEach((el) => revealObserver.observe(el));

  /* ---------- অ্যানোটেশন v2: কলম, হাইলাইটার, শেপ, ইরেজার, লেজার ---------- */
  const annColors = [
    "#ffe066", "#7cf29c", "#6cf0ff", "#ff8fab",
    "#ffffff", "#e8c766", "#ff6b6b", "#6aa9ff", "#b48cff",
  ];
  const ANN_DRAW_TOOLS = ["pen", "highlighter", "line", "arrow", "rect", "ellipse"];
  const ANN_SHAPE_TOOLS = ["line", "arrow", "rect", "ellipse"];
  const ANN_W_PEN = [2, 3.5, 6]; // কলম/শেপ পুরুত্ব (S/M/L)
  const ANN_W_HIGH = [14, 22, 32]; // হাইলাইটার পুরুত্ব (S/M/L)
  let annTool = null; // null | pen | highlighter | line | arrow | rect | ellipse | eraser | laser
  let annColor = annColors[0];
  let annWidth = 1; // 0 | 1 | 2
  const annStrokes = {}; // key -> [{tool, color, w, pts:[[x,y] normalized]}]
  const annUndo = {}; // key -> snapshot[]
  const annRedo = {}; // key -> snapshot[]
  let annDrawing = false;
  let annCurPath = null;
  let annEraseDirty = false;
  let allDetailsOpen = false;
  /* ওভারলে নোডের স্থায়ী রেফারেন্স — প্রতিটি স্লাইড-রেন্ডার innerHTML মুছে
     দিলেও এটিকে কার্ডের ভিতরে ফিরিয়ে বসাতে হবে */
  let annOvNode = null;

  const annKey = () =>
    (currentTopic ? currentTopic.id : "none") + "|" + currentSlide;

  const annSnap = () =>
    (annStrokes[annKey()] || []).map((s) => ({
      ...s,
      pts: s.pts.map((p) => [p[0], p[1]]),
    }));
  function annPushUndo() {
    const k = annKey();
    (annUndo[k] = annUndo[k] || []).push(annSnap());
    if (annUndo[k].length > 60) annUndo[k].shift();
    annRedo[k] = [];
  }
  function annUndoFn() {
    const k = annKey();
    const stack = annUndo[k] || [];
    if (!stack.length) return;
    (annRedo[k] = annRedo[k] || []).push(annSnap());
    annStrokes[k] = stack.pop();
    redrawAnn();
  }
  function annRedoFn() {
    const k = annKey();
    const stack = annRedo[k] || [];
    if (!stack.length) return;
    (annUndo[k] = annUndo[k] || []).push(annSnap());
    annStrokes[k] = stack.pop();
    redrawAnn();
  }
  function annHistUI() {
    const u = $("#annUndo"), r = $("#annRedo");
    if (u) u.disabled = !(annUndo[annKey()] || []).length;
    if (r) r.disabled = !(annRedo[annKey()] || []).length;
  }
  /* ইরেজার: কাছাকাছি পুরো স্ট্রোক মুছে — আগে খোঁজ, তারপর মুছে (undo-যোগ্য) */
  function annEraseHit(e) {
    const ov = $("#annOverlay");
    if (!ov) return [];
    const r = ov.getBoundingClientRect();
    if (!r.width || !r.height) return [];
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const rad = 16;
    return (annStrokes[annKey()] || []).filter((st) => {
      for (const p of st.pts) {
        const dx = p[0] * r.width - x, dy = p[1] * r.height - y;
        if (dx * dx + dy * dy <= rad * rad) return true;
      }
      return false;
    });
  }

  /* কার্যকর zoom (স্লাইড-অটো-ফিট) — ভিজ্যুয়াল জ্যামিতিকে কার্ডের লোকাল
     এককে রূপান্তরে ব্যবহৃত; zoom না থাকলে ১ (আগের আচরণ অপরিবর্তিত) */
  function annZoom() {
    try {
      const v = parseFloat(getComputedStyle($("#slideCard")).zoom);
      if (isFinite(v) && v > 0 && v !== 1) return v;
    } catch (_) {}
    const ov = $("#annOverlay");
    if (ov) {
      const r = ov.getBoundingClientRect();
      const lw = ov.clientWidth;
      if (r.width > 0 && lw > 0 && Math.abs(r.width / lw - 1) > 0.01)
        return r.width / lw;
    }
    return 1;
  }

  function redrawAnn() {
    annHistUI();
    const cv = $("#annCanvas");
    const card = $("#slideCard");
    const ov = $("#annOverlay");
    if (!cv || !card || !ov) return;
    const z = annZoom();
    /* কানভাস স্লাইড-কার্ডের সম্পূর্ণ স্ক্রল-উচ্চতা জুড়ে বসান — কার্ড স্ক্রল
       হলেও নিচের অংশে আঁকা যায়, আঁকা স্ক্রলের সাথে উপরে যায়। অটো-ফিট zoom
       চালু থাকলে উচ্চতা-একক মিলিয়ে নেওয়া হয় — নাহলে ওভারলে কার্ডের চেয়ে
       ছোট/বড় হয়ে নিচের অংশে আঁকা বন্ধ বা অফসেট হতো */
    const cardRect = card.getBoundingClientRect();
    const ratioC = card.clientWidth > 0 ? cardRect.width / card.clientWidth : 0;
    const base = Math.max(card.clientHeight, card.scrollHeight);
    /* clientHeight ভিজ্যুয়াল এককে দিলে /z, লোকাল এককে দিলে অপরিবর্তিত;
       z=১ হলে দুই শর্তেই আগের মান অক্ষত */
    const localH =
      ratioC > 0 && Math.abs(ratioC - 1) < Math.abs(ratioC - z)
        ? base / z
        : base;
    ov.style.height = localH + "px";
    const r = ov.getBoundingClientRect();
    if (!r.width || !r.height) return; /* লুকানো/শূন্য অবস্থা (jsdom) — ক্যানভাস না ছোঁয় */
    const dpr = window.devicePixelRatio || 1;
    /* ভিজ্যুয়াল rect ÷ zoom = লোকাল px — কানভাস নিজেও জুম-ক্ষেত্রে ভেতরে,
       তাই লোকাল এককে বসালেই স্ট্রোক পয়েন্টারের সঙ্গে মিলে থাকে */
    const w = Math.max(1, Math.round(r.width / z));
    const h = Math.max(1, Math.round(r.height / z));
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    cv.style.width = w + "px";
    cv.style.height = h + "px";
    let ctx = null;
    try {
      ctx = cv.getContext && cv.getContext("2d");
    } catch (_) {}
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const freePath = (pts) => {
      if (pts.length === 1) {
        const x = pts[0][0] * w, y = pts[0][1] * h;
        ctx.moveTo(x, y);
        ctx.lineTo(x + 0.01, y);
        return;
      }
      ctx.moveTo(pts[0][0] * w, pts[0][1] * h);
      for (let i = 1; i < pts.length - 1; i++) {
        const x0 = pts[i][0] * w, y0 = pts[i][1] * h;
        const x1 = ((pts[i][0] + pts[i + 1][0]) / 2) * w;
        const y1 = ((pts[i][1] + pts[i + 1][1]) / 2) * h;
        ctx.quadraticCurveTo(x0, y0, x1, y1);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last[0] * w, last[1] * h);
    };
    (annStrokes[annKey()] || []).forEach((st) => {
      const pts = st.pts;
      if (!pts.length) return;
      const wi = st.w == null ? 1 : st.w;
      const pw = ANN_W_PEN[wi] || 3.5;
      const a = pts[0], b = pts[pts.length - 1];
      const ax = a[0] * w, ay = a[1] * h, bx = b[0] * w, by = b[1] * h;
      ctx.strokeStyle = st.color;
      ctx.fillStyle = st.color;
      if (st.tool === "highlighter") {
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = ANN_W_HIGH[wi] || 22;
        ctx.beginPath();
        freePath(pts);
        ctx.stroke();
      } else if (st.tool === "pen") {
        ctx.globalAlpha = 1;
        ctx.lineWidth = pw;
        ctx.beginPath();
        freePath(pts);
        ctx.stroke();
      } else if (st.tool === "line" || st.tool === "arrow") {
        ctx.globalAlpha = 1;
        ctx.lineWidth = pw;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
        if (st.tool === "arrow") {
          const ang = Math.atan2(by - ay, bx - ax);
          const hl = 9 + pw * 2.2;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx - hl * Math.cos(ang - 0.45), by - hl * Math.sin(ang - 0.45));
          ctx.lineTo(bx - hl * Math.cos(ang + 0.45), by - hl * Math.sin(ang + 0.45));
          ctx.closePath();
          ctx.fill();
        }
      } else if (st.tool === "rect") {
        ctx.globalAlpha = 1;
        ctx.lineWidth = pw;
        if (Math.abs(bx - ax) < 2 && Math.abs(by - ay) < 2) {
          ctx.beginPath();
          ctx.arc(ax, ay, pw, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
        }
      } else if (st.tool === "ellipse") {
        ctx.globalAlpha = 1;
        ctx.lineWidth = pw;
        const cx = (ax + bx) / 2, cy = (ay + by) / 2;
        const rx = Math.abs(bx - ax) / 2, ry = Math.abs(by - ay) / 2;
        if (rx < 2 && ry < 2) {
          ctx.beginPath();
          ctx.arc(ax, ay, pw, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.ellipse(cx, cy, Math.max(rx, 1), Math.max(ry, 1), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    });
    ctx.globalAlpha = 1;
  }

  /* স্লাইড যেন স্ক্রল না হয়: কনটেন্ট বেশি হলে ধাপে ধাপে ছোট করে ফিট করা
     (jsdom/লুকানো অবস্থায় clientHeight=0 → কোনো কাজ নয়) */
  function fitSlideCard() {
    try {
      const card = $("#slideCard");
      if (!card || !card.clientHeight) return;
      card.style.zoom = "";
      let z = 1;
      while (z > 0.82 && card.scrollHeight > card.clientHeight + 2) {
        z = Math.round((z - 0.04) * 100) / 100;
        card.style.zoom = String(z);
      }
    } catch (_) {
      /* zoom-সমর্থন না থাকলে স্বাভাবিক স্ক্রল থাকবে */
    }
  }

  function applyDetailsState() {
    $$("#slideCard details").forEach((d) => {
      d.open = allDetailsOpen;
    });
  }

  function setAnnTool(t) {
    annTool = annTool === t ? null : t;
    const ov = $("#annOverlay");
    if (ov) {
      ov.classList.toggle("active", !!annTool);
      ov.classList.toggle("drawing", !!annTool && annTool !== "laser");
      ov.dataset.cur =
        annTool === "eraser"
          ? "cell"
          : annTool === "laser"
          ? "none"
          : annTool
          ? "cross"
          : "";
    }
    const laser = $("#laserDot");
    if (laser) laser.classList.remove("on");
    $$("#annToolbar .ann-tool").forEach((b) =>
      b.classList.toggle("active", b.dataset.tool === annTool)
    );
    const fab = $("#annBtn");
    if (fab) fab.classList.toggle("active", !!annTool);
    if (!annTool) {
      annDrawing = false;
      annCurPath = null;
      annEraseDirty = false;
    }
    annHistUI();
  }

  function initAnn() {
    const ov = $("#annOverlay");
    if (!ov) return;
    annOvNode = ov;
    const posOf = (e) => {
      const r = ov.getBoundingClientRect();
      return [
        (e.clientX - r.left) / Math.max(1, r.width),
        (e.clientY - r.top) / Math.max(1, r.height),
      ];
    };
    ov.addEventListener("pointerdown", (e) => {
      if (!annTool) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        ov.setPointerCapture(e.pointerId);
      } catch (_) {}
      if (annTool === "laser") return;
      if (annTool === "eraser") {
        annDrawing = true;
        annEraseDirty = false;
        return;
      }
      if (ANN_DRAW_TOOLS.includes(annTool)) {
        annPushUndo();
        annDrawing = true;
        const p = posOf(e);
        annCurPath = { tool: annTool, color: annColor, w: annWidth, pts: [p] };
        if (ANN_SHAPE_TOOLS.includes(annTool)) annCurPath.pts.push([p[0], p[1]]);
        annStrokes[annKey()] = annStrokes[annKey()] || [];
        annStrokes[annKey()].push(annCurPath);
        redrawAnn();
      }
    });
    ov.addEventListener("pointermove", (e) => {
      if (!annTool) return;
      e.stopPropagation();
      if (annTool === "laser") {
        const dot = $("#laserDot");
        if (dot) {
          const r = ov.getBoundingClientRect();
          const z = annZoom(); /* ভিজ্যুয়াল px → লোকাল px (ওভারলে জুম-ক্ষেত্রে ভেতরে) */
          dot.style.left = (e.clientX - r.left) / z + "px";
          dot.style.top = (e.clientY - r.top) / z + "px";
          dot.classList.add("on");
        }
        return;
      }
      if (!annDrawing) return;
      if (annTool === "eraser") {
        e.preventDefault();
        const hits = annEraseHit(e);
        if (hits.length) {
          if (!annEraseDirty) {
            annPushUndo();
            annEraseDirty = true;
          }
          annStrokes[annKey()] = (annStrokes[annKey()] || []).filter(
            (s) => !hits.includes(s)
          );
          redrawAnn();
        }
        return;
      }
      if (annCurPath) {
        e.preventDefault();
        if (ANN_SHAPE_TOOLS.includes(annTool)) {
          annCurPath.pts[1] = posOf(e);
        } else {
          annCurPath.pts.push(posOf(e));
        }
        redrawAnn();
      }
    });
    const finish = () => {
      annDrawing = false;
      annCurPath = null;
      annEraseDirty = false;
    };
    ov.addEventListener("pointerup", finish);
    ov.addEventListener("pointercancel", finish);
    ov.addEventListener("pointerleave", () => {
      const laser = $("#laserDot");
      if (laser) laser.classList.remove("on");
      finish();
    });
    /* টুল চালু থাকলে সোয়াইপ-নেভিগেশন বন্ধ */
    ov.addEventListener(
      "touchstart",
      (e) => {
        if (annTool) e.stopPropagation();
      },
      { passive: true }
    );
    ov.addEventListener(
      "touchend",
      (e) => {
        if (annTool) e.stopPropagation();
      },
      { passive: true }
    );

    const tb = $("#annToolbar");
    $("#annBtn").addEventListener("click", () => {
      tb.classList.toggle("hidden");
      if (!tb.classList.contains("hidden") && !annTool)
        setAnnTool("highlighter");
      if (tb.classList.contains("hidden")) setAnnTool(null);
    });
    $$("#annToolbar .ann-tool").forEach((b) =>
      b.addEventListener("click", () => setAnnTool(b.dataset.tool))
    );
    $$("#annToolbar .ann-colors i").forEach((el) =>
      el.addEventListener("click", () => {
        annColor = el.dataset.color || annColor;
        $$("#annToolbar .ann-colors i").forEach((x) =>
          x.classList.toggle("active", x === el)
        );
        /* কোনো আঁকার টুল না থাকলে (বা লেজার থাকলে) হাইলাইটার চালু —
           কলম/শেপ চালু থাকলে সেটাই থাকবে */
        if (!annTool || annTool === "laser") setAnnTool("highlighter");
      })
    );
    $$("#annToolbar .ann-width").forEach((b) =>
      b.addEventListener("click", () => {
        annWidth = +b.dataset.w || 0;
        $$("#annToolbar .ann-width").forEach((x) =>
          x.classList.toggle("active", x === b)
        );
        if (!annTool || annTool === "laser") setAnnTool("pen");
      })
    );
    $("#annUndo").addEventListener("click", annUndoFn);
    $("#annRedo").addEventListener("click", annRedoFn);
    $("#annClear").addEventListener("click", () => {
      if (!(annStrokes[annKey()] || []).length) return;
      annPushUndo();
      delete annStrokes[annKey()];
      redrawAnn();
    });
    $("#annClose").addEventListener("click", () => {
      tb.classList.add("hidden");
      setAnnTool(null);
    });
    $("#detailsBtn").addEventListener("click", () => {
      allDetailsOpen = !allDetailsOpen;
      const btn = $("#detailsBtn");
      btn.classList.toggle("active", allDetailsOpen);
      btn.title = allDetailsOpen
        ? "সব অতিরিক্ত ডিটেলস লুকান"
        : "সব অতিরিক্ত ডিটেলস একসাথে খুলুন";
      applyDetailsState();
      fitSlideCard(); /* প্রথমে ফিট — zoom বদলালে আঁকা স্ট্রোক মিলিয়ে থাকে */
      redrawAnn(); /* ডিটেলস খোলা/বন্ধ হলে কার্ডের উচ্চতা বদলায় */
    });
    const syncCard = () => {
      fitSlideCard();
      redrawAnn();
    };
    window.addEventListener("resize", syncCard);
    /* স্লাইডের ভেতরের যেকোনো <details> খোলা/বন্ধে কার্ডের উচ্চতা বদলায় */
    $("#slideCard").addEventListener("toggle", syncCard, true);
    /* ওয়েবফন্ট লোড হলে মাপ বদলায় — আবার ফিট */
    try {
      if (document.fonts && document.fonts.ready)
        Promise.resolve(document.fonts.ready).then(() => syncCard(), () => {});
    } catch (_) {}
  }

  /* ---------- v5 প্রফেশনাল মোশন: কার্সর-টিল্ট, স্পটলাইট, প্যারালাক্স ----------
     সবই নিরাপদ: reduced-motion / hover-নেই অবস্থায় বন্ধ, কোড ত্রুটিতে নীরবে বাদ */
  function initProMotion() {
    try {
      const mq = (q) =>
        typeof window.matchMedia === "function" ? window.matchMedia(q).matches : false;
      const reduced = mq("(prefers-reduced-motion: reduce)");
      const canHover = mq("(hover: hover)");

      /* কার্ডে কার্সর অনুসরণ: হালকা 3D টিল্ট + স্পটলাইট-কোঅর্ডিনেট
         (ইভেন্ট ডেলিগেশন — ডাইনামিক রেন্ডার হওয়া কার্ডেও কাজ করে) */
      if (canHover && !reduced) {
        const TILT = ".book-card, .topic-card, .howto-card";
        let cur = null;
        let px = 0;
        let py = 0;
        let scheduled = false;
        const resetTilt = () => {
          if (cur) {
            cur.style.transform = "";
            cur.style.removeProperty("--mx");
            cur.style.removeProperty("--my");
            cur.classList.remove("tilting");
            cur = null;
          }
        };
        const applyTilt = () => {
          scheduled = false;
          if (!cur) return;
          const r = cur.getBoundingClientRect();
          const w = Math.max(1, r.width);
          const h = Math.max(1, r.height);
          const rx = ((0.5 - py / h) * 8).toFixed(2);
          const ry = ((px / w - 0.5) * 10).toFixed(2);
          /* স্থানীয় perspective — কার্ডের নিজ-কেন্দ্র থেকে প্রক্ষেপণ,
             গ্রিড-কেন্দ্র থেকে নয় (প্রান্তের কার্ড বিকৃত হত না) */
          cur.style.transform =
            "perspective(950px) translateY(-5px) rotateX(" +
            rx +
            "deg) rotateY(" +
            ry +
            "deg)";
        };
        document.addEventListener(
          "pointermove",
          (e) => {
            const t = e.target;
            const card = t && t.closest ? t.closest(TILT) : null;
            if (card !== cur) {
              resetTilt();
              if (card) {
                cur = card;
                cur.classList.add("tilting");
              }
            }
            if (!cur) return;
            const r = cur.getBoundingClientRect();
            px = e.clientX;
            py = e.clientY;
            cur.style.setProperty(
              "--mx",
              (((e.clientX - r.left) / Math.max(1, r.width)) * 100).toFixed(1) + "%"
            );
            cur.style.setProperty(
              "--my",
              (((e.clientY - r.top) / Math.max(1, r.height)) * 100).toFixed(1) + "%"
            );
            if (!scheduled) {
              scheduled = true;
              requestAnimationFrame(applyTilt);
            }
          },
          { passive: true }
        );
        /* উইন্ডো ছাড়লে (relatedTarget শূন্য) অবশ্যই রিসেট — টিল্ট আটকে থাকে না */
        document.addEventListener(
          "pointerout",
          (e) => {
            if (!e.relatedTarget) resetTilt();
          },
          { passive: true }
        );
        window.addEventListener("mouseleave", resetTilt);
        window.addEventListener("blur", resetTilt);
      }

      /* হিরোর গ্লো কার্সর অনুসরণ করে — সূক্ষ্ম গভীরতার অনুভূতি */
      if (canHover && !reduced) {
        const hero = document.querySelector(".hero");
        const glow = document.querySelector(".hero-glow");
        const heroContent = document.querySelector(".hero-content");
        if (hero && glow) {
          hero.addEventListener(
            "pointermove",
            (e) => {
              const r = hero.getBoundingClientRect();
              const dx =
                (e.clientX - r.left) / Math.max(1, r.width) - 0.5;
              const dy =
                (e.clientY - r.top) / Math.max(1, r.height) - 0.5;
              glow.style.setProperty("--gx", (dx * 80).toFixed(1) + "px");
              glow.style.setProperty("--gy", (dy * 44).toFixed(1) + "px");
              /* কনটেন্ট-স্তরে গভীরতা-প্যারালাক্স (3D ঝোঁক) */
              if (heroContent)
                heroContent.style.transform =
                  "translate3d(" +
                  (dx * 10).toFixed(1) +
                  "px," +
                  (dy * 7).toFixed(1) +
                  "px,0) rotateY(" +
                  (dx * 4).toFixed(2) +
                  "deg) rotateX(" +
                  (-dy * 3).toFixed(2) +
                  "deg)";
            },
            { passive: true }
          );
          hero.addEventListener("pointerleave", () => {
            glow.style.removeProperty("--gx");
            glow.style.removeProperty("--gy");
            if (heroContent) heroContent.style.transform = "";
          });
        }
      }

      /* লাইভ-কণা: হিরোয় সোনালি অ্যাম্বিয়েন্ট কণা ভেসে ওঠে */
      if (!reduced) {
        const heroEl = document.querySelector(".hero");
        if (heroEl && !heroEl.querySelector(".hero-particles")) {
          const box = document.createElement("div");
          box.className = "hero-particles";
          box.setAttribute("aria-hidden", "true");
          for (let i = 0; i < 14; i++) {
            const p = document.createElement("i");
            p.style.left = (3 + ((i * 7.3) % 93)).toFixed(1) + "%";
            p.style.animationDuration = (7 + (i % 5) * 1.7).toFixed(1) + "s";
            p.style.animationDelay = "-" + ((i * 1.37) % 9).toFixed(1) + "s";
            p.style.setProperty("--dx", ((i % 3) - 1) * 26 + "px");
            p.style.width = p.style.height = 3 + (i % 3) * 2 + "px";
            box.appendChild(p);
          }
          heroEl.appendChild(box);
        }
      }

      /* হিরোর স্তর-প্যারালাক্স: স্ক্রলে ছবি-তলগুলো পার্থক্যে সরে */
      if (!reduced) {
        const photo = document.querySelector(".hero-photo");
        const pattern = document.querySelector(".hero-pattern");
        const mosque = document.querySelector(".hero-mosque");
        if (photo || pattern || mosque) {
          let pending = false;
          window.addEventListener(
            "scroll",
            () => {
              if (pending) return;
              pending = true;
              requestAnimationFrame(() => {
                pending = false;
                const y = Math.min(window.scrollY || 0, 700);
                if (photo)
                  photo.style.transform = "translate3d(0," + (y * 0.16).toFixed(1) + "px,0)";
                if (pattern)
                  pattern.style.transform =
                    "translate3d(0," + (y * -0.07).toFixed(1) + "px,0)";
                if (mosque)
                  mosque.style.transform =
                    "translate3d(0," + (y * -0.05).toFixed(1) + "px,0)";
              });
            },
            { passive: true }
          );
        }
      }
    } catch (_) {
      /* মোশন ব্যর্থ হলে সাইট স্বাভাবিক থাকবে */
    }
  }

  /* ---------- হোয়াইট বোর্ড: লিখে বোঝানোর স্বতন্ত্র স্তর ---------- */
  const WB_COLORS = [
    "#1a1a22", "#d64545", "#2563eb", "#16a34a", "#b8860b",
    "#7c3aed", "#ea580c", "#db2777", "#0d9488", "#f5f5f5",
  ];
  const WB_W = [3, 6.5, 12];
  const WB_BGS = ["grid-paper", "plain-paper", "grid-dark"];
  const WB_SHAPE = ["line", "arrow", "rect", "ellipse"];
  function initWhiteboard() {
    const board = $("#whiteboard");
    if (!board) return;
    const stage = $("#wbStage"), cv = $("#wbCanvas"), textIn = $("#wbTextIn");
    const undoBtn = $("#wbUndo"), redoBtn = $("#wbRedo"), clearBtn = $("#wbClear");
    let tool = "pen", color = WB_COLORS[1], wi = 1, bgIdx = 0;
    let strokes = [], uStack = [], rStack = [];
    let drawing = false, cur = null, eraseDirty = false;
    let textAt = null, prevBodyOverflow = "";

    const clone = (s) => ({ ...s, pts: s.pts ? s.pts.map((p) => [p[0], p[1]]) : s.pts });
    const histUI = () => {
      if (undoBtn) undoBtn.disabled = !uStack.length;
      if (redoBtn) redoBtn.disabled = !rStack.length;
      if (clearBtn) clearBtn.disabled = !strokes.length;
    };
    const pushUndo = () => {
      uStack.push(strokes.map(clone));
      rStack = [];
      if (uStack.length > 80) uStack.shift();
    };
    const undo = () => {
      if (!uStack.length) return;
      rStack.push(strokes.map(clone));
      strokes = uStack.pop();
      redraw();
    };
    const redo = () => {
      if (!rStack.length) return;
      uStack.push(strokes.map(clone));
      strokes = rStack.pop();
      redraw();
    };

    /* রঙ-সুইচার */
    const pickColor = (c) => {
      color = c;
      $$("#whiteboard .wb-color").forEach((x) =>
        x.classList.toggle("active", x.style.background && rgbEq(x.style.background, c))
      );
      if (textIn && !textIn.classList.contains("hidden")) textIn.style.borderColor = c;
    };
    const rgbEq = (styleBg, hex) => {
      /* style.background ব্রাউজার rgb() দিতে পারে — hex-এ তুলনা */
      const m = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(styleBg);
      if (!m) return styleBg.toLowerCase() === hex.toLowerCase();
      const h = hex.replace("#", "");
      const to = (x) => parseInt(x, 16);
      return (
        to(m[1]) === parseInt(h.slice(0, 2), 16) &&
        to(m[2]) === parseInt(h.slice(2, 4), 16) &&
        to(m[3]) === parseInt(h.slice(4, 6), 16)
      );
    };
    const cw = $("#whiteboard .wb-colors");
    if (cw) {
      WB_COLORS.forEach((c) => {
        const b = document.createElement("button");
        b.className = "wb-color" + (c === color ? " active" : "");
        b.style.background = c;
        b.setAttribute("aria-label", "রঙ");
        b.addEventListener("click", () => pickColor(c));
        cw.appendChild(b);
      });
    }

    const setTool = (t) => {
      tool = t;
      $$("#whiteboard .wb-tool").forEach((b) =>
        b.classList.toggle("active", b.dataset.wtool === t)
      );
      if (cv) cv.style.cursor = t === "eraser" ? "cell" : t === "text" ? "text" : "crosshair";
      if (t !== "text") hideText();
    };
    $$("#whiteboard .wb-tool").forEach((b) =>
      b.addEventListener("click", () => setTool(b.dataset.wtool))
    );
    $$("#whiteboard .wb-width").forEach((b) =>
      b.addEventListener("click", () => {
        wi = +b.dataset.ww;
        $$("#whiteboard .wb-width").forEach((x) => x.classList.toggle("active", x === b));
      })
    );

    const posOf = (e) => {
      const r = cv.getBoundingClientRect();
      return [
        (e.clientX - r.left) / Math.max(1, r.width),
        (e.clientY - r.top) / Math.max(1, r.height),
      ];
    };

    const redraw = () => {
      histUI();
      if (!stage || !cv) return;
      const r = stage.getBoundingClientRect();
      const w = Math.round(r.width), h = Math.round(r.height);
      if (!w || !h) return; /* লুকানো/শূন্য অবস্থা (jsdom) */
      const dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = w + "px";
      cv.style.height = h + "px";
      let ctx = null;
      try {
        ctx = cv.getContext && cv.getContext("2d");
      } catch (_) {}
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const free = (pts) => {
        if (pts.length === 1) {
          ctx.moveTo(pts[0][0] * w, pts[0][1] * h);
          ctx.lineTo(pts[0][0] * w + 0.01, pts[0][1] * h);
          return;
        }
        ctx.moveTo(pts[0][0] * w, pts[0][1] * h);
        for (let i = 1; i < pts.length - 1; i++) {
          const x0 = pts[i][0] * w, y0 = pts[i][1] * h;
          const x1 = ((pts[i][0] + pts[i + 1][0]) / 2) * w;
          const y1 = ((pts[i][1] + pts[i + 1][1]) / 2) * h;
          ctx.quadraticCurveTo(x0, y0, x1, y1);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last[0] * w, last[1] * h);
      };
      strokes.forEach((s) => {
        const pts = s.pts || [];
        if (!pts.length) return;
        if (s.tool === "text") {
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = s.color;
          ctx.font = `700 ${Math.max(14, Math.round((s.size || 0.05) * h))}px system-ui, "Segoe UI", sans-serif`;
          ctx.textBaseline = "top";
          ctx.fillText(s.text || "", pts[0][0] * w, pts[0][1] * h);
          return;
        }
        const pw = WB_W[s.w == null ? 1 : s.w] || 6.5;
        const a = pts[0], b2 = pts[pts.length - 1];
        const ax = a[0] * w, ay = a[1] * h, bx = b2[0] * w, by = b2[1] * h;
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = s.color;
        ctx.fillStyle = s.color;
        if (s.tool === "eraser") {
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = "destination-out";
          ctx.lineWidth = 30;
          ctx.beginPath();
          free(pts);
          ctx.stroke();
          ctx.globalCompositeOperation = "source-over";
        } else if (s.tool === "marker") {
          ctx.globalAlpha = 0.4;
          ctx.lineWidth = pw * 2.3;
          ctx.beginPath();
          free(pts);
          ctx.stroke();
        } else if (s.tool === "pen") {
          ctx.globalAlpha = 1;
          ctx.lineWidth = pw;
          ctx.beginPath();
          free(pts);
          ctx.stroke();
        } else if (s.tool === "line" || s.tool === "arrow") {
          ctx.globalAlpha = 1;
          ctx.lineWidth = pw;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
          if (s.tool === "arrow") {
            const ang = Math.atan2(by - ay, bx - ax);
            const hl = 10 + pw * 2.2;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx - hl * Math.cos(ang - 0.45), by - hl * Math.sin(ang - 0.45));
            ctx.lineTo(bx - hl * Math.cos(ang + 0.45), by - hl * Math.sin(ang + 0.45));
            ctx.closePath();
            ctx.fill();
          }
        } else if (s.tool === "rect") {
          ctx.globalAlpha = 1;
          ctx.lineWidth = pw;
          ctx.strokeRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
        } else if (s.tool === "ellipse") {
          ctx.globalAlpha = 1;
          ctx.lineWidth = pw;
          ctx.beginPath();
          ctx.ellipse((ax + bx) / 2, (ay + by) / 2, Math.abs(bx - ax) / 2, Math.abs(by - ay) / 2, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      });
    };

    /* টেক্সট-টুল */
    const hideText = () => {
      if (!textIn) return;
      textIn.classList.add("hidden");
      textIn.value = "";
      textAt = null;
    };
    const showText = (e) => {
      if (!textIn || !stage) return;
      const r = stage.getBoundingClientRect();
      const fx = (e.clientX - r.left) / Math.max(1, r.width);
      const fy = (e.clientY - r.top) / Math.max(1, r.height);
      textAt = [fx, fy];
      textIn.classList.remove("hidden");
      textIn.style.left = Math.round(fx * Math.max(0, r.width)) + "px";
      textIn.style.top = Math.round(fy * Math.max(0, r.height)) + "px";
      textIn.style.borderColor = color;
      textIn.value = "";
      setTimeout(() => {
        try { textIn.focus(); } catch (_) {}
      }, 0);
    };
    const commitText = () => {
      const v = textIn ? textIn.value.trim() : "";
      if (v && textAt) {
        pushUndo();
        strokes.push({ tool: "text", color, w: wi, pts: [[textAt[0], textAt[1]]], text: v, size: 0.05 });
        redraw();
      }
      hideText();
    };
    if (textIn) {
      textIn.addEventListener("keydown", (e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          commitText();
        } else if (e.key === "Escape") {
          e.preventDefault();
          hideText();
        }
      });
      textIn.addEventListener("blur", () => {
        if (textAt) commitText();
      });
    }

    /* ইরেজার: কাছাকাছি পুরো স্ট্রোক মুছে */
    const eraseAt = (e) => {
      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = e.clientX - r.left, y = e.clientY - r.top, rad = 18;
      const hit = strokes.filter((s) =>
        (s.pts || []).some((p) => {
          const dx = p[0] * r.width - x, dy = p[1] * r.height - y;
          return dx * dx + dy * dy <= rad * rad;
        })
      );
      if (!hit.length) return;
      if (!eraseDirty) {
        pushUndo();
        eraseDirty = true;
      }
      strokes = strokes.filter((s) => !hit.includes(s));
      redraw();
    };

    if (cv) {
      cv.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        try { cv.setPointerCapture(e.pointerId); } catch (_) {}
        if (tool === "text") {
          showText(e);
          return;
        }
        pushUndo();
        const p = posOf(e);
        if (tool === "eraser") {
          drawing = true;
          eraseDirty = false;
          eraseAt(e);
          return;
        }
        drawing = true;
        cur = { tool, color, w: wi, pts: [p] };
        if (WB_SHAPE.includes(tool)) cur.pts.push([p[0], p[1]]);
        strokes.push(cur);
        redraw();
      });
      cv.addEventListener("pointermove", (e) => {
        if (!drawing) return;
        e.preventDefault();
        if (tool === "eraser") {
          eraseAt(e);
          return;
        }
        if (!cur) return;
        const p = posOf(e);
        if (WB_SHAPE.includes(tool)) cur.pts[1] = p;
        else cur.pts.push(p);
        redraw();
      });
      const finish = () => {
        drawing = false;
        cur = null;
        eraseDirty = false;
      };
      cv.addEventListener("pointerup", finish);
      cv.addEventListener("pointercancel", finish);
    }

    /* খোলা / বন্ধ */
    const boardOpen = () => !board.classList.contains("hidden");
    const open = () => {
      if (boardOpen()) return;
      prevBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      board.classList.remove("hidden");
      board.classList.remove("wb-in");
      void board.offsetWidth; /* অ্যানিমেশন পুনরায় চালু */
      board.classList.add("wb-in");
      setTool("pen");
      redraw();
    };
    const close = () => {
      if (!boardOpen()) return;
      hideText();
      board.classList.add("hidden");
      board.classList.remove("wb-in");
      document.body.style.overflow = prevBodyOverflow;
      setTool("pen");
    };
    ["#wbBtn", "#wbFabBtn"].forEach((sel) => {
      const b = $(sel);
      if (b) b.addEventListener("click", open);
    });
    const wbClose = $("#wbClose");
    if (wbClose) wbClose.addEventListener("click", close);
    if (undoBtn) undoBtn.addEventListener("click", undo);
    if (redoBtn) redoBtn.addEventListener("click", redo);
    if (clearBtn)
      clearBtn.addEventListener("click", () => {
        if (!strokes.length) return;
        pushUndo();
        strokes = [];
        redraw();
      });
    const bgBtn = $("#wbBg");
    if (bgBtn)
      bgBtn.addEventListener("click", () => {
        bgIdx = (bgIdx + 1) % WB_BGS.length;
        if (stage) stage.className = "wb-stage " + WB_BGS[bgIdx];
        /* ডার্ক বোর্ডে কালো কলম অদৃশ্য হয়ে যায় — স্বয়ংক্রিয় সমন্বয় */
        if (bgIdx === 2 && color === WB_COLORS[0]) pickColor(WB_COLORS[9]);
        else if (bgIdx !== 2 && color === WB_COLORS[9]) pickColor(WB_COLORS[0]);
      });
    window.addEventListener("resize", redraw);

    /* কী-বোর্ড (বোর্ড খোলা থাকলে সব কী এখানে আসে) */
    wbOnKey = (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "y" || e.key === "Y")) {
        e.preventDefault();
        redo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const km = { p: "pen", m: "marker", e: "eraser", l: "line", a: "arrow", r: "rect", c: "ellipse", t: "text" };
      if (km[k]) {
        setTool(km[k]);
        return;
      }
      if (k === "1" || k === "2" || k === "3") {
        wi = +k - 1;
        $$("#whiteboard .wb-width").forEach((x) => x.classList.toggle("active", +x.dataset.ww === wi));
        return;
      }
      if (k === "b" && bgBtn) bgBtn.click();
    };
    histUI();
  }

  /* ---------- Init ---------- */
  /* ওভারভিউ-বোর্ডের প্যাটার্ন প্রতিবার নতুন — ১৮০০ ভিন্ন নকশা থেকে */
  try {
    const ovPat = document.getElementById("presentOverview");
    if (ovPat)
      ovPat.style.setProperty(
        "--ov-pattern",
        `url(images/gen/pattern-${pad3(Math.floor(Math.random() * 1800))}.svg)`
      );
  } catch (_) {}
  /* হিরো-ছবি প্রতিলোডে একটি নতুন দৃশ্য — চারটি মৌসুমি আলোকচিত্র থেকে */
  try {
    const hp = document.querySelector(".hero-photo");
    if (hp) {
      const HERO = ["images/ai-hero.jpg", "images/px-06.jpg", "images/px-07.jpg", "images/px-09.jpg"];
      hp.src = HERO[Math.floor(Math.random() * HERO.length)];
    }
  } catch (_) {}
  initAnn();
  initProMotion();
  initWhiteboard();
  renderHome();
})();
