const REPO_RAW_BASE = 'https://raw.githubusercontent.com/trusthumankind/ai-governed-world/main/manuscript/';
const DISCUSSIONS_URL = 'https://raw.githubusercontent.com/trusthumankind/ai-governed-world/discussions-data/discussions.json';

// Chapter list lives in chapters.json (shared with the GitHub Action that
// syncs reader-filed discussions, so both stay in sync off one source of
// truth) - update it there as new sections merge, see STRUCTURE.md.
let CHAPTERS = [];

const FONT_SIZE_KEY = 'agw-reader-font-size';
const FONT_FAMILY_KEY = 'agw-reader-font-family';
const NOTES_KEY = 'agw-reader-notes';
const LEGACY_COMMENTS_KEY = 'agw-reader-comments';
const GITHUB_REPO = 'trusthumankind/ai-governed-world';
const MIN_FONT = 14;
const MAX_FONT = 28;

const bookContent = document.getElementById('book-content');
const viewport = document.getElementById('viewport');
const pageIndicator = document.getElementById('page-indicator');
const chapterSelect = document.getElementById('chapter-select');
const fontFamilySelect = document.getElementById('font-family-select');
const fontSizeLabel = document.getElementById('font-size-label');
const prevBtn = document.getElementById('prev-page');
const nextBtn = document.getElementById('next-page');
const notesToggleBtn = document.getElementById('notes-toggle');
const notesCountEl = document.getElementById('notes-count');
const notesPanel = document.getElementById('notes-panel');
const notesList = document.getElementById('notes-list');

let currentPage = 0;
let totalPages = 1;
let chapterPageMap = [];
let pendingSelection = null;
let pendingUpgradeId = null;

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function loadNotes() {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (raw) return JSON.parse(raw);
    const legacy = localStorage.getItem(LEGACY_COMMENTS_KEY);
    if (!legacy) return [];
    // Migrate pre-Dec-16 data (plain "comments", no type field) so nothing
    // already saved in someone's browser quietly disappears on this rename.
    const migrated = JSON.parse(legacy).map((c) => ({ type: 'note', githubIssueFiled: false, ...c }));
    localStorage.setItem(NOTES_KEY, JSON.stringify(migrated));
    localStorage.removeItem(LEGACY_COMMENTS_KEY);
    return migrated;
  } catch {
    return [];
  }
}

function saveNotes(notes) {
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
}

async function fetchChapter(ch) {
  const res = await fetch(REPO_RAW_BASE + ch.file, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${ch.file}: HTTP ${res.status}`);
  const md = await res.text();
  return `<section class="chapter" data-chapter-id="${ch.id}">${marked.parse(md)}</section>`;
}

async function buildBook() {
  try {
    const chaptersRes = await fetch('chapters.json', { cache: 'no-cache' });
    CHAPTERS = await chaptersRes.json();
    const html = (await Promise.all(CHAPTERS.map(fetchChapter))).join('\n');
    bookContent.innerHTML = html;
  } catch (err) {
    bookContent.innerHTML = `<p class="error-message">Couldn't load the manifesto from GitHub (${err.message}). Try reloading in a minute — raw.githubusercontent.com can lag just after a push.</p>`;
    return;
  }
  populateChapterSelect();
  // Fetched once, used both to clean up resolved filed notes and to render
  // the live discussion markers - was two separate fetches before.
  const discussions = await fetchDiscussions();
  removeResolvedFiledNotes(discussions);
  applyHighlightsForAllNotes();
  computeLayout();
  renderNotesPanel();
  applyDiscussionMarkers(discussions);
}

function populateChapterSelect() {
  chapterSelect.innerHTML = CHAPTERS.map(
    (ch) => `<option value="${ch.id}">${ch.title}</option>`
  ).join('');
}

function updateChromeHeight() {
  const toolbar = document.getElementById('toolbar');
  const footnote = document.getElementById('footnote');
  const total = toolbar.getBoundingClientRect().height + footnote.getBoundingClientRect().height;
  document.documentElement.style.setProperty('--chrome-height', `${total}px`);
}

