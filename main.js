/* ============================================================
   Quiet Storm — main.js (shared by index + artist pages)
   Defensive by design: every initial hidden state is set from
   JS (via GSAP) only. If the CDN fails, the page is fully
   visible and the pirate companion sits static in its corner.
   ============================================================ */
(function () {
  "use strict";

  var prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasGsap = typeof window.gsap !== "undefined";
  var hasST = hasGsap && typeof window.ScrollTrigger !== "undefined";
  if (hasST) gsap.registerPlugin(ScrollTrigger);
  var finePointer = window.matchMedia("(pointer: fine)").matches;

  /* ---------- footer year ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- header state on scroll ---------- */
  var header = document.getElementById("siteHeader");
  var onScrollHeader = function () {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 24);
  };
  window.addEventListener("scroll", onScrollHeader, { passive: true });
  onScrollHeader();

  /* ---------- theme toggle (theme itself is set pre-paint by the
     inline head script from localStorage 'qs-theme' / OS setting) ---------- */
  var themeToggle = document.getElementById("themeToggle");
  /* the hero lockup exists in one <img>; its art follows the theme so
     only the active theme's file is ever downloaded */
  var syncHeroLockup = function () {
    var h = document.getElementById("heroLockup");
    if (!h) return;
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    var want = dark ? "assets/logo-lockup-white.png" : "assets/logo-lockup-ink.png";
    if (h.getAttribute("src") !== want) h.src = want;
  };
  var syncThemeToggle = function () {
    if (!themeToggle) return;
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    themeToggle.setAttribute("aria-pressed", dark ? "true" : "false");
    themeToggle.textContent = dark ? "Light" : "Dark";
  };
  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      if (dark) {
        document.documentElement.removeAttribute("data-theme");
        try { localStorage.setItem("qs-theme", "light"); } catch (e) {}
      } else {
        document.documentElement.setAttribute("data-theme", "dark");
        try { localStorage.setItem("qs-theme", "dark"); } catch (e) {}
      }
      syncThemeToggle();
      syncHeroLockup();
    });
    syncThemeToggle();
  }

  /* ---------- sticky Book pill (index only; absent elsewhere) ---------- */
  var pill = document.getElementById("bookPill");
  var hero = document.querySelector(".hero");
  var bookSection = document.getElementById("book");
  if (pill && "IntersectionObserver" in window) {
    var heroGone = false, atBook = false;
    var updatePill = function () {
      var show = heroGone && !atBook;
      pill.classList.toggle("is-visible", show);
      pill.setAttribute("aria-hidden", show ? "false" : "true");
      pill.tabIndex = show ? 0 : -1;
    };
    if (hero) {
      new IntersectionObserver(function (entries) {
        heroGone = !entries[0].isIntersecting;
        updatePill();
      }, { threshold: 0.12 }).observe(hero);
    }
    if (bookSection) {
      new IntersectionObserver(function (entries) {
        atBook = entries[0].isIntersecting;
        updatePill();
      }, { threshold: 0.08 }).observe(bookSection);
    }
  } else if (pill) {
    pill.classList.add("is-visible");
    pill.setAttribute("aria-hidden", "false");
    pill.tabIndex = 0;
  }

  /* ---------- magnetic Book buttons (desktop, fine pointer) ---------- */
  if (finePointer && !prefersReduced) {
    document.querySelectorAll(".magnetic").forEach(function (el) {
      el.addEventListener("mousemove", function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) / r.width;
        var y = (e.clientY - r.top - r.height / 2) / r.height;
        el.style.transform = "translate(" + (x * 7).toFixed(1) + "px," + (y * 5).toFixed(1) + "px)";
      });
      el.addEventListener("mouseleave", function () {
        el.style.transform = "";
      });
    });
  }

  /* ---------- everything below needs GSAP + motion OK ---------- */
  if (!hasGsap || prefersReduced) return;

  /* ==========================================================
     PIRATE COMPANION — one sprite character, fixed bottom-right.
     Real frame-by-frame sprite animation: each state owns a set
     of 4 frames (grip / wave / present) played stepped (~6 fps)
     by ONE global ticker that never restarts; a state change
     only crossfades the whole stack and swaps which frame set
     and tool the ticker shows. Tool sprites stay glued to his
     hand through the loop via per-frame offsets measured from
     the frame art. The gun keeps its extra 1px stepped buzz
     while the gun state is active.
     ========================================================== */
  var companion = document.getElementById("pirateCompanion");
  if (companion) {
    var leanEl = document.getElementById("pirateLean");
    var stageEl = document.getElementById("pirateStage");
    var stackEl = document.getElementById("pirateStack");

    /* Entrance pop, with a little rotational settle. */
    gsap.from(companion, {
      scale: 0.5, autoAlpha: 0, y: 30, rotation: -5, transformOrigin: "50% 90%",
      duration: 0.85, delay: 0.45, ease: "back.out(1.8)"
    });

    /* Scroll-velocity lean: rotation on the lean layer lerps
       toward the scroll signal (clamped to ±3deg) and settles
       back to level once scrolling stops. */
    var leanTo = gsap.quickTo(leanEl, "rotation", { duration: 0.85, ease: "power3.out" });
    var lastY = window.scrollY, leanTimer = null;
    window.addEventListener("scroll", function () {
      var y = window.scrollY;
      var v = y - lastY;
      lastY = y;
      leanTo(Math.max(-3, Math.min(3, v * 0.08)));
      if (leanTimer) clearTimeout(leanTimer);
      leanTimer = setTimeout(function () { leanTo(0); }, 140);
    }, { passive: true });

    /* ----- states: frame set + tool per state ----- */
    var STATES = {
      wave:    { set: "wave",    tool: null },
      gun:     { set: "grip",    tool: "gun" },
      phone:   { set: "present", tool: "phone" },
      ring:    { set: "present", tool: "ring" },
      compass: { set: "present", tool: "compass" }
    };
    /* Per-frame hand offsets, measured on the frame art (skin-
       cluster centroids of the raised fist / the open palm,
       relative to frame 0) in native 150px-tall frame pixels;
       renderTool scales them to the live stage height. */
    var OFFSETS = {
      grip:    [[0, 0], [1, -1], [1, 0], [2, -1]],
      present: [[0, 0], [1, -4], [0, 0], [0, 2]],
      wave:    [[0, 0], [0, 0], [0, 0], [0, 0]]
    };

    var frameSets = { grip: [], wave: [], present: [] };
    companion.querySelectorAll(".pirate-frame").forEach(function (img) {
      var set = img.getAttribute("data-set");
      var idx = parseInt(img.getAttribute("data-frame"), 10);
      if (frameSets[set]) frameSets[set][idx] = img;
    });
    var toolLayers = {};
    ["gun", "phone", "compass", "ring"].forEach(function (name) {
      toolLayers[name] = companion.querySelector(".tool-" + name);
    });

    var currentState = companion.getAttribute("data-pose") || "gun";
    if (!STATES[currentState]) currentState = "gun";
    var frameIdx = 0;

    var showEl = function (el, show) {
      if (!el) return;
      el.style.opacity = show ? "1" : "0";
      el.style.visibility = show ? "visible" : "hidden";
    };

    /* Gun buzz offset, composed with the per-frame hand offset. */
    var buzzOffset = [0, 0];

    var renderTool = function () {
      var st = STATES[currentState];
      if (!st || !st.tool) return;
      var el = toolLayers[st.tool];
      if (!el) return;
      var scale = stageEl ? stageEl.clientHeight / 150 : 1;
      var off = OFFSETS[st.set][frameIdx] || [0, 0];
      var bx = st.tool === "gun" ? buzzOffset[0] : 0;
      var by = st.tool === "gun" ? buzzOffset[1] : 0;
      el.style.transform =
        "translate(" + (off[0] * scale + bx) + "px," + (off[1] * scale + by) + "px)";
    };

    var applyFrame = function () {
      var st = STATES[currentState];
      Object.keys(frameSets).forEach(function (setName) {
        frameSets[setName].forEach(function (img, i) {
          showEl(img, setName === st.set && i === frameIdx);
        });
      });
      Object.keys(toolLayers).forEach(function (name) {
        showEl(toolLayers[name], name === st.tool);
      });
      renderTool();
    };

    /* One global frame ticker: stepped sprite playback at
       ~6 fps (a frame every 160ms, no interpolation). It runs
       for the life of the page; state changes never clear or
       restart it — they only change what applyFrame shows. */
    applyFrame();
    setInterval(function () {
      frameIdx = (frameIdx + 1) % 4;
      applyFrame();
    }, 160);

    /* Gun buzz: a stepped 1px jitter on the gun layer only, like
       a two-frame sprite animation, composed on top of the
       frame offset. Runs only while the gun state is active;
       startBuzz re-checks the state so a delayed start can
       never fire under the wrong pose. */
    var buzzTimer = null, buzzStep = 0;
    var buzzFrames = [[0, 0], [1, 0], [1, 1], [0, 1]];
    var startBuzz = function () {
      if (buzzTimer || currentState !== "gun") return;
      buzzStep = 0;
      buzzTimer = setInterval(function () {
        buzzOffset = buzzFrames[buzzStep % buzzFrames.length];
        buzzStep++;
        renderTool();
      }, 90);
    };
    var stopBuzz = function () {
      if (buzzTimer) { clearInterval(buzzTimer); buzzTimer = null; }
      buzzOffset = [0, 0];
    };

    /* State change: crossfade the whole stack (~0.25s total);
       the frame swap happens at the dark midpoint while the
       ticker keeps running underneath. */
    var stackTl = null;
    var setPose = function (stateName) {
      var next = STATES[stateName];
      if (!next || stateName === currentState) return;
      if (STATES[currentState].tool === "gun") stopBuzz();
      if (stackTl) stackTl.kill();
      stackTl = gsap.timeline()
        .to(stackEl, {
          autoAlpha: 0, duration: 0.12, ease: "power1.in",
          onComplete: function () {
            currentState = stateName;
            companion.setAttribute("data-pose", stateName);
            applyFrame();
          }
        })
        .to(stackEl, { autoAlpha: 1, duration: 0.13, ease: "power1.out" })
        .call(function () {
          if (STATES[currentState].tool === "gun") startBuzz();
        });
    };

    if (currentState === "gun") startBuzz();

    if (hasST) {
      document.querySelectorAll("[data-pirate-pose]").forEach(function (el) {
        ScrollTrigger.create({
          trigger: el,
          start: "top 55%",
          end: "bottom 55%",
          onToggle: function (self) {
            if (self.isActive) setPose(el.getAttribute("data-pirate-pose"));
          }
        });
      });
    }
  }

  /* ---------- hero entrance (index only) ---------- */
  if (hero) {
    var heroTl = gsap.timeline({ defaults: { ease: "power3.out" } });
    heroTl
      .from(".hero-mark", { autoAlpha: 0, scale: 0.82, rotate: -6, duration: 0.9 })
      .from(".hero-title .line > span", { yPercent: 110, duration: 1.0, stagger: 0.12 }, "-=0.55")
      .from(".hero-sub", { autoAlpha: 0, y: 22, duration: 0.7 }, "-=0.6")
      .from(".hero-ctas", { autoAlpha: 0, y: 18, duration: 0.6 }, "-=0.45")
      .from(".hero-facts > div", { autoAlpha: 0, y: 14, duration: 0.55, stagger: 0.09 }, "-=0.4")
      .from(".hero-logo img", { scale: 1.07, duration: 1.6, ease: "power2.out" }, 0)
      .from(".hero-photo figcaption", { autoAlpha: 0, y: 12, duration: 0.6 }, "-=1.0");
  }

  if (!hasST) return;

  /* Section headlines slide in. */
  gsap.utils.toArray(".section-head").forEach(function (head) {
    gsap.from(head, {
      autoAlpha: 0, x: -36, duration: 0.9, ease: "power3.out",
      scrollTrigger: { trigger: head, start: "top 84%" }
    });
  });

  /* Gallery: images un-clip with stagger per row-ish batch. */
  gsap.utils.toArray(".piece").forEach(function (piece, i) {
    gsap.from(piece, {
      autoAlpha: 0, y: 56,
      clipPath: "inset(0 0 100% 0)",
      duration: 0.95, ease: "power3.out",
      delay: (i % 3) * 0.1,
      scrollTrigger: { trigger: piece, start: "top 88%" }
    });
  });

  /* Everything else marked .reveal fades up. */
  gsap.utils.toArray(".reveal").forEach(function (el) {
    if (el.classList.contains("piece") || el.classList.contains("section-head")) return;
    gsap.from(el, {
      autoAlpha: 0, y: 34, duration: 0.85, ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 88%" }
    });
  });

  /* Piercings photo: gentle parallax settle. */
  var pierImg = document.querySelector(".piercings-media img");
  if (pierImg) {
    gsap.fromTo(pierImg,
      { scale: 1.08 },
      {
        scale: 1, ease: "none",
        scrollTrigger: { trigger: ".piercings-media", start: "top bottom", end: "bottom top", scrub: true }
      });
  }
})();
