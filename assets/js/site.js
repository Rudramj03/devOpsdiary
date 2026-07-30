/* ==========================================================================
   DevOps Diary — shared site behaviour
   theme, nav, scroll reveal, hero pipeline board, progress, inline quizzes
   ========================================================================== */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var STORE_KEY = "devopsdiary.progress.v1";
  var THEME_KEY = "devopsdiary.theme";

  /* ---------------------------------------------------------------- storage */

  function readProgress() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY)) || {};
    } catch (e) {
      return {};
    }
  }

  function writeProgress(data) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(data));
    } catch (e) {
      /* storage blocked — progress just won't persist */
    }
  }

  /* ------------------------------------------------------------------ theme */

  function applyTheme(mode) {
    document.documentElement.setAttribute("data-theme", mode);
    var btn = document.querySelector("[data-theme-toggle]");
    if (btn) {
      btn.textContent = mode === "dark" ? "☀" : "☾";
      btn.setAttribute("aria-label", mode === "dark" ? "Switch to light theme" : "Switch to dark theme");
    }
    /* Colour the phone's browser chrome to match --paper. The theme here is a
       manual choice, so a media-query <meta> pair cannot cover it. */
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", mode === "dark" ? "#0e1218" : "#e7eaee");
  }

  function initTheme() {
    var saved = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
    } catch (e) {}
    var prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(saved || (prefersDark ? "dark" : "light"));

    var btn = document.querySelector("[data-theme-toggle]");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (e) {}
    });
  }

  /* -------------------------------------------------------------- mobile nav */

  function initNav() {
    var toggle = document.querySelector("[data-nav-toggle]");
    var nav = document.getElementById("primary-nav");
    if (!toggle || !nav) return;
    toggle.addEventListener("click", function () {
      var open = nav.getAttribute("data-open") === "true";
      nav.setAttribute("data-open", String(!open));
      toggle.setAttribute("aria-expanded", String(!open));
      toggle.textContent = open ? "≡" : "✕";
    });
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        nav.setAttribute("data-open", "false");
        toggle.setAttribute("aria-expanded", "false");
        toggle.textContent = "≡";
      }
    });
  }

  /* ----------------------------------------------------------- scroll reveal */

  function initReveal() {
    var items = document.querySelectorAll(".reveal");
    if (!items.length) return;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      items.forEach(function (el) {
        el.classList.add("is-in");
      });
      return;
    }
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    items.forEach(function (el, i) {
      el.style.transitionDelay = Math.min(i % 4, 3) * 70 + "ms";
      io.observe(el);
    });
  }

  /* ------------------------------------------------- hero pipeline board */

  var BOARD_LOGS = {
    plan: ["queued run #248 on <b>main</b>", "loading 12 chapters from syllabus.yaml"],
    shell: ["<b>$ ssh deploy@web-01</b>", "kernel 6.8.0 · uptime 41d · load 0.14"],
    net: ["dig api.internal +short → <b>10.0.3.14</b>", "tls handshake ok · 34ms"],
    git: ["<b>git push origin feat/cache</b>", "3 files changed, 118 insertions(+)"],
    build: ["restoring cache node_modules (94% hit)", "<b>build succeeded</b> in 46s"],
    test: ["unit 312 passed · integration 28 passed", "coverage 84.2% (+1.1%)"],
    image: ["<b>docker build -t api:a91f3c .</b>", "pushed 6 layers · 91MB compressed"],
    scan: ["trivy: 0 critical · 2 medium", "no secrets found in diff"],
    infra: ["<b>terraform plan</b> → 2 to add, 1 to change", "state locked · workspace prod"],
    deploy: ["rolling update 1/3 → 3/3 pods ready", "<b>canary at 100%</b> · error rate 0.02%"],
    watch: ["p95 latency 180ms · slo burn 0.3x", "alert rules loaded · on-call paged: none"],
    review: ["postmortem drafted · 3 action items", "<b>run complete</b> — your turn"]
  };

  function initBoard() {
    var board = document.querySelector("[data-board]");
    if (!board) return;
    var stages = Array.prototype.slice.call(board.querySelectorAll(".stages li"));
    var log = board.querySelector(".board__log");
    if (!stages.length || !log) return;

    if (reduceMotion) {
      stages.forEach(function (li) {
        li.setAttribute("data-state", "done");
        setIcon(li, "✓");
      });
      pushLog(log, "pipeline complete · 12/12 stages green", "ok");
      return;
    }

    var i = 0;
    stages.forEach(function (li) {
      li.setAttribute("data-state", "idle");
      setIcon(li, "·");
    });

    function step() {
      if (i >= stages.length) {
        setTimeout(function () {
          i = 0;
          stages.forEach(function (li) {
            li.setAttribute("data-state", "idle");
            setIcon(li, "·");
            var t = li.querySelector(".st-time");
            if (t) t.textContent = "";
          });
          log.innerHTML = "";
          step();
        }, 4200);
        return;
      }
      var li = stages[i];
      var key = li.getAttribute("data-key");
      li.setAttribute("data-state", "run");
      setIcon(li, "◐");
      var lines = BOARD_LOGS[key] || [];
      pushLog(log, lines[0] || "working…");

      setTimeout(function () {
        if (lines[1]) pushLog(log, lines[1], i === stages.length - 1 ? "ok" : "");
        li.setAttribute("data-state", "done");
        setIcon(li, "✓");
        var t = li.querySelector(".st-time");
        if (t) t.textContent = (0.3 + Math.random() * 2.4).toFixed(1) + "s";
        i += 1;
        setTimeout(step, 320);
      }, 620);
    }

    setTimeout(step, 500);
  }

  function setIcon(li, glyph) {
    var el = li.querySelector(".st-icon");
    if (el) el.textContent = glyph;
  }

  function pushLog(log, html, kind) {
    var line = document.createElement("span");
    if (kind) line.className = kind;
    line.innerHTML = html;
    log.appendChild(line);
    while (log.childNodes.length > 5) log.removeChild(log.firstChild);
  }

  /* ------------------------------------------------- chapter progress state */

  function initProgress() {
    var progress = readProgress();
    var total = 0;

    /* landing page: flag finished chapters on their log entries */
    document.querySelectorAll("[data-chapter-flag]").forEach(function (el) {
      total += 1;
      var id = el.getAttribute("data-chapter-flag");
      if (progress[id]) {
        el.innerHTML = '<span class="done-flag">✓ finished</span>';
      }
    });

    var meter = document.querySelector("[data-meter]");
    if (meter && total) {
      var done = Object.keys(progress).filter(function (k) {
        return progress[k];
      }).length;
      var pct = Math.round((done / total) * 100);
      var fill = meter.querySelector(".meter__fill");
      var label = meter.querySelector("[data-meter-label]");
      if (fill) fill.style.width = pct + "%";
      if (label) {
        label.textContent =
          done === 0
            ? "nothing finished yet — chapter 01 takes about 25 minutes"
            : done + " of " + total + " chapters finished (" + pct + "%)";
      }
      var reset = meter.querySelector("[data-meter-reset]");
      if (reset) {
        reset.hidden = done === 0;
        reset.addEventListener("click", function () {
          writeProgress({});
          window.location.reload();
        });
      }
    }

    /* chapter page: mark-complete button */
    var btn = document.querySelector("[data-complete]");
    if (btn) {
      var id = btn.getAttribute("data-complete");
      var status = document.querySelector("[data-complete-status]");
      var paint = function () {
        var done = !!readProgress()[id];
        btn.textContent = done ? "✓ Marked as finished" : "Mark this chapter finished";
        btn.classList.toggle("btn--primary", !done);
        if (status) {
          status.textContent = done
            ? "saved in this browser · click again to undo"
            : "saved in this browser only — no account needed";
        }
      };
      paint();
      btn.addEventListener("click", function () {
        var data = readProgress();
        if (data[id]) {
          delete data[id];
        } else {
          data[id] = true;
        }
        writeProgress(data);
        paint();
      });
    }
  }

  /* ------------------------------------------------------ table of contents */

  function initToc() {
    var toc = document.querySelector(".toc");
    if (!toc) return;
    var links = Array.prototype.slice.call(toc.querySelectorAll("a[href^='#']"));
    var targets = links
      .map(function (a) {
        return document.getElementById(a.getAttribute("href").slice(1));
      })
      .filter(Boolean);
    if (!targets.length || !("IntersectionObserver" in window)) return;

    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          links.forEach(function (a) {
            a.classList.toggle("is-active", a.getAttribute("href") === "#" + entry.target.id);
          });
        });
      },
      { rootMargin: "-80px 0px -70% 0px" }
    );
    targets.forEach(function (t) {
      io.observe(t);
    });
  }

  /* -------------------------------------------------------- inline quizzes */

  function initQuizzes() {
    var quizzes = document.querySelectorAll("[data-quiz]");
    if (!quizzes.length) return;
    var keys = ["A", "B", "C", "D", "E"];
    var right = 0;
    var answered = 0;
    var tally = document.querySelector("[data-quiz-tally]");

    function paintTally() {
      if (!tally) return;
      tally.textContent = answered
        ? right + " right out of " + answered + " answered"
        : "answer the checks below — the reasoning shows after each pick";
    }
    paintTally();

    quizzes.forEach(function (quiz) {
      var opts = Array.prototype.slice.call(quiz.querySelectorAll(".opt"));
      var why = quiz.querySelector(".quiz__why");
      opts.forEach(function (opt, i) {
        var k = document.createElement("span");
        k.className = "opt__key";
        k.textContent = keys[i] || "•";
        opt.insertBefore(k, opt.firstChild);

        opt.addEventListener("click", function () {
          if (quiz.getAttribute("data-done") === "true") return;
          quiz.setAttribute("data-done", "true");
          var correct = opt.hasAttribute("data-correct");
          answered += 1;
          if (correct) right += 1;
          paintTally();
          opts.forEach(function (o) {
            o.disabled = true;
            if (o.hasAttribute("data-correct")) o.setAttribute("data-verdict", "right");
          });
          if (!correct) opt.setAttribute("data-verdict", "wrong");
          if (why) why.hidden = false;
        });
      });
    });
  }

  /* ---------------------------------------------------------------- current */

  function markCurrentNav() {
    var here = location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll("#primary-nav a").forEach(function (a) {
      var target = a.getAttribute("href").split("/").pop().split("#")[0];
      if (target && target === here) a.setAttribute("aria-current", "page");
    });
  }

  /* ------------------------------------------------------------------- boot */

  function boot() {
    initTheme();
    initNav();
    markCurrentNav();
    initReveal();
    initBoard();
    initProgress();
    initToc();
    initQuizzes();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