function computeLayout() {
  updateChromeHeight();
  const prevTransform = bookContent.style.transform;
  bookContent.style.transform = 'translateX(0px)';

  const viewportWidth = viewport.clientWidth;
  bookContent.style.columnWidth = `${viewportWidth}px`;
  totalPages = Math.max(1, Math.round(bookContent.scrollWidth / viewportWidth));

  chapterPageMap = CHAPTERS.map((ch) => {
    const el = bookContent.querySelector(`.chapter[data-chapter-id="${ch.id}"]`);
    if (!el) return { id: ch.id, page: 0 };
    const page = (el.getBoundingClientRect().left - bookContent.getBoundingClientRect().left) / viewportWidth;
    return { id: ch.id, page: Math.max(0, Math.round(page)) };
  });

  currentPage = Math.min(currentPage, totalPages - 1);
  bookContent.style.transform = prevTransform;
  goToPage(currentPage);
}

function goToPage(index) {
  if (index < 0) showToast('Beginning of the manifesto');
  else if (index > totalPages - 1) showToast('End of the manifesto');
  currentPage = Math.max(0, Math.min(index, totalPages - 1));
  const viewportWidth = viewport.clientWidth;
  bookContent.style.transform = `translateX(-${currentPage * viewportWidth}px)`;
  pageIndicator.textContent = `Page ${currentPage + 1} of ${totalPages}`;
  prevBtn.disabled = currentPage === 0;
  nextBtn.disabled = currentPage === totalPages - 1;

  const activeChapter = [...chapterPageMap].reverse().find((c) => c.page <= currentPage);
  if (activeChapter) chapterSelect.value = activeChapter.id;
}

function goToChapter(chapterId) {
  const entry = chapterPageMap.find((c) => c.id === chapterId);
  if (entry) goToPage(entry.page);
}

prevBtn.addEventListener('click', () => goToPage(currentPage - 1));
nextBtn.addEventListener('click', () => goToPage(currentPage + 1));
chapterSelect.addEventListener('change', () => goToChapter(chapterSelect.value));

document.addEventListener('keydown', (e) => {
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'textarea' || tag === 'input' || tag === 'select') return;
  if (e.key === 'ArrowLeft') goToPage(currentPage - 1);
  if (e.key === 'ArrowRight') goToPage(currentPage + 1);
});

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(computeLayout, 150);
});

// --- Mobile reading mode: Kindle-style overlay chrome plus edge-tap/swipe
// paging, instead of the always-visible toolbar and arrow buttons desktop
// gets. Scoped by viewport width (matches the existing 640px breakpoint in
// styles.css), not touch capability, so a touchscreen laptop at desktop
// width still gets the normal always-on chrome. ---

const MOBILE_QUERY = window.matchMedia('(max-width: 640px)');
const isMobile = () => MOBILE_QUERY.matches;

const toastEl = document.getElementById('toast');
let toastTimer;
function showToast(message) {
  clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.classList.add('visible');
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 1800);
}

function setChromeVisible(visible) {
  document.body.classList.toggle('chrome-visible', visible);
}
function toggleChrome() {
  document.body.classList.toggle('chrome-visible');
}

const INTERACTIVE_SELECTOR = [
  'button', 'select', 'a', 'textarea', 'input',
  'mark.note-mark', 'mark.highlight-mark', '.discussion-marker',
  '#note-popover', '#annotation-popover', '#notes-panel', '#selection-toolbar',
  '#toolbar', '#footnote',
].join(', ');

const SWIPE_THRESHOLD = 40; // px - predominantly-horizontal movement past this is a page turn
const TAP_THRESHOLD = 10;   // px - movement under this (either axis) is a tap, not a drag
const EDGE_ZONE = 0.22;     // fraction of viewport width treated as the prev/next touch target

let touchStart = null;

viewport.addEventListener('touchstart', (e) => {
  if (!isMobile() || e.touches.length !== 1) { touchStart = null; return; }
  const t = e.touches[0];
  touchStart = { x: t.clientX, y: t.clientY };
}, { passive: true });

