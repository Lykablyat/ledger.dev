import { marked } from 'marked';
import DOMPurify from 'dompurify';
import type { WorkshopToolHandle } from '../types';

const STORAGE_KEY = 'ledger_workshop_markdown_v1';

const DEFAULT_MD = `# Workshop Notes

100% client-side, offline-first **Markdown Studio**.

- Live sanitized HTML preview (\`marked\` + \`DOMPurify\`)
- Auto-saved to \`localStorage\`
- Click any item in the syntax cheat sheet to insert at cursor

## Example Snippet

\`\`\`ts
export function greet(name: string): string {
  return \`Hello, \${name}\`;
}
\`\`\`

| Format | Target |
| :--- | :--- |
| \`.md\` | Raw Markdown source |
| \`.html\` | Standalone sanitized HTML |
| \`PDF\` | Print-to-PDF dialog |
`;

const CHEAT_ITEMS: ReadonlyArray<{ label: string; hint: string; snippet: string }> = [
  { label: 'Heading 1', hint: '# H1', snippet: '# Heading\n' },
  { label: 'Heading 2', hint: '## H2', snippet: '## Subheading\n' },
  { label: 'Bold', hint: '**b**', snippet: '**bold text**' },
  { label: 'Italic', hint: '*i*', snippet: '*italic text*' },
  { label: 'Inline Code', hint: '`c`', snippet: '`code`' },
  { label: 'Code Block', hint: '```', snippet: '```ts\n\n```\n' },
  { label: 'Link', hint: '[]()', snippet: '[label](https://example.com)' },
  { label: 'Bullet List', hint: '- ', snippet: '- Item one\n- Item two\n' },
  { label: 'Checklist', hint: '- [ ]', snippet: '- [ ] Task item\n' },
  { label: 'Blockquote', hint: '> ', snippet: '> Quote text\n' },
  { label: 'Table', hint: '| |', snippet: '| Col A | Col B |\n| :--- | :--- |\n| Val 1 | Val 2 |\n' },
  { label: 'Divider', hint: '---', snippet: '\n---\n' },
];

