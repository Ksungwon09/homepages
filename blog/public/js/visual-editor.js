'use strict';

/**
 * Human-Friendly Visual Block Editor for blog.igise.kro.kr/admin
 * Provides lossless two-way conversion between visual blocks and Markdown+ (content_md):
 *  - Paragraph / Heading rich text blocks (size, bold, italic, underline, strike, highlight, ink color, link, align, inline LaTeX)
 *  - Interactive Table builder (click cells to edit, add/remove rows & columns, alignment)
 *  - Image block (upload, drag/drop, URL, caption, 50%/75%/100% width)
 *  - Code box block (language selector, filename, code)
 *  - Working HTML block (:::html sandboxed live interactive preview)
 *  - Link Card, Callout, Collapsible Details, Simple LaTeX block, Divider, Raw Markdown/Mermaid block
 */
(function (global) {
  let blockUid = 0;

  const HTML_STARTERS = {
    blank: '',
    counter: `<style>
  .box { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
  .btn { background:#2591e6; color:#fff; border:0; border-radius:8px; padding:8px 14px; font-weight:600; cursor:pointer; }
  .btn:hover { background:#1672bf; }
</style>
<div class="box">
  <strong id="out">클릭 횟수: 0</strong>
  <button class="btn" id="inc" type="button">+1 올리기</button>
</div>
<script>
  let count = 0;
  document.getElementById('inc').addEventListener('click', () => {
    document.getElementById('out').textContent = '클릭 횟수: ' + (++count);
  });
</script>`,
    cards: `<style>
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:12px; }
  .c { border:1px solid rgba(22,38,62,0.12); border-radius:10px; padding:14px; background:#f4f9fd; }
  .c h4 { margin:0 0 6px; color:#1672bf; font-size:15px; }
  .c p { margin:0; font-size:13.5px; color:#445973; }
</style>
<div class="grid">
  <div class="c"><h4>항목 A</h4><p>원하는 커스텀 HTML 레이아웃을 자유롭게 배치하세요.</p></div>
  <div class="c"><h4>항목 B</h4><p>CSS와 JavaScript가 격리된 공간에서 안전하게 작동합니다.</p></div>
</div>`,
    calc: `<style>
  .row { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
  input { width:90px; padding:6px 8px; border:1px solid #cbd8e6; border-radius:6px; font-size:14px; }
  .res { font-weight:700; color:#1672bf; }
</style>
<div class="row">
  <input id="a" type="number" value="12" /> <span>×</span>
  <input id="b" type="number" value="8" /> <span>=</span>
  <span class="res" id="r">96</span>
</div>
<script>
  const a = document.getElementById('a'), b = document.getElementById('b'), r = document.getElementById('r');
  const calc = () => { r.textContent = (Number(a.value) || 0) * (Number(b.value) || 0); };
  a.addEventListener('input', calc); b.addEventListener('input', calc);
</script>`,
  };

  const CODE_LANGS = [
    'python', 'javascript', 'typescript', 'cpp', 'c', 'html', 'css',
    'bash', 'sql', 'json', 'yaml', 'rust', 'go', 'java', 'lean', 'markdown', 'plaintext',
  ];

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function nextId() {
    return `blk-${++blockUid}`;
  }

  /* ========================================================================
     Inline Rich HTML <-> Markdown Conversion (clean & safe)
     ======================================================================== */
  function inlineMdToHtml(md) {
    let s = String(md || '');
    // Preserve allowed rich spans/underline before escaping unknown angle brackets
    const kept = [];
    const keep = (tag) => {
      const k = `@@KEEP${kept.length}@@`;
      kept.push(tag);
      return k;
    };
    s = s.replace(/<\/?(?:u|mark|kbd|sup|sub)\b[^>]*>/gi, (m) => keep(m));
    s = s.replace(/<span\s+class="([^"]+)"\s*>/gi, (_m, cls) => {
      const safe = cls
        .split(/\s+/)
        .filter((c) => /^(fs-(sm|lg|xl)|tc-(sky|meadow|sun|coral|muted))$/.test(c))
        .join(' ');
      return safe ? keep(`<span class="${safe}">`) : '';
    });
    s = s.replace(/<\/span>/gi, () => keep('</span>'));

    s = esc(s);
    // Inline code
    s = s.replace(/`([^`\n]+)`/g, (_m, c) => `<code>${c}</code>`);
    // Links [text](url)
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*|mailto:[^)\s]+)\)/g, (_m, txt, url) => {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer">${txt}</a>`;
    });
    // Bold, Italic, Strike, Highlight, Kbd
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
    s = s.replace(/==([^=\n]+)==/g, '<mark class="rich-mark">$1</mark>');
    s = s.replace(/\[\[([^\]\n]+)\]\]/g, '<kbd class="rich-kbd">$1</kbd>');
    s = s.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>');
    s = s.replace(/\n/g, '<br>');

    kept.forEach((tag, i) => {
      s = s.replace(`@@KEEP${i}@@`, tag);
    });
    return s;
  }

  function domNodeToInlineMd(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.nodeValue || '';
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const tag = node.tagName.toLowerCase();
    const inner = Array.from(node.childNodes).map(domNodeToInlineMd).join('');

    if (tag === 'br') return '\n';
    if (tag === 'strong' || tag === 'b') return inner ? `**${inner}**` : '';
    if (tag === 'em' || tag === 'i') return inner ? `*${inner}*` : '';
    if (tag === 'del' || tag === 's' || tag === 'strike') return inner ? `~~${inner}~~` : '';
    if (tag === 'u') return inner ? `<u>${inner}</u>` : '';
    if (tag === 'mark') return inner ? `==${inner}==` : '';
    if (tag === 'kbd') return inner ? `[[${inner}]]` : '';
    if (tag === 'code') return inner ? `\`${inner}\`` : '';
    if (tag === 'sup') return inner ? `^${inner}^` : '';
    if (tag === 'sub') return inner ? `~${inner}~` : '';
    if (tag === 'a') {
      const href = node.getAttribute('href') || '';
      return href ? `[${inner || href}](${href})` : inner;
    }
    if (tag === 'span') {
      const cls = (node.getAttribute('class') || '')
        .split(/\s+/)
        .filter((c) => /^(fs-(sm|lg|xl)|tc-(sky|meadow|sun|coral|muted))$/.test(c))
        .join(' ');
      if (cls && inner) return `<span class="${cls}">${inner}</span>`;
      return inner;
    }
    if (tag === 'div' || tag === 'p') {
      return inner ? `\n${inner}` : '';
    }
    return inner;
  }

  function richHtmlToInlineMd(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = html || '';
    return Array.from(tmp.childNodes)
      .map(domNodeToInlineMd)
      .join('')
      .replace(/^\n+/, '')
      .replace(/\n{3,}/g, '\n\n')
      .trimEnd();
  }

  /* ========================================================================
     Markdown -> Visual Blocks Parser (lossless!)
     ======================================================================== */
  function parseTableLines(lines) {
    const splitRow = (line) =>
      line
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim());

    const headers = splitRow(lines[0]);
    const aligns = splitRow(lines[1]).map((sep) => {
      const left = sep.startsWith(':');
      const right = sep.endsWith(':');
      if (left && right) return 'center';
      if (right) return 'right';
      return 'left';
    });
    const rows = lines.slice(2).map(splitRow);
    const colCount = Math.max(headers.length, 2);
    while (headers.length < colCount) headers.push('');
    while (aligns.length < colCount) aligns.push('left');
    rows.forEach((r) => {
      while (r.length < colCount) r.push('');
    });
    if (rows.length === 0) rows.push(Array(colCount).fill(''));
    return { headers, aligns, rows };
  }

  function parseMarkdownToBlocks(markdown) {
    const text = String(markdown || '').replace(/\r\n/g, '\n').trim();
    if (!text) {
      return [{ id: nextId(), type: 'paragraph', html: '', align: 'left' }];
    }

    const lines = text.split('\n');
    const blocks = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      if (!line.trim()) {
        i += 1;
        continue;
      }

      // 1. Working HTML block :::html ... :::
      if (/^:::html\b/i.test(line)) {
        const opts = line.replace(/^:::html/i, '').trim();
        const titleMatch = opts.match(/title="([^"]+)"|title='([^']+)'/);
        const title = titleMatch ? titleMatch[1] || titleMatch[2] : '';
        const frameless = /\bframeless\b/i.test(opts);
        const body = [];
        i += 1;
        while (i < lines.length && !/^:::[ \t]*$/.test(lines[i])) {
          body.push(lines[i++]);
        }
        i += 1;
        blocks.push({ id: nextId(), type: 'html', title, frameless, code: body.join('\n') });
        continue;
      }

      // 2. Align block :::align left|center|right ... :::
      const alignMatch = line.match(/^:::align\s+(left|center|right)\s*$/i);
      if (alignMatch) {
        const align = alignMatch[1].toLowerCase();
        const body = [];
        i += 1;
        while (i < lines.length && !/^:::[ \t]*$/.test(lines[i])) {
          body.push(lines[i++]);
        }
        i += 1;
        blocks.push({ id: nextId(), type: 'paragraph', align, html: inlineMdToHtml(body.join('\n').trim()) });
        continue;
      }

      // 3. Details block :::details Title ... :::
      if (/^:::details\b/i.test(line)) {
        const title = line.replace(/^:::details/i, '').trim();
        const body = [];
        i += 1;
        while (i < lines.length && !/^:::[ \t]*$/.test(lines[i])) {
          body.push(lines[i++]);
        }
        i += 1;
        blocks.push({ id: nextId(), type: 'details', title, body: body.join('\n').trim() });
        continue;
      }

      // 4. Other multi-line custom directives (:::tabs, :::theorem, :::proof) -> raw markdown block (lossless!)
      if (/^:::(tabs|theorem|proof)\b/i.test(line)) {
        const raw = [line];
        i += 1;
        while (i < lines.length) {
          raw.push(lines[i]);
          if (/^:::[ \t]*$/.test(lines[i])) {
            i += 1;
            break;
          }
          i += 1;
        }
        blocks.push({ id: nextId(), type: 'markdown', raw: raw.join('\n') });
        continue;
      }

      // 5. Link card :::card URL | Title | Desc
      if (/^:::card\s+/.test(line)) {
        const parts = line.replace(/^:::card\s+/, '').split('|').map((s) => s.trim());
        blocks.push({
          id: nextId(),
          type: 'card',
          url: parts[0] || '',
          title: parts[1] || '',
          desc: parts[2] || '',
        });
        i += 1;
        continue;
      }

      // 6. YouTube :::youtube ID -> raw markdown block
      if (/^:::youtube\s+/.test(line)) {
        blocks.push({ id: nextId(), type: 'markdown', raw: line });
        i += 1;
        continue;
      }

      // 7. Fenced code block (```lang title="...") or mermaid
      if (/^```/.test(line)) {
        const info = line.slice(3).trim();
        const body = [];
        const startLine = line;
        i += 1;
        while (i < lines.length && !/^```[ \t]*$/.test(lines[i])) {
          body.push(lines[i++]);
        }
        i += 1;
        const lang = info.replace(/title="[^"]+"|title='[^']+'/, '').trim().split(/\s+/)[0] || '';
        if (lang.toLowerCase() === 'mermaid') {
          blocks.push({ id: nextId(), type: 'markdown', raw: `${startLine}\n${body.join('\n')}\n\`\`\`` });
        } else {
          const tMatch = info.match(/title="([^"]+)"|title='([^']+)'/);
          blocks.push({
            id: nextId(),
            type: 'code',
            lang: lang || 'plaintext',
            title: tMatch ? tMatch[1] || tMatch[2] : '',
            code: body.join('\n'),
          });
        }
        continue;
      }

      // 8. Display LaTeX math $$ ... $$
      if (/^\$\$[ \t]*$/.test(line)) {
        const body = [];
        i += 1;
        while (i < lines.length && !/^\$\$[ \t]*$/.test(lines[i])) {
          body.push(lines[i++]);
        }
        i += 1;
        blocks.push({ id: nextId(), type: 'math', expr: body.join('\n').trim() });
        continue;
      }

      // 9. Divider ---
      if (/^(-{3,}|\*{3,}|_{3,})[ \t]*$/.test(line)) {
        blocks.push({ id: nextId(), type: 'divider' });
        i += 1;
        continue;
      }

      // 10. Heading ## / ### / ####
      const hMatch = line.match(/^(#{2,4})\s+(.+)$/);
      if (hMatch) {
        blocks.push({
          id: nextId(),
          type: 'heading',
          level: hMatch[1].length,
          text: hMatch[2].trim(),
        });
        i += 1;
        continue;
      }

      // 11. Standalone image ![caption|w=75%](url)
      const imgMatch = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
      if (imgMatch) {
        let caption = imgMatch[1] || '';
        let width = '100%';
        const wm = caption.match(/\|w=(\d{2,3}%)\s*$/i);
        if (wm) {
          width = wm[1];
          caption = caption.slice(0, wm.index).trim();
        }
        blocks.push({ id: nextId(), type: 'image', url: imgMatch[2], caption, width });
        i += 1;
        continue;
      }

      // 12. Callout > [!NOTE] Title
      const calloutMatch = line.match(/^>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION|QUOTE)\](?:\s*(.*))?$/i);
      if (calloutMatch) {
        const kind = calloutMatch[1].toUpperCase();
        const title = (calloutMatch[2] || '').trim();
        const body = [];
        i += 1;
        while (i < lines.length && /^>/.test(lines[i])) {
          body.push(lines[i].replace(/^>\s?/, ''));
          i += 1;
        }
        blocks.push({ id: nextId(), type: 'callout', kind, title, body: body.join('\n').trim() });
        continue;
      }

      // 13. GFM Table
      if (
        line.includes('|') &&
        i + 1 < lines.length &&
        /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(lines[i + 1].trim())
      ) {
        const tLines = [line, lines[i + 1]];
        i += 2;
        while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
          tLines.push(lines[i++]);
        }
        const parsed = parseTableLines(tLines);
        blocks.push({ id: nextId(), type: 'table', ...parsed });
        continue;
      }

      // 14. Footnotes or lists/blockquotes -> preserve cleanly as markdown block if list/quote/footnote, else paragraph
      if (/^(\[\^[^\]]+\]:|\s*[-*+]\s|\s*\d+\.\s|>\s?)/.test(line)) {
        const raw = [line];
        i += 1;
        while (i < lines.length && lines[i].trim() !== '' && /^(\[\^[^\]]+\]:|\s*[-*+]\s|\s*\d+\.\s|>\s?|\s{2,})/.test(lines[i])) {
          raw.push(lines[i++]);
        }
        blocks.push({ id: nextId(), type: 'markdown', raw: raw.join('\n') });
        continue;
      }

      // 15. Normal Paragraph
      const pLines = [line];
      i += 1;
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !/^(#{1,6}\s|```|\$\$|:::|>\s|---|\*\*\*|\[\^|\s*[-*+]\s|\s*\d+\.\s|!\[)/.test(lines[i])
      ) {
        pLines.push(lines[i++]);
      }
      blocks.push({
        id: nextId(),
        type: 'paragraph',
        align: 'left',
        html: inlineMdToHtml(pLines.join('\n')),
      });
    }

    return blocks.length > 0 ? blocks : [{ id: nextId(), type: 'paragraph', html: '', align: 'left' }];
  }

  /* ========================================================================
     Visual Blocks -> Markdown Serializer
     ======================================================================== */
  function serializeBlocksToMarkdown(blocks) {
    const out = [];
    for (const b of blocks) {
      if (b.type === 'heading') {
        const hashes = '#'.repeat(Math.min(4, Math.max(2, Number(b.level) || 2)));
        const txt = String(b.text || '').trim();
        if (txt) out.push(`${hashes} ${txt}`);
      } else if (b.type === 'paragraph') {
        const md = richHtmlToInlineMd(b.html).trim();
        if (!md) continue;
        if (b.align && b.align !== 'left') {
          out.push(`:::align ${b.align}\n${md}\n:::`);
        } else {
          out.push(md);
        }
      } else if (b.type === 'table') {
        const cols = Math.max(1, (b.headers || []).length);
        const hCells = Array.from({ length: cols }, (_, idx) => String(b.headers[idx] || '').replace(/\|/g, '\\|'));
        const sepCells = Array.from({ length: cols }, (_, idx) => {
          const a = (b.aligns && b.aligns[idx]) || 'left';
          if (a === 'center') return ':---:';
          if (a === 'right') return '---:';
          return ':---';
        });
        const rowLines = (b.rows || []).map(
          (row) => `| ${Array.from({ length: cols }, (_, idx) => String(row[idx] || '').replace(/\|/g, '\\|')).join(' | ')} |`
        );
        out.push([`| ${hCells.join(' | ')} |`, `| ${sepCells.join(' | ')} |`, ...rowLines].join('\n'));
      } else if (b.type === 'image') {
        const url = String(b.url || '').trim();
        if (!url) continue;
        const cap = String(b.caption || '').trim();
        const w = b.width && b.width !== '100%' ? `|w=${b.width}` : '';
        out.push(`![${cap}${w}](${url})`);
      } else if (b.type === 'code') {
        const lang = String(b.lang || 'plaintext').trim();
        const titleAttr = b.title && b.title.trim() ? ` title="${b.title.trim().replace(/"/g, "'")}"` : '';
        out.push(`\`\`\`${lang}${titleAttr}\n${b.code || ''}\n\`\`\``);
      } else if (b.type === 'html') {
        const opts = [];
        if (b.title && b.title.trim()) opts.push(`title="${b.title.trim().replace(/"/g, "'")}"`);
        if (b.frameless) opts.push('frameless');
        const head = opts.length > 0 ? `:::html ${opts.join(' ')}` : ':::html';
        out.push(`${head}\n${b.code || ''}\n:::`);
      } else if (b.type === 'card') {
        const url = String(b.url || '').trim();
        if (!url) continue;
        const parts = [url, String(b.title || '').trim() || url];
        if (b.desc && b.desc.trim()) parts.push(b.desc.trim());
        out.push(`:::card ${parts.join(' | ')}`);
      } else if (b.type === 'callout') {
        const kind = b.kind || 'NOTE';
        const title = b.title && b.title.trim() ? ` ${b.title.trim()}` : '';
        const bodyLines = String(b.body || '')
          .split('\n')
          .map((l) => `> ${l}`)
          .join('\n');
        out.push(`> [!${kind}]${title}\n${bodyLines}`);
      } else if (b.type === 'details') {
        out.push(`:::details ${String(b.title || '자세히 보기').trim()}\n${b.body || ''}\n:::`);
      } else if (b.type === 'math') {
        const expr = String(b.expr || '').trim();
        if (expr) out.push(`$$\n${expr}\n$$`);
      } else if (b.type === 'divider') {
        out.push('---');
      } else if (b.type === 'markdown') {
        const raw = String(b.raw || '').trim();
        if (raw) out.push(raw);
      }
    }
    return out.join('\n\n');
  }

  /* ========================================================================
     Visual Block Editor UI Controller
     ======================================================================== */
  function createVisualEditor({ rootEl, onChange, onUploadImage, onShowToast, onRequestLink }) {
    let blocks = [];
    let activeEditable = null;
    let savedRange = null;

    function notify() {
      if (typeof onChange === 'function') {
        onChange(serializeBlocksToMarkdown(blocks));
      }
    }

    function saveSelection() {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      const editable = range.commonAncestorContainer.nodeType === 1
        ? range.commonAncestorContainer.closest('.vb-richtext')
        : range.commonAncestorContainer.parentElement?.closest('.vb-richtext');
      if (editable && rootEl.contains(editable)) {
        activeEditable = editable;
        savedRange = range.cloneRange();
      }
    }

    function restoreSelection() {
      if (!activeEditable || !rootEl.contains(activeEditable)) return false;
      activeEditable.focus();
      if (savedRange) {
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(savedRange);
      }
      return true;
    }

    function syncEditableBlock(editableEl) {
      const card = editableEl.closest('[data-block-id]');
      if (!card) return;
      const blk = blocks.find((b) => b.id === card.dataset.blockId);
      if (blk && blk.type === 'paragraph') {
        blk.html = editableEl.innerHTML;
        notify();
      }
    }

    function wrapSelectionWith(tagName, className = '') {
      if (!restoreSelection()) {
        onShowToast?.('먼저 글 문단 블록에서 텍스트를 선택해 주세요.', true);
        return;
      }
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
        onShowToast?.('강조할 글자를 드래그해서 선택해 주세요.', true);
        return;
      }
      const range = sel.getRangeAt(0);
      const wrapper = document.createElement(tagName);
      if (className) wrapper.className = className;
      try {
        range.surroundContents(wrapper);
      } catch {
        const frag = range.extractContents();
        wrapper.appendChild(frag);
        range.insertNode(wrapper);
      }
      sel.removeAllRanges();
      const nextRange = document.createRange();
      nextRange.selectNodeContents(wrapper);
      sel.addRange(nextRange);
      savedRange = nextRange.cloneRange();
      syncEditableBlock(activeEditable);
    }

    function insertLink(rawUrl, rawLabel) {
      const url = String(rawUrl || '').trim();
      if (!url || !/^https?:\/\/|^mailto:|^\//i.test(url)) {
        onShowToast?.('유효한 URL(https://... 또는 mailto:...)을 입력해 주세요.', true);
        return false;
      }
      if (!restoreSelection()) {
        onShowToast?.('먼저 글 문단 블록을 클릭해 주세요.', true);
        return false;
      }
      const sel = window.getSelection();
      const label = String(rawLabel || '').trim() || (sel ? sel.toString().trim() : '') || url;
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = label;
      const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : document.createRange();
      if (!sel || sel.rangeCount === 0) {
        range.selectNodeContents(activeEditable);
        range.collapse(false);
      }
      range.deleteContents();
      range.insertNode(a);
      range.setStartAfter(a);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      savedRange = range.cloneRange();
      syncEditableBlock(activeEditable);
      return true;
    }

    function applyInlineCommand(cmd, val = null) {
      if (!restoreSelection()) {
        onShowToast?.('먼저 글 문단 블록을 클릭해 주세요.', true);
        return;
      }
      if (cmd === 'mark') return wrapSelectionWith('mark', 'rich-mark');
      if (cmd === 'code') return wrapSelectionWith('code');
      if (cmd === 'kbd') return wrapSelectionWith('kbd', 'rich-kbd');
      if (cmd === 'size') {
        if (!val || val === 'md') {
          document.execCommand('removeFormat');
          syncEditableBlock(activeEditable);
          return;
        }
        return wrapSelectionWith('span', `fs-${val}`);
      }
      if (cmd === 'color') {
        if (!val || val === 'default') {
          document.execCommand('removeFormat');
          syncEditableBlock(activeEditable);
          return;
        }
        return wrapSelectionWith('span', `tc-${val}`);
      }
      if (cmd === 'link') {
        const sel = window.getSelection();
        const curText = sel ? sel.toString().trim() : '';
        if (typeof onRequestLink === 'function') {
          onRequestLink(curText);
        }
        return;
      }
      if (cmd === 'align') {
        const card = activeEditable.closest('[data-block-id]');
        const blk = card && blocks.find((b) => b.id === card.dataset.blockId);
        if (blk && blk.type === 'paragraph') {
          blk.align = val || 'left';
          activeEditable.style.textAlign = blk.align;
          notify();
        }
        return;
      }

      document.execCommand(cmd, false, val);
      syncEditableBlock(activeEditable);
    }

    function addBlock(type, afterId = null) {
      let blk;
      switch (type) {
        case 'heading':
          blk = { id: nextId(), type: 'heading', level: 2, text: '' };
          break;
        case 'table':
          blk = {
            id: nextId(),
            type: 'table',
            headers: ['항목', '내용', '비고'],
            aligns: ['left', 'left', 'left'],
            rows: [
              ['예시 1', '값을 입력하세요', ''],
              ['예시 2', '값을 입력하세요', ''],
            ],
          };
          break;
        case 'image':
          blk = { id: nextId(), type: 'image', url: '', caption: '', width: '100%' };
          break;
        case 'code':
          blk = { id: nextId(), type: 'code', lang: 'python', title: '', code: '' };
          break;
        case 'html':
          blk = { id: nextId(), type: 'html', title: '인터랙티브 위젯', frameless: false, code: HTML_STARTERS.counter };
          break;
        case 'card':
          blk = { id: nextId(), type: 'card', url: 'https://igise.kro.kr', title: '', desc: '' };
          break;
        case 'callout':
          blk = { id: nextId(), type: 'callout', kind: 'TIP', title: '', body: '' };
          break;
        case 'details':
          blk = { id: nextId(), type: 'details', title: '펼쳐서 자세히 보기', body: '' };
          break;
        case 'math':
          blk = { id: nextId(), type: 'math', expr: '\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}' };
          break;
        case 'divider':
          blk = { id: nextId(), type: 'divider' };
          break;
        case 'markdown':
          blk = { id: nextId(), type: 'markdown', raw: '```mermaid\nflowchart LR\n    A["시작"] --> B["완료"]\n```' };
          break;
        default:
          blk = { id: nextId(), type: 'paragraph', html: '', align: 'left' };
      }

      if (afterId) {
        const idx = blocks.findIndex((b) => b.id === afterId);
        if (idx !== -1) blocks.splice(idx + 1, 0, blk);
        else blocks.push(blk);
      } else {
        blocks.push(blk);
      }
      render();
      notify();

      const el = rootEl.querySelector(`[data-block-id="${blk.id}"] .vb-focus-target`);
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    function renderBlockBody(b) {
      if (b.type === 'heading') {
        return `
          <div class="vb-heading-row">
            <select class="select vb-level-sel" data-prop="level" aria-label="제목 크기">
              <option value="2" ${b.level === 2 ? 'selected' : ''}>제목 2 (H2)</option>
              <option value="3" ${b.level === 3 ? 'selected' : ''}>제목 3 (H3)</option>
              <option value="4" ${b.level === 4 ? 'selected' : ''}>제목 4 (H4)</option>
            </select>
            <input class="input vb-heading-input vb-focus-target" data-prop="text" type="text" value="${esc(
              b.text
            )}" placeholder="소제목을 입력하세요" />
          </div>
        `;
      }

      if (b.type === 'paragraph') {
        return `
          <div
            class="vb-richtext vb-focus-target"
            contenteditable="true"
            role="textbox"
            aria-multiline="true"
            data-placeholder="내용을 입력하세요. 글자를 드래그해 상단 바에서 크기·강조·색상·링크를 적용하거나, $수식$을 바로 적을 수 있습니다."
            style="text-align: ${esc(b.align || 'left')};"
          >${b.html || ''}</div>
        `;
      }

      if (b.type === 'table') {
        const alignCycle = { left: '좌', center: '중', right: '우' };
        const ths = b.headers
          .map(
            (h, cIdx) => `
            <th>
              <div class="vb-th-cell">
                <input class="vb-cell-input vb-cell-input--head" data-table-head="${cIdx}" value="${esc(
              h
            )}" placeholder="열 ${cIdx + 1}" />
                <button type="button" class="vb-align-btn" data-table-align="${cIdx}" title="열 정렬 변경">${
              alignCycle[b.aligns[cIdx] || 'left']
            }</button>
              </div>
            </th>`
          )
          .join('');
        const trs = b.rows
          .map(
            (row, rIdx) => `
            <tr>
              ${row
                .map(
                  (cell, cIdx) =>
                    `<td><input class="vb-cell-input" data-table-cell="${rIdx}:${cIdx}" value="${esc(
                      cell
                    )}" style="text-align:${esc(b.aligns[cIdx] || 'left')};" placeholder="입력" /></td>`
                )
                .join('')}
            </tr>`
          )
          .join('');

        return `
          <div class="vb-table-tools">
            <button type="button" class="btn btn--ghost btn--sm" data-table-act="addRow">+ 행 추가</button>
            <button type="button" class="btn btn--ghost btn--sm" data-table-act="delRow">- 행 삭제</button>
            <button type="button" class="btn btn--ghost btn--sm" data-table-act="addCol">+ 열 추가</button>
            <button type="button" class="btn btn--ghost btn--sm" data-table-act="delCol">- 열 삭제</button>
          </div>
          <div class="vb-table-scroll">
            <table class="vb-table">
              <thead><tr>${ths}</tr></thead>
              <tbody>${trs}</tbody>
            </table>
          </div>
        `;
      }

      if (b.type === 'image') {
        return `
          <div class="vb-image-grid">
            <div class="vb-image-controls">
              <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
                <button type="button" class="btn btn--sky btn--sm" data-img-upload>이미지 파일 업로드</button>
                <input type="file" class="hidden" data-img-file accept="image/png,image/jpeg,image/webp,image/gif,image/avif" />
                <select class="select" style="width:auto;" data-prop="width" aria-label="이미지 너비">
                  <option value="100%" ${b.width === '100%' ? 'selected' : ''}>너비 100% (전체)</option>
                  <option value="75%" ${b.width === '75%' ? 'selected' : ''}>너비 75% (보통)</option>
                  <option value="50%" ${b.width === '50%' ? 'selected' : ''}>너비 50% (작게)</option>
                </select>
              </div>
              <input class="input vb-focus-target" data-prop="url" type="text" value="${esc(
                b.url
              )}" placeholder="이미지 URL (/uploads/... 또는 https://...)" />
              <input class="input" data-prop="caption" type="text" value="${esc(
                b.caption
              )}" placeholder="이미지 아래 설명(캡션, 선택)" />
            </div>
            ${
              b.url
                ? `<div class="vb-image-preview"><img src="${esc(b.url)}" alt="${esc(b.caption)}" style="max-width:${esc(
                    b.width || '100%'
                  )};" /></div>`
                : '<div class="vb-image-empty">파일을 업로드하거나 이미지 URL을 입력하면 미리보기가 표시됩니다.</div>'
            }
          </div>
        `;
      }

      if (b.type === 'code') {
        const opts = CODE_LANGS.map(
          (l) => `<option value="${l}" ${b.lang === l ? 'selected' : ''}>${l}</option>`
        ).join('');
        return `
          <div class="vb-inline-row">
            <select class="select" style="max-width:160px;" data-prop="lang" aria-label="언어">${opts}</select>
            <input class="input" data-prop="title" type="text" value="${esc(
              b.title
            )}" placeholder="파일명 (선택, 예: main.py)" />
          </div>
          <textarea class="textarea vb-mono vb-focus-target" rows="6" data-prop="code" placeholder="여기에 코드를 붙여넣으세요…">${esc(
            b.code
          )}</textarea>
        `;
      }

      if (b.type === 'html') {
        return `
          <div class="vb-inline-row">
            <input class="input" data-prop="title" type="text" value="${esc(
              b.title
            )}" placeholder="위젯 제목 (예: 인터랙티브 데모)" />
            <select class="select" style="max-width:170px;" data-html-starter aria-label="HTML 템플릿 불러오기">
              <option value="">템플릿 선택…</option>
              <option value="counter">인터랙티브 카운터</option>
              <option value="cards">2단 커스텀 카드</option>
              <option value="calc">미니 곱셈 계산기</option>
              <option value="blank">비우기</option>
            </select>
            <label style="display:inline-flex;align-items:center;gap:0.35rem;font-size:0.8rem;white-space:nowrap;">
              <input type="checkbox" data-prop-check="frameless" ${b.frameless ? 'checked' : ''} />
              <span>테두리 숨김</span>
            </label>
          </div>
          <textarea class="textarea vb-mono vb-focus-target" rows="6" data-prop="code" placeholder="<div>작동하는 HTML, <style>, <script>를 자유롭게 작성하세요</div>">${esc(
            b.code
          )}</textarea>
          <div class="vb-live-box">
            <div class="vb-live-box__label">실제 작동 미리보기 (격리 샌드박스)</div>
            <div class="vb-html-preview" data-html-preview></div>
          </div>
        `;
      }

      if (b.type === 'card') {
        return `
          <div class="vb-card-fields">
            <input class="input vb-focus-target" data-prop="url" type="url" value="${esc(b.url)}" placeholder="https://..." />
            <input class="input" data-prop="title" type="text" value="${esc(b.title)}" placeholder="링크 카드 제목" />
            <input class="input" data-prop="desc" type="text" value="${esc(b.desc)}" placeholder="한 줄 설명 (선택)" />
          </div>
        `;
      }

      if (b.type === 'callout') {
        return `
          <div class="vb-inline-row">
            <select class="select" style="max-width:160px;" data-prop="kind" aria-label="콜아웃 종류">
              <option value="NOTE" ${b.kind === 'NOTE' ? 'selected' : ''}>노트 (NOTE)</option>
              <option value="TIP" ${b.kind === 'TIP' ? 'selected' : ''}>팁 (TIP)</option>
              <option value="IMPORTANT" ${b.kind === 'IMPORTANT' ? 'selected' : ''}>중요 (IMPORTANT)</option>
              <option value="WARNING" ${b.kind === 'WARNING' ? 'selected' : ''}>주의 (WARNING)</option>
              <option value="CAUTION" ${b.kind === 'CAUTION' ? 'selected' : ''}>경고 (CAUTION)</option>
            </select>
            <input class="input" data-prop="title" type="text" value="${esc(b.title)}" placeholder="콜아웃 제목" />
          </div>
          <textarea class="textarea vb-focus-target" rows="3" data-prop="body" placeholder="강조할 안내 내용을 입력하세요…">${esc(
            b.body
          )}</textarea>
        `;
      }

      if (b.type === 'details') {
        return `
          <input class="input" style="margin-bottom:0.5rem;" data-prop="title" type="text" value="${esc(
            b.title
          )}" placeholder="접혀있을 때 보일 제목" />
          <textarea class="textarea vb-focus-target" rows="3" data-prop="body" placeholder="펼쳤을 때 보일 내용 (마크다운 지원)…">${esc(
            b.body
          )}</textarea>
        `;
      }

      if (b.type === 'math') {
        return `
          <textarea class="textarea vb-mono vb-focus-target" rows="3" data-prop="expr" placeholder="LaTeX 수식을 그대로 입력하세요 (예: \\sum_{n=1}^{\\infty} \\frac{1}{n^2} = \\frac{\\pi^2}{6})">${esc(
            b.expr
          )}</textarea>
          <div class="vb-live-box">
            <div class="vb-live-box__label">KaTeX 수식 미리보기</div>
            <div class="vb-math-preview" data-math-preview></div>
          </div>
        `;
      }

      if (b.type === 'divider') {
        return '<div class="vb-divider-line" aria-label="구분선"></div>';
      }

      return `
        <textarea class="textarea vb-mono vb-focus-target" rows="5" data-prop="raw" placeholder="마크다운 / Mermaid / 멀티 탭 / 정리·증명 원본…">${esc(
          b.raw
        )}</textarea>
      `;
    }

    const TYPE_LABELS = {
      paragraph: '글 문단',
      heading: '제목',
      table: '표',
      image: '이미지',
      code: '코드 박스',
      html: '작동 HTML',
      card: '링크 카드',
      callout: '콜아웃',
      details: '접기/펼치기',
      math: 'LaTeX 수식',
      divider: '구분선',
      markdown: '마크다운/특수 블록',
    };

    function refreshLiveBlockPreview(card, b) {
      if (b.type === 'html') {
        const box = card.querySelector('[data-html-preview]');
        if (box && global.BlogRenderer) {
          const md = serializeBlocksToMarkdown([b]);
          global.BlogRenderer.renderMarkdownInto(box, md);
        }
      } else if (b.type === 'math') {
        const box = card.querySelector('[data-math-preview]');
        if (box) {
          if (global.katex) {
            try {
              box.innerHTML = global.katex.renderToString(b.expr || '', { displayMode: true, throwOnError: false });
            } catch {
              box.textContent = b.expr || '';
            }
          } else {
            box.textContent = b.expr || '';
          }
        }
      }
    }

    function render() {
      rootEl.innerHTML = blocks
        .map(
          (b, idx) => `
          <div class="vb-block" data-block-id="${b.id}" data-block-type="${b.type}">
            <div class="vb-block__head">
              <span class="vb-block__tag">${TYPE_LABELS[b.type] || b.type}</span>
              <div class="vb-block__actions">
                <button type="button" class="vb-mini-btn" data-insert-below title="이 블록 바로 아래에 새 문단 삽입">+ 문단</button>
                <button type="button" class="vb-mini-btn" data-dup-block title="블록 복제">복제</button>
                <button type="button" class="vb-mini-btn" data-move="-1" title="위로" ${idx === 0 ? 'disabled' : ''}>↑</button>
                <button type="button" class="vb-mini-btn" data-move="1" title="아래로" ${idx === blocks.length - 1 ? 'disabled' : ''}>↓</button>
                <button type="button" class="vb-mini-btn vb-mini-btn--del" data-del-block title="삭제">삭제</button>
              </div>
            </div>
            <div class="vb-block__body">${renderBlockBody(b)}</div>
          </div>
        `
        )
        .join('');

      // Mount live previews for html & math blocks
      blocks.forEach((b) => {
        if (b.type === 'html' || b.type === 'math') {
          const card = rootEl.querySelector(`[data-block-id="${b.id}"]`);
          if (card) refreshLiveBlockPreview(card, b);
        }
      });
    }

    // Event delegation on visual canvas
    rootEl.addEventListener('mouseup', saveSelection);
    rootEl.addEventListener('keyup', saveSelection);
    rootEl.addEventListener('focusin', (e) => {
      const rt = e.target.closest('.vb-richtext');
      if (rt) activeEditable = rt;
    });

    let liveTimer = null;
    rootEl.addEventListener('input', (e) => {
      const card = e.target.closest('[data-block-id]');
      if (!card) return;
      const b = blocks.find((x) => x.id === card.dataset.blockId);
      if (!b) return;

      if (e.target.classList.contains('vb-richtext')) {
        b.html = e.target.innerHTML;
        saveSelection();
        notify();
        return;
      }

      if (e.target.dataset.prop) {
        b[e.target.dataset.prop] = e.target.value;
        notify();
        if (b.type === 'html' || b.type === 'math') {
          clearTimeout(liveTimer);
          liveTimer = setTimeout(() => refreshLiveBlockPreview(card, b), 260);
        } else if (b.type === 'image' && e.target.dataset.prop === 'url') {
          clearTimeout(liveTimer);
          liveTimer = setTimeout(render, 350);
        }
        return;
      }

      if (e.target.dataset.tableHead !== undefined) {
        b.headers[Number(e.target.dataset.tableHead)] = e.target.value;
        notify();
        return;
      }

      if (e.target.dataset.tableCell !== undefined) {
        const [r, c] = e.target.dataset.tableCell.split(':').map(Number);
        if (b.rows[r]) b.rows[r][c] = e.target.value;
        notify();
      }
    });

    rootEl.addEventListener('change', async (e) => {
      const card = e.target.closest('[data-block-id]');
      if (!card) return;
      const b = blocks.find((x) => x.id === card.dataset.blockId);
      if (!b) return;

      if (e.target.dataset.propCheck) {
        b[e.target.dataset.propCheck] = e.target.checked;
        notify();
        refreshLiveBlockPreview(card, b);
        return;
      }

      if (e.target.dataset.prop === 'level') {
        b.level = Number(e.target.value) || 2;
        notify();
        return;
      }

      if (e.target.dataset.prop === 'width' && b.type === 'image') {
        b.width = e.target.value;
        render();
        notify();
        return;
      }

      if (e.target.hasAttribute('data-html-starter')) {
        const key = e.target.value;
        if (key && Object.prototype.hasOwnProperty.call(HTML_STARTERS, key)) {
          b.code = HTML_STARTERS[key];
          render();
          notify();
        }
        return;
      }

      if (e.target.hasAttribute('data-img-file') && onUploadImage) {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const url = await onUploadImage(file);
          b.url = url;
          if (!b.caption) b.caption = file.name.replace(/\.[^.]+$/, '');
          render();
          notify();
        } catch (err) {
          onShowToast?.(err.message, true);
        }
      }
    });

    rootEl.addEventListener('click', (e) => {
      const card = e.target.closest('[data-block-id]');
      if (!card) return;
      const idx = blocks.findIndex((x) => x.id === card.dataset.blockId);
      if (idx === -1) return;
      const b = blocks[idx];

      if (e.target.closest('[data-insert-below]')) {
        addBlock('paragraph', b.id);
        return;
      }

      if (e.target.closest('[data-dup-block]')) {
        const copy = JSON.parse(JSON.stringify(b));
        copy.id = nextId();
        blocks.splice(idx + 1, 0, copy);
        render();
        notify();
        return;
      }

      if (e.target.closest('[data-del-block]')) {
        blocks.splice(idx, 1);
        if (blocks.length === 0) blocks.push({ id: nextId(), type: 'paragraph', html: '', align: 'left' });
        render();
        notify();
        return;
      }

      const moveBtn = e.target.closest('[data-move]');
      if (moveBtn) {
        const delta = Number(moveBtn.dataset.move);
        const nextIdx = idx + delta;
        if (nextIdx >= 0 && nextIdx < blocks.length) {
          const [moved] = blocks.splice(idx, 1);
          blocks.splice(nextIdx, 0, moved);
          render();
          notify();
        }
        return;
      }

      if (e.target.closest('[data-img-upload]')) {
        card.querySelector('[data-img-file]')?.click();
        return;
      }

      const alignBtn = e.target.closest('[data-table-align]');
      if (alignBtn && b.type === 'table') {
        const c = Number(alignBtn.dataset.tableAlign);
        const order = ['left', 'center', 'right'];
        const cur = b.aligns[c] || 'left';
        b.aligns[c] = order[(order.indexOf(cur) + 1) % order.length];
        render();
        notify();
        return;
      }

      const tAct = e.target.closest('[data-table-act]');
      if (tAct && b.type === 'table') {
        const act = tAct.dataset.tableAct;
        const cols = b.headers.length;
        if (act === 'addRow') {
          b.rows.push(Array(cols).fill(''));
        } else if (act === 'delRow' && b.rows.length > 1) {
          b.rows.pop();
        } else if (act === 'addCol' && cols < 8) {
          b.headers.push(`열 ${cols + 1}`);
          b.aligns.push('left');
          b.rows.forEach((r) => r.push(''));
        } else if (act === 'delCol' && cols > 1) {
          b.headers.pop();
          b.aligns.pop();
          b.rows.forEach((r) => r.pop());
        }
        render();
        notify();
      }
    });

    // Support pasting image directly inside visual editor -> inserts an Image block!
    rootEl.addEventListener('paste', async (e) => {
      const items = Array.from(e.clipboardData?.items || []);
      const imgItem = items.find((item) => item.type.startsWith('image/'));
      if (!imgItem || !onUploadImage) return;
      e.preventDefault();
      const file = imgItem.getAsFile();
      if (!file) return;
      try {
        const url = await onUploadImage(file);
        const card = e.target.closest('[data-block-id]');
        const blk = { id: nextId(), type: 'image', url, caption: '', width: '100%' };
        const idx = card ? blocks.findIndex((b) => b.id === card.dataset.blockId) : -1;
        if (idx !== -1) blocks.splice(idx + 1, 0, blk);
        else blocks.push(blk);
        render();
        notify();
        onShowToast?.('이미지가 업로드되어 블록으로 삽입되었습니다.');
      } catch (err) {
        onShowToast?.(err.message, true);
      }
    });

    return {
      loadFromMarkdown(md) {
        blocks = parseMarkdownToBlocks(md);
        render();
      },
      toMarkdown() {
        return serializeBlocksToMarkdown(blocks);
      },
      addBlock,
      applyInlineCommand,
      insertLink,
    };
  }

  global.BlogVisualEditor = {
    createVisualEditor,
    parseMarkdownToBlocks,
    serializeBlocksToMarkdown,
  };
})(window);
