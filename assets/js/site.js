/* Jelada Studios - site behaviour.
   Everything here is progressive enhancement: with JavaScript off, the page still reads in full.
   Page copy for both languages is provided by the page as window.SITE_I18N. */
(function () {
    'use strict';

    const root = document.documentElement;
    const body = document.body;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const $ = (sel, ctx) => (ctx || document).querySelector(sel);
    const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
    const store = {
        get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
        set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    };

    root.classList.add('js');
    window.__siteReady = true; // tells the head's safety net that the script booted

    const yearEl = $('#year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    /* ================= Scrolling: the browser's own (smooth where motion is welcome, see site.css) ================= */
    const lenis = null;
    let programmatic = false;

    function scrollToTarget(hash) {
        const el = hash && hash !== '#' && hash !== '#top' ? $(hash) : null;
        if (lenis) {
            programmatic = true;
            // Lenis honours the page's scroll-padding-top (6rem). The pinned Games sequence is the one
            // place that should land flush, so the stage is already pinned when you arrive.
            const stage = el && el.querySelector('.games-stage');
            const flush = !!stage && getComputedStyle(stage).position === 'sticky';
            lenis.scrollTo(el || 0, {
                offset: flush ? 96 : 0,
                duration: 1.5,
                easing: (t) => 1 - Math.pow(1 - t, 4),
                onComplete: () => { programmatic = false; }
            });
        } else if (el) {
            el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
        } else {
            window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
        }
    }

    document.addEventListener('click', (e) => {
        const a = e.target.closest && e.target.closest('a[href^="#"]');
        if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        const hash = a.getAttribute('href');
        if (hash.length > 1 && !$(hash)) return;
        e.preventDefault();
        scrollToTarget(hash);
        try { history.pushState(null, '', hash === '#' ? location.pathname + location.search : hash); } catch (err) {}
    });

    /* ================= Theme (light / dark) ================= */
    const themeColorMeta = $('#themeColorMeta');
    const MOON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    const SUN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
    function applyTheme(theme) {
        root.setAttribute('data-theme', theme);
        const icon = theme === 'dark' ? MOON_SVG : SUN_SVG;
        $$('[data-theme-toggle]').forEach((btn) => { btn.innerHTML = icon; });
        if (themeColorMeta) themeColorMeta.setAttribute('content', theme === 'dark' ? '#0a0a0a' : '#f0efea');
        store.set('theme', theme);
    }
    applyTheme(root.getAttribute('data-theme') || 'dark');
    // The new theme opens as a circle from the button that was pressed (View Transitions API);
    // browsers without it, and reduced motion, just switch.
    $$('[data-theme-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            if (reduced || typeof document.startViewTransition !== 'function') { applyTheme(next); return; }
            const r = btn.getBoundingClientRect();
            const x = r.left + r.width / 2, y = r.top + r.height / 2;
            const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
            root.classList.add('vt');
            const vt = document.startViewTransition(() => applyTheme(next));
            vt.ready.then(() => {
                root.animate(
                    { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'] },
                    { duration: 800, easing: 'cubic-bezier(0.76, 0, 0.24, 1)', pseudoElement: '::view-transition-new(root)' }
                );
            }).catch(() => {});
            vt.finished.finally(() => root.classList.remove('vt'));
        });
    });


    /* ================= Nav indicator + scrollspy ================= */
    const navLinks = $$('.nav-link');
    const navInd = $('#navInd');
    let activeLink = null;
    function placeIndicator(instant) {
        if (!navInd) return;
        if (!activeLink) { navInd.classList.remove('on'); return; }
        if (instant) navInd.style.transition = 'none';
        navInd.style.setProperty('--x', activeLink.offsetLeft + 'px');
        navInd.style.setProperty('--w', activeLink.offsetWidth);
        if (instant) { void navInd.offsetWidth; navInd.style.transition = ''; }
        navInd.classList.add('on');
    }
    function syncNavText() {
        navLinks.forEach((el) => el.setAttribute('data-text', el.textContent));
        placeIndicator(true);
    }

    /* ================= i18n (TR / EN) ================= */
    const dictionaries = window.SITE_I18N || {};

    // Language swap: a bar wipes across each element (uses ::before so it never clashes with
    // the hero underline which uses ::after); text is swapped while the bar covers it.
    function lineWipe(el, apply, dur, delay) {
        const cs = getComputedStyle(el);
        if (cs.position === 'static') el.style.position = 'relative';
        if (cs.display === 'inline') el.style.display = 'inline-block';
        el.style.setProperty('--wipe-dur', dur + 'ms');
        el.style.setProperty('--wipe-delay', delay + 'ms');
        el.classList.remove('line-wipe'); void el.offsetWidth; el.classList.add('line-wipe');
        setTimeout(apply, delay + dur * 0.5);                      // swap under the covering bar
        setTimeout(() => el.classList.remove('line-wipe'), delay + dur + 90);
    }

    function setLang(lang, animate) {
        if (!dictionaries[lang]) lang = 'en';
        const dict = dictionaries[lang];
        const anim = animate && !reduced;
        root.lang = lang;

        const items = [];
        $$('[data-i18n]').forEach((el) => {
            const v = dict[el.getAttribute('data-i18n')];
            if (v != null) items.push({ el, apply: () => { el.textContent = v; } });
        });
        $$('[data-i18n-html]').forEach((el) => {
            const v = dict[el.getAttribute('data-i18n-html')];
            if (v != null) items.push({ el, apply: () => { el.innerHTML = v; } });
        });
        // Image descriptions change with the language (they are not text on screen, so no wipe)
        $$('[data-i18n-alt]').forEach((el) => { const v = dict[el.getAttribute('data-i18n-alt')]; if (v != null) el.setAttribute('alt', v); });
        $$('.lang-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-lang') === lang));

        if (anim) {
            const dur = 620;
            items.forEach(({ el, apply }, i) => lineWipe(el, apply, dur, Math.min(i * 11, 220)));
            setTimeout(syncNavText, 220 + dur + 60);
        } else {
            items.forEach(({ apply }) => apply());
            syncNavText();
        }
        store.set('lang', lang);
    }

    const savedLang = store.get('lang');
    const initialLang = savedLang || (navigator.language && navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en');
    setLang(initialLang, false);
    $$('.lang-btn').forEach((btn) => btn.addEventListener('click', () => setLang(btn.getAttribute('data-lang'), true)));

    /* ================= Reveal system (opt-in hiding) ================= */
    const revealEls = $$('[data-reveal], .sec-rule');
    if (reduced) {
        revealEls.forEach((el) => el.classList.add('in'));
    } else {
        const io = new IntersectionObserver((entries, obs) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) { entry.target.classList.add('in'); obs.unobserve(entry.target); }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
        revealEls.forEach((el) => io.observe(el));

        // Safety net: after load, reveal anything already on-screen that the observer missed
        window.addEventListener('load', () => setTimeout(() => {
            revealEls.forEach((el) => {
                if (el.classList.contains('in')) return;
                const r = el.getBoundingClientRect();
                if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('in');
            });
        }, 2500));
    }

    /* ================= Entrance: the hero comes in as soon as the headline font is ready ================= */
    (function () {
        let revealed = false;
        const reveal = () => { if (revealed) return; revealed = true; body.classList.add('is-loaded'); };
        // Two frames so the hero's starting state is painted before it moves; never waits more than 0.6s for the font
        const go = () => requestAnimationFrame(() => requestAnimationFrame(reveal));
        if (reduced || !document.fonts || !document.fonts.ready) { go(); return; }
        Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 600))]).then(go);
    })();

    /* ================= Nav state, back-to-top and progress (no scroll listeners where avoidable) ================= */
    const toTop = $('#toTop');
    const flag = (selector, onOut) => {
        const s = $(selector);
        if (!s) return;
        new IntersectionObserver(([e]) => onOut(!e.isIntersecting), { threshold: 0 }).observe(s);
    };
    flag('#sentinelNav', (out) => body.classList.toggle('is-scrolled', out));
    flag('#sentinelTop', (out) => { if (toTop) toTop.classList.toggle('show', out); });
    if (toTop) toTop.addEventListener('click', () => scrollToTarget('#'));

    // Headroom: hide the bar while scrolling down, bring it back as soon as you scroll up.
    // Needs a direction, which Lenis already tracks, so it only runs where Lenis does.
    if (lenis) {
        lenis.on('scroll', ({ scroll, direction }) => {
            if (programmatic || body.classList.contains('menu-open')) { body.classList.remove('nav-hidden'); return; }
            if (scroll < 400 || direction < 0) body.classList.remove('nav-hidden');
            else if (direction > 0) body.classList.add('nav-hidden');
        });
    }

    // The progress bar is driven by a CSS scroll timeline. Where that is unavailable (or the
    // animation is switched off for reduced motion) a single rAF-throttled listener stands in.
    const progress = $('#progress');
    const hasScrollTimeline = window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()');
    if (progress && (reduced || !hasScrollTimeline)) {
        let ticking = false;
        const update = () => {
            const h = root.scrollHeight - window.innerHeight;
            progress.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, window.scrollY / h) : 0) + ')';
            ticking = false;
        };
        window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
        update();
    }

    /* ================= Mobile menu ================= */
    const menuToggle = $('#menuToggle');
    const menuClose = $('#menuClose');
    const mobileMenu = $('#mobileMenu');
    const behindMenu = ['main', 'footer', '#navbar', '#toTop'].map((s) => $(s)).filter(Boolean);
    function setMenu(open) {
        mobileMenu.classList.toggle('open', open);
        if (open) mobileMenu.removeAttribute('inert'); else mobileMenu.setAttribute('inert', '');
        behindMenu.forEach((el) => { if (open) el.setAttribute('inert', ''); else el.removeAttribute('inert'); });
        menuToggle.setAttribute('aria-expanded', String(open));
        body.classList.toggle('menu-open', open);
        if (lenis) { if (open) lenis.stop(); else lenis.start(); } else { body.style.overflow = open ? 'hidden' : ''; }
        if (open) setTimeout(() => { const first = $('.mobile-link', mobileMenu); if (first) first.focus({ preventScroll: true }); }, 350);
        else menuToggle.focus({ preventScroll: true });
    }
    if (menuToggle && mobileMenu) {
        mobileMenu.setAttribute('inert', '');
        $$('.mobile-link', mobileMenu).forEach((l, i) => l.style.setProperty('--i', i));
        const tools = $('.menu-tools', mobileMenu);
        if (tools) tools.style.setProperty('--i', 5);
        menuToggle.addEventListener('click', () => setMenu(true));
        menuClose.addEventListener('click', () => setMenu(false));
        $$('.mobile-link', mobileMenu).forEach((link) => link.addEventListener('click', () => setMenu(false)));
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && mobileMenu.classList.contains('open')) setMenu(false); });
        window.addEventListener('resize', () => { if (window.innerWidth >= 768 && mobileMenu.classList.contains('open')) setMenu(false); });
    }

    /* ================= Scrollspy ================= */
    // The hero is sticky, so it never leaves the viewport: track every section in the band and
    // highlight the last one (in page order) that is in it. No section in the band means no highlight.
    const spyOff = body.getAttribute('data-spy') === 'off';
    const preset = $('.nav-link.is-active');
    if (preset) { activeLink = preset; placeIndicator(true); }
    const spyOrder = ['top', 'about', 'games', 'other', 'team', 'contact'];
    const inBand = new Set();
    const spy = new IntersectionObserver((entries) => {
        if (spyOff) return;
        entries.forEach((entry) => { if (entry.isIntersecting) inBand.add(entry.target.id); else inBand.delete(entry.target.id); });
        const current = spyOrder.filter((id) => inBand.has(id)).pop();
        activeLink = null;
        navLinks.forEach((link) => {
            const on = link.getAttribute('href') === '#' + current;
            link.classList.toggle('is-active', on);
            if (on) activeLink = link;
        });
        placeIndicator(false);
    }, { rootMargin: '-40% 0px -55% 0px' });
    $$('#top, section[id], footer[id]').forEach((s) => spy.observe(s));
    if ('ResizeObserver' in window && navInd) new ResizeObserver(() => placeIndicator(true)).observe(navInd.parentElement);

    /* ================= Pointer effects (fine pointers only) ================= */
    if (finePointer && !reduced) {
        // The photograph on the project card opens from the side the cursor came in on
        $$('.fts-card').forEach((card) => {
            const setOrigin = (e) => {
                const r = card.getBoundingClientRect();
                card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
                card.style.setProperty('--my', (e.clientY - r.top) + 'px');
            };
            card.addEventListener('pointerenter', setOrigin);
            card.addEventListener('pointerleave', setOrigin);
        });

        // Spotlight: cards light their border where the cursor is
        $$('.spot').forEach((el) => {
            let raf = 0, x = 0, y = 0;
            el.addEventListener('pointermove', (e) => {
                const r = el.getBoundingClientRect();
                x = e.clientX - r.left; y = e.clientY - r.top;
                if (raf) return;
                raf = requestAnimationFrame(() => {
                    el.style.setProperty('--sx', x + 'px');
                    el.style.setProperty('--sy', y + 'px');
                    raf = 0;
                });
            });
        });

        // Nav links scramble into place on hover
        const chars = '!<>-_\\/[]{}=+*^?#';
        navLinks.forEach((link) => {
            let frame, running = false;
            link.addEventListener('mouseenter', () => {
                if (running) return; running = true;
                const original = link.getAttribute('data-text') || link.textContent;
                let iteration = 0;
                clearInterval(frame);
                frame = setInterval(() => {
                    link.textContent = original.split('').map((ch, i) => i < iteration ? original[i] : chars[Math.floor(Math.random() * chars.length)]).join('');
                    if (iteration >= original.length) { clearInterval(frame); link.textContent = original; running = false; }
                    iteration += 1 / 2;
                }, 30);
            });
        });
    }

    /* ================= Page transition: the FT mark travels from the card to the mod page ================= */
    window.addEventListener('pageswap', (e) => {
        if (!e.viewTransition || !e.activation || !e.activation.entry) return;
        try {
            const mark = $('.fts-card .ft-mark');
            if (mark && new URL(e.activation.entry.url).pathname.indexOf('/fts-geology') === 0) mark.style.viewTransitionName = 'fts-mark';
        } catch (err) {}
    });
    window.addEventListener('pageshow', (e) => {
        const mark = $('.fts-card .ft-mark');
        if (mark && e.persisted) mark.style.viewTransitionName = '';
    });

    /* ================= Rolling text (contact address) ================= */
    $$('[data-roll]').forEach((el) => {
        const text = el.textContent.trim();
        if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', text);
        el.textContent = '';
        Array.from(text).forEach((ch, i) => {
            const cell = document.createElement('span');
            cell.className = 'roll-c';
            cell.setAttribute('aria-hidden', 'true');
            const face = document.createElement('span');
            face.setAttribute('data-c', ch);
            face.style.setProperty('--i', i);
            face.textContent = ch;
            cell.appendChild(face);
            el.appendChild(cell);
        });
    });
})();