viewport.addEventListener('touchend', (e) => {
  if (!isMobile() || !touchStart) return;
  if (e.target.closest(INTERACTIVE_SELECTOR)) { touchStart = null; return; }

  // From here on, this touch is ours to interpret (nav, chrome toggle, or
  // selection) - prevent the synthetic click the browser would otherwise
  // dispatch afterward. Without this, a tap that turns the page gets
  // re-hit-tested as a click against wherever the *new* page's content
  // just landed, which can be a highlight/discussion mark that happened to
  // end up under the same screen coordinates - opening its callout
  // immediately and unexpectedly (Marty, Dec 23). The INTERACTIVE_SELECTOR
  // bailout above must stay exempt from this: those elements still rely on
  // the real click to fire for their own handlers to run.
  e.preventDefault();

  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  touchStart = null;

  // A tap outside an open selection toolbar or annotation popover dismisses
  // it instead of being read as navigation/chrome-toggle - standard popover
  // convention (Marty, Dec 24: couldn't dismiss the callout without
  // changing pages). Also clears any lingering selection: iOS doesn't
  // reliably collapse one on a plain tap elsewhere, which would otherwise
  // make the very next tap re-trigger the toolbar instead of navigating.
  // #note-popover is deliberately excluded - it holds an unsaved draft, so
  // it keeps requiring its own explicit Save/Cancel, same as on desktop.
  if (document.getElementById('selection-toolbar') || !annotationPopover.classList.contains('hidden')) {
    removeSelectionToolbar();
    annotationPopover.classList.add('hidden');
    window.getSelection()?.removeAllRanges();
    return;
  }

  // iOS text selection is a long-press/drag gesture, not a mouseup - the
  // desktop selection-toolbar listener below never fires for it, which is
  // why only the native iOS callout menu showed up (Marty, Dec 17). Route
  // a touch that ends with a real selection into the same toolbar instead
  // of treating it as page-turn navigation.
  if (window.getSelection().toString()) { trySelectionToolbar(); return; }

  if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
    goToPage(currentPage + (dx < 0 ? 1 : -1));
    return;
  }
  if (Math.abs(dx) > TAP_THRESHOLD || Math.abs(dy) > TAP_THRESHOLD) return; // ambiguous drag/scroll, ignore

  const fraction = t.clientX / viewport.clientWidth;
  if (fraction < EDGE_ZONE) goToPage(currentPage - 1);
  else if (fraction > 1 - EDGE_ZONE) goToPage(currentPage + 1);
  else toggleChrome();
}, { passive: false });

