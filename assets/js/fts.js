/* FT's Geology page behaviour: the boundary tabs, the seismogram, the trailer and the copy buttons.
   Loaded after site.js. Everything is optional; the page reads in full without it. */
(function () {
    'use strict';

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = (sel, ctx) => (ctx || document).querySelector(sel);
    const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

    /* ================= Boundary tabs ================= */
    // Four boundary types, one cross-section each. The selected type plays its diagram; unless the
    // visitor prefers reduced motion the tabs also advance on their own while the section is on
    // screen (the thin red line under the active tab is the timer, and it pauses on hover or focus).
    (function () {
        const root = $('[data-tabs]');
        if (!root) return;
        const tabs = $$('[role="tab"]', root);
        const panels = $$('[role="tabpanel"]', root);
        const figs = $$('.bound-fig', root);
        let index = 0;

        function select(i, focus) {
            index = (i + tabs.length) % tabs.length;
            tabs.forEach((tab, j) => {
                const on = j === index;
                // Re-adding the class restarts the diagram's animation and the timer line
                tab.classList.remove('is-active'); panels[j].classList.remove('is-active'); figs[j].classList.remove('is-active');
                if (on) {
                    void tab.offsetWidth;
                    tab.classList.add('is-active'); panels[j].classList.add('is-active'); figs[j].classList.add('is-active');
                }
                tab.setAttribute('aria-selected', String(on));
                tab.tabIndex = on ? 0 : -1;
            });
            if (focus) tabs[index].focus();
        }

        tabs.forEach((tab, i) => {
            tab.addEventListener('click', () => select(i));
            tab.addEventListener('keydown', (e) => {
                const k = e.key;
                if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); select(index + 1, true); }
                else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); select(index - 1, true); }
                else if (k === 'Home') { e.preventDefault(); select(0, true); }
                else if (k === 'End') { e.preventDefault(); select(tabs.length - 1, true); }
            });
        });

        select(0);
        // Diagrams only play while the section is on screen; off screen they wait at their first frame
        // (animating SVG pieces is main-thread work, and the first tab would otherwise play during page load)
        let onScreen = false;
        new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; root.classList.toggle('is-visible', onScreen); }, { threshold: 0.1 }).observe(root);
        if (reduced) return;

        root.setAttribute('data-auto', '');
        root.classList.add('is-paused'); // waits until the section is on screen
        let visible = false, hovered = false;
        const sync = () => root.classList.toggle('is-paused', !visible || hovered);
        new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }, { threshold: 0.35 }).observe(root);
        root.addEventListener('pointerenter', () => { hovered = true; sync(); });
        root.addEventListener('pointerleave', () => { hovered = false; sync(); });
        root.addEventListener('focusin', () => { hovered = true; sync(); });
        root.addEventListener('focusout', () => { hovered = false; sync(); });
        // The timer line finishing is the cue to move on
        root.addEventListener('animationend', (e) => {
            if (e.animationName === 'tabProg') select(index + 1);
        });
    })();

    /* ================= Seismogram ================= */
    // A trace that sits quiet, builds, throws one large event and settles. Deterministic, so the
    // picture is the same on every visit; CSS draws it as the section scrolls into view.
    (function () {
        const line = $('.seismo-line');
        if (!line) return;
        let seed = 7;
        const rand = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
        const W = 1200, MID = 70, N = 520;
        const events = [[0.30, 0.02, 9], [0.52, 0.025, 20], [0.70, 0.045, 58], [0.745, 0.05, 26]]; // [position, width, amplitude]
        let d = '';
        for (let i = 0; i <= N; i++) {
            const p = i / N;
            let amp = 3 + 5 * p;
            events.forEach(([c, w, a]) => { amp += a * Math.exp(-Math.pow((p - c) / w, 2)) * (p >= c ? 1 : 0.55); });
            amp *= 1 + 0.35 * Math.sin(p * 90);
            const y = MID + (rand() * 2 - 1) * amp;
            d += (i ? 'L' : 'M') + (p * W).toFixed(1) + ' ' + y.toFixed(1);
        }
        line.setAttribute('d', d);
    })();

    /* ================= Trailer ================= */
    // The poster is a plain link to YouTube. With JavaScript, pressing it swaps in the player right here
    // (youtube-nocookie, so nothing is loaded or stored until then).
    (function () {
        const link = $('[data-trailer]');
        if (!link) return;
        link.addEventListener('click', (e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // let "open in new tab" work
            e.preventDefault();
            const frame = link.closest('.fts-hero-frame');
            const f = document.createElement('iframe');
            f.className = 'trailer-frame';
            f.src = 'https://www.youtube-nocookie.com/embed/' + link.getAttribute('data-trailer') + '?autoplay=1&rel=0';
            f.title = link.textContent.trim();
            f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
            f.allowFullscreen = true;
            f.referrerPolicy = 'strict-origin-when-cross-origin';
            frame.appendChild(f);
            frame.classList.add('is-playing');
            f.focus();
        });
    })();

    /* ================= Latest release (read from GitHub; without it the links lead to the release list) ================= */
    (function () {
        const box = $('[data-release]');
        if (!box || !window.fetch) return;
        const set = (sel, text) => { const el = $(sel, box); if (el) { el.textContent = text; el.removeAttribute('data-i18n'); } };
        const locale = () => (document.documentElement.lang === 'tr' ? 'tr-TR' : 'en-GB');
        fetch('https://api.github.com/repos/Jelada-Studios/fts-geology/releases?per_page=10', { headers: { Accept: 'application/vnd.github+json' } })
            .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
            .then((list) => {
                // This page is the Forge one: the newest published release that carries the Forge jar
                // (not a slim, sources or NeoForge jar).
                const forgeJars = (r) => (r.assets || []).filter((a) => /^fts-geology-\d.*\.jar$/i.test(a.name)
                    && !/-(slim|sources)\.jar$/i.test(a.name) && !/neoforge/i.test(a.name));
                const published = (list || []).filter((r) => !r.draft);
                const rel = published.find((r) => forgeJars(r).length) || published[0];
                if (!rel) return;
                const jars = forgeJars(rel);
                const jar = jars[0];
                set('[data-rel-ver]', String(rel.tag_name || rel.name || '').replace(/^v/, ''));
                const pre = $('[data-rel-pre]', box);
                if (pre) pre.hidden = !rel.prerelease;
                if (rel.published_at) set('[data-rel-date]', new Date(rel.published_at).toLocaleDateString(locale(), { year: 'numeric', month: 'short', day: 'numeric' }));
                if (!jar) return;
                set('[data-rel-size]', (jar.size / 1e6).toFixed(1) + ' MB');
                set('[data-rel-dl]', jars.reduce((n, a) => n + (a.download_count || 0), 0).toLocaleString(locale()));
                const link = $('[data-rel-jar]', box);
                if (link && jar.browser_download_url) link.href = jar.browser_download_url;
                const sum = /^sha256:([0-9a-f]{64})$/i.exec(jar.digest || '');
                const btn = $('[data-rel-sha]', box);
                if (sum && btn) {
                    set('[data-rel-sha-text]', sum[1]);
                    btn.setAttribute('data-copy', sum[1]);
                    btn.setAttribute('aria-label', 'SHA-256 ' + sum[1]);
                    btn.disabled = false;
                }
            })
            .catch(() => {});
    })();

    /* ================= Gallery: large view ================= */
    (function () {
        const box = $('#lightbox');
        const links = $$('.gal-link');
        if (!box || !links.length || typeof box.showModal !== 'function') return;  // old browsers keep the plain links
        const img = $('[data-lb-img]', box);
        const avif = $('[data-lb-avif]', box);
        const cap = $('[data-lb-cap]', box);
        const count = $('[data-lb-count]', box);
        let at = 0;
        let opener = null;
        const show = (i) => {
            at = (i + links.length) % links.length;
            const link = links[at];
            const shot = $('img', link);
            const caption = link.parentElement.querySelector('figcaption');
            avif.srcset = link.getAttribute('data-avif');
            img.src = link.getAttribute('href');
            img.alt = shot.alt;
            cap.textContent = caption ? caption.textContent : shot.alt;
            count.textContent = (at + 1) + ' / ' + links.length;
            // warm the next shot
            const next = links[(at + 1) % links.length];
            const pre = new Image();
            pre.src = next.getAttribute('href');
        };
        links.forEach((link, i) => link.addEventListener('click', (e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            opener = link;
            show(i);
            document.documentElement.classList.add('lb-on');
            box.showModal();
        }));
        box.addEventListener('close', () => {
            document.documentElement.classList.remove('lb-on');
            if (opener) opener.focus({ preventScroll: true });
        });
        $('[data-lb-close]', box).addEventListener('click', () => box.close());
        $$('[data-lb-step]', box).forEach((b) => b.addEventListener('click', () => show(at + Number(b.getAttribute('data-lb-step')))));
        // a click on the dark ground (not on the shot or a button) closes it
        box.addEventListener('click', (e) => { if (e.target === box || e.target.classList.contains('lb-fig')) box.close(); });
        box.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1); }
        });
        // swipe on a phone
        let x0 = null;
        box.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') x0 = e.clientX; });
        box.addEventListener('pointerup', (e) => {
            if (x0 === null) return;
            const dx = e.clientX - x0;
            x0 = null;
            if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
        });
    })();

    /* ================= Copy buttons ================= */
    $$('[data-copy]').forEach((btn) => {
        const row = btn.closest('.cmd') || btn;
        let timer = 0;
        btn.addEventListener('click', async () => {
            const text = btn.getAttribute('data-copy');
            if (!text) return;
            let ok = false;
            try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
                // Older browsers: select the text in a hidden field and copy that
                const ta = document.createElement('textarea');
                ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
                document.body.appendChild(ta); ta.select();
                try { ok = document.execCommand('copy'); } catch (err) {}
                ta.remove();
            }
            if (!ok) return;
            row.classList.add('is-copied');
            // The checksum button has no visible state of its own: say it out loud
            const said = row === btn && btn.parentElement ? btn.parentElement.querySelector('[data-copy-state]') : null;
            if (said) {
                const d = (window.SITE_I18N || {})[document.documentElement.lang === 'tr' ? 'tr' : 'en'] || {};
                said.textContent = d['g.copied'] || 'Copied';
                setTimeout(() => { said.textContent = ''; }, 1800);
            }
            clearTimeout(timer);
            timer = setTimeout(() => row.classList.remove('is-copied'), 1800);
        });
    });
})();
