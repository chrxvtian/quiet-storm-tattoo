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
     Terraria-style pose sprites + separate tool sprites layered
     over his hands, swapped by crossfade as sections scroll by
     ([data-pirate-pose]). The idle bob is created once and never
     restarts; a state change only ever fades the layers involved.
     ========================================================== */
  var companion = document.getElementById("pirateCompanion");
  if (companion) {
    var leanEl = document.getElementById("pirateLean");
    var bobEl = document.getElementById("pirateBob");
    var stageEl = document.getElementById("pirateStage");

    /* Entrance pop, with a little rotational settle. */
    gsap.from(companion, {
      scale: 0.5, autoAlpha: 0, y: 30, rotation: -5, transformOrigin: "50% 90%",
      duration: 0.85, delay: 0.45, ease: "back.out(1.8)"
    });

    /* Idle bob: one continuous sine loop (~2.4s period, 3px) on
       the bob layer. Nothing below ever kills or restarts it. */
    gsap.to(bobEl, { y: 3, duration: 1.2, yoyo: true, repeat: -1, ease: "sine.inOut" });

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

    /* ----- section states: pose layer + tool layer per state ----- */
    var STATES = {
      wave:    { pose: "wave",    tool: null },
      gun:     { pose: "grip",    tool: "gun" },
      phone:   { pose: "present", tool: "phone" },
      ring:    { pose: "present", tool: "ring" },
      compass: { pose: "present", tool: "compass" }
    };
    var poseLayers = {}, toolLayers = {};
    ["grip", "wave", "present"].forEach(function (name) {
      poseLayers[name] = companion.querySelector(".pose-" + name);
    });
    ["gun", "phone", "compass", "ring"].forEach(function (name) {
      toolLayers[name] = companion.querySelector(".tool-" + name);
    });

    var currentState = companion.getAttribute("data-pose") || "gun";
    /* Stage the initial state inline so the first crossfade starts
       from a known place (the stylesheet alone covers fallback). */
    Object.keys(poseLayers).forEach(function (name) {
      if (poseLayers[name]) {
        gsap.set(poseLayers[name], { autoAlpha: STATES[currentState].pose === name ? 1 : 0 });
      }
    });
    Object.keys(toolLayers).forEach(function (name) {
      if (toolLayers[name]) {
        gsap.set(toolLayers[name], { autoAlpha: STATES[currentState].tool === name ? 1 : 0 });
      }
    });

    /* Gun buzz: a stepped 1px jitter on the gun layer only, like a
       two-frame sprite animation. Runs only while the gun state is
       active; startBuzz re-checks the state so a delayed start can
       never fire under the wrong pose. */
    var buzzTimer = null, buzzStep = 0;
    var buzzFrames = [[0, 0], [1, 0], [1, 1], [0, 1]];
    var startBuzz = function () {
      var gunEl = toolLayers.gun;
      if (!gunEl || buzzTimer || currentState !== "gun") return;
      buzzStep = 0;
      buzzTimer = setInterval(function () {
        var f = buzzFrames[buzzStep % buzzFrames.length];
        buzzStep++;
        gunEl.style.transform = "translate(" + f[0] + "px," + f[1] + "px)";
      }, 90);
    };
    var stopBuzz = function () {
      if (buzzTimer) { clearInterval(buzzTimer); buzzTimer = null; }
      if (toolLayers.gun) toolLayers.gun.style.transform = "";
    };

    /* Wave sway: a gentle whole-sprite rock on the stage layer,
       only in the wave state. */
    var waveTween = null;
    var startWave = function () {
      if (waveTween || !stageEl) return;
      gsap.set(stageEl, { transformOrigin: "50% 92%" });
      waveTween = gsap.to(stageEl, {
        rotation: 2, duration: 1.15, yoyo: true, repeat: -1, ease: "sine.inOut"
      });
    };
    var stopWave = function () {
      if (waveTween) { waveTween.kill(); waveTween = null; }
      if (stageEl) gsap.to(stageEl, { rotation: 0, duration: 0.4, ease: "sine.out", overwrite: "auto" });
    };

    var fadeIn = function (el) {
      if (el) gsap.to(el, { autoAlpha: 1, duration: 0.3, ease: "power1.out", overwrite: "auto" });
    };
    var fadeOut = function (el) {
      if (el) gsap.to(el, { autoAlpha: 0, duration: 0.3, ease: "power1.in", overwrite: "auto" });
    };

    var setPose = function (stateName) {
      var next = STATES[stateName];
      if (!next || stateName === currentState) return;
      var prev = STATES[currentState];
      currentState = stateName;
      companion.setAttribute("data-pose", stateName);

      if (prev.pose !== next.pose) {
        fadeOut(poseLayers[prev.pose]);
        fadeIn(poseLayers[next.pose]);
      }
      if (prev.tool !== next.tool) {
        if (prev.tool === "gun") stopBuzz();
        fadeOut(toolLayers[prev.tool]);
        fadeIn(toolLayers[next.tool]);
        if (next.tool === "gun") gsap.delayedCall(0.3, startBuzz);
      }
      if (stateName === "wave") startWave(); else stopWave();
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
