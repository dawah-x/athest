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

  const SLIDE_TYPE_LABEL = {
    points: "মূল পয়েন্ট",
    verse: "আয়াত / উদ্ধৃতি",
    qa: "আপত্তি ও জবাব",
    compare: "তুলনা",
    quote: "উক্তি",
    conclusion: "উপসংহার"
  };

  /* ---------- State ---------- */
  let currentBook = null;
  let currentTopic = null;
  let currentSlide = 0;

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

  /* ---------- Slide HTML ---------- */
  function slideInnerHTML(slide, topic, idx) {
    const kicker = SLIDE_TYPE_LABEL[slide.type] || "স্লাইড";
    let body = "";

    if (slide.type === "verse") {
      body += `<div class="verse-box">
        <p class="verse-text">${slide.text}</p>
        <p class="verse-ref">— ${esc(slide.ref || "")}</p>
      </div>`;
      if (slide.points) {
        body += `<ul class="slide-points">${slide.points.map((p) => `<li>${p}</li>`).join("")}</ul>`;
      }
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

    if (slide.note) {
      body += `<div class="slide-note"><b>বলার সময় মনে রাখুন:</b> ${slide.note}</div>`;
    }

    // ছবি থাকলে কনটেন্টের পাশে দেখান
    if (slide.image) {
      const fig = `<figure class="slide-figure">
        <img src="${esc(slide.image)}" alt="${esc(slide.heading)}" loading="lazy">
        ${slide.caption ? `<figcaption>${esc(slide.caption)}</figcaption>` : ""}
      </figure>`;
      body = `<div class="slide-grid has-img"><div class="slide-text">${body}</div>${fig}</div>`;
    } else {
      body = `<div class="slide-grid"><div class="slide-text">${body}</div></div>`;
    }

    return `<p class="slide-kicker type-${slide.type}">${kicker} · স্লাইড ${bn(idx + 1)}/${bn(topic.slides.length)}</p>
      <h3>${slide.heading}</h3>
      ${body}`;
  }

  function slidePreviewText(slide) {
    if (slide.type === "verse" || slide.type === "quote") return slide.text;
    if (slide.type === "qa") return slide.question;
    if (slide.type === "compare") return `${slide.leftTitle} বনাম ${slide.rightTitle}`;
    return (slide.points && slide.points[0]) || slide.heading;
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
      <div class="stat-chip"><b data-count="${BOOKS.length}">${bn(0)}</b><span>বই</span></div>
      <div class="stat-chip"><b data-count="${totalTopics()}">${bn(0)}</b><span>টপিকস</span></div>
      <div class="stat-chip"><b data-count="${totalSlides()}">${bn(0)}</b><span>স্লাইড</span></div>`;
    $$("#heroStats b[data-count]").forEach((el) =>
      animateCount(el, +el.dataset.count)
    );

    $("#bookGrid").innerHTML = BOOKS.map(
      (b, i) => `
      <button class="book-card" style="--book-accent:${b.accent}" data-book="${i}">
        <span class="shine"></span>
        <span class="book-num">${b.num}</span>
        <h3>${b.title}</h3>
        <p class="book-sub">${b.subtitle}</p>
        <p class="book-desc">${b.description}</p>
        <div class="book-meta">
          <span class="meta-pill">${bn(b.topics.length)}টি টপিকস</span>
          <span class="meta-pill">${bn(b.topics.reduce((a, t) => a + t.slides.length, 0))}টি স্লাইড</span>
        </div>
        <span class="book-cta">টপিকস দেখুন →</span>
      </button>`
    ).join("");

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
    $("#bookTitle").textContent = currentBook.title;
    $("#bookDesc").textContent = currentBook.description;

    $("#topicGrid").innerHTML = currentBook.topics
      .map(
        (t, ti) => `
        <button class="topic-card" data-topic="${ti}">
          <span class="topic-index">টপিকস ${bn(ti + 1)}</span>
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
    $("#topicEyebrow").textContent = `${currentBook.title} · টপিকস ${bn(ti + 1)}`;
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
    $("#presentTopic").textContent = currentTopic.title;
    renderSlide("next");
    renderPresentOverview();
  }

  function renderSlide(dir) {
    const slide = currentTopic.slides[currentSlide];
    const card = $("#slideCard");
    card.className =
      "slide-card" +
      (slide.type === "conclusion" ? " conclusion-card" : "") +
      (dir === "prev" ? " anim-prev" : " anim-next");
    card.innerHTML = slideInnerHTML(slide, currentTopic, currentSlide);
    // স্লাইড অ্যানিমেশন আবার চালু করুন
    card.style.animation = "none";
    void card.offsetWidth;
    card.style.animation = "";
    $("#slideCounter").textContent = `স্লাইড ${bn(currentSlide + 1)} / ${bn(currentTopic.slides.length)}`;
    $("#progressBar").style.width =
      ((currentSlide + 1) / currentTopic.slides.length) * 100 + "%";
    $("#prevSlide").disabled = currentSlide === 0;
    $("#nextSlide").disabled = currentSlide === currentTopic.slides.length - 1;

    const note = $("#presentNote");
    if (slide.note) {
      note.innerHTML = `<b>বলার সময় মনে রাখুন:</b> ${slide.note}`;
      note.classList.remove("hidden");
    } else {
      note.classList.add("hidden");
    }
    renderPresentOverview();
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
          <span class="thumb-no">স্লাইড ${bn(si + 1)}</span>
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
                    `<button class="ov-chip" data-book="${bi}" data-topic="${ti}" data-slide="${si}">${bn(si + 1)}. ${s.heading}</button>`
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
        const hay = `${t.title} ${t.source} ${t.slides.map((s) => s.heading).join(" ")}`.toLowerCase();
        if (hay.includes(q.toLowerCase())) results.push({ b, bi, t, ti });
      })
    );

    $("#searchTitle").textContent = `“${q}” — ${bn(results.length)}টি টপিকস পাওয়া গেছে`;
    $("#searchDesc").textContent =
      results.length > 0
        ? "টপিকসে ক্লিক করে স্লাইডগুলো দেখুন"
        : "অন্য কোনো শব্দ দিয়ে খুঁজুন";
    $("#searchGrid").innerHTML = results
      .map(
        ({ b, bi, t, ti }) => `
        <button class="topic-card" data-book="${bi}" data-topic="${ti}">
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
    showView("#view-search");
  }

  /* ---------- Events ---------- */
  $("#brandBtn").addEventListener("click", () => showView("#view-home"));
  $("#overviewBtn").addEventListener("click", openOverview);
  $$("[data-back]").forEach((el) =>
    el.addEventListener("click", () => showView("#view-home"))
  );
  $("#topicBackBtn").addEventListener("click", () => showView("#view-book"));
  $("#presentBtn").addEventListener("click", () => startPresentation(0));

  $("#prevSlide").addEventListener("click", prevSlide);
  $("#nextSlide").addEventListener("click", nextSlide);
  $("#presentExitBtn").addEventListener("click", exitPresentation);
  $("#presentOverviewBtn").addEventListener("click", () =>
    $("#presentOverview").classList.toggle("hidden")
  );
  $("#presentFullscreenBtn").addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else $("#present").requestFullscreen().catch(() => {});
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
  document.addEventListener("keydown", (e) => {
    const presentOpen = !$("#present").classList.contains("hidden");
    const overviewOpen = !$("#overviewModal").classList.contains("hidden");
    const overviewGridOpen = !$("#presentOverview").classList.contains("hidden");

    if (e.key === "Escape") {
      if (overviewGridOpen) $("#presentOverview").classList.add("hidden");
      else if (overviewOpen) closeOverview();
      else if (presentOpen) exitPresentation();
      return;
    }
    if (!presentOpen || overviewOpen || overviewGridOpen) return;

    if (e.key === "f" || e.key === "F") {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else $("#present").requestFullscreen().catch(() => {});
      return;
    }
    if (e.key === "o" || e.key === "O") {
      $("#presentOverview").classList.toggle("hidden");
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
  // হেডারে স্ক্রল ছায়া
  window.addEventListener("scroll", () => {
    $("#siteHeader").classList.toggle("scrolled", window.scrollY > 10);
    const doc = document.documentElement;
    const max = doc.scrollHeight - doc.clientHeight;
    const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
    const bar = $("#scrollProgress");
    if (bar) bar.style.width = pct + "%";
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

  /* ---------- Init ---------- */
  renderHome();
})();
