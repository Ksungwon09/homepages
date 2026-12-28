'use strict';

/**
 * Shared Rich Markdown+ Engine for blog.igise.kro.kr (Reader & Studio Preview).
 * Supports: GFM, KaTeX ($...$, $$...$$), Highlight.js code blocks with title & copy,
 * Mermaid diagrams, Callouts ([!NOTE/TIP/IMPORTANT/WARNING/CAUTION]),
 * Multi-Tab switchers (:::tabs / @tab), Collapsible details (:::details),
 * Theorem/Proof blocks (:::theorem, :::proof), Bookmark cards (:::card),
 * YouTube embeds (:::youtube), Footnotes ([^1]), ==highlight==, [[kbd]], ^sup^, ~sub~.
 */
(function (global) {
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (s.startsWith('/') || s.startsWith('#')) return s;
    try {
      const u = new URL(s);
      if (u.protocol === 'http:' || u.protocol === 'https:' || u.protocol === 'mailto:') {
        return u.toString();
      }
    } catch {
      return '';
    }
    return '';
  }

  function slugifyHeading(text, usedIds) {
    const base = String(text || '')
      .toLowerCase()
      .replace(/<[^>]+>/g, '')
      .replace(/[^a-z0-9가-힣\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-') || 'section';
    let slug = base;
    let n = 2;
    while (usedIds.has(slug)) {
      slug = `${base}-${n++}`;
    }
    usedIds.add(slug);
    return slug;
  }

  function renderCodeHtml(langRaw, title, code) {
    const lang = (langRaw || '').toLowerCase().trim();
    if (lang === 'mermaid') {
      return `<div class="mermaid-block"><div class="mermaid">${escapeHtml(code)}</div></div>`;
    }

    let highlighted = escapeHtml(code);
    if (global.hljs) {
      try {
        if (lang && global.hljs.getLanguage(lang)) {
          highlighted = global.hljs.highlight(code, { language: lang, ignoreIllegals: true }).value;
        } else {
          highlighted = global.hljs.highlightAuto(code).value;
        }
      } catch {
        highlighted = escapeHtml(code);
      }
    }

    const encodedRaw = encodeURIComponent(code);
    const titleHtml = title ? `<span class="code-block__title">${escapeHtml(title)}</span>` : '';
    const langHtml = lang ? `<span class="code-block__lang">${escapeHtml(lang)}</span>` : '';

    return `
      <div class="code-block">
        <div class="code-block__head">
          <div class="code-block__meta">${titleHtml}${langHtml || '<span class="code-block__lang">TEXT</span>'}</div>
          <button type="button" class="code-copy-btn" data-copy-code="${encodedRaw}">복사</button>
        </div>
        <pre><code class="hljs language-${escapeHtml(lang || 'plaintext')}">${highlighted}</code></pre>
      </div>
    `;
  }

  function renderMath(expr, displayMode) {
    if (global.katex) {
      try {
        const html = global.katex.renderToString(expr.trim(), {
          displayMode,
          throwOnError: false,
          strict: false,
        });
        return displayMode ? `<div class="math-display">${html}</div>` : html;
      } catch {
        return escapeHtml(expr);
      }
    }
    return displayMode ? `<pre class="math-display">${escapeHtml(expr)}</pre>` : `<code>${escapeHtml(expr)}</code>`;
  }

  function preprocessCustomSyntax(markdown, placeholders, htmlWidgets) {
    let text = String(markdown || '').replace(/\r\n/g, '\n');

    const stash = (html) => {
      const token = `IGISEPH${placeholders.length}ENDPH`;
      placeholders.push(html);
      return token;
    };

    // 0. Extract working HTML sandbox blocks FIRST so inner HTML/CSS/JS is untouched
    text = text.replace(/^:::html([^\n]*)\n([\s\S]*?)^:::[ \t]*$/gm, (_m, opts, rawHtml) => {
      const optStr = String(opts || '').trim();
      const titleMatch = optStr.match(/title="([^"]+)"|title='([^']+)'/);
      const title = titleMatch ? titleMatch[1] || titleMatch[2] : '';
      const frameless = /\bframeless\b/i.test(optStr);
      const idx = htmlWidgets.length;
      htmlWidgets.push({ idx, title, frameless, rawHtml: rawHtml.trim() });
      return `\n\n${stash(`<div class="rich-html-slot" data-html-idx="${idx}"></div>`)}\n\n`;
    });

    // 1. Extract fenced code blocks (supports title="filename.py")
    text = text.replace(/^```([^\n]*)\n([\s\S]*?)^```[ \t]*$/gm, (_m, info, code) => {
      const infoStr = String(info || '').trim();
      const titleMatch = infoStr.match(/title="([^"]+)"|title='([^']+)'/);
      const title = titleMatch ? titleMatch[1] || titleMatch[2] : '';
      const lang = infoStr.replace(/title="[^"]+"|title='[^']+'/, '').trim().split(/\s+/)[0] || '';
      return `\n\n${stash(renderCodeHtml(lang, title, code.replace(/\n$/, '')))}\n\n`;
    });

    // 2. Protect inline code
    text = text.replace(/`([^`\n]+)`/g, (_m, code) => stash(`<code>${escapeHtml(code)}</code>`));

    // 3. Extract display math $$ ... $$
    text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_m, expr) => `\n\n${stash(renderMath(expr, true))}\n\n`);

    // 4. Extract inline math $...$ (avoids currency like $100)
    text = text.replace(/(?<!\\)\$([^\s$](?:[^$\n]*?[^\s$])?)\$/g, (m, expr) => {
      if (/^\d+(?:[.,]\d+)?$/.test(expr.trim())) return m;
      return stash(renderMath(expr, false));
    });

    // 5. Extract footnote definitions [^id]: ...
    const footnotes = [];
    const fnMap = new Map();
    text = text.replace(/^\[\^([^\]]+)\]:\s*(.+)$/gm, (_m, id, body) => {
      const key = id.trim();
      if (!fnMap.has(key)) {
        fnMap.set(key, { key, num: footnotes.length + 1, body: body.trim() });
        footnotes.push(fnMap.get(key));
      }
      return '';
    });

    // Replace inline footnote references [^id]
    text = text.replace(/\[\^([^\]]+)\]/g, (m, id) => {
      const fn = fnMap.get(id.trim());
      if (!fn) return m;
      return stash(
        `<sup><a class="fn-ref" id="fnref-${escapeHtml(fn.key)}" href="#fn-${escapeHtml(fn.key)}">[${fn.num}]</a></sup>`
      );
    });

    // 6. Custom single-line directives: :::card URL | Title | Desc  &  :::youtube ID
    text = text.replace(/^:::card\s+(.+)$/gm, (_m, line) => {
      const parts = line.split('|').map((s) => s.trim());
      const href = safeUrl(parts[0]);
      if (!href) return '';
      const title = parts[1] || href;
      const desc = parts[2] || '';
      return `\n\n${stash(
        `<a class="rich-card" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"><span class="rich-card__body"><span class="rich-card__title">${escapeHtml(
          title
        )}</span>${desc ? `<span class="rich-card__desc">${escapeHtml(desc)}</span>` : ''}<span class="rich-card__url">${escapeHtml(
          href
        )}</span></span><span class="rich-card__arrow" aria-hidden="true">↗</span></a>`
      )}\n\n`;
    });

    text = text.replace(/^:::youtube\s+([a-zA-Z0-9_-]{11})\s*$/gm, (_m, videoId) => {
      return `\n\n${stash(
        `<div class="rich-embed"><iframe src="https://www.youtube-nocookie.com/embed/${escapeHtml(
          videoId
        )}" title="YouTube video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`
      )}\n\n`;
    });

    // 7. Custom container blocks: :::tabs, :::details, :::theorem, :::proof, :::align
    const renderSubMd = (sub) => {
      const html = global.marked ? global.marked.parse(sub, { gfm: true, breaks: true }) : escapeHtml(sub);
      return html;
    };

    text = text.replace(/^:::align\s+(left|center|right)\s*\n([\s\S]*?)^:::[ \t]*$/gim, (_m, dir, body) => {
      const d = dir.toLowerCase();
      return `\n\n${stash(`<div class="rich-align rich-align--${d}">${renderSubMd(body.trim())}</div>`)}\n\n`;
    });

    text = text.replace(/^:::tabs\s*\n([\s\S]*?)^:::[ \t]*$/gm, (_m, body) => {
      const sections = [];
      const tabRegex = /^@tab\s+(.+)$/gm;
      let match;
      let lastIdx = 0;
      let lastLabel = null;
      while ((match = tabRegex.exec(body)) !== null) {
        if (lastLabel !== null) {
          sections.push({ label: lastLabel, content: body.slice(lastIdx, match.index).trim() });
        }
        lastLabel = match[1].trim();
        lastIdx = tabRegex.lastIndex;
      }
      if (lastLabel !== null) {
        sections.push({ label: lastLabel, content: body.slice(lastIdx).trim() });
      }
      if (sections.length === 0) return '';

      const groupId = `tabs-${placeholders.length}`;
      const buttons = sections
        .map(
          (s, idx) =>
            `<button type="button" class="rich-tabs__btn ${idx === 0 ? 'is-active' : ''}" data-tab-group="${groupId}" data-tab-idx="${idx}">${escapeHtml(
              s.label
            )}</button>`
        )
        .join('');
      const panels = sections
        .map(
          (s, idx) =>
            `<div class="rich-tabs__panel ${idx === 0 ? 'is-active' : ''}" data-tab-panel="${groupId}" data-tab-idx="${idx}">${renderSubMd(
              s.content
            )}</div>`
        )
        .join('');

      return `\n\n${stash(
        `<div class="rich-tabs"><div class="rich-tabs__bar" role="tablist">${buttons}</div>${panels}</div>`
      )}\n\n`;
    });

    text = text.replace(/^:::details\s*(.*?)\n([\s\S]*?)^:::[ \t]*$/gm, (_m, title, body) => {
      const summary = title.trim() || '자세히 보기';
      return `\n\n${stash(
        `<details class="rich-details"><summary>${escapeHtml(summary)}</summary><div class="rich-details__body">${renderSubMd(
          body.trim()
        )}</div></details>`
      )}\n\n`;
    });

    text = text.replace(/^:::theorem\s*(.*?)\n([\s\S]*?)^:::[ \t]*$/gm, (_m, title, body) => {
      const label = title.trim() ? `정리 · ${title.trim()}` : '정리 (Theorem)';
      return `\n\n${stash(
        `<section class="rich-theorem"><div class="rich-theorem__head">${escapeHtml(
          label
        )}</div><div class="rich-theorem__body">${renderSubMd(body.trim())}</div></section>`
      )}\n\n`;
    });

    text = text.replace(/^:::proof\s*(.*?)\n([\s\S]*?)^:::[ \t]*$/gm, (_m, title, body) => {
      const label = title.trim() || '증명 (Proof)';
      return `\n\n${stash(
        `<section class="rich-proof"><div class="rich-proof__head">${escapeHtml(
          label
        )}</div><div class="rich-proof__body">${renderSubMd(body.trim())}</div></section>`
      )}\n\n`;
    });

    // 8. Inline extras: ==highlight==, [[kbd]], ^sup^, ~sub~
    text = text.replace(/==([^=\n]+)==/g, (_m, inner) => stash(`<mark class="rich-mark">${escapeHtml(inner)}</mark>`));
    text = text.replace(/\[\[([^\]\n]+)\]\]/g, (_m, inner) => stash(`<kbd class="rich-kbd">${escapeHtml(inner)}</kbd>`));
    text = text.replace(/\^([^\s^\n]+)\^/g, (_m, inner) => stash(`<sup>${escapeHtml(inner)}</sup>`));
    text = text.replace(/(?<!~)~([^\s~\n]+)~(?!~)/g, (_m, inner) => stash(`<sub>${escapeHtml(inner)}</sub>`));

    return { text, footnotes };
  }

  function restorePlaceholders(html, placeholders) {
    // Run multiple passes in case nested blocks contain stashed code/math tokens
    let out = html;
    for (let pass = 0; pass < 3; pass++) {
      let changed = false;
      out = out.replace(/IGISEPH(\d+)ENDPH/g, (_m, idx) => {
        changed = true;
        return placeholders[Number(idx)] ?? '';
      });
      if (!changed) break;
    }
    return out;
  }

  function transformCalloutsAndEnhancements(container) {
    const CALLOUT_LABELS = {
      NOTE: '노트',
      TIP: '팁',
      IMPORTANT: '중요',
      WARNING: '주의',
      CAUTION: '경고',
      QUOTE: '인용',
    };

    // Transform > [!TYPE] Title blockquotes into editorial callouts
    container.querySelectorAll('blockquote').forEach((bq) => {
      const firstP = bq.querySelector('p');
      if (!firstP) return;
      const html = firstP.innerHTML.trim();
      const m = html.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION|QUOTE)\](?:[ \t]*([^\n<]*))?(?:<br\s*\/?>|\n)?([\s\S]*)$/i);
      if (!m) return;
      const type = m[1].toUpperCase();
      const customTitle = (m[2] || '').trim();
      const remainder = (m[3] || '').trim();

      const box = document.createElement('aside');
      box.className = `rich-callout rich-callout--${type.toLowerCase()}`;

      const titleEl = document.createElement('div');
      titleEl.className = 'rich-callout__title';
      titleEl.textContent = customTitle || CALLOUT_LABELS[type] || type;

      const bodyEl = document.createElement('div');
      bodyEl.className = 'rich-callout__body';
      if (remainder) {
        firstP.innerHTML = remainder;
      } else {
        firstP.remove();
      }
      while (bq.firstChild) {
        bodyEl.appendChild(bq.firstChild);
      }
      box.appendChild(titleEl);
      box.appendChild(bodyEl);
      bq.replaceWith(box);
    });

    // Wrap tables in scrollable container
    container.querySelectorAll('table').forEach((tbl) => {
      if (tbl.parentElement?.classList.contains('table-wrap')) return;
      const wrap = document.createElement('div');
      wrap.className = 'table-wrap';
      tbl.parentNode.insertBefore(wrap, tbl);
      wrap.appendChild(tbl);
    });

    // Convert standalone images into captioned clickable figures (supports ![caption|w=50%](url))
    container.querySelectorAll('p > img:only-child').forEach((img) => {
      const p = img.parentElement;
      if (!p || p.textContent.trim().length > 0) return;
      const fig = document.createElement('figure');
      fig.className = 'rich-figure';
      const clone = img.cloneNode(true);
      clone.setAttribute('loading', 'lazy');
      clone.setAttribute('data-lightbox', '1');

      let caption = clone.alt || '';
      const widthMatch = caption.match(/\|w=(\d{2,3}%|\d{2,3}px)\s*$/i);
      if (widthMatch) {
        const val = widthMatch[1];
        caption = caption.slice(0, widthMatch.index).trim();
        clone.alt = caption;
        clone.style.maxWidth = val;
      }

      fig.appendChild(clone);
      if (caption) {
        const cap = document.createElement('figcaption');
        cap.textContent = caption;
        fig.appendChild(cap);
      }
      p.replaceWith(fig);
    });

    // Build TOC + heading anchors
    const usedIds = new Set();
    const toc = [];
    container.querySelectorAll('h2, h3, h4').forEach((h) => {
      const text = h.textContent.trim();
      if (!text) return;
      const id = slugifyHeading(text, usedIds);
      h.id = id;
      const anchor = document.createElement('a');
      anchor.className = 'heading-anchor';
      anchor.href = `#${id}`;
      anchor.setAttribute('aria-label', `${text} 섹션 링크`);
      anchor.textContent = '#';
      h.appendChild(anchor);
      toc.push({ id, text, level: Number(h.tagName.slice(1)) });
    });

    return toc;
  }

  let htmlWidgetSeq = 0;
  let htmlMessageBound = false;

  function ensureHtmlResizeListener() {
    if (htmlMessageBound) return;
    htmlMessageBound = true;
    window.addEventListener('message', (e) => {
      const data = e.data;
      if (!data || data.type !== 'igise-html-height' || !data.id) return;
      const frame = document.querySelector(`iframe.rich-html-frame[data-widget-id="${CSS.escape(String(data.id))}"]`);
      if (!frame) return;
      const h = Math.max(48, Math.min(2400, Math.ceil(Number(data.height) || 120)));
      frame.style.height = `${h}px`;
    });
  }

  function buildSandboxedSrcdoc(rawHtml, widgetId) {
    const cs = getComputedStyle(document.documentElement);
    const paper = cs.getPropertyValue('--paper-pure').trim() || '#ffffff';
    const ink = cs.getPropertyValue('--ink').trim() || '#16263e';
    const sky = cs.getPropertyValue('--sky').trim() || '#2591e6';
    const rule = cs.getPropertyValue('--rule').trim() || 'rgba(22,38,62,0.12)';
    const safeId = JSON.stringify(widgetId);

    return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
<style>
  :root { --paper: ${paper}; --ink: ${ink}; --sky: ${sky}; --rule: ${rule}; }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0;
    background: transparent;
    color: var(--ink);
    font-family: 'Pretendard Variable', 'Pretendard', -apple-system, BlinkMacSystemFont, sans-serif;
    font-size: 15px; line-height: 1.6;
    overflow-x: auto;
  }
  .igise-widget-root { padding: 14px 16px; }
