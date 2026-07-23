/* =========================================================
   ARQUAM — main.js
   Vanilla ES6+, no framework, no dependencies.
   ========================================================= */
(() => {
  'use strict';

  /* ---------- Header scroll state ---------- */
  const header = document.getElementById('siteHeader');
  const onScroll = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 12);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Mobile nav toggle ---------- */
  const navToggle = document.getElementById('navToggle');
  const mainNav = document.getElementById('mainNav');

  navToggle.addEventListener('click', () => {
    const isOpen = header.classList.toggle('nav-open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
    navToggle.setAttribute('aria-label', isOpen ? 'بستن منو' : 'باز کردن منو');
  });

  mainNav.querySelectorAll('.main-nav__link').forEach(link => {
    link.addEventListener('click', () => {
      header.classList.remove('nav-open');
      navToggle.setAttribute('aria-expanded', 'false');
      mainNav.querySelectorAll('.main-nav__link').forEach(l => l.classList.remove('is-active'));
      link.classList.add('is-active');
    });
  });

  /* ---------- Scroll-reveal animations ---------- */
  const revealTargets = document.querySelectorAll(
    '.service-card, .gallery-card, .testimonial-card, .process-step, .faq-item, .about__media, .about__content, .featured__card, .hero__content, .hero__media, .installment__media, .installment__content, .section-head, .contact-form, .contact-info'
  );
  revealTargets.forEach(el => el.classList.add('reveal'));

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    revealTargets.forEach(el => io.observe(el));
  } else {
    revealTargets.forEach(el => el.classList.add('is-visible'));
  }

  /* ---------- Before / After hero slider ---------- */
  const slider = document.getElementById('heroSlider');
  if (slider) {
    const beforeImg = slider.querySelector('.hero-slider__img--before');
    const divider = slider.querySelector('.hero-slider__divider');
    let dragging = false;

    const setPosition = (clientX) => {
      const rect = slider.getBoundingClientRect();
      let ratio = (clientX - rect.left) / rect.width;
      ratio = Math.min(0.92, Math.max(0.08, ratio));
      beforeImg.style.width = `${ratio * 100}%`;
      divider.style.left = `${ratio * 100}%`;
    };

    const start = (e) => { dragging = true; slider.classList.add('is-dragging'); };
    const end = () => { dragging = false; slider.classList.remove('is-dragging'); };
    const move = (e) => {
      if (!dragging) return;
      const x = e.touches ? e.touches[0].clientX : e.clientX;
      setPosition(x);
    };

    slider.addEventListener('mousedown', start);
    slider.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('mouseup', end);
    window.addEventListener('touchend', end);
    window.addEventListener('mousemove', move);
    window.addEventListener('touchmove', move, { passive: true });

    const handle = slider.querySelector('.hero-slider__handle');
    handle.addEventListener('keydown', (e) => {
      const rect = slider.getBoundingClientRect();
      const currentWidth = parseFloat(beforeImg.style.width) || 50;
      if (e.key === 'ArrowLeft') setPosition(rect.left + rect.width * (currentWidth - 4) / 100);
      if (e.key === 'ArrowRight') setPosition(rect.left + rect.width * (currentWidth + 4) / 100);
    });
  }

  /* ---------- FAQ accordion ---------- */
  document.querySelectorAll('.faq-item').forEach(item => {
    const q = item.querySelector('.faq-item__q');
    const a = item.querySelector('.faq-item__a');

    q.addEventListener('click', () => {
      const isOpen = item.getAttribute('data-open') === 'true';

      document.querySelectorAll('.faq-item').forEach(other => {
        other.setAttribute('data-open', 'false');
        other.querySelector('.faq-item__q').setAttribute('aria-expanded', 'false');
        other.querySelector('.faq-item__a').style.maxHeight = null;
      });

      if (!isOpen) {
        item.setAttribute('data-open', 'true');
        q.setAttribute('aria-expanded', 'true');
        a.style.maxHeight = `${a.scrollHeight}px`;
      }
    });
  });

  /* ---------- Testimonials dots (mobile single-column view) ---------- */
  const track = document.getElementById('testimonialTrack');
  const dotsWrap = document.getElementById('testimonialDots');
  if (track && dotsWrap) {
    const cards = track.querySelectorAll('.testimonial-card');
    cards.forEach((_, i) => {
      const dot = document.createElement('button');
      dot.setAttribute('aria-label', `نظر ${i + 1}`);
      if (i === 0) dot.classList.add('is-active');
      dot.addEventListener('click', () => {
        cards[i].scrollIntoView({ behavior: 'smooth', inline: 'start' });
      });
      dotsWrap.appendChild(dot);
    });
  }

  /* ---------- Contact form (front-end only demo) ---------- */
  const form = document.getElementById('contactForm');
  const note = document.getElementById('formNote');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        note.textContent = 'لطفاً نام و شماره موبایل را به‌درستی وارد کنید.';
        note.style.color = '#b3462c';
        return;
      }
      note.style.color = 'var(--c-gold)';
      note.textContent = 'درخواست شما ثبت شد. کارشناسان آرکوام به‌زودی با شما تماس می‌گیرند.';
      form.reset();
      /* TODO: replace with real submission to backend / CRM endpoint */
    });
  }

  /* ---------- Active nav link on scroll ---------- */
  const sections = document.querySelectorAll('main section[id]');
  const navLinks = document.querySelectorAll('.main-nav__link');
  if ('IntersectionObserver' in window && sections.length) {
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          navLinks.forEach(l => l.classList.remove('is-active'));
          const active = document.querySelector(`.main-nav__link[href="#${entry.target.id}"]`);
          if (active) active.classList.add('is-active');
        }
      });
    }, { rootMargin: '-45% 0px -45% 0px' });

    sections.forEach(s => navObserver.observe(s));
  }
})();
