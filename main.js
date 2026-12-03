/* Interactive behavior for the SGL static website. */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Show a readable brand lockup if the supplied logo file is not present.
  $$(".brand-logo").forEach((logo) => {
    logo.addEventListener("error", () => logo.classList.add("logo-missing"), { once: true });
    if (logo.complete && logo.naturalWidth === 0) logo.classList.add("logo-missing");
  });

  const header = $(".site-header");
  const updateHeader = () => header?.classList.toggle("is-scrolled", window.scrollY > 8);
  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });

  // Mobile navigation closes on selection, Escape or an outside click.
  const menuToggle = $(".menu-toggle");
  const navigation = $(".primary-navigation");
  const setMenuOpen = (open) => {
    menuToggle?.setAttribute("aria-expanded", String(open));
    menuToggle?.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    navigation?.classList.toggle("is-open", open);
    document.body.classList.toggle("menu-open", open);
  };
  menuToggle?.addEventListener("click", () => setMenuOpen(menuToggle.getAttribute("aria-expanded") !== "true"));
  $$(".primary-navigation a").forEach((link) => link.addEventListener("click", () => setMenuOpen(false)));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && navigation?.classList.contains("is-open")) setMenuOpen(false);
  });
  document.addEventListener("click", (event) => {
    if (navigation?.classList.contains("is-open") && !navigation.contains(event.target) && !menuToggle?.contains(event.target)) setMenuOpen(false);
  });

  // Hero slider with pause-on-hover and keyboard-friendly dot controls.
  const heroSlides = $$(".hero-slide");
  const heroDots = $(".hero-dots");
  const heroCount = $(".hero-count");
  let heroIndex = 0;
  let heroTimer;
  const showHeroSlide = (index) => {
    heroIndex = (index + heroSlides.length) % heroSlides.length;
    heroSlides.forEach((slide, i) => {
      const active = i === heroIndex;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
    });
    $$(".hero-dot", heroDots).forEach((dot, i) => dot.setAttribute("aria-current", String(i === heroIndex)));
    if (heroCount) heroCount.innerHTML = `${String(heroIndex + 1).padStart(2, "0")} <span>/ ${String(heroSlides.length).padStart(2, "0")}</span>`;
  };
  if (heroSlides.length && heroDots) {
    heroSlides.forEach((_, index) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "hero-dot";
      dot.setAttribute("aria-label", `Show slide ${index + 1}`);
      dot.setAttribute("aria-current", String(index === 0));
      dot.addEventListener("click", () => { showHeroSlide(index); restartHeroTimer(); });
      heroDots.append(dot);
    });
    const hero = $(".hero");
    const startHeroTimer = () => {
      window.clearInterval(heroTimer);
      if (!reducedMotion) heroTimer = window.setInterval(() => showHeroSlide(heroIndex + 1), 6500);
    };
    function restartHeroTimer() {
      window.clearInterval(heroTimer);
      startHeroTimer();
    }
    $("[data-hero-prev]")?.addEventListener("click", () => { showHeroSlide(heroIndex - 1); restartHeroTimer(); });
    $("[data-hero-next]")?.addEventListener("click", () => { showHeroSlide(heroIndex + 1); restartHeroTimer(); });
    hero?.addEventListener("mouseenter", () => window.clearInterval(heroTimer));
    hero?.addEventListener("mouseleave", startHeroTimer);
    hero?.addEventListener("focusin", () => window.clearInterval(heroTimer));
    hero?.addEventListener("focusout", startHeroTimer);
    startHeroTimer();
  }

  // Case story tabs follow the ARIA tab pattern.
  const storyTabs = $$(".story-tab");
  storyTabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activateStoryTab(tab));
    tab.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        const direction = event.key === "ArrowRight" ? 1 : -1;
        const nextTab = storyTabs[(index + direction + storyTabs.length) % storyTabs.length];
        activateStoryTab(nextTab);
        nextTab.focus();
      }
    });
  });
  function activateStoryTab(selectedTab) {
    storyTabs.forEach((tab) => {
      const selected = tab === selectedTab;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      const panel = document.getElementById(tab.getAttribute("aria-controls"));
      if (panel) panel.hidden = !selected;
    });
  }
  storyTabs.forEach((tab, index) => { tab.tabIndex = index === 0 ? 0 : -1; });

  // Animate counters once when the stats strip enters view.
  const counters = $$("[data-count]");
  const animateCounter = (element) => {
    const target = Number(element.dataset.count);
    const suffix = element.dataset.suffix || "";
    const duration = reducedMotion ? 0 : 1400;
    const start = performance.now();
    const step = (now) => {
      const progress = duration === 0 ? 1 : Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      element.textContent = `${Math.round(target * eased).toLocaleString()}${suffix}`;
      if (progress < 1) window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
  };
  if ("IntersectionObserver" in window) {
    const counterObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.35 });
    counters.forEach((counter) => counterObserver.observe(counter));

    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    $$(".reveal").forEach((item) => revealObserver.observe(item));
  } else {
    counters.forEach((counter) => animateCounter(counter));
    $$(".reveal").forEach((item) => item.classList.add("is-visible"));
  }

  // Testimonial carousel controls and dots.
  const testimonialSlides = $$(".testimonial-slide");
  const testimonialDots = $(".testimonial-dots");
  let testimonialIndex = 0;
  const showTestimonial = (index) => {
    testimonialIndex = (index + testimonialSlides.length) % testimonialSlides.length;
    testimonialSlides.forEach((slide, i) => slide.classList.toggle("is-active", i === testimonialIndex));
    $$(".testimonial-dot", testimonialDots).forEach((dot, i) => dot.setAttribute("aria-current", String(i === testimonialIndex)));
  };
  if (testimonialSlides.length && testimonialDots) {
    testimonialSlides.forEach((_, index) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "testimonial-dot";
      dot.setAttribute("aria-label", `Show testimonial ${index + 1}`);
      dot.setAttribute("aria-current", String(index === 0));
      dot.addEventListener("click", () => showTestimonial(index));
      testimonialDots.append(dot);
    });
    $("[data-testimonial-prev]")?.addEventListener("click", () => showTestimonial(testimonialIndex - 1));
    $("[data-testimonial-next]")?.addEventListener("click", () => showTestimonial(testimonialIndex + 1));
  }

  // Front-end-only form validation; no personal data leaves this page.
  const form = $("#contact-form");
  const formStatus = $("#form-status");
  const validationRules = {
    name: (value) => value.trim().length >= 2 ? "" : "Please enter at least 2 characters.",
    email: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? "" : "Please enter a valid email address.",
    phone: (value) => !value.trim() || /^[+()\d\s.-]{7,20}$/.test(value.trim()) ? "" : "Please enter a valid phone number.",
    service: (value) => value ? "" : "Please choose a service.",
    message: (value) => value.trim().length >= 10 ? "" : "Please enter at least 10 characters."
  };
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    let firstInvalid;
    let valid = true;
    Object.entries(validationRules).forEach(([name, validate]) => {
      const field = form.elements.namedItem(name);
      const error = $(`#${name}-error`);
      const message = validate(field.value);
      field.setAttribute("aria-invalid", String(Boolean(message)));
      if (error) error.textContent = message;
      if (message && !firstInvalid) firstInvalid = field;
      if (message) valid = false;
    });
    if (!valid) {
      formStatus.textContent = "Please check the highlighted fields and try again.";
      formStatus.classList.add("is-error");
      firstInvalid?.focus();
      return;
    }
    formStatus.textContent = "Your details look good. This demo does not send enquiries; connect a form service to receive submissions.";
    formStatus.classList.remove("is-error");
    form.reset();
    $$("[aria-invalid]", form).forEach((field) => field.removeAttribute("aria-invalid"));
    $$(".field-error", form).forEach((error) => { error.textContent = ""; });
  });
  form?.addEventListener("input", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return;
    if (field.hasAttribute("aria-invalid")) {
      field.removeAttribute("aria-invalid");
      const error = $(`#${field.name}-error`);
      if (error) error.textContent = "";
      if (!$$("[aria-invalid]", form).length) {
        formStatus.textContent = "";
        formStatus.classList.remove("is-error");
      }
    }
  });

  // Remember consent and public alert dismissal without external tracking.
  const cookieBar = $("#cookie-bar");
  const cookieKey = "sgl-cookie-notice-dismissed";
  try {
    if (localStorage.getItem(cookieKey) !== "yes") cookieBar.hidden = false;
    $("#cookie-accept")?.addEventListener("click", () => {
      localStorage.setItem(cookieKey, "yes");
      cookieBar.hidden = true;
    });
  } catch (error) {
    cookieBar.hidden = false;
    $("#cookie-accept")?.addEventListener("click", () => { cookieBar.hidden = true; });
  }

  const alertModal = $("#alert-modal");
  const modalKey = "sgl-public-alert-dismissed";
  const closeModal = () => {
    alertModal.hidden = true;
    try { localStorage.setItem(modalKey, "yes"); } catch (error) { /* Dismissal remains effective for this page view. */ }
  };
  try {
    if (localStorage.getItem(modalKey) !== "yes") alertModal.hidden = false;
  } catch (error) {
    alertModal.hidden = false;
  }
  $$(".modal-close, .modal-dismiss", alertModal).forEach((button) => button.addEventListener("click", closeModal));
  alertModal?.addEventListener("click", (event) => {
    if (event.target === alertModal) closeModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && alertModal && !alertModal.hidden) closeModal();
  });
})();
