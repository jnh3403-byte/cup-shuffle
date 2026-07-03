/* ============================================================
   GGULGUK — interactions
   Vanilla JS. No dependencies.
   ============================================================ */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* -------- 1. Reveal on scroll -------- */
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          revealIO.unobserve(e.target);
        }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    revealEls.forEach(function (el) { revealIO.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* -------- 2. Nav background + scroll progress -------- */
  var nav = document.getElementById("nav");
  var progress = document.getElementById("scrollProgress");
  function onScrollTop() {
    var y = window.scrollY || window.pageYOffset;
    if (nav) nav.classList.toggle("is-scrolled", y > 40);
    if (progress) {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = (h > 0 ? (y / h) * 100 : 0) + "%";
    }
  }
  onScrollTop();

  /* -------- 3. Count-up numbers -------- */
  var counters = document.querySelectorAll("[data-count]");
  if ("IntersectionObserver" in window) {
    var countIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        animateCount(e.target);
        countIO.unobserve(e.target);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { countIO.observe(el); });
  }
  function animateCount(el) {
    var target = parseFloat(el.getAttribute("data-count")) || 0;
    var suffix = el.getAttribute("data-suffix") || "";
    if (reduceMotion) { el.textContent = target + suffix; return; }
    var dur = 1400, start = null;
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* -------- 4. Hero product: mouse tilt + scroll scale -------- */
  var heroStage = document.getElementById("heroStage");
  var heroProduct = document.getElementById("heroProduct");
  var tiltX = 0, tiltY = 0, curX = 0, curY = 0, scale = 1, curScale = 1;

  if (heroStage && heroProduct && !reduceMotion) {
    heroStage.addEventListener("mousemove", function (ev) {
      var r = heroStage.getBoundingClientRect();
      var px = (ev.clientX - r.left) / r.width - 0.5;
      var py = (ev.clientY - r.top) / r.height - 0.5;
      tiltY = px * 8;   // rotateY
      tiltX = -py * 8;  // rotateX
    });
    heroStage.addEventListener("mouseleave", function () { tiltX = 0; tiltY = 0; });

    (function raf() {
      curX += (tiltX - curX) * 0.08;
      curY += (tiltY - curY) * 0.08;
      curScale += (scale - curScale) * 0.08;
      heroProduct.style.transform =
        "perspective(1000px) rotateX(" + curX.toFixed(2) + "deg) rotateY(" +
        curY.toFixed(2) + "deg) scale(" + curScale.toFixed(3) + ")";
      requestAnimationFrame(raf);
    })();
  }

  /* -------- 5. Solution: hotspots <-> feature list sync -------- */
  var hotspots = document.querySelectorAll(".hotspot");
  var listItems = document.querySelectorAll(".feature-list__item");
  function activateFeature(key) {
    hotspots.forEach(function (h) { h.classList.toggle("is-active", h.getAttribute("data-feature") === key); });
    listItems.forEach(function (li) { li.classList.toggle("is-active", li.getAttribute("data-feature") === key); });
  }
  hotspots.forEach(function (h) {
    h.addEventListener("mouseenter", function () { activateFeature(h.getAttribute("data-feature")); });
    h.addEventListener("click", function () { activateFeature(h.getAttribute("data-feature")); });
  });
  listItems.forEach(function (li) {
    li.addEventListener("mouseenter", function () { activateFeature(li.getAttribute("data-feature")); });
    li.addEventListener("click", function () { activateFeature(li.getAttribute("data-feature")); });
  });

  /* -------- 6. Solution product slow rotate on scroll -------- */
  var solProduct = document.getElementById("solutionProduct");

  /* -------- 7. Showcase sticky: scrub through steps + rotate -------- */
  var showcase = document.getElementById("showcase");
  var showcaseImg = showcase ? showcase.querySelector(".product__img") : null;
  var captions = document.querySelectorAll(".showcase__caption");

  function onScroll() {
    onScrollTop();

    // Solution: rotate product subtly as it passes through viewport
    if (solProduct) {
      var sr = solProduct.getBoundingClientRect();
      var vh = window.innerHeight;
      if (sr.bottom > 0 && sr.top < vh) {
        var pr = 1 - (sr.top + sr.height / 2) / vh; // -0.5..0.5-ish
        solProduct.style.transform = "rotate(" + (pr * 24).toFixed(2) + "deg)";
      }
    }

    // Showcase sticky scrub
    if (showcase && showcaseImg) {
      var rect = showcase.getBoundingClientRect();
      var total = showcase.offsetHeight - window.innerHeight;
      var p = clamp(-rect.top / total, 0, 1); // 0..1 across the sticky range
      var stepCount = captions.length;
      var idx = Math.min(stepCount - 1, Math.floor(p * stepCount));

      captions.forEach(function (c, i) { c.classList.toggle("is-active", i === idx); });

      var rot = p * 360;
      var sc = 0.9 + Math.sin(p * Math.PI) * 0.18;
      showcaseImg.style.transform = "rotate(" + rot.toFixed(1) + "deg) scale(" + sc.toFixed(3) + ")";
    }
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  var ticking = false;
  window.addEventListener("scroll", function () {
    if (!ticking) {
      requestAnimationFrame(function () { onScroll(); ticking = false; });
      ticking = true;
    }
  }, { passive: true });
  onScroll();

  /* -------- 8. Timeline sequential activation -------- */
  var steps = document.querySelectorAll(".timeline__step");
  if ("IntersectionObserver" in window && steps.length) {
    var stepIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) e.target.classList.add("is-active");
      });
    }, { threshold: 0.4 });
    steps.forEach(function (s, i) {
      s.style.transitionDelay = (i * 0.08) + "s";
      stepIO.observe(s);
    });
  }
})();
