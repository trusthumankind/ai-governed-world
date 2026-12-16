const REPO_RAW_BASE = 'https://raw.githubusercontent.com/trusthumankind/ai-governed-world/main/manuscript/';

// Update this list as new sections merge (see STRUCTURE.md).
const CHAPTERS = [
  { id: '01', title: 'I. The Moment', file: '01-the-moment.md' },
  { id: '02', title: 'II. The Claim', file: '02-the-claim.md' },
  { id: '03', title: 'III. The Envisioned World', file: '03-the-envisioned-world.md' },
  { id: '04', title: "IV. AI's Role", file: '04-ais-role.md' },
  { id: '05', title: "V. Humanity's Role", file: '05-humanitys-role.md' },
];

const FONT_SIZE_KEY = 'agw-reader-font-size';
const FONT_FAMILY_KEY = 'agw-reader-font-family';
const COMMENTS_KEY = 'agw-reader-comments';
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
const commentsToggleBtn = document.getElementById('comments-toggle');
const commentsCountEl = document.getElementById('comments-count');
const commentsPanel = document.getElementById('comments-panel');
const commentsList = document.getElementById('comments-list');

let currentPage = 0;
let totalPages = 1;
let chapterPageMap = [];
let pendingSelection = null;

function loadComments() {
  try {
    return JSON.parse(localStorage.getItem(COMMENTS_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveComments(comments) {
  localStorage.setItem(COMMENTS_KEY, JSON.stringify(comments));
}

async function fetchChapter(ch) {
  const res = await fetch(REPO_RAW_BASE + ch.file, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${ch.file}: HTTP ${res.status}`);
  const md = await res.text();
  return `<section class="chapter" data-chapter-id="${ch.id}">${marked.parse(md)}</section>`;
}

async function buildBook() {
  try {
    const html = (await Promise.all(CHAPTERS.map(fetchChapter))).join('\n');
    bookContent.innerHTML = html;
  } catch (err) {
    bookContent.innerHTML = `<p class="error-message">Couldn't load the manifesto from GitHub (${err.message}). Try reloading in a minute — raw.githubusercontent.com can lag just after a push.</p>`;
    return;
  }
  populateChapterSelect();
  applyHighlightsForAllComments();
  computeLayout();
  renderCommentsPanel();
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

function restorePreferences() {
  const savedSize = parseInt(localStorage.getItem(FONT_SIZE_KEY), 10);
  applyFontSize(Number.isFinite(savedSize) ? savedSize : 18);

  const savedFamily = localStorage.getItem(FONT_FAMILY_KEY);
  if (savedFamily) {
    document.documentElement.style.setProperty('--reader-font-family', savedFamily);
    const matchingOption = [...fontFamilySelect.options].find((o) => o.value === savedFamily);
    if (matchingOption) fontFamilySelect.value = savedFamily;
  }
}

// --- Comments: anchor by quote + surrounding context, not DOM ranges, so
// highlights survive re-pagination on resize/font changes. ---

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

document.addEventListener('mouseup', (e) => {
  if (e.target.closest('#add-comment-btn, #comment-popover, #comment-view-popover, #comments-panel')) return;
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !bookContent.contains(selection.anchorNode)) {
    removeAddCommentButton();
    return;
  }
  const range = selection.getRangeAt(0);
  const context = getSelectionContext(range);
  if (!context) return;
  showAddCommentButton(range, context);
});

function removeAddCommentButton() {
  document.getElementById('add-comment-btn')?.remove();
}

function showAddCommentButton(range, context) {
  removeAddCommentButton();
  const rect = range.getBoundingClientRect();
  const btn = document.createElement('button');
  btn.id = 'add-comment-btn';
  btn.textContent = '+ Comment';
  btn.style.left = `${rect.right + window.scrollX}px`;
  btn.style.top = `${rect.top + window.scrollY - 36}px`;
  btn.addEventListener('click', () => {
    pendingSelection = context;
    openCommentPopover(rect);
    removeAddCommentButton();
  });
  document.body.appendChild(btn);
}

const commentPopover = document.getElementById('comment-popover');
const commentInput = document.getElementById('comment-input');

function openCommentPopover(rect) {
  commentInput.value = '';
  commentPopover.style.left = `${Math.min(rect.left + window.scrollX, window.innerWidth - 340)}px`;
  commentPopover.style.top = `${rect.bottom + window.scrollY + 8}px`;
  commentPopover.classList.remove('hidden');
  commentInput.focus();
}

document.getElementById('comment-cancel').addEventListener('click', () => {
  commentPopover.classList.add('hidden');
  pendingSelection = null;
});

document.getElementById('comment-save').addEventListener('click', () => {
  if (!pendingSelection || !commentInput.value.trim()) return;
  const comments = loadComments();
  comments.push({
    id: `c${Date.now()}`,
    ...pendingSelection,
    text: commentInput.value.trim(),
    createdAt: new Date().toISOString(),
  });
  saveComments(comments);
  commentPopover.classList.add('hidden');
  pendingSelection = null;
  applyHighlightsForAllComments();
  renderCommentsPanel();
});

function clearExistingHighlights() {
  bookContent.querySelectorAll('mark.comment-mark').forEach((mark) => {
    const parent = mark.parentNode;
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
    parent.removeChild(mark);
    parent.normalize();
  });
}

function highlightComment(comment) {
  const chapterEl = bookContent.querySelector(`.chapter[data-chapter-id="${comment.chapterId}"]`);
  if (!chapterEl) return false;

  const walker = document.createTreeWalker(chapterEl, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let fullText = '';
  let node;
  while ((node = walker.nextNode())) {
    nodes.push({ node, start: fullText.length, end: fullText.length + node.textContent.length });
    fullText += node.textContent;
  }

  const anchored = comment.prefix + comment.quote;
  let startIndex = fullText.indexOf(anchored);
  startIndex = startIndex === -1 ? fullText.indexOf(comment.quote) : startIndex + comment.prefix.length;
  if (startIndex === -1) return false;
  const endIndex = startIndex + comment.quote.length;

  const startEntry = nodes.find((n) => startIndex >= n.start && startIndex < n.end);
  const endEntry = nodes.find((n) => endIndex > n.start && endIndex <= n.end);
  if (!startEntry || !endEntry || startEntry.node !== endEntry.node) return false;

  const range = document.createRange();
  range.setStart(startEntry.node, startIndex - startEntry.start);
  range.setEnd(endEntry.node, endIndex - endEntry.start);

  const mark = document.createElement('mark');
  mark.className = 'comment-mark';
  mark.dataset.commentId = comment.id;
  try {
    range.surroundContents(mark);
    return true;
  } catch {
    return false;
  }
}

function applyHighlightsForAllComments() {
  clearExistingHighlights();
  const comments = loadComments();
  const anchoredIds = new Set();
  comments.forEach((c) => {
    if (highlightComment(c)) anchoredIds.add(c.id);
  });
  commentsCountEl.textContent = String(comments.length);
  window.__agwOrphanedComments = comments.filter((c) => !anchoredIds.has(c.id)).map((c) => c.id);
}

const commentViewPopover = document.getElementById('comment-view-popover');
const commentViewText = document.getElementById('comment-view-text');
let activeCommentId = null;

bookContent.addEventListener('click', (e) => {
  const mark = e.target.closest('mark.comment-mark');
  if (!mark) return;
  const comment = loadComments().find((c) => c.id === mark.dataset.commentId);
  if (!comment) return;
  activeCommentId = comment.id;
  const rect = mark.getBoundingClientRect();
  commentViewText.textContent = comment.text;
  commentViewPopover.style.left = `${Math.min(rect.left + window.scrollX, window.innerWidth - 340)}px`;
  commentViewPopover.style.top = `${rect.bottom + window.scrollY + 8}px`;
  commentViewPopover.classList.remove('hidden');
});

document.getElementById('comment-view-close').addEventListener('click', () => {
  commentViewPopover.classList.add('hidden');
  activeCommentId = null;
});

document.getElementById('comment-delete').addEventListener('click', () => {
  if (!activeCommentId) return;
  saveComments(loadComments().filter((c) => c.id !== activeCommentId));
  commentViewPopover.classList.add('hidden');
  activeCommentId = null;
  applyHighlightsForAllComments();
  renderCommentsPanel();
});

function renderCommentsPanel() {
  const comments = loadComments();
  const orphaned = new Set(window.__agwOrphanedComments || []);
  commentsCountEl.textContent = String(comments.length);
  commentsList.innerHTML = comments.length
    ? comments.map((c) => {
        const chapter = CHAPTERS.find((ch) => ch.id === c.chapterId);
        return `<div class="comment-item" data-comment-id="${c.id}" data-chapter-id="${c.chapterId}">
          <div class="comment-chapter">${chapter ? chapter.title : c.chapterId}</div>
          <div class="comment-quote">"${c.quote.length > 90 ? c.quote.slice(0, 90) + '…' : c.quote}"</div>
          <div class="comment-text">${c.text}</div>
          ${orphaned.has(c.id) ? '<div class="comment-orphaned">Passage not found after last edit — comment kept, highlight unavailable.</div>' : ''}
        </div>`;
      }).join('')
    : '<p class="loading-message">No comments yet. Select any text in the manifesto to add one.</p>';
}

commentsList.addEventListener('click', (e) => {
  const item = e.target.closest('.comment-item');
  if (!item) return;
  goToChapter(item.dataset.chapterId);
});

commentsToggleBtn.addEventListener('click', () => {
  commentsPanel.classList.toggle('hidden');
  if (!commentsPanel.classList.contains('hidden')) renderCommentsPanel();
});
document.getElementById('comments-panel-close').addEventListener('click', () => {
  commentsPanel.classList.add('hidden');
});

restorePreferences();
buildBook();
