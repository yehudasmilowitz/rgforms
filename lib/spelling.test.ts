// Guard: American English everywhere (owner ruling 2026-11-27).
// Fails if a British spelling appears in any tracked text file. False positives
// go in lib/spelling-allowlist.txt, one lowercase word per line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const SELF = new Set(['lib/spelling.test.ts', 'lib/spelling-allowlist.txt']);
const SKIP = /(^|\/)(package-lock\.json|node_modules\/|vendor\/)|\.(png|jpe?g|gif|webp|ico|svg|woff2?|ttf|otf|pdf|glb|gltf)$/i;

const BRITISH = new RegExp(
  String.raw`\b(colour|favour|behaviour|honour|labour|neighbour|centre|centred|grey|catalogue|licence|defence|programme|judgement|cancell(ed|ing)|labell(ed|ing)\b|modell(ed|ing)|travell(ed|ing)|analys(e|ed|ing)\b|enrol(s|ment)?\b)` +
  String.raw`|\b(organis|recognis|realis|prioritis|customis|personalis|optimis|authoris|categoris|summaris|initialis|normalis|utilis|minimis|maximis|apologis|finalis|synchronis|standardis|visualis|criticis)`,
  'gi',
);

const allow = new Set(
  readFileSync(join(ROOT, 'lib/spelling-allowlist.txt'), 'utf8')
    .split('\n').map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith('#')),
);

export function findBritish(text: string): { word: string; line: number }[] {
  const hits: { word: string; line: number }[] = [];
  text.split('\n').forEach((lineText, i) => {
    for (const m of lineText.matchAll(BRITISH)) {
      // Expand the match to the whole word so the allow list works per word.
      const start = m.index!;
      const word = (lineText.slice(start).match(/^[A-Za-z]+/)?.[0] ?? m[0]).toLowerCase();
      if (!allow.has(word)) hits.push({ word, line: i + 1 });
    }
  });
  return hits;
}

test('detector catches a planted British spelling', () => {
  assert.deepEqual(findBritish('const c = "colour";').map((h) => h.word), ['colour']);
  assert.deepEqual(findBritish('optimistically, aria-labelledby, cancellation, canceled'), []);
});

test('no British spellings in tracked files', () => {
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' })
    .split('\0').filter((f) => f && !SELF.has(f) && !SKIP.test(f));
  const problems: string[] = [];
  for (const f of files) {
    let text: string;
    try { text = readFileSync(join(ROOT, f), 'utf8'); } catch { continue; }
    if (text.includes('\0')) continue; // binary
    for (const h of findBritish(text)) problems.push(`${f}:${h.line} ${h.word}`);
  }
  assert.deepEqual(problems, [], `British spellings found (American English everywhere):\n${problems.join('\n')}`);
});
