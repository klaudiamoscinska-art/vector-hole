// OPT-2: the Claude instructions stay complete after they were shortened.
// No browser. Checks that CLAUDE.md (loaded into every session) still states
// every non-negotiable rule or points to the file that does, that every file
// it and docs/claude/* reference exists, and that it stays within budget.
// Usage: node qa/instructions.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, report, isMain } from './lib.mjs';

const BUDGET = 20000; // bytes; CLAUDE.md was 43.9 KB before OPT-2

/** [name, regex that must match CLAUDE.md] -- one per non-negotiable rule. */
export const REQUIRED_RULES = [
  ['Polish for replies, reports and HANDOFFs', /\*\*Polish\*\* for every reply, report and HANDOFF/],
  ['production main protected: no push/commit, no merge, no deploy', /Never commit or push to production `main`, never merge a PR, never run a production deployment/],
  ['production merge only after an independent review of the final SHA (gg-recenzent or GPT; own assessments never count) + owner approval', /only after an independent review of the PR's final SHA \(the `gg-recenzent` agent without edit tools.*or GPT relayed by the owner; the coordinator's or the executor's own assessment never counts\) and the owner's explicit approval/],
  ['coordinator gg-koordynator: owner-started, never publishes without the owner', /\*\*Coordinator \(outside the pack, GG-KOORD-01\):\*\*.*only the owner starts it.*never publishes without the owner/],
  ['staging push needs owner approval', /Staging .* needs the owner's approval/],
  ['preflight before work', /\*\*Preflight before work:\*\*/],
  ['no destructive git, no blind git add -A', /No destructive git .*no `git add -A` without checking/],
  ['no publishing/spending/destructive ops/global settings without consent', /Don't publish, sign agreements, spend money, perform destructive operations, or change global Claude settings/],
  ['evidence: NOT RUN never PASS, base comparison, no hidden regressions', /executed nothing is `NOT RUN`, never `PASS`.*base commit on the same machine.*never hide a new regression/],
  ['HANDOFF mandatory after every significant stage / session hand-over, with all 7 elements + template', /\*\*HANDOFF is mandatory\*\* \(not only on request\): after every significant stage and whenever the work passes to a new session, write a short but complete HANDOFF — status, repo \+ branch \+ full SHA, tests `PASS \/ FAIL \/ NOT RUN`, changes made, open risks, the next step, how to continue safely \(`docs\/claude\/HANDOFF_TEMPLATE\.md`\)/],
  ['SAVE key + schema 13 + migration contract', /`vectorHoleSave_v1` never changes; `SAVE_SCHEMA_VERSION` stays \*\*13\*\*.*SAVE_MIGRATION_CONTRACT\.md/],
  ['saveGame only write path, PX01 guard, PX02 refund', /`saveGame\(\)` is the only write path.*PX01 guard.*PX02 D\+ one-time refund/],
  ['save suites named', /qa\/save-safety\.mjs.*qa\/px02-isolation\.mjs/],
  ['Arena/campaign independence + own-mode gates', /\*\*Arena ↔ campaign independence:\*\*.*every unlock gate reads only its own mode/],
  ['Core City only from finalizeRun; R1: a round left early pays partial coins/XP only, at score 0 nothing', /Core City is filled only by `finalizeRun\(\)`.*left early pays only partial coins and XP.*`payLeftRun\(\)`.*score 0 nothing \(`abandonRun\(\)`\); Core City, bonuses, prisms and the run count .* come only from a finished round/],
  ['no Arena advantage for sale (PX02 D+)', /\*\*No Arena advantage for sale \(PX02 D\+\):\*\*/],
  ['no energy / no play limit', /never reintroduce energy, a timer or a cost/],
  ['economy changes only with the owner', /\*\*Economy:\*\* prices, rewards, booster balance and the growth curve change only with the owner/],
  ['mission calibration rule', /qa\/calibrate\.mjs 10 4.*MISSION_BOT_TIME.*qa\/difficulty\.mjs/],
  ['seeded RNG / ranking / escapeHtml', /SeededRNG.*rankHoles\(\).*escapeHtml\(\)/],
  ['i18n + gender-neutral copy', /I18N_EN.*gender-neutral/],
  ['dev code never committed', /\*\*never commit the dev code\*\*/],
  ['zero dependencies / staged ES-module refactor', /zero dependencies.*static relative imports only/],
  ['deploy from main only, release folder only', /deploys GitHub Pages \*\*from `main` only\*\*.*never the repo root/],
  ['URL never changes meaning (root pair, v/ ids, index.html)', /\*\*A URL never changes meaning:\*\* never edit or remove the root pair, never reuse a `v\/` id/],
  ['rollback = forward commit, never revert PR #76, E3 plan', /\*\*Rollback = a forward commit.*never revert PR #76.*docs\/E3_ROLLBACK_PLAN\.md/],
  ['break-glass recovery owner-only (K2)', /Break-glass \(K2\) `mode: recovery` is owner-only/],
  ['L1 retention by the deployment ledger', /retained by the deployment ledger \(L1\)/],
  ['P00 gate + GO_CORE/GO_TOOLS/GO_RELEASE', /\*\*Gate before development \(P00\):\*\*.*`GO_CORE`.*`GO_TOOLS`.*`GO_RELEASE`/],
  ['evidence freshness', /EVIDENCE_FRESHNESS\.md/],
  ['charter / workflow / quality gates / change safety', /PROJECT_CHARTER\.md.*WORKFLOW\.md.*QUALITY_GATES\.md.*CHANGE_SAFETY\.md/],
  ['preflight gates + Arena/district contract', /PREFLIGHT_GATES\.md.*ARENA_DISTRICT_CONTRACT\.md/],
  ['skills on demand, never all', /never all by routine/],
  ['packs updated only from official ZIPs', /Update the packs only from their official ZIPs/],
  ['precedence: CLAUDE.md wins + known conflicts', /\*\*Precedence:\*\*.*this file wins/],
  ['GAME_DESIGN.md read before gameplay changes', /`docs\/GAME_DESIGN\.md` — read it before changing gameplay/],
  ['on-demand references named', /docs\/claude\/ARCHITECTURE\.md.*docs\/claude\/DEPLOYMENT\.md.*docs\/claude\/SKILLS_PACK\.md.*docs\/claude\/TOKEN_GUIDE\.md/]
];

/** GG-KOORD-01: the reviewer's `tools:` as a list, or null when it is not a
 * single-line, comma-separated list of bare tool names (an empty value makes
 * Claude Code give the agent every tool; YAML lists or quotes could hide one). */
export function reviewerTools(frontmatter) {
  const all = frontmatter.split('\n');
  // Exactly one key spelled any way YAML would read as `tools` (quoted, spaced, indented).
  if (all.filter(l => /^\s*["']?tools["']?\s*:/.test(l)).length !== 1) return null;
  const i = all.findIndex(l => /^tools:/.test(l));
  if (i < 0) return null;
  // Up to the next column-0 line, any indented or comma-led line (also after
  // blank lines) would continue the value in YAML.
  for (let j = i + 1; j < all.length; j++) {
    if (all[j].trim() === '') continue;
    if (/^(\s|,)/.test(all[j])) return null;
    break;
  }
  const m = /^tools:[ \t]*([A-Za-z]+(?:[ \t]*,[ \t]*[A-Za-z]+)*)[ \t]*$/.exec(all[i]);
  return m ? m[1].split(',').map(s => s.trim()) : null;
}
export const REVIEWER_FORBIDDEN = new Set(['Edit', 'Write', 'NotebookEdit', 'MultiEdit', 'Agent', 'Task']);
const REVIEWER_TOOLS_BAD = [
  'name: x\ntools:\nmodel: opus',
  'name: x\ntools:\n  - Read\n  - Edit',
  'name: x\ntools: Read, "Edit"',
  'name: x\ntools: [Read, Write]',
  'name: x\ntools: *',
  'name: x\nmodel: opus',
  'name: x\ntools: Read\ntools: Read, Edit',
  'name: x\ntools: Read, Bash\n  , Edit',
  'name: x\ntools: Read, Bash\n  Edit',
  'name: x\ntools: Read, Bash\n\n  , Edit',
  'name: x\ntools: Read, Bash\n\n\n  Edit',
  'name: x\ntools : Read, Edit',
  'name: x\ntools: Read\n"tools": Read, Edit'
];

const PATH_RE = /`((?:\.claude|\.github|docs|qa|design)\/[^`\s*]+?|CLAUDE\.md|VH_PREFLIGHT_REPORT\.md|index\.html|style\.css|game\.js)`/g;
/** Repo paths named in backticks (wildcards/placeholders skipped). */
export function referencedPaths(text) {
  return [...new Set([...text.matchAll(PATH_RE)].map(m => m[1].replace(/[),.:;]+$/, '')).filter(p => !/[<>{}]|\.\.\.|…/.test(p)))];
}

export function runInstructionChecks() {
  const results = [];
  const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
  const claude = read('CLAUDE.md');
  const flat = claude.replace(/\n(?!\n)/g, ' ');
  const missing = REQUIRED_RULES.filter(([, re]) => !re.test(flat)).map(([n]) => n);
  results.push(report(`instructions: CLAUDE.md states all ${REQUIRED_RULES.length} non-negotiable rules (or points to their contract)`, missing.length === 0, missing.length ? 'missing: ' + missing.join('; ') : ''));
  const size = Buffer.byteLength(fs.readFileSync(path.join(ROOT, 'CLAUDE.md')));
  results.push(report(`instructions: CLAUDE.md within the ${BUDGET}-byte budget`, size <= BUDGET, `${size} bytes`));
  const docs = ['CLAUDE.md', ...fs.readdirSync(path.join(ROOT, 'docs/claude')).map(f => 'docs/claude/' + f)];
  const dangling = [];
  let checked = 0;
  for (const d of docs) {
    for (const p of referencedPaths(read(d))) {
      checked++;
      const bare = p.replace(/^(PROJECT_CHARTER|WORKFLOW|QUALITY_GATES|CHANGE_SAFETY)\.md$/, '.claude/vertical-hole/$&');
      if (!fs.existsSync(path.join(ROOT, bare))) dangling.push(`${d}: ${p}`);
    }
  }
  results.push(report('instructions: every repo path CLAUDE.md and docs/claude/* name exists', dangling.length === 0 && checked > 20, dangling.length ? dangling.join(' | ') : `${checked} references`));
  // OPT-2 correction: a HANDOFF is mandatory, never "only when asked", and
  // the template carries every field the rule names.
  const onRequest = /HANDOFFs? (?:only )?(?:when|if) asked|HANDOFFs? on request/i.test(flat.replace(/not only on request/gi, ''));
  const tpl = read('docs/claude/HANDOFF_TEMPLATE.md');
  const fields = ['STAN PRAC:', 'REPO:', 'TESTY:', 'ZMIANY:', 'RYZYKA:', 'NASTĘPNY KROK:', 'BEZPIECZNA KONTYNUACJA:'].filter(f => !tpl.includes(f));
  results.push(report('instructions: HANDOFF is mandatory (no "when asked" wording) and HANDOFF_TEMPLATE.md has all 7 fields (status, repo/branch/SHA, tests, changes, risks, next step, safe continuation)',
    !onRequest && fields.length === 0 && /\bPASS \/ FAIL \/ NOT RUN\b/.test(tpl + flat), JSON.stringify({ onRequest, missingFields: fields })));
  // GG-KOORD-01: the coordinator's parts exist, only the owner can start it,
  // and the reviewer cannot edit (its verdict is the pre-merge review).
  const koord = '.claude/skills/gg-koordynator/';
  const parts = ['SKILL.md', 'modele.md', 'zlecenie-wykonawcy.md', 'zlecenie-recenzenta.md', 'grafika-chatgpt.md', 'stan-szablon.md', 'sprawdz-paczke.mjs', 'test-sprawdz-paczke.mjs']
    .map(f => koord + f).concat(['.claude/agents/gg-wykonawca.md', '.claude/agents/gg-recenzent.md']);
  const absent = parts.filter(p => !fs.existsSync(path.join(ROOT, p)));
  const front = (p) => (/^---\n([\s\S]*?)\n---/.exec(read(p).replace(/^﻿/, '')) || [, ''])[1];
  let detail = absent.length ? 'missing: ' + absent.join(', ') : '';
  let ok = !absent.length;
  if (ok) {
    const skill = front(koord + 'SKILL.md');
    const tools = reviewerTools(front('.claude/agents/gg-recenzent.md'));
    // The parser itself must refuse every shape that would give the reviewer
    // all tools or hide one (empty value = inherit all, YAML lists, quotes).
    const refuses = REVIEWER_TOOLS_BAD.every(f => reviewerTools(f) === null);
    const checks = {
      ownerOnly: /^disable-model-invocation:[ \t]*true[ \t]*$/m.test(skill) && /^name:[ \t]*gg-koordynator[ \t]*$/m.test(skill),
      reviewerToolsStrict: tools !== null,
      reviewerCannotEdit: tools !== null && !tools.some(t => REVIEWER_FORBIDDEN.has(t)),
      parserRefusesLooseForms: refuses,
      gitignored: /^\.claude\/koordynacja\/$/m.test(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8').replace(/\r\n/g, '\n'))
    };
    ok = Object.values(checks).every(Boolean);
    detail = JSON.stringify(checks);
  }
  results.push(report('instructions: gg-koordynator complete (skill owner-only, reviewer without edit tools, task state git-ignored)', ok, detail));
  return results;
}

if (isMain(import.meta.url)) {
  const res = runInstructionChecks();
  const failed = res.filter(r => !r.ok);
  console.log(`\n${res.length - failed.length}/${res.length} instruction checks passed`);
  process.exit(failed.length ? 1 : 0);
}