// Pinch/double-tap zoom distorts the paginated column layout (Marty, Dec
// 23) - the viewport meta tag's maximum-scale/user-scalable has been
// ignored by iOS Safari since iOS 10, so it can't be relied on alone.
// WebKit's proprietary gesture events are the standard partial workaround;
// touchmove with 2+ touches is the portable fallback for engines that
// don't fire them. Neither is guaranteed airtight against every pinch
// variant (WebKit's own bug tracker documents edge cases), but together
// they're the most reliable combination available without a native app.
document.addEventListener('gesturestart', (e) => { if (isMobile()) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturechange', (e) => { if (isMobile()) e.preventDefault(); }, { passive: false });
document.addEventListener('touchmove', (e) => { if (isMobile() && e.touches.length > 1) e.preventDefault(); }, { passive: false });

function applyFontSize(px) {
  document.documentElement.style.setProperty('--reader-font-size', `${px}px`);
  fontSizeLabel.textContent = `${px}px`;
  localStorage.setItem(FONT_SIZE_KEY, String(px));
  computeLayout();
}

function applyFontFamily(stack) {
  document.documentElement.style.setProperty('--reader-font-family', stack);
  localStorage.setItem(FONT_FAMILY_KEY, stack);
  computeLayout();
}

document.getElementById('font-smaller').addEventListener('click', () => {
  const current = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--reader-font-size'), 10);
  applyFontSize(Math.max(MIN_FONT, current - 1));
});
document.getElementById('font-larger').addEventListener('click', () => {
  const current = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--reader-font-size'), 10);
  applyFontSize(Math.min(MAX_FONT, current + 1));
});
fontFamilySelect.addEventListener('change', () => applyFontFamily(fontFamilySelect.value));

// Must match the value of index.html's first <option> exactly - that's also
// what the <select> shows selected before any JS runs, so this keeps the
// visible dropdown and the actually-rendered font in sync by construction
// instead of relying on a browser default and a JS default to happen to
// agree (they didn't: the font always rendered in system sans unless a
// preference had been saved, even though the dropdown showed "Literata").
const DEFAULT_FONT_FAMILY = "'Literata', Georgia, 'Times New Roman', serif";

function restorePreferences() {
  const savedSize = parseInt(localStorage.getItem(FONT_SIZE_KEY), 10);
  applyFontSize(Number.isFinite(savedSize) ? savedSize : 18);

  const family = localStorage.getItem(FONT_FAMILY_KEY) || DEFAULT_FONT_FAMILY;
  document.documentElement.style.setProperty('--reader-font-family', family);
  const matchingOption = [...fontFamilySelect.options].find((o) => o.value === family);
  if (matchingOption) fontFamilySelect.value = family;
}

// --- Highlights & notes: anchor by quote + surrounding context, not DOM
// ranges, so they survive re-pagination on resize/font changes. A highlight
// has no text (Kindle's plain highlight); a note is a highlight plus an
// annotation. Both are local-only by default; a note can optionally be
// pushed to GitHub as a pre-filled issue (opened on github.com, under the
// reader's own login - never a credential or API call this site holds). ---

function getSelectionContext(range) {
  const chapterEl = range.commonAncestorContainer.nodeType === 1
    ? range.commonAncestorContainer.closest('.chapter')
    : range.commonAncestorContainer.parentElement.closest('.chapter');
  if (!chapterEl) return null;

  const fullText = chapterEl.textContent;
  const quote = range.toString();
  if (!quote.trim()) return null;

  const preRange = document.createRange();
  preRange.selectNodeContents(chapterEl);
  preRange.setEnd(range.startContainer, range.startOffset);
  const startIndex = preRange.toString().length;

  const prefix = fullText.slice(Math.max(0, startIndex - 30), startIndex);
  const suffix = fullText.slice(startIndex + quote.length, startIndex + quote.length + 30);

  return { chapterId: chapterEl.dataset.chapterId, quote, prefix, suffix };
}

function trySelectionToolbar() {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !bookContent.contains(selection.anchorNode)) {
    removeSelectionToolbar();
    return;
  }
  const range = selection.getRangeAt(0);
  const context = getSelectionContext(range);
  if (!context) return;
  showSelectionToolbar(range, context);
}

document.addEventListener('mouseup', (e) => {
  if (e.target.closest('#selection-toolbar, #note-popover, #annotation-popover, #notes-panel')) return;
  // Same outside-click-dismisses convention as the mobile touchend handler
  // below - an open annotation popover (view-only) closes on a click
  // elsewhere, same as the selection toolbar already does implicitly via
  // trySelectionToolbar() finding an empty selection. #note-popover is
  // still exempt (unsaved draft, needs an explicit Save/Cancel).
  annotationPopover.classList.add('hidden');
  trySelectionToolbar();
});

// Live selection highlight, mobile only - paints over the active (not yet
// committed) selection on every selectionchange tick, since iOS wasn't
// reliably rendering its own native highlight once our custom toolbar
// machinery got involved (Marty, Dec 27). Cheap (a handful of absolutely-
// positioned divs), so unlike the toolbar below this one isn't debounced -
// it should track the drag smoothly, not lag behind it.
let selectionOverlayEls = [];
function clearSelectionOverlay() {
  selectionOverlayEls.forEach((el) => el.remove());
  selectionOverlayEls = [];
}
function renderSelectionOverlay() {
  clearSelectionOverlay();
  if (!isMobile()) return;
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !bookContent.contains(sel.anchorNode)) return;
  const rects = sel.getRangeAt(0).getClientRects();
  for (const r of rects) {
    const el = document.createElement('div');
    el.className = 'live-selection-highlight';
    el.style.left = `${r.left + window.scrollX}px`;
    el.style.top = `${r.top + window.scrollY}px`;
    el.style.width = `${r.width}px`;
    el.style.height = `${r.height}px`;
    document.body.appendChild(el);
    selectionOverlayEls.push(el);
  }
}