function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function createMarkdownStudio(container: HTMLElement): WorkshopToolHandle {
  const root = document.createElement('div');
  root.className = 'ws-frame ws-md';

  let legendOpen = true;
  let mobilePane: 'editor' | 'preview' | 'syntax' = 'editor';
  let savedMd = DEFAULT_MD;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== null) savedMd = stored;
  } catch {
    // Ignore storage errors in private browsing
  }

  root.dataset.mobilePane = mobilePane;

  root.innerHTML = `
    <div class="ws-md-mobile-tabs" role="tablist" aria-label="Markdown Studio view">
      <button type="button" class="ws-md-mobile-tab" role="tab" data-md-mobile-tab="editor" aria-selected="true">Editor</button>
      <button type="button" class="ws-md-mobile-tab" role="tab" data-md-mobile-tab="preview" aria-selected="false">Preview</button>
      <button type="button" class="ws-md-mobile-tab" role="tab" data-md-mobile-tab="syntax" aria-selected="false">Syntax</button>
    </div>

    <aside class="ws-md-legend" data-md-legend>
      <div class="ws-pane-bar">
        <span class="ws-pane-label">Syntax</span>
        <button type="button" class="ws-icon-btn" data-md-toggle-legend aria-expanded="true" title="Collapse cheat sheet">‹</button>
      </div>
      <div class="ws-md-legend-list" data-md-legend-list></div>
    </aside>

    <section class="ws-md-editor-pane">
      <div class="ws-pane-bar">
        <div class="ws-pane-bar-left">
          <button type="button" class="ws-icon-btn" data-md-reopen-legend hidden title="Show cheat sheet">›</button>
          <span class="ws-pane-label">Source</span>
        </div>
        <span class="ws-stat" data-md-stats>0 w · 0 c</span>
      </div>
      <textarea class="ws-md-textarea" data-md-input spellcheck="false" aria-label="Markdown editor"></textarea>
    </section>

    <section class="ws-md-preview-pane">
      <div class="ws-pane-bar">
        <span class="ws-pane-label">Preview</span>
        <div class="ws-btn-row">
          <button type="button" class="ws-btn-sm" data-md-export="md">.md</button>
          <button type="button" class="ws-btn-sm" data-md-export="html">.html</button>
          <button type="button" class="ws-btn-sm ws-btn-sm--accent" data-md-export="pdf">PDF</button>
        </div>
      </div>
      <div class="ws-md-preview" data-md-preview></div>
    </section>
  `;

  const legendEl = root.querySelector<HTMLElement>('[data-md-legend]')!;
  const legendList = root.querySelector<HTMLElement>('[data-md-legend-list]')!;
  const toggleBtn = root.querySelector<HTMLButtonElement>('[data-md-toggle-legend]')!;
  const reopenBtn = root.querySelector<HTMLButtonElement>('[data-md-reopen-legend]')!;
  const textarea = root.querySelector<HTMLTextAreaElement>('[data-md-input]')!;
  const statsEl = root.querySelector<HTMLElement>('[data-md-stats]')!;
  const previewEl = root.querySelector<HTMLElement>('[data-md-preview]')!;

  const mobileTabBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-md-mobile-tab]'));

  const syncMobilePane = (next: 'editor' | 'preview' | 'syntax') => {
    mobilePane = next;
    root.dataset.mobilePane = next;
    for (const btn of mobileTabBtns) {
      const selected = btn.dataset.mdMobileTab === next;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
    }
  };

  for (const btn of mobileTabBtns) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.mdMobileTab as 'editor' | 'preview' | 'syntax' | undefined;
      if (next) syncMobilePane(next);
    });
  }

  textarea.value = savedMd;

  const insertAtCursor = (snippet: string) => {
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? textarea.value.length;
    const before = textarea.value.slice(0, start);
    const after = textarea.value.slice(end);
    textarea.value = before + snippet + after;
    const nextPos = start + snippet.length;
    textarea.selectionStart = nextPos;
    textarea.selectionEnd = nextPos;
    if (window.matchMedia('(max-width: 768px)').matches) {
      syncMobilePane('editor');
    }
    textarea.focus();
    render();
  };

  for (const item of CHEAT_ITEMS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ws-md-cheat-btn';
    btn.innerHTML = `<span>${item.label}</span><kbd>${item.hint}</kbd>`;
    btn.addEventListener('click', () => insertAtCursor(item.snippet));
    legendList.appendChild(btn);
  }

  const syncLegend = () => {
    legendEl.hidden = !legendOpen;
    reopenBtn.hidden = legendOpen;
    toggleBtn.setAttribute('aria-expanded', legendOpen ? 'true' : 'false');
    root.dataset.legend = legendOpen ? 'open' : 'closed';
  };

  toggleBtn.addEventListener('click', () => {
    legendOpen = false;
    syncLegend();
  });
  reopenBtn.addEventListener('click', () => {
    legendOpen = true;
    syncLegend();
  });

  const render = () => {
    const text = textarea.value;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    statsEl.textContent = `${words} w · ${text.length} c`;

    const rawHtml = marked.parse(text, { async: false, gfm: true, breaks: false }) as string;
    previewEl.innerHTML = DOMPurify.sanitize(rawHtml);

    try {
      localStorage.setItem(STORAGE_KEY, text);
    } catch {
      // Ignore quota errors
    }
  };

  textarea.addEventListener('input', render);

  root.querySelectorAll<HTMLButtonElement>('[data-md-export]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mdExport;
      if (mode === 'md') {
        downloadText('notes.md', textarea.value, 'text/markdown;charset=utf-8');
      } else if (mode === 'html') {
        const sanitized = DOMPurify.sanitize(
          marked.parse(textarea.value, { async: false, gfm: true }) as string
        );
        const doc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Exported Notes</title><style>body{font-family:system-ui,sans-serif;max-width:72ch;margin:2rem auto;padding:0 1rem;line-height:1.6;color:#111}pre,code{font-family:monospace;background:#f4f4f5;padding:.15em .35em;border-radius:3px}pre{padding:1rem;overflow:auto}table{border-collapse:collapse;width:100%}th,td{border:1px solid #d4d4d8;padding:.4rem .6rem;text-align:left}</style></head><body>${sanitized}</body></html>`;
        downloadText('notes.html', doc, 'text/html;charset=utf-8');
      } else if (mode === 'pdf') {
        const sanitized = DOMPurify.sanitize(
          marked.parse(textarea.value, { async: false, gfm: true }) as string
        );
        const win = window.open('', '_blank', 'width=900,height=700');
        if (!win) return;
        win.document.write(
          `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Print to PDF</title><style>body{font-family:system-ui,sans-serif;max-width:72ch;margin:2rem auto;padding:0 1rem;line-height:1.6;color:#111}pre,code{font-family:monospace;background:#f4f4f5;padding:.15em .35em;border-radius:3px}pre{padding:1rem;overflow:auto}table{border-collapse:collapse;width:100%}th,td{border:1px solid #d4d4d8;padding:.4rem .6rem;text-align:left}@media print{body{margin:0}}</style></head><body>${sanitized}</body></html>`
        );
        win.document.close();
        win.focus();
        win.print();
      }
    });
  });

  syncLegend();
  render();

  return {
    mount() {
      container.replaceChildren(root);
    },
    unmount() {
      root.remove();
    },
  };
}
