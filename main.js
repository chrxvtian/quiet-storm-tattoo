/* ============================================================
   Quiet Storm — main.js (shared by index + artist pages)
   Defensive by design: every initial hidden state is set from
   JS (via GSAP) only. If the CDN fails, the page is fully
   visible.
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

  /* ---------- header state on scroll (shrinks after 40px) ---------- */
  var header = document.getElementById("siteHeader");
  var onScrollHeader = function () {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 40);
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
    themeToggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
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

  /* ---------- sticky Book pill (index only; absent elsewhere) ----------
     Shows only when the hero is out of view AND the How It Works
     section is not visible. */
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
        var x = e.clientX - (r.left + r.width / 2);
        var y = e.clientY - (r.top + r.height / 2);
        el.style.transform = "translate(" + (x * 0.22).toFixed(1) + "px," + (y * 0.32).toFixed(1) + "px)";
      });
      el.addEventListener("mouseleave", function () {
        el.style.transform = "";
      });
    });
  }

  /* ---------- everything below needs GSAP + motion OK ---------- */
  if (!hasGsap || prefersReduced) return;

  /* ---------- hero entrance (index only) ---------- */
  if (hero) {
    var heroTl = gsap.timeline({ defaults: { ease: "power3.out" } });
    heroTl
      .from(".hero-logo", { clipPath: "inset(0 0 100% 0)", duration: 1.0 }, 0)
      .from(".hero-logo img", { scale: 1.08, duration: 1.4 }, 0)
      .from(".hero-title .line > span", { yPercent: 110, duration: 0.9, stagger: 0.12 }, 0.15)
      .from(".hero-eyebrow, .hero-subline, .hero-sub, .hero-ctas, .hero-facts",
        { autoAlpha: 0, y: 26, duration: 0.7, stagger: 0.09 }, 0.35);
  }

  if (!hasST) return;

  /* Hero logo parallax, scrubbed. */
  if (hero) {
    gsap.to(".hero-logo img", {
      yPercent: 8, ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
    });
  }

  /* Scroll reveals: rise + fade, set from JS only. */
  gsap.utils.toArray(".reveal").forEach(function (el) {
    gsap.from(el, {
      autoAlpha: 0, y: 34, duration: 0.8, ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 88%" }
    });
  });
})();