// Fallback for mobile: iOS can adjust a selection via its own drag handles
// without ever producing a touchend our page sees, but it always fires
// selectionchange - debounced so a selection still being dragged doesn't
// flash the toolbar open/closed on every intermediate change.
let selectionChangeTimer;
document.addEventListener('selectionchange', () => {
  if (!isMobile()) return;
  renderSelectionOverlay();
  clearTimeout(selectionChangeTimer);
  selectionChangeTimer = setTimeout(trySelectionToolbar, 250);
});

function removeSelectionToolbar() {
  document.getElementById('selection-toolbar')?.remove();
  clearSelectionOverlay();
}

// Positions a floating panel (selection toolbar, note popover, annotation
// popover) below the anchor rect, clamped on BOTH axes so it can never
// push the page into scrolling - this reader has no vertical scroll by
// design, and an unclamped panel does exactly that (Marty, Dec 23: a
// note's "Filed on GitHub"/Delete/Close row landed below the viewport,
// forcing a scroll to reach it). Call once the panel's real content is
// already in place and it's not display:none, so the height measurement
// is accurate - sliding the panel up to fit can overlap the anchor text,
// which is the correct tradeoff here: per Marty's explicit instruction,
// staying inside the viewport outranks keeping the highlighted passage
// fully visible.
function positionFloatingPanel(el, rect, maxWidth) {
  el.style.left = `${Math.max(4, Math.min(rect.left + window.scrollX, window.innerWidth - maxWidth))}px`;
  el.style.top = `${rect.bottom + window.scrollY + 8}px`; // provisional, just to get a real height below
  const height = el.getBoundingClientRect().height;
  const minTop = window.scrollY + 8;
  const maxTop = window.scrollY + window.innerHeight - height - 8;
  const preferredTop = rect.bottom + window.scrollY + 8;
  el.style.top = `${Math.max(minTop, Math.min(preferredTop, maxTop))}px`;
}

function showSelectionToolbar(range, context) {
  removeSelectionToolbar();
  const rect = range.getBoundingClientRect();
  const toolbar = document.createElement('div');
  toolbar.id = 'selection-toolbar';
  // Echoes exactly what's selected - on iOS the native blue selection
  // highlight can disappear once this callout takes over (Marty, Dec 23:
  // "nothing indicating what I'd actually selected"), so the toolbar can't
  // rely on the browser's own selection rendering to show scope.
  const quoteSnippet = context.quote.length > 100 ? `${context.quote.slice(0, 100)}…` : context.quote;
  toolbar.innerHTML = `
    <div class="selection-toolbar-quote">"${escapeHtml(quoteSnippet)}"</div>
    <div class="selection-toolbar-buttons">
      <button id="add-highlight-btn" type="button">Highlight</button>
      <button id="add-note-btn" type="button">+ Note</button>
    </div>
  `;
  document.body.appendChild(toolbar);
  positionFloatingPanel(toolbar, rect, 270);

  document.getElementById('add-highlight-btn').addEventListener('click', () => {
    createAnnotation(context, 'highlight', '');
    removeSelectionToolbar();
  });
  document.getElementById('add-note-btn').addEventListener('click', () => {
    pendingSelection = context;
    pendingUpgradeId = null;
    openNotePopover(rect);
    removeSelectionToolbar();
  });
}

function createAnnotation(context, type, text) {
  const notes = loadNotes();
  notes.push({
    id: `n${Date.now()}`,
    ...context,
    type,
    text,
    githubIssueFiled: false,
    createdAt: new Date().toISOString(),
  });
  saveNotes(notes);
  applyHighlightsForAllNotes();
  renderNotesPanel();
}

