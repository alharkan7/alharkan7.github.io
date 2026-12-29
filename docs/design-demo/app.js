(function () {
  const STYLE_SPECS = {
    editorial: {
      concept: 'Warm literary & data-journalism broadsheet (The Pudding × NYT Ideas). Elevates deep essays and frames Visual Pages like curated publications.',
      type: 'Newsreader (optical display & reading serif) + Plus Jakarta Sans (UI) + JetBrains Mono (metadata)',
      landing: 'Double-hairline masthead, asymmetric hero with colophon, full-width Lead Visual spotlight, 2-col writing + apps rail.',
      post: 'Centered magazine opener with italic standfirst, drop cap prose, sticky right-hand margin TOC, double-rule related cards.'
    },
    lab: {
      concept: 'Computational Research Lab & Notebook (Distill × Swiss Grid). Honors your signature teal accent and AI/PhD identity with precision.',
      type: 'Space Grotesk (geometric display) + Inter (clean body) + IBM Plex Mono (indices, tags, metadata)',
      landing: 'Structured identity spec card, filterable V-01..V-06 visual grid, tabular writing index with tags/read-time, 4-col command apps.',
      post: 'Persistent left metadata & TOC rail (Distill/docs style), framed article paper, crisp stat cards & terminal-framed code.'
    },
    atelier: {
      concept: 'Modernist Curator (Linear × Minimalist Portfolio). Ultra-calm monochrome depth with high craft and effortless scannability.',
      type: 'Plus Jakarta Sans (refined headings) + Inter (body) + JetBrains Mono (tabular dates)',
      landing: 'Quiet avatar hero, 2+4 asymmetric Bento visual gallery, year-grouped single-line writing index, calm pill-card apps.',
      post: 'Distraction-free 65ch column + upgraded Minimalist Floating Ruler TOC on the left (modernizing your HeadingsMap.svelte).'
    },
    fieldguide: {
      concept: 'Tactile Field Guide / Neo-Zine. Expressive, human, memorable — celebrates your creative 3D networks, stories, and science communication.',
      type: 'Bricolage Grotesque (characterful display) + Literata (bookish reading serif) + IBM Plex Mono (stamps)',
      landing: 'Framed hero card with color-coded discipline chips, offset-shadow visual cards, 2-column magazine writing cards.',
      post: 'Bold framed header card, warm bookish Literata body, tactile sticky outline card, rich author colophon.'
    }
  };

  const root = document.documentElement;
  const body = document.body;
  const metaColorScheme = document.querySelector('meta[name="color-scheme"]');

  // State
  let currentTheme = 'editorial';
  let currentPage = 'home';
  let currentPost = 'scrolly';
  let currentScheme = 'light';
  let isMobilePreview = false;

  // Elements
  const themeButtons = document.querySelectorAll('[data-set-theme]');
  const pageButtons = document.querySelectorAll('[data-set-page]');
  const postButtons = document.querySelectorAll('[data-set-post]');
  const schemeBtn = document.getElementById('studio-scheme-btn');
  const schemeLabel = document.getElementById('studio-scheme-label');
  const siteThemeToggle = document.getElementById('site-theme-toggle');
  const viewportBtn = document.getElementById('studio-viewport-btn');
  const viewportLabel = document.getElementById('studio-viewport-label');
  const notesBtn = document.getElementById('studio-notes-btn');
  const notesBar = document.getElementById('studio-notes-bar');
  const hideBtn = document.getElementById('studio-hide-btn');
  const restoreBtn = document.getElementById('studio-restore-btn');
  const studioBar = document.getElementById('studio-bar');
  const progressBar = document.getElementById('reading-progress');

  function updateSpecs(theme) {
    const spec = STYLE_SPECS[theme];
    if (!spec) return;
    document.getElementById('spec-concept').textContent = spec.concept;
    document.getElementById('spec-type').textContent = spec.type;
    document.getElementById('spec-landing').textContent = spec.landing;
    document.getElementById('spec-post').textContent = spec.post;
  }

  function setTheme(theme) {
    currentTheme = theme;
    body.setAttribute('data-theme', theme);
    themeButtons.forEach((btn) => {
      const active = btn.getAttribute('data-set-theme') === theme;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    updateSpecs(theme);
  }

  function setPage(page, scrollTop = true) {
    currentPage = page;
    body.setAttribute('data-page', page);
    pageButtons.forEach((btn) => {
      const active = btn.getAttribute('data-set-page') === page;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    updateReadingProgress();
    updateTocSpy();
  }

  function setPost(postId) {
    currentPost = postId;
    body.setAttribute('data-post', postId);
    postButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-set-post') === postId);
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
    updateReadingProgress();
    updateTocSpy();
  }

  function setScheme(scheme) {
    currentScheme = scheme;
    root.setAttribute('data-color-scheme', scheme);
    if (metaColorScheme) {
      metaColorScheme.setAttribute('content', scheme);
    }
    if (schemeLabel) {
      schemeLabel.textContent = scheme === 'dark' ? '☾ Dark' : '☀ Light';
    }
    if (siteThemeToggle) {
      siteThemeToggle.innerHTML =
        scheme === 'dark'
          ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>'
          : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
    }
  }

  function toggleScheme() {
    setScheme(currentScheme === 'light' ? 'dark' : 'light');
  }

  // Bind Studio Switcher Controls
  themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => setTheme(btn.getAttribute('data-set-theme')));
  });

  pageButtons.forEach((btn) => {
    btn.addEventListener('click', () => setPage(btn.getAttribute('data-set-page')));
  });

  postButtons.forEach((btn) => {
    btn.addEventListener('click', () => setPost(btn.getAttribute('data-set-post')));
  });

  schemeBtn?.addEventListener('click', toggleScheme);
  siteThemeToggle?.addEventListener('click', toggleScheme);

  viewportBtn?.addEventListener('click', () => {
    isMobilePreview = !isMobilePreview;
    body.classList.toggle('viewport-mobile', isMobilePreview);
    viewportBtn.classList.toggle('is-active', isMobilePreview);
    if (viewportLabel) {
      viewportLabel.textContent = isMobilePreview ? 'Desktop' : 'Mobile';
    }
  });

  function syncStudioBarHeight() {
    if (!studioBar) return;
    const h = studioBar.classList.contains('is-collapsed')
      ? 0
      : Math.ceil(studioBar.getBoundingClientRect().height);
    root.style.setProperty('--studio-bar-h', `${h}px`);
  }

  if (studioBar && typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(syncStudioBarHeight);
    ro.observe(studioBar);
  }
  window.addEventListener('resize', syncStudioBarHeight, { passive: true });

  notesBtn?.addEventListener('click', () => {
    const open = notesBar.classList.toggle('is-open');
    notesBtn.classList.toggle('is-active', open);
    notesBtn.setAttribute('aria-expanded', String(open));
    requestAnimationFrame(syncStudioBarHeight);
  });

  hideBtn?.addEventListener('click', () => {
    studioBar.classList.add('is-collapsed');
    body.classList.add('studio-bar-hidden');
    syncStudioBarHeight();
  });

  restoreBtn?.addEventListener('click', () => {
    studioBar.classList.remove('is-collapsed');
    body.classList.remove('studio-bar-hidden');
    syncStudioBarHeight();
  });

  // In-page navigation links (clicking posts opens Post view; clicking Home returns)
  document.querySelectorAll('[data-nav-post]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const postId = el.getAttribute('data-nav-post') || 'scrolly';
      closeOpenPopovers();
      setPost(postId);
      setPage('post');
    });
  });

  document.querySelectorAll('[data-nav-home]').forEach((el) => {
    el.addEventListener('click', (e) => {
      const href = el.getAttribute('href') || '';
      closeOpenPopovers();
      if (currentPage !== 'home') {
        e.preventDefault();
        setPage('home');
        if (href.startsWith('#') && href.length > 1 && href !== '#home' && href !== '#top') {
          setTimeout(() => {
            document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
          }, 50);
        }
      }
    });
  });

  // Visual Pages Filter Pills
  const filterPills = document.querySelectorAll('.filter-pill');
  const visualCards = document.querySelectorAll('#visual-grid .visual-card');

  filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const type = pill.getAttribute('data-filter');
      filterPills.forEach((p) => p.classList.toggle('is-active', p === pill));
      visualCards.forEach((card) => {
        const match = type === 'all' || card.getAttribute('data-type') === type;
        card.style.display = match ? '' : 'none';
      });
    });
  });

  // Popover Positioning (Clean viewport-aware placement below trigger)
  function positionPopover(trigger, popoverEl) {
    if (!trigger || !popoverEl) return;
    const rect = trigger.getBoundingClientRect();
    const popRect = popoverEl.getBoundingClientRect();
    const top = Math.min(rect.bottom + 8, window.innerHeight - popRect.height - 12);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - popRect.width - 12));
    popoverEl.style.position = 'fixed';
    popoverEl.style.top = `${top}px`;
    popoverEl.style.left = `${left}px`;
  }

  function closeOpenPopovers() {
    document.querySelectorAll('.site-nav-popover').forEach((pop) => {
      try {
        if (pop.matches(':popover-open')) pop.hidePopover();
      } catch (_) {
        pop.classList.remove(':popover-open');
      }
    });
  }

  [
    ['archive-menu-trigger', 'archive-popover'],
    ['mobile-menu-trigger', 'mobile-popover']
  ].forEach(([triggerId, popoverId]) => {
    const trigger = document.getElementById(triggerId);
    const pop = document.getElementById(popoverId);
    if (!trigger || !pop) return;
    pop.addEventListener('toggle', (e) => {
      if (e.newState === 'open') {
        requestAnimationFrame(() => positionPopover(trigger, pop));
      }
    });
  });

  // Scroll-Driven Reading Progress Fallback (when animation-timeline: scroll() isn't active or in mobile frame)
  const supportsScrollTimeline =
    typeof CSS !== 'undefined' && CSS.supports && CSS.supports('animation-timeline', 'scroll()');

  function updateReadingProgress() {
    if (!progressBar || currentPage !== 'post') return;
    if (supportsScrollTimeline && !isMobilePreview) return;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = scrollable > 0 ? Math.max(0, Math.min(1, window.scrollY / scrollable)) : 0;
    progressBar.style.transform = `scaleX(${ratio})`;
  }

  // Active Heading Scroll-Spy for TOC & Atelier Ruler
  function updateTocSpy() {
    if (currentPage !== 'post') return;
    const activeVariant = document.querySelector(`.post-variant[data-post-id="${currentPost}"]`);
    if (!activeVariant) return;
    const headings = Array.from(activeVariant.querySelectorAll('article h2[id]'));
    if (!headings.length) return;

    let activeId = headings[0].id;
    const offset = 180;
    for (const h of headings) {
      if (h.getBoundingClientRect().top <= offset) {
        activeId = h.id;
      }
    }

    activeVariant.querySelectorAll('.post-toc-link, .ruler-tick, .ruler-panel a').forEach((link) => {
      const target = link.getAttribute('href')?.replace('#', '');
      link.classList.toggle('is-active', target === activeId);
    });
  }

  window.addEventListener(
    'scroll',
    () => {
      updateReadingProgress();
      updateTocSpy();
    },
    { passive: true }
  );

  // Keyboard shortcuts (1-4 to switch themes, L/D for Light/Dark, P to toggle page)
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === '1') setTheme('editorial');
    if (e.key === '2') setTheme('lab');
    if (e.key === '3') setTheme('atelier');
    if (e.key === '4') setTheme('fieldguide');
    if (e.key.toLowerCase() === 'p') setPage(currentPage === 'home' ? 'post' : 'home');
    if (e.key.toLowerCase() === 'd') toggleScheme();
  });

  // Initialize
  updateSpecs(currentTheme);
  setScheme('light');
  syncStudioBarHeight();
})();
