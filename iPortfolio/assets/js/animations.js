/* Animations du portfolio. À charger dans le <head>, après theme-init.js.
   Chaque effet peut être coupé ici en une ligne. */
(() => {
  'use strict';

  const FX = {
    hero: true,      // nom, titre, pastilles, boutons et portrait en séquence
    typed: true,     // phrase qui change sous le titre
    timeline: true,  // frises qui se dessinent au défilement
    cards: true,     // inclinaison et lumière au survol des cartes
    cascade: true,   // apparition en cascade des cartes d'une même ligne
  };

  const root = document.documentElement;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  // Visiteur qui a demandé « réduire les animations » : on ne touche à rien.
  if (!reduced || reduced.matches) return;

  root.classList.add('fx');

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const debounce = (fn, wait) => {
    let timer = 0;
    return () => { clearTimeout(timer); timer = setTimeout(fn, wait); };
  };
  const remPx = () => parseFloat(getComputedStyle(root).fontSize) || 16;

  /* 1. Le nom se dévoile mot par mot, le reste suit en cascade (le CSS gère les délais). */
  function heroTitle() {
    const title = $('.hero h1');
    if (!title) return;
    const original = title.textContent;
    const words = original.trim().split(/\s+/);
    title.textContent = '';
    words.forEach((word, index) => {
      if (index) title.append(' ');
      const mask = document.createElement('span');
      const inner = document.createElement('span');
      mask.className = 'fx-w';
      inner.className = 'fx-wi';
      inner.style.setProperty('--fx-i', index);
      inner.textContent = word;
      mask.append(inner);
      title.append(mask);
    });
    // Une fois les mots en place, on remet le texte d'origine : le titre garde exactement sa typographie d'avant.
    let restored = false;
    const done = () => {
      if (restored) return;
      restored = true;
      title.textContent = original;
    };
    $('.fx-w:last-child .fx-wi', title)?.addEventListener('animationend', done, { once: true });
    setTimeout(done, 2400);
  }

  /* 2. Phrase qui s'écrit puis s'efface. Elle se met en pause hors écran et quand l'onglet est caché. */
  function typedLine() {
    const role = $('.hero-role');
    if (!role) return;
    const line = document.createElement('p');
    line.className = 'fx-typed';
    line.setAttribute('aria-hidden', 'true');
    line.innerHTML = 'Mon terrain : <b></b><i class="fx-caret"></i>';
    role.after(line);

    const out = $('b', line);
    const words = ['support de proximité', 'diagnostic et dépannage', 'déploiement de postes', 'maintenance du matériel', 'suivi d’interventions'];
    let word = 0;
    let count = 0;
    let erasing = false;
    let visible = true;

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => { visible = entries[0].isIntersecting; }).observe(line);
    }

    const tick = () => {
      if (!visible || document.hidden) { setTimeout(tick, 400); return; }
      const full = words[word];
      count += erasing ? -1 : 1;
      out.textContent = full.slice(0, count);
      let wait = erasing ? 28 : 58;
      if (!erasing && count === full.length) { erasing = true; wait = 1700; }
      else if (erasing && count === 0) { erasing = false; word = (word + 1) % words.length; wait = 380; }
      setTimeout(tick, wait);
    };
    setTimeout(tick, 1000);
  }

  /* 3. Trait de progression + points qui s'allument, pour la frise d'expérience et la formation. */
  // dotOffset : distance (rem) entre le haut d'une entrée et le centre de son point.
  // tail      : distance (rem) entre la fin du trait gris et le bas de la liste.
  function track(list, itemSelector, dotOffset, tail) {
    const items = $$(itemSelector, list);
    if (!items.length) return;
    const narrow = window.matchMedia('(max-width: 43rem)');
    let lineHeight = 0;

    const rem = value => (typeof value === 'function' ? value(narrow.matches) : value) * remPx();
    const offset = () => rem(dotOffset);
    const measure = () => {
      // le trait de progression couvre exactement le trait gris, jusqu'à son extrémité
      lineHeight = Math.max(0, list.getBoundingClientRect().height - rem(tail));
      list.style.setProperty('--fx-line-h', lineHeight + 'px');
    };
    const update = () => {
      const tip = window.innerHeight * 0.62;
      const top = list.getBoundingClientRect().top;
      const progress = lineHeight ? Math.min(1, Math.max(0, (tip - top) / lineHeight)) : 0;
      list.style.setProperty('--fx-p', progress.toFixed(4));
      items.forEach(item => item.classList.toggle('fx-on', item.getBoundingClientRect().top + offset() <= tip));
    };
    let frame = 0;
    const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; update(); }); };
    const remeasure = () => { measure(); update(); };

    remeasure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', debounce(remeasure, 120));
    if ('ResizeObserver' in window) new ResizeObserver(debounce(remeasure, 60)).observe(document.body);
    if (document.fonts?.ready) document.fonts.ready.then(remeasure);
  }

  function timelines() {
    const experience = $('.timeline');
    if (experience) track(experience, '.timeline-entry', narrow => (narrow ? 1.05 : 2.125), 1.65);
    const education = $('.education-list');
    if (education) track(education, 'li', 0.725, 0);
  }

  /* 4a. Cartes d'une même ligne : décalage d'apparition (0, 1, 2…). */
  function cascade() {
    const grids = $$('.case-grid, .project-grid, .skill-grid');
    if (!grids.length) return;
    const assign = () => grids.forEach(grid => {
      let rowTop = null;
      let index = 0;
      [...grid.children].forEach(child => {
        if (child.offsetTop !== rowTop) { rowTop = child.offsetTop; index = 0; }
        child.style.setProperty('--fx-i', index++);
      });
    });
    assign();
    window.addEventListener('resize', debounce(assign, 150));
  }

  /* 4b. Inclinaison et lumière qui suit la souris (souris uniquement, pas au toucher). */
  function cards() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    $$('.work-card').forEach(card => {
      let frame = 0;
      card.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        const box = card.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width;
        const y = (event.clientY - box.top) / box.height;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const dx = (x - 0.5) * 2;
          const dy = (y - 0.5) * 2;
          const angle = Math.min(1, Math.hypot(dx, dy)) * 4.5;
          if (angle < 0.05) card.style.removeProperty('--fx-rot');
          else card.style.setProperty('--fx-rot', `${(-dy).toFixed(3)} ${dx.toFixed(3)} 0 ${angle.toFixed(2)}deg`);
          card.style.setProperty('--fx-mx', (x * 100).toFixed(1) + '%');
          card.style.setProperty('--fx-my', (y * 100).toFixed(1) + '%');
        });
      });
      card.addEventListener('pointerleave', () => {
        cancelAnimationFrame(frame);
        card.style.removeProperty('--fx-rot');
      });
    });
  }

  function start() {
    try {
      if (FX.hero) heroTitle();
      if (FX.typed) typedLine();
      if (FX.timeline) timelines();
      if (FX.cascade) cascade();
      if (FX.cards) cards();
    } catch (error) {
      // Une animation ne doit jamais empêcher le site de s'afficher.
    } finally {
      root.classList.add('fx-ready');
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
