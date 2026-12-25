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
     PIRATE COMPANION — one character, fixed bottom-right.
     Layered SVG (back coat / mid body / front head+arm) with
     idle bob + blink, scroll-velocity lean & squash, pointer
     tilt, and section poses driven by [data-pirate-pose].
     ========================================================== */
  var companion = document.getElementById("pirateCompanion");
  if (companion) {
    var tiltEl = document.getElementById("pirateTilt");
    var leanEl = document.getElementById("pirateLean");
    var bobEl = document.getElementById("pirateBob");
    var eyes = companion.querySelector(".p-eyes");
    var pupils = companion.querySelector(".p-pupils");
    var head = companion.querySelector(".p-head");
    var feather = companion.querySelector(".p-feather");
    var featherIn = companion.querySelector(".p-feather-in");
    var midLayer = companion.querySelector(".pc-mid");
    var shadow = companion.querySelector(".p-shadow");
    var leftArm = companion.querySelector(".p-arm-left");
    var armGun = companion.querySelector(".p-arm-gun");
    var needle = companion.querySelector(".p-needle");
    var gun = companion.querySelector(".p-gun");
    var phone = companion.querySelector(".prop-phone");
    var LEFT_O = "52 158", EYES_O = "120 84", HEAD_O = "120 112",
        FEATHER_O = "86 40", ARM_O = "188 158";

    /* The feather pivots at its base (where it tucks into the
       bandana) so the lag rotation below swings the tip. */
    if (feather) gsap.set(feather, { svgOrigin: FEATHER_O });
    gsap.set(bobEl, { transformOrigin: "50% 100%" });

    /* Entrance pop, with a little rotational settle. */
    gsap.from(companion, {
      scale: 0.5, autoAlpha: 0, y: 30, rotation: -5, transformOrigin: "50% 90%",
      duration: 0.85, delay: 0.45, ease: "back.out(1.8)"
    });

    /* Idle bob, with the layers drifting at different rates (depth). */
    gsap.to(bobEl, { y: 4, duration: 1.7, yoyo: true, repeat: -1, ease: "sine.inOut" });
    gsap.to(companion.querySelector(".pc-back"),
      { y: 1.5, duration: 1.7, yoyo: true, repeat: -1, ease: "sine.inOut" });
    gsap.to(companion.querySelector(".pc-front"),
      { y: 5.5, duration: 1.7, yoyo: true, repeat: -1, ease: "sine.inOut" });

    /* Breathing: the chest layer swells a touch, slow and subtle. */
    if (midLayer) {
      gsap.to(midLayer, {
        scaleY: 1.018, svgOrigin: "120 252",
        duration: 2.1, yoyo: true, repeat: -1, ease: "sine.inOut"
      });
    }

    /* Ground shadow breathes with the bob: widest/darkest as he
       settles down onto the page, lighter as he floats up. */
    if (shadow) {
      gsap.to(shadow, {
        scaleX: 1.06, opacity: 0.21, svgOrigin: "120 253",
        duration: 1.7, yoyo: true, repeat: -1, ease: "sine.inOut"
      });
    }

    /* Head sway: a slow, slight tilt that keeps him alive. */
    if (head) {
      gsap.to(head, {
        rotation: 1.6, svgOrigin: HEAD_O,
        duration: 2.7, yoyo: true, repeat: -1, ease: "sine.inOut"
      });
    }

    /* Feather secondary motion: its own sway, out of phase with
       the bob and head, so it always trails a beat behind. */
    if (featherIn) {
      gsap.to(featherIn, {
        rotation: 4, svgOrigin: FEATHER_O,
        duration: 2.3, yoyo: true, repeat: -1, ease: "sine.inOut"
      });
    }
    var featherTo = feather
      ? gsap.quickTo(feather, "rotation", { duration: 1.15, ease: "power3.out" })
      : null;

    /* Blink: quick squash, randomized cadence, with the odd
       double-blink for character. */
    if (eyes) {
      var scheduleBlink = function () { gsap.delayedCall(2.4 + Math.random() * 2.6, blink); };
      var blinkOnce = function (done) {
        gsap.timeline({ onComplete: done })
          .to(eyes, { scaleY: 0.08, duration: 0.055, svgOrigin: EYES_O })
          .to(eyes, { scaleY: 1, duration: 0.1, svgOrigin: EYES_O, ease: "power2.out" });
      };
      var blink = function () {
        blinkOnce(function () {
          if (Math.random() < 0.22) {
            gsap.delayedCall(0.16, function () { blinkOnce(scheduleBlink); });
          } else {
            scheduleBlink();
          }
        });
      };
      gsap.delayedCall(1.2 + Math.random() * 1.2, blink);
    }

    /* Look-around: now and then his pupils drift off to the side,
       hold a beat, and come back. */
    if (pupils) {
      var lookAround = function () {
        var dx = (Math.random() * 5 - 2.5).toFixed(1);
        var dy = (Math.random() * 2.4 - 0.8).toFixed(1);
        gsap.timeline({
            onComplete: function () { gsap.delayedCall(2.8 + Math.random() * 3.4, lookAround); }
          })
          .to(pupils, { x: dx, y: dy, duration: 0.28, ease: "power2.out" })
          .to(pupils, { x: 0, y: 0, duration: 0.34, ease: "power2.inOut" },
            "+=" + (0.35 + Math.random() * 0.7).toFixed(2));
      };
      gsap.delayedCall(2.2 + Math.random(), lookAround);
    }

    /* Scroll-velocity lean + squash (z-rotation lives on the lean
       layer). Longer quickTo durations = smoother, lerped feel;
       the feather lags further behind the same signal. */
    var leanTo = gsap.quickTo(leanEl, "rotation", { duration: 0.85, ease: "power3.out" });
    var squashTo = gsap.quickTo(leanEl, "scaleY", { duration: 0.85, ease: "power3.out" });
    var lastY = window.scrollY, leanTimer = null;
    window.addEventListener("scroll", function () {
      var y = window.scrollY;
      var v = y - lastY;
      lastY = y;
      var lean = Math.max(-5, Math.min(5, v * 0.13));
      leanTo(lean);
      squashTo(1 - Math.min(Math.abs(lean) * 0.008, 0.04));
      if (featherTo) featherTo(lean * 1.7);
      if (leanTimer) clearTimeout(leanTimer);
      leanTimer = setTimeout(function () {
        leanTo(0); squashTo(1);
        if (featherTo) featherTo(0);
      }, 140);
    }, { passive: true });

    /* 3D-feel tilt: a slight resting turn, easing toward the
       pointer when it comes near (desktop, fine pointer). */
    gsap.set(tiltEl, { rotationY: -6, rotationX: 0 });
    if (finePointer) {
      var rxTo = gsap.quickTo(tiltEl, "rotationX", { duration: 1.05, ease: "power3.out" });
      var ryTo = gsap.quickTo(tiltEl, "rotationY", { duration: 1.05, ease: "power3.out" });
      window.addEventListener("mousemove", function (e) {
        var r = companion.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2);
        var dy = e.clientY - (r.top + r.height / 2);
        if (Math.sqrt(dx * dx + dy * dy) < 320) {
          ryTo(Math.max(-11, Math.min(11, dx * 0.05)));
          rxTo(Math.max(-9, Math.min(9, -dy * 0.05)));
          if (featherTo) featherTo(Math.max(-6, Math.min(6, dx * 0.022)));
        } else {
          ryTo(-6);
          rxTo(0);
          if (featherTo) featherTo(0);
        }
      }, { passive: true });
    }

    /* ----- section poses ----- */
    var waveTl = null;
    var startWave = function () {
      if (!leftArm || waveTl) return;
      waveTl = gsap.timeline({ repeat: -1 });
      waveTl
        .to(leftArm, { rotation: -118, duration: 0.34, svgOrigin: LEFT_O, ease: "back.out(2.2)", overwrite: "auto" })
        .to(leftArm, { rotation: -88, duration: 0.3, svgOrigin: LEFT_O, ease: "sine.inOut" })
        .to(leftArm, { rotation: -118, duration: 0.3, svgOrigin: LEFT_O, ease: "sine.inOut" })
        .to(leftArm, { rotation: -88, duration: 0.3, svgOrigin: LEFT_O, ease: "sine.inOut" });
    };
    var stopWave = function () {
      if (waveTl) { waveTl.kill(); waveTl = null; }
      if (leftArm) gsap.to(leftArm, { rotation: 0, duration: 0.55, svgOrigin: LEFT_O, ease: "back.out(1.7)" });
    };

    /* Prop crossfades: the outgoing group fades/shrinks while the
       incoming one fades/grows in over it — no display toggles, no
       from-scratch restarts, and nothing here ever touches the
       idle loops (bob, breathing, blink, shadow, lean). A pose
       change only ever animates the two prop groups involved, and
       every tween starts from the group's current state, so fast
       scrolling retargets mid-fade instead of snapping. */
    var PROP_ORIGIN = { gun: "207 48", ring: "207 43", phone: "207 38", compass: "207 40" };
    var propGroups = {};
    ["gun", "ring", "phone", "compass"].forEach(function (name) {
      var g = companion.querySelector(".prop-" + name);
      if (g) {
        propGroups[name] = g;
        gsap.set(g, { svgOrigin: PROP_ORIGIN[name] });
      }
    });

    var currentPose = companion.getAttribute("data-prop") || "gun";
    /* Stage the initial prop inline so the first crossfade starts
       from a known state (the stylesheet alone covers fallback). */
    Object.keys(propGroups).forEach(function (name) {
      if (name === currentPose) {
        gsap.set(propGroups[name], { autoAlpha: 1, scale: 1, rotation: 0, y: 0 });
      } else {
        gsap.set(propGroups[name], { autoAlpha: 0, scale: 0.55, rotation: -10, y: 0 });
      }
    });

    var fadePropOut = function (name) {
      var g = propGroups[name];
      if (!g) return;
      gsap.to(g, {
        autoAlpha: 0, scale: 0.55, rotation: -10,
        duration: 0.32, ease: "power2.in", overwrite: "auto"
      });
    };
    var fadePropIn = function (name) {
      var g = propGroups[name];
      if (!g) return;
      gsap.to(g, {
        autoAlpha: 1, scale: 1, rotation: 0, y: 0,
        duration: 0.42, ease: "back.out(1.7)", overwrite: "auto"
      });
    };

    /* One-shot prop effects (needle spin, phone wiggle, gun buzz)
       are tracked and killed on the next pose change, so a delayed
       effect can never fire under the wrong prop — the buzz in
       particular also shakes the shared prop arm. */
    var poseFx = [];
    var killPoseFx = function () {
      poseFx.forEach(function (fx) { if (fx) fx.kill(); });
      poseFx = [];
      if (armGun) gsap.set(armGun, { y: 0 });
    };

    var setPose = function (pose) {
      if (!pose || pose === currentPose) return;
      var prevPose = currentPose;
      currentPose = pose;
      killPoseFx();
      /* Whatever he was holding fades out first (when waving, his
         hand was already empty, so there is nothing to fade). */
      if (prevPose !== "wave") fadePropOut(prevPose);
      if (pose === "wave") {
        companion.setAttribute("data-prop", "none");
        startWave();
        return;
      }
      stopWave();
      companion.setAttribute("data-prop", pose);
      fadePropIn(pose);
      /* A small dip of the prop arm, picked up from wherever the
         arm is right now — a nudge, never a restart. */
      if (armGun) {
        gsap.to(armGun, {
          rotation: -3, duration: 0.16, yoyo: true, repeat: 1,
          svgOrigin: ARM_O, ease: "sine.inOut", overwrite: "auto"
        });
      }
      if (pose === "compass" && needle) {
        poseFx.push(gsap.timeline({ delay: 0.3 })
          .fromTo(needle, { rotation: 0 },
            { rotation: 330, duration: 0.6, svgOrigin: "207 40", ease: "power2.in" })
          .to(needle, { rotation: 360, duration: 0.5, svgOrigin: "207 40", ease: "back.out(2.5)" })
          .set(needle, { rotation: 0 }));
      }
      if (pose === "phone" && phone) {
        poseFx.push(gsap.timeline({ delay: 0.3 })
          .to(phone, { y: 2.2, duration: 0.15, yoyo: true, repeat: 3, ease: "sine.inOut" })
          .set(phone, { y: 0 }));
      }
      if (pose === "gun" && gun) {
        /* The buzz: rapid jitter with a tiny rotational recoil,
           starting once the crossfade has mostly landed. */
        poseFx.push(gsap.timeline({ delay: 0.35 })
          .to(gun, { y: 1.3, rotation: -1.3, svgOrigin: "207 60", duration: 0.05, yoyo: true, repeat: 7, ease: "none" }, 0)
          .to(armGun, { y: 0.7, duration: 0.05, yoyo: true, repeat: 7, ease: "none" }, 0)
          .set(gun, { y: 0, rotation: 0 })
          .set(armGun, { y: 0 }));
      }
    };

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