const notePopover = document.getElementById('note-popover');
const noteInput = document.getElementById('note-input');

function openNotePopover(rect) {
  noteInput.value = '';
  notePopover.classList.remove('hidden');
  positionFloatingPanel(notePopover, rect, 340);
  noteInput.focus();
}

document.getElementById('note-cancel').addEventListener('click', () => {
  notePopover.classList.add('hidden');
  pendingSelection = null;
  pendingUpgradeId = null;
});

document.getElementById('note-save').addEventListener('click', () => {
  const text = noteInput.value.trim();
  if (!text) return;
  if (pendingUpgradeId) {
    const notes = loadNotes();
    const idx = notes.findIndex((n) => n.id === pendingUpgradeId);
    if (idx !== -1) {
      notes[idx].type = 'note';
      notes[idx].text = text;
      saveNotes(notes);
    }
    pendingUpgradeId = null;
    applyHighlightsForAllNotes();
    renderNotesPanel();
  } else if (pendingSelection) {
    createAnnotation(pendingSelection, 'note', text);
    pendingSelection = null;
  }
  notePopover.classList.add('hidden');
});

function clearExistingHighlights() {
  bookContent.querySelectorAll('mark.note-mark, mark.highlight-mark').forEach((mark) => {
    const parent = mark.parentNode;
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
    parent.removeChild(mark);
    parent.normalize();
  });
}

