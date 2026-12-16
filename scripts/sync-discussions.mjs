#!/usr/bin/env node
// Rebuilds the public discussions manifest from every GitHub issue labeled
// "reader-discussion". Idempotent - always queries current state fresh, so
// an irrelevant trigger just regenerates an identical file (the caller
// checks `git diff` before committing, not this script).
import { writeFileSync, readFileSync } from 'node:fs';

const TOKEN = process.env.GITHUB_TOKEN;
const REPO = process.env.GITHUB_REPOSITORY;
const outputPath = process.argv[2] || 'discussions.json';
const chaptersPath = process.argv[3] || 'docs/chapters.json';

if (!TOKEN || !REPO) {
  console.error('GITHUB_TOKEN and GITHUB_REPOSITORY must be set.');
  process.exit(1);
}

const chapters = JSON.parse(readFileSync(chaptersPath, 'utf8'));
const chapterIdsById = new Set(chapters.map((c) => c.id));
const chapterIdsByTitle = new Map(chapters.map((c) => [c.title, c.id]));

async function listDiscussionIssues() {
  const issues = [];
  for (let page = 1; ; page += 1) {
    const res = await fetch(
      `https://api.github.com/repos/${REPO}/issues?labels=reader-discussion&state=all&per_page=100&page=${page}`,
      { headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json' } }
    );
    if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
    const batch = await res.json();
    issues.push(...batch.filter((issue) => !issue.pull_request));
    if (batch.length < 100) break;
  }
  return issues;
}

function parseIssue(issue) {
  const body = issue.body || '';
  const passageMatch = body.match(/\*\*Passage:\*\*\s*\n>\s*(.+)/);
  if (!passageMatch) return null;

  // Prefer the explicit Chapter ID line; fall back to matching the Chapter
  // title text, for issues filed before that line existed (reader-discussion
  // issue #13, the first one anyone actually filed, predates it).
  let chapterId = body.match(/\*\*Chapter ID:\*\*\s*(\S+)/)?.[1];
  if (!chapterId || !chapterIdsById.has(chapterId)) {
    const titleMatch = body.match(/\*\*Chapter:\*\*\s*(.+)/)?.[1]?.trim();
    chapterId = titleMatch ? chapterIdsByTitle.get(titleMatch) : undefined;
  }
  if (!chapterId) return null;

  return {
    issueNumber: issue.number,
    chapterId,
    quote: passageMatch[1].trim(),
    url: issue.html_url,
    title: issue.title,
    state: issue.state,
  };
}

const issues = await listDiscussionIssues();
const entries = issues.map(parseIssue).filter(Boolean);
writeFileSync(outputPath, JSON.stringify(entries, null, 2));
console.log(`Wrote ${entries.length} entries (from ${issues.length} reader-discussion issues) to ${outputPath}`);
