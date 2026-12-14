/*
 * Combinatorial Optimization course site — shared script.
 * Every page that needs course data sets <body data-page="..."> and this
 * script fills it in from data.json.
 */
(() => {
  "use strict";

  const DATA_URL = "data.json";
  const SITE_NAME = "دوره جامع بهینه‌سازی ترکیبیاتی";
  // Files whose name starts with this are listed on the lecture notes page.
  const NOTE_PATTERN = /^\s*(جزوه|lecture note)/i;

  /* ------------------------------------------------------------------ */
  /* Text helpers                                                        */
  /* ------------------------------------------------------------------ */

  const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

  /** Latin digits → Persian digits. */
  const fa = (value) => String(value).replace(/[0-9]/g, (d) => FA_DIGITS[d]);

  const pad2 = (n) => fa(String(n).padStart(2, "0"));

  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[c]);

  /** Only http(s) links are ever put in an href. */
  const safeUrl = (url) => (/^https?:\/\//i.test(String(url || "").trim()) ? String(url).trim() : "");

  /** Folds Arabic/Persian letter variants, digits and ZWNJ so search is forgiving. */
  const normalize = (value) =>
    String(value || "")
      .toLowerCase()
      .replace(/[يى]/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/[ۀة]/g, "ه")
      .replace(/[أإآ]/g, "ا")
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[‌‎‏ً-ٟ]/g, "")
      .replace(/\s+/g, " ")
      .trim();

  /** "copt002 online 00_11_25 x" → "copt002 online 00/11/25 x" */
  const prettyVideoName = (name) => name.replace(/\b(\d{2})_(\d{2})_(\d{2})\b/g, "$1/$2/$3");

  /*
   * Some video names say which part of the recording to watch, e.g.
   * "copt TU 2 (23:25--57:35)", "(up to 50:00)", "(60:00-end)",
   * "(From 6:20 to 34:30)". splitRange pulls that out of the name.
   */
  const T = String.raw`(\d{1,3}:\d{2})`;
  const RANGE_PATTERNS = [
    [new RegExp(String.raw`\(\s*from\s+${T}\s+to\s+${T}\s*\)`, "i"), (m) => ({ from: m[1], to: m[2] })],
    [new RegExp(String.raw`\(\s*${T}\s*-{1,2}\s*${T}\s*\)`), (m) => ({ from: m[1], to: m[2] })],
    [new RegExp(String.raw`\(\s*up\s+to\s+${T}\s*\)`, "i"), (m) => ({ to: m[1] })],
    [new RegExp(String.raw`\(\s*${T}\s*-{1,2}\s*end\s*\)`, "i"), (m) => ({ from: m[1] })],
  ];

  function splitRange(name) {
    const text = String(name || "");
    for (const [re, pick] of RANGE_PATTERNS) {
      const m = text.match(re);
      if (m) return { name: text.replace(re, "").replace(/\s+/g, " ").trim(), range: pick(m) };
    }
    return { name: text.trim(), range: null };
  }

  function rangeText(r, short = false) {
    if (short) {
      if (r.from && r.to) return `${fa(r.from)} تا ${fa(r.to)}`;
      return r.to ? `تا ${fa(r.to)}` : `از ${fa(r.from)}`;
    }
    if (r.from && r.to) return `فقط از دقیقه ${fa(r.from)} تا ${fa(r.to)}`;
    if (r.to) return `فقط از ابتدا تا دقیقه ${fa(r.to)}`;
    return `فقط از دقیقه ${fa(r.from)} تا پایان`;
  }

  /* ------------------------------------------------------------------ */
  /* Icons                                                               */
  /* ------------------------------------------------------------------ */

  const ICON_PATHS = {
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
    arrow: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 7h6"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  };

  const icon = (name, size = 16) =>
    `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
    `stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;

  const NEW_TAB = 'target="_blank" rel="noopener noreferrer"';

  /* ------------------------------------------------------------------ */
  /* Data                                                                */
  /* ------------------------------------------------------------------ */

  async function loadData() {
    const res = await fetch(DATA_URL, { cache: "no-cache" });
    if (!res.ok) throw new Error(`Could not load ${DATA_URL}: HTTP ${res.status}`);
    return buildModel(await res.json());
  }

  function buildModel(raw) {
    const videoById = new Map(raw.Videos.map((v) => [v["Video Id"], v]));
    const fileById = new Map(raw.Files.map((f) => [f["File Id"], f]));
    // ID 1 is the "N/A" placeholder with an empty link, so it resolves to null here.
    const video = (id) => {
      const v = videoById.get(id);
      return v && safeUrl(v["Video Link"]) ? v : null;
    };
    const file = (id) => {
      const f = fileById.get(id);
      return f && safeUrl(f["File Link"]) ? f : null;
    };

    const lessons = raw.Content.map((c) => ({
      id: c["Content Id"],
      course: c.Course,
      topic: String(c.Topic || "").trim(),
      title: String(c.Name || "").trim(),
      video: video(c.Video),
      extras: [c["Supplementary Video"], c["Alternative Supplementary Video"]].map(video).filter(Boolean),
      prerequisite: video(c.Prerequisite),
      resource: file(c.Resources),
      comment: String(c.Comments || "").trim(),
      reference: String(c.References || "").trim(),
    }));

    // Lesson titles by video link, so a prerequisite can be shown by its Persian title.
    const titlesByLink = new Map();
    for (const l of lessons) {
      if (!l.video) continue;
      const link = safeUrl(l.video["Video Link"]);
      if (!titlesByLink.has(link)) titlesByLink.set(link, []);
      titlesByLink.get(link).push(l);
    }
    const lessonTitleFor = (v, courseId) => {
      const matches = titlesByLink.get(safeUrl(v["Video Link"])) || [];
      const best = matches.find((l) => l.course === courseId) || matches[0];
      return best ? best.title : "";
    };

    const courses = raw.Courses.map((c, index) => {
      const own = lessons.filter((l) => l.course === c["Course Id"]);
      return {
        id: c["Course Id"],
        name: String(c["Course Name"] || "").trim(),
        index,
        lessons: own,
        sections: groupSections(own),
        topics: [...new Set(own.map((l) => l.topic).filter(Boolean))],
      };
    });

    const notes = raw.Files.filter((f) => safeUrl(f["File Link"]) && NOTE_PATTERN.test(f["File Name"]));

    const distinct = (list) => new Set(list.map((v) => safeUrl(v["Video Link"]))).size;
    const stats = {
      courses: courses.length,
      videos: distinct(lessons.filter((l) => l.video).map((l) => l.video)),
      extras: distinct(lessons.flatMap((l) => l.extras)),
      notes: notes.length,
    };

    return { courses, notes, stats, lessonTitleFor };
  }

  /** Consecutive lessons with the same Topic form one section. */
  function groupSections(lessons) {
    const sections = [];
    for (const lesson of lessons) {
      const last = sections[sections.length - 1];
      if (last && last.topic === lesson.topic) last.lessons.push(lesson);
      else sections.push({ topic: lesson.topic, lessons: [lesson] });
    }
    return sections;
  }

  /* ------------------------------------------------------------------ */
  /* Shared components                                                   */
  /* ------------------------------------------------------------------ */

  function courseCard(course) {
    const preview = (course.topics.length ? course.topics : course.lessons.map((l) => l.title)).slice(0, 6);
    const count = [`${fa(course.lessons.length)} جلسه`];
    if (course.topics.length > 1) count.push(`${fa(course.topics.length)} بخش`);
    return `
      <a class="course-card" href="course.html?id=${encodeURIComponent(course.id)}">
        <div class="course-top">
          <span class="course-num">${pad2(course.index + 1)}</span>
          <span class="course-count">${count.join(" · ")}</span>
        </div>
        <h3>${esc(fa(course.name))}</h3>
        <p class="course-preview">${esc(fa(preview.join("، ")))}</p>
        <span class="course-go">مشاهده جلسه‌ها ${icon("arrow")}</span>
      </a>`;
  }

  function noteCard(file) {
    return `
      <a class="note-card" href="${esc(safeUrl(file["File Link"]))}" ${NEW_TAB}>
        <span class="note-icon">${icon("book", 22)}</span>
        <h3>${esc(fa(file["File Name"]))}</h3>
        <span class="note-go">مشاهده و دریافت ${icon("external", 14)}</span>
      </a>`;
  }

  function renderStats(el, stats) {
    const items = [
      [stats.courses, "درس"],
      [stats.videos, "جلسه ویدیویی"],
      [stats.extras, "ویدیوی تکمیلی"],
      [stats.notes, "جزوه"],
    ];
    el.innerHTML = items
      .map(([value, label]) => `<div class="stat"><dt>${label}</dt><dd>${fa(value)}</dd></div>`)
      .join("");
  }

  function emptyNotice(title, body, action = "") {
    return `<div class="notice" role="status"><h2>${title}</h2><p>${body}</p>${action}</div>`;
  }

  function loadErrorNotice() {
    const fromDisk = location.protocol === "file:";
    const body = fromDisk
      ? "این صفحه مستقیماً از روی دیسک باز شده و مرورگر اجازه خواندن فایل داده‌ها را نمی‌دهد. سایت را با یک سرور محلی باز کنید، برای مثال: <code dir=\"ltr\">python3 -m http.server</code>"
      : "لطفاً اتصال اینترنت را بررسی کنید و صفحه را دوباره بارگذاری کنید.";
    return emptyNotice("اطلاعات بارگذاری نشد", body);
  }

  /* ------------------------------------------------------------------ */
  /* Pages                                                               */
  /* ------------------------------------------------------------------ */

  function initHome(model) {
    renderStats(document.getElementById("stats"), model.stats);
    document.getElementById("course-grid").innerHTML = model.courses.map(courseCard).join("");
    document.getElementById("note-grid").innerHTML = model.notes.map(noteCard).join("");
  }

  function initCourses(model) {
    document.getElementById("course-total").textContent = fa(model.courses.length);
    document.getElementById("course-grid").innerHTML = model.courses.map(courseCard).join("");
  }

  function initNotes(model) {
    const grid = document.getElementById("note-grid");
    grid.innerHTML = model.notes.length
      ? model.notes.map(noteCard).join("")
      : emptyNotice("هنوز جزوه‌ای اضافه نشده است", "به‌زودی جزوه‌ها در این صفحه قرار می‌گیرند.");
  }

  function initCourse(model) {
    const param = new URLSearchParams(location.search).get("id");
    const course = model.courses.find((c) => String(c.id) === param);
    const head = document.getElementById("course-head");
    const body = document.getElementById("course-body");

    if (!course) {
      document.title = `درس پیدا نشد | ${SITE_NAME}`;
      head.innerHTML = `<h1 class="page-title">درس پیدا نشد</h1>`;
      body.className = "course-layout no-toc";
      body.innerHTML = emptyNotice(
        "این درس وجود ندارد",
        "ممکن است نشانی صفحه اشتباه باشد. فهرست کامل درس‌ها را ببینید.",
        `<a class="btn btn-primary" href="courses.html">فهرست درس‌ها</a>`,
      );
      return;
    }

    document.title = `${fa(course.name)} | ${SITE_NAME}`;
    document.getElementById("crumb-current").textContent = fa(course.name);

    const extrasCount = course.lessons.reduce((n, l) => n + l.extras.length, 0);
    const pills = [`${fa(course.lessons.length)} جلسه`];
    if (course.topics.length > 1) pills.push(`${fa(course.topics.length)} بخش`);
    if (extrasCount) pills.push(`${fa(extrasCount)} ویدیوی تکمیلی`);
    head.innerHTML = `
      <h1 class="page-title">${esc(fa(course.name))}</h1>
      <div class="meta-row">${pills.map((p) => `<span class="pill">${p}</span>`).join("")}</div>`;

    const titled = course.sections.filter((s) => s.topic);
    const showToc = titled.length > 1;
    body.className = showToc ? "course-layout" : "course-layout no-toc";

    let n = 0;
    const sectionsHtml = course.sections
      .map((section, i) => {
        const items = section.lessons.map((lesson) => lessonItem(lesson, ++n, course, model)).join("");
        const heading = section.topic
          ? `<div class="lesson-section-head"><h2 id="section-${i + 1}-title">${esc(fa(section.topic))}</h2>` +
            `<span class="count">${fa(section.lessons.length)} جلسه</span></div>`
          : "";
        const label = section.topic ? `aria-labelledby="section-${i + 1}-title"` : `aria-label="جلسه‌ها"`;
        return `<section class="lesson-section" id="section-${i + 1}" ${label}>${heading}<ol class="lesson-list">${items}</ol></section>`;
      })
      .join("");

    const tocHtml = showToc
      ? `<nav class="toc" aria-label="بخش‌های درس">
           <p class="toc-title">بخش‌ها</p>
           <ol>${course.sections
             .map((s, i) => (s.topic
               ? `<li><a href="#section-${i + 1}" data-section="section-${i + 1}"><span>${esc(fa(s.topic))}</span><span class="count">${fa(s.lessons.length)}</span></a></li>`
               : ""))
             .join("")}</ol>
         </nav>`
      : "";

    body.innerHTML = `
      ${tocHtml}
      <div class="lessons">
        <div class="toolbar">
          <label class="search">
            <span class="sr-only">جستجو در جلسه‌ها</span>
            <svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
            <input id="lesson-search" type="search" placeholder="جستجو در جلسه‌ها…" autocomplete="off">
          </label>
          <span class="result-count" id="result-count" aria-live="polite"></span>
        </div>
        ${sectionsHtml}
        <div id="no-results" hidden>${emptyNotice("جلسه‌ای پیدا نشد", "عبارت دیگری را امتحان کنید.")}</div>
      </div>`;

    setupSearch(body, course);
    if (showToc) setupScrollSpy(body);
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }

  function lessonItem(lesson, n, course, model) {
    const main = lesson.video ? splitRange(lesson.video["Video Name"]) : null;

    const rows = [];
    if (lesson.extras.length) {
      rows.push(extraRow(lesson.extras.length > 1 ? "ویدیوهای تکمیلی" : "ویدیوی تکمیلی",
        lesson.extras.map((v) => videoChip(v)).join("")));
    }
    if (lesson.prerequisite) {
      rows.push(extraRow("پیش‌نیاز", videoChip(lesson.prerequisite, model.lessonTitleFor(lesson.prerequisite, course.id))));
    }
    if (lesson.resource) rows.push(extraRow("منابع", fileChip(lesson.resource)));
    if (lesson.reference) {
      const url = safeUrl(lesson.reference);
      rows.push(extraRow("مراجع", url
        ? `<a class="chip" href="${esc(url)}" ${NEW_TAB}><span class="chip-main">${icon("external", 13)}<bdi>${esc(url)}</bdi></span></a>`
        : `<span>${esc(fa(lesson.reference))}</span>`));
    }

    const play = lesson.video
      ? `<a class="btn btn-primary btn-sm btn-play" href="${esc(safeUrl(lesson.video["Video Link"]))}" ${NEW_TAB}
            aria-label="تماشای جلسه ${fa(n)}: ${esc(fa(lesson.title))}">${icon("play", 14)} تماشای جلسه</a>`
      : "";

    return `
      <li class="lesson" id="lesson-${lesson.id}">
        <span class="lesson-num" aria-hidden="true">${fa(n)}</span>
        <div class="lesson-body">
          <div class="lesson-head">
            <h3 class="lesson-title">${esc(fa(lesson.title))}</h3>
            ${lesson.comment ? commentTag(lesson.comment) : ""}
          </div>
          ${main && main.range ? `<p class="lesson-range">${icon("clock", 15)}${rangeText(main.range)}</p>` : ""}
          ${rows.length ? `<dl class="lesson-extras">${rows.join("")}</dl>` : ""}
        </div>
        ${play}
      </li>`;
  }

  const extraRow = (label, content) => `<div class="extra"><dt>${label}</dt><dd>${content}</dd></div>`;

  function videoChip(v, label = "") {
    const { name, range } = splitRange(v["Video Name"]);
    const text = label ? esc(fa(label)) : esc(prettyVideoName(name));
    return `<a class="chip" href="${esc(safeUrl(v["Video Link"]))}" ${NEW_TAB}><span class="chip-main">${icon("play", 12)}<bdi>${text}</bdi></span>` +
      (range ? `<span class="chip-range">${icon("clock", 12)}${rangeText(range, true)}</span>` : "") +
      `</a>`;
  }

  const fileChip = (f) =>
    `<a class="chip" href="${esc(safeUrl(f["File Link"]))}" ${NEW_TAB}><span class="chip-main">${icon("file", 13)}<bdi>${esc(fa(f["File Name"]))}</bdi></span></a>`;

  function commentTag(text) {
    const cls = text.startsWith("اختیاری") ? "tag tag-optional" : text.startsWith("مدرس") ? "tag tag-person" : "tag";
    return `<span class="${cls}">${esc(fa(text))}</span>`;
  }

  /* ---------- Course page behaviour ---------- */

  function setupSearch(root, course) {
    const input = root.querySelector("#lesson-search");
    const count = root.querySelector("#result-count");
    const empty = root.querySelector("#no-results");

    const byId = new Map(course.lessons.map((l) => [`lesson-${l.id}`, l]));
    const sections = [...root.querySelectorAll(".lesson-section")].map((el) => ({
      el,
      toc: root.querySelector(`.toc a[data-section="${el.id}"]`)?.parentElement,
      items: [...el.querySelectorAll(".lesson")].map((li) => {
        const l = byId.get(li.id);
        const words = [l.topic, l.title, l.comment, l.video?.["Video Name"], ...l.extras.map((v) => v["Video Name"]),
          l.resource?.["File Name"]];
        // Spaces are dropped so "مدل‌سازی", "مدل سازی" and "مدلسازی" all match each other.
        return { el: li, text: normalize(words.filter(Boolean).join(" ")).replace(/ /g, "") };
      }),
    }));

    input.addEventListener("input", () => {
      const terms = normalize(input.value).split(" ").filter(Boolean);
      let shown = 0;
      for (const section of sections) {
        let inSection = 0;
        for (const item of section.items) {
          const match = terms.every((t) => item.text.includes(t));
          item.el.hidden = !match;
          if (match) inSection += 1;
        }
        section.el.hidden = inSection === 0;
        if (section.toc) section.toc.hidden = inSection === 0;
        shown += inSection;
      }
      count.textContent = terms.length ? `${fa(shown)} جلسه` : "";
      empty.hidden = shown !== 0;
    });

    // "/" jumps to the search box, as on many documentation sites.
    document.addEventListener("keydown", (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
      if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        input.focus();
      }
    });
  }

  function setupScrollSpy(root) {
    if (!("IntersectionObserver" in window)) return;
    const links = new Map([...root.querySelectorAll(".toc a")].map((a) => [a.dataset.section, a]));
    const visible = new Set();
    const order = [...root.querySelectorAll(".lesson-section")].map((s) => s.id);

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target.id);
        else visible.delete(entry.target.id);
      }
      const current = order.find((id) => visible.has(id));
      if (!current) return;
      for (const [id, a] of links) a.classList.toggle("active", id === current);
    }, { rootMargin: "-90px 0px -55% 0px" });

    root.querySelectorAll(".lesson-section").forEach((s) => observer.observe(s));
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  const PAGES = { home: initHome, courses: initCourses, course: initCourse, notes: initNotes };
  const init = PAGES[document.body.dataset.page];

  if (init) {
    loadData()
      .then(init)
      .catch((err) => {
        console.error(err);
        // data-slot="main" gets the explanation; other placeholders are cleared.
        document.querySelectorAll("[data-slot]").forEach((el) => {
          el.innerHTML = el.dataset.slot === "main" ? loadErrorNotice() : "";
        });
      });
  }
})();