// Shared by personal highlights/notes and the public discussion markers below -
// both anchor into the live DOM by quote + prefix rather than a stored Range,
// so they survive re-pagination. Each caller re-walks the chapter fresh, so
// sequential wraps (one mark inserted, then the next anchor searched for) see
// the DOM as it actually is after the previous insertion.
function findQuoteRange(chapterId, quote, prefix) {
  const chapterEl = bookContent.querySelector(`.chapter[data-chapter-id="${chapterId}"]`);
  if (!chapterEl) return null;

  const walker = document.createTreeWalker(chapterEl, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let fullText = '';
  let node;
  while ((node = walker.nextNode())) {
    nodes.push({ node, start: fullText.length, end: fullText.length + node.textContent.length });
    fullText += node.textContent;
  }

  const anchored = (prefix || '') + quote;
  let startIndex = fullText.indexOf(anchored);
  startIndex = startIndex === -1 ? fullText.indexOf(quote) : startIndex + (prefix || '').length;
  if (startIndex === -1) return null;
  const endIndex = startIndex + quote.length;

  const startEntry = nodes.find((n) => startIndex >= n.start && startIndex < n.end);
  const endEntry = nodes.find((n) => endIndex > n.start && endIndex <= n.end);
  if (!startEntry || !endEntry || startEntry.node !== endEntry.node) return null;

  const range = document.createRange();
  range.setStart(startEntry.node, startIndex - startEntry.start);
  range.setEnd(endEntry.node, endIndex - endEntry.start);
  return range;
}

function highlightNote(note) {
  const range = findQuoteRange(note.chapterId, note.quote, note.prefix);
  if (!range) return false;

  const mark = document.createElement('mark');
  mark.className = note.type === 'note' ? 'note-mark' : 'highlight-mark';
  mark.dataset.noteId = note.id;
  try {
    range.surroundContents(mark);
    return true;
  } catch {
    return false;
  }
}

function applyHighlightsForAllNotes() {
  clearExistingHighlights();
  const notes = loadNotes();
  const anchoredIds = new Set();
  notes.forEach((n) => {
    if (highlightNote(n)) anchoredIds.add(n.id);
  });
  notesCountEl.textContent = String(notes.length);
  window.__agwOrphanedNotes = notes.filter((n) => !anchoredIds.has(n.id)).map((n) => n.id);
}

function buildGithubIssueUrl(note) {
  const chapter = CHAPTERS.find((c) => c.id === note.chapterId);
  const chapterTitle = chapter ? chapter.title : note.chapterId;
  const quoteSnippet = note.quote.length > 80 ? `${note.quote.slice(0, 80)}…` : note.quote;
  // Single-line, whitespace-collapsed: keeps the markdown blockquote valid
  // (a literal newline would need its own "> " prefix) and gives the sync
  // Action a reliable, un-ambiguous line to parse back out.
  const quoteForBody = note.quote.replace(/\s+/g, ' ').trim();
  const title = `Reader note on ${chapterTitle}: "${quoteSnippet}"`;
  const body = [
    `**Chapter:** ${chapterTitle}`,
    `**Chapter ID:** ${note.chapterId}`,
    '',
    '**Passage:**',
    `> ${quoteForBody}`,
    '',
    '**Note:**',
    note.text,
    '',
    '---',
    '_Filed from the [reader](https://trusthumankind.github.io/ai-governed-world/)._',
  ].join('\n');
  const params = new URLSearchParams({ title, body, labels: 'reader-discussion' });
  return `https://github.com/${GITHUB_REPO}/issues/new?${params.toString()}`;
}

// --- Phase 2: a small public manifest (kept on its own unprotected branch,
// written by a GitHub Action - see .github/workflows/sync-reader-discussions.yml)
// lists every reader-discussion issue. Rendered as a subtle marker so any
// visitor, not just whoever filed it, can see a passage has a live thread. ---

async function fetchDiscussions() {
  try {
    const res = await fetch(`${DISCUSSIONS_URL}?v=${Date.now()}`, { cache: 'no-cache' });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

function markDiscussion(entry) {
  // A resolved discussion returns the passage to normal formatting entirely
  // (Marty, Dec 24) - the marker's job is flagging something that still
  // needs attention, not a permanent scar on text that's already settled.
  if (entry.state !== 'open') return false;

  const range = findQuoteRange(entry.chapterId, entry.quote, '');
  if (!range) return false;

  const span = document.createElement('span');
  span.className = 'discussion-marker discussion-open';
  span.title = `Open discussion: ${entry.title}`;
  span.addEventListener('click', (e) => {
    e.stopPropagation();
    window.open(entry.url, '_blank', 'noopener');
  });
  try {
    range.surroundContents(span);
    return true;
  } catch {
    return false;
  }
}

function applyDiscussionMarkers(discussions) {
  discussions.forEach(markDiscussion);
}

// A note that was filed to GitHub and whose discussion has since been
// resolved there has done its job - leaving it (and its highlight) behind
// forever is the same permanent-scar problem the marker-removal fix solved
// for the shared GitHub-side overlay, one layer deeper, for the reader's
// own local annotation (Marty, Dec 25). Only ever touches a note that was
// actually filed; an unfiled highlight/note is never auto-removed, since
// there's nothing external to consider it "resolved" by.
function normalizeQuote(q) {
  return q.replace(/\s+/g, ' ').trim();
}

function removeResolvedFiledNotes(discussions) {
  const resolvedKeys = new Set(
    discussions
      .filter((d) => d.state !== 'open')
      .map((d) => `${d.chapterId}::${normalizeQuote(d.quote)}`)
  );
  if (resolvedKeys.size === 0) return;

  const notes = loadNotes();
  const remaining = notes.filter((n) => {
    if (!n.githubIssueFiled) return true;
    return !resolvedKeys.has(`${n.chapterId}::${normalizeQuote(n.quote)}`);
  });
  const removedCount = notes.length - remaining.length;
  if (removedCount > 0) {
    saveNotes(remaining);
    showToast(removedCount === 1 ? 'Resolved note removed' : `${removedCount} resolved notes removed`);
  }
}

const annotationPopover = document.getElementById('annotation-popover');
const annotationQuoteEl = document.getElementById('annotation-quote');
const annotationTextEl = document.getElementById('annotation-text');
const annotationAddNoteBtn = document.getElementById('annotation-add-note');
const annotationDiscussBtn = document.getElementById('annotation-discuss');
let activeNoteId = null;

bookContent.addEventListener('click', (e) => {
  const mark = e.target.closest('mark.note-mark, mark.highlight-mark');
  if (!mark) return;
  const note = loadNotes().find((n) => n.id === mark.dataset.noteId);
  if (!note) return;
  activeNoteId = note.id;

  annotationQuoteEl.textContent = `"${note.quote}"`;
  if (note.type === 'note') {
    annotationTextEl.textContent = note.text;
    annotationTextEl.classList.remove('hidden');
    annotationAddNoteBtn.classList.add('hidden');
    annotationDiscussBtn.classList.remove('hidden');
    annotationDiscussBtn.textContent = note.githubIssueFiled ? 'Filed on GitHub ↗' : 'Discuss on GitHub ↗';
  } else {
    annotationTextEl.classList.add('hidden');
    annotationAddNoteBtn.classList.remove('hidden');
    annotationDiscussBtn.classList.add('hidden');
  }

  const rect = mark.getBoundingClientRect();
  annotationPopover.classList.remove('hidden');
  positionFloatingPanel(annotationPopover, rect, 340);
});

document.getElementById('annotation-close').addEventListener('click', () => {
  annotationPopover.classList.add('hidden');
  activeNoteId = null;
});

document.getElementById('annotation-delete').addEventListener('click', () => {
  if (!activeNoteId) return;
  saveNotes(loadNotes().filter((n) => n.id !== activeNoteId));
  annotationPopover.classList.add('hidden');
  activeNoteId = null;
  applyHighlightsForAllNotes();
  renderNotesPanel();
});

annotationAddNoteBtn.addEventListener('click', () => {
  if (!activeNoteId) return;
  pendingUpgradeId = activeNoteId;
  pendingSelection = null;
  const rect = annotationPopover.getBoundingClientRect();
  annotationPopover.classList.add('hidden');
  openNotePopover(rect);
});

annotationDiscussBtn.addEventListener('click', () => {
  if (!activeNoteId) return;
  const note = loadNotes().find((n) => n.id === activeNoteId);
  if (!note) return;
  window.open(buildGithubIssueUrl(note), '_blank', 'noopener');
  const notes = loadNotes();
  const idx = notes.findIndex((n) => n.id === activeNoteId);
  if (idx !== -1) {
    notes[idx].githubIssueFiled = true;
    saveNotes(notes);
  }
  annotationDiscussBtn.textContent = 'Filed on GitHub ↗';
  renderNotesPanel();
});

function renderNotesPanel() {
  const notes = loadNotes();
  const orphaned = new Set(window.__agwOrphanedNotes || []);
  notesCountEl.textContent = String(notes.length);
  notesList.innerHTML = notes.length
    ? notes.map((n) => {
        const chapter = CHAPTERS.find((ch) => ch.id === n.chapterId);
        const quoteSnippet = n.quote.length > 90 ? `${n.quote.slice(0, 90)}…` : n.quote;
        return `<div class="note-item" data-note-id="${n.id}" data-chapter-id="${n.chapterId}">
          <div class="note-chapter">${escapeHtml(chapter ? chapter.title : n.chapterId)} · ${n.type === 'note' ? 'Note' : 'Highlight'}</div>
          <div class="note-quote">"${escapeHtml(quoteSnippet)}"</div>
          ${n.type === 'note' ? `<div class="note-text">${escapeHtml(n.text)}</div>` : ''}
          ${n.githubIssueFiled ? '<div class="note-filed">Filed on GitHub ↗</div>' : ''}
          ${orphaned.has(n.id) ? '<div class="note-orphaned">Passage not found after last edit — kept, highlight unavailable.</div>' : ''}
        </div>`;
      }).join('')
    : '<p class="loading-message">No highlights or notes yet. Select any text in the manifesto to add one.</p>';
}

notesList.addEventListener('click', (e) => {
  const item = e.target.closest('.note-item');
  if (!item) return;
  goToChapter(item.dataset.chapterId);
});

notesToggleBtn.addEventListener('click', () => {
  notesPanel.classList.toggle('hidden');
  if (!notesPanel.classList.contains('hidden')) renderNotesPanel();
});
document.getElementById('notes-panel-close').addEventListener('click', () => {
  notesPanel.classList.add('hidden');
});

restorePreferences();
buildBook();