</style>
</head>
<body>
<div class="igise-widget-root" id="root">${rawHtml}</div>
<script>
(function(){
  var id = ${safeId};
  function send(){
    var h = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
    parent.postMessage({ type: 'igise-html-height', id: id, height: h }, '*');
  }
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(send).observe(document.body);
  }
  window.addEventListener('load', send);
  setTimeout(send, 60);
  setTimeout(send, 260);
})();
</script>
</body>
</html>`;
  }

  function mountHtmlWidgets(container, htmlWidgets) {
    if (!htmlWidgets || htmlWidgets.length === 0) return;
    ensureHtmlResizeListener();

    container.querySelectorAll('.rich-html-slot[data-html-idx]').forEach((slot) => {
      const idx = Number(slot.dataset.htmlIdx);
      const spec = htmlWidgets[idx];
      if (!spec) return;

      const widgetId = `w-${++htmlWidgetSeq}`;
      const wrap = document.createElement('div');
      wrap.className = spec.frameless ? 'rich-html-widget rich-html-widget--frameless' : 'rich-html-widget';

      if (!spec.frameless) {
        const head = document.createElement('div');
        head.className = 'rich-html-widget__head';
        head.innerHTML = `<span class="rich-html-widget__title">${escapeHtml(
          spec.title || 'Interactive HTML'
        )}</span><span class="rich-html-widget__badge">LIVE HTML</span>`;
        wrap.appendChild(head);
      }

      const iframe = document.createElement('iframe');
      iframe.className = 'rich-html-frame';
      iframe.setAttribute('data-widget-id', widgetId);
      iframe.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups');
      iframe.setAttribute('referrerpolicy', 'no-referrer');
      iframe.setAttribute('title', spec.title || 'Embedded interactive HTML');
      iframe.setAttribute('loading', 'lazy');
      iframe.srcdoc = buildSandboxedSrcdoc(spec.rawHtml, widgetId);
      wrap.appendChild(iframe);

      slot.replaceWith(wrap);
    });
  }

  function renderMarkdownInto(container, markdown) {
    const placeholders = [];
    const htmlWidgets = [];
    const { text, footnotes } = preprocessCustomSyntax(markdown, placeholders, htmlWidgets);
    const parsed = global.marked ? global.marked.parse(text, { gfm: true, breaks: true }) : escapeHtml(text);
    let restored = restorePlaceholders(parsed, placeholders);

    if (footnotes.length > 0) {
      const fnItems = footnotes
        .map(
          (fn) =>
            `<li id="fn-${escapeHtml(fn.key)}">${escapeHtml(fn.body)} <a class="fn-back" href="#fnref-${escapeHtml(
              fn.key
            )}" aria-label="본문으로 돌아가기">↩</a></li>`
        )
        .join('');
      restored += `<section class="rich-footnotes" aria-label="각주"><div class="rich-footnotes__title">Footnotes</div><ol>${fnItems}</ol></section>`;
    }

    // XSS sanitize while preserving KaTeX, Mermaid, Details, Tabs, safe spans/underline, and html-slot placeholders
    if (global.DOMPurify) {
      restored = global.DOMPurify.sanitize(restored, {
        ADD_TAGS: ['iframe', 'details', 'summary', 'mark', 'kbd', 'u', 'math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'msup', 'msub', 'mfrac', 'msqrt', 'mstyle', 'mtext', 'annotation'],
        ADD_ATTR: ['target', 'rel', 'allow', 'allowfullscreen', 'loading', 'data-copy-code', 'data-tab-group', 'data-tab-idx', 'data-tab-panel', 'data-lightbox', 'data-html-idx', 'aria-label', 'aria-hidden', 'role', 'xmlns', 'encoding'],
      });
    }

    container.innerHTML = restored;

    // Strip any iframe not pointing to youtube-nocookie.com BEFORE mounting trusted admin :::html widgets
    container.querySelectorAll('iframe').forEach((frame) => {
      const src = frame.getAttribute('src') || '';
      if (!/^https:\/\/www\.youtube-nocookie\.com\/embed\/[a-zA-Z0-9_-]{11}$/.test(src)) {
        frame.remove();
      }
    });

    // Mount sandboxed working HTML widgets (isolated opaque origin, auto-resizing)
    mountHtmlWidgets(container, htmlWidgets);

    const toc = transformCalloutsAndEnhancements(container);

    // Render Mermaid diagrams
    if (global.mermaid) {
      const isDusk = document.documentElement.getAttribute('data-theme') === 'dusk';
      try {
        global.mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: isDusk ? 'dark' : 'base',
          themeVariables: isDusk
            ? {
                primaryColor: '#22344d',
                primaryTextColor: '#e7eef7',
                primaryBorderColor: '#65bbf5',
                lineColor: '#65bbf5',
                secondaryColor: '#1b283c',
                tertiaryColor: '#172233',
              }
            : {
                primaryColor: '#eaf5fe',
                primaryTextColor: '#16263e',
                primaryBorderColor: '#2591e6',
                lineColor: '#2591e6',
                secondaryColor: '#f4f9fd',
                tertiaryColor: '#ffffff',
                fontFamily: 'Pretendard Variable, Pretendard, sans-serif',
              },
        });
        const nodes = container.querySelectorAll('.mermaid');
        if (nodes.length > 0) {
          global.mermaid.run({ nodes }).catch(() => {});
        }
      } catch {
        // Keep raw mermaid code readable if offline
      }
    }

    return { toc };
  }

  function bindProseInteractions(container) {
    if (container.dataset.proseBound === '1') return;
    container.dataset.proseBound = '1';

    container.addEventListener('click', async (e) => {
      // Copy code button
      const copyBtn = e.target.closest('[data-copy-code]');
      if (copyBtn) {
        const raw = decodeURIComponent(copyBtn.dataset.copyCode || '');
        try {
          await navigator.clipboard.writeText(raw);
          copyBtn.textContent = '복사됨 ✓';
          copyBtn.classList.add('is-copied');
          setTimeout(() => {
            copyBtn.textContent = '복사';
            copyBtn.classList.remove('is-copied');
          }, 1800);
        } catch {
          window.prompt('코드 복사:', raw);
        }
        return;
      }

      // Multi-tab switcher
      const tabBtn = e.target.closest('[data-tab-group]');
      if (tabBtn) {
        const group = tabBtn.dataset.tabGroup;
        const idx = tabBtn.dataset.tabIdx;
        container.querySelectorAll(`[data-tab-group="${group}"]`).forEach((b) => {
          b.classList.toggle('is-active', b.dataset.tabIdx === idx);
        });
        container.querySelectorAll(`[data-tab-panel="${group}"]`).forEach((p) => {
          p.classList.toggle('is-active', p.dataset.tabIdx === idx);
        });
        return;
      }

      // Image lightbox zoom
      const img = e.target.closest('img[data-lightbox]');
      if (img) {
        openLightbox(img.src, img.alt);
      }
    });
  }

  function openLightbox(src, alt) {
    let lb = document.getElementById('blogLightbox');
    if (!lb) {
      lb = document.createElement('div');
      lb.id = 'blogLightbox';
      lb.className = 'lightbox';
      lb.innerHTML = '<img alt="" /><div class="lightbox__caption"></div>';
      lb.addEventListener('click', () => lb.classList.remove('is-open'));
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') lb.classList.remove('is-open');
      });
      document.body.appendChild(lb);
    }
    lb.querySelector('img').src = src;
    lb.querySelector('img').alt = alt || '';
    lb.querySelector('.lightbox__caption').textContent = alt || '';
    lb.classList.add('is-open');
  }

  global.BlogRenderer = {
    escapeHtml,
    renderMarkdownInto,
    bindProseInteractions,
  };
})(window);
