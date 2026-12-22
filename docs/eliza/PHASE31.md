# Phase31: readable categories and opt-in regex

The later [inline profile tranche](PROFILE-CATEGORIES.md) puts all55 BASELINE and
all7 Workshop rules directly in their profile scripts as category declarations.
Shared core lowering preserves frozen complete native policy data in both VMs/CLI.
Existing groups and choice/delegate templates are now expressible without
renumbering captures or importing author/UI code. No Chat loop migration.

## First tranche: word categories

Selected2026-12-21. This tranche adds a pure optional authoring translator,not a
new matcher,AIML interpreter or default profile. The word translator still refuses
regex; the optional runtime adapter and staged-author API are now documented in
[REGEX-CATEGORIES.md](REGEX-CATEGORIES.md).

```lisp
(require "nlp/eliza/authoring/categories.lisp")
(define categories
  '((category greeting
      (priority 50)
      (pattern (words (alt "hi" "hello" "howdy")))
      (templates ("Hello.") ("Howdy!")))
    (category describe-feeling
      (priority 40)
      (pattern (words "i" "feel" (capture feeling (+ word))))
      (templates
        ("What makes you feel " (reflect feeling) "?")
        ("You said " (capture feeling) ".")))))
```

These are quoted **data**,not executable `category` forms. No reader,eval,macro
execution or user callbacks are used by translation. `eliza-categories->profile`
takes existing profile metadata/data plus categories,returns a validated detached
profile declaration,and replaces only rules while adding private synonym groups.
It does not install/select/reset a profile. Pass that result to `make-eliza-author`
for ordinary preview/Cancel/install.

`eliza-author-set-categories!` translates into an existing stage atomically:
failure keeps the prior draft and registry intact. Success replaces staged rules/
groups only; Cancel restores the stage's starting baseline. The stage stores
translated plain rules,not the source category declarations. Retain source data
separately; round-trip category editing is later work.

### Grammar and semantics

- Categories: proper list of1..64 `(category id field ...)` declarations.
- Required fields,each exactly once: `(priority real)`, `(pattern (words atom ...))`,
  `(templates template ...)`. Optional `(required name ...)`, `(memory template)`
  and `(topic id)`. Unknown/duplicate fields and category ids refuse.
- Patterns:1..32 atoms. A lowercase normalized string consumes one literal word.
  `(alt word ...)` consumes one of1..128 distinct literal words. Alternatives
  are one word each,not phrases or nested expressions in this tranche.
- `(* word)` captures zero or more words. `(+ word)` uses the same legacy
  wildcard plus a nonempty required-capture constraint. Both retain legacy
  shortest-prefix-first matching,including adjacent/interior wildcard behavior.
- `(capture name atom)` names a wildcard or alternative capture. No nested named
  captures. Unnamed wildcards/alternatives still occupy internal capture positions.
  Capture names are unique within a category; explicit required names must exist
  and must not repeat. Generated alternatives do not expand categories or rules.
- Templates:1..16 alternatives,each1..64 parts. Strings are inert literal output.
  `(reflect name)` translates to the legacy numbered reflected placeholder.
  `(capture name)` translates to an explicit unreflected numbered insertion.
  Both join normalized captured words with single spaces. Raw insertion is **not**
  original punctuation/case. Unknown names,numeric source placeholders and
  executable template forms refuse. Empty captures insert an empty string.
- Optional memory uses the same template grammar. Choice/delegate author syntax,
  optional phrases,phrase alternatives and general word repetition are not
  delivered by this first tranche; legacy APIs remain available.

The whole clause is matched after the existing lowercase/tokenization/contraction
normalization. Category priority/declaration order,rotation,topic memory and
scoring keep existing semantics. A nonempty required capture filters the legacy
match result; it does not ask the matcher to choose a different wildcard split.

### Bounds and compatibility

Input ownership uses the existing author copy limits: depth12,32768 nodes,
98304 string scalars,4096 per string and256 entries per list/vector. Translation
then checks the grammar and the ordinary profile/script bounds:64 rules/groups,
32 pattern atoms,128 words/group and65536 script string scalars. Generated group
ids use category/atom indices,not global gensym state. An existing generated id
with identical word members is reused; different members cause a visible collision
refusal rather than overwriting caller groups. To change or reorder alternative
groups,retranslate from the retained clean base profile data (or Cancel to a clean
stage baseline first). Automatic removal of old generated groups and round-trip
source editing are not delivered by this tranche.

The translator retains no mutable caller data. All category/name/reference and
whole-profile validation finishes before staging or registry effects. Legacy
integer template placeholders still reflect exactly once. Explicit raw insertion
adds one distinct `raw-insertion` trace event; legacy trace events are unchanged.
No regex import,console/input ownership,live services or automatic publication.

## Later work

Regex text/data grammar,normalized-clause decisions,bounded compilation preflight
and public metadata are specified/delivered by the prerequisite tranche below.
Revision-owned contexts,named match evidence and staged regex APIs are delivered
in [REGEX-CATEGORIES.md](REGEX-CATEGORIES.md). Full comparative qualification
remains a separate gate
in [TODO.md](../../nlp/eliza/TODO.md#phase-31--readable-categories-and-opt-in-regex-matching).
The quoted category shape does not authorize AIML compatibility or historical
category imports.

## Regex prerequisite tranche — 2026-12-21

The shared regex library adds opt-in `regexp-preflight`, `regexp-bounded` and
`regexp-metadata`. Existing APIs/engine semantics stay unchanged. Parsing,
source/reader/tree bounds,expanded instruction accounting and capture metadata
belong in the library; ELIZA does not duplicate the regex parser or inspect
private regexp records. The fourteen-part suite passes884 checks per evaluator,
including105 new checks and the original779. Refusal tests instrument the actual
emitter boundary. CLI also passes the whole suite.

Optional `authoring/regex-preflight.lisp` exposes
`eliza-regex-categories-preflight`,a **preparatory report API**,not a profile
installer or runtime matcher. It accepts the same category fields with
`(pattern (regex source))`; source is text or a proper list of quoted `rx` forms.
It validates duplicate fields/ids,named template/required references,priorities,
topic priorities and memory templates,retaining plain source/metadata/references.
Quoted data supports character literals and ranges through a bounded opt-in
ownership copy; ordinary author stages retain their existing accepted data types.

Per original source:2048 scalars,4096 nodes,depth24,2048 instructions,32 captures.
The derived wrapper adds at most two instructions and a fixed source/depth
allowance. Aggregate budgets:64 categories,8192 derived instructions,256 captures,
32768 original source scalars and65536 template scalars,plus existing author copy
bounds. Exact/one-over refusals occur without emitting a program or installing
anything. Plain source/reports survive a fresh compiled image and compile a new
ordinary pattern afterwards; no compiled pattern cache is serialized.

### Selected adapter semantics

- Match one complete **normalized clause**,using the selected profile's existing
  lowercase/tokenization/contraction expansion and single-space word joins.
  Pattern source is not automatically lowercased; explicit case flags still apply.
  Blank/quit behavior remains before rule matching.
- Place start/end constraints **inside** the derived pattern: text
  `\A(?:source)\z`,or a data sequence with `bos`/`eos`. Thus `a|ab` may match
  `ab` in the constrained adapter even though ordinary `regexp-matches?` on
  unconstrained `a|ab` returns false. Do not change library alternative semantics.
- Keep scalar capture spans relative to normalized clause text,not original
  punctuation/case. Raw insertion retains the normalized captured substring.
  Absent groups insert empty text but remain distinguishable from matched empty
  groups in evidence. Required names need a present capture containing nonspace
  text; missing/empty groups refuse that candidate.
- Explicit reflection is word-oriented: the adapter must require token-aligned
  captures for reflection,then reuse the existing single reflection pass.
  Raw character-level captures remain useful without reflection. Verify leading/
  trailing whitespace and partial-word cases before rendering/publication.
- Default regex greediness/laziness and declaration/rank order remain explicit.
  Compile accepted patterns once per exact installed revision/attachment context;
  rebuild from plain source on restore/reattach,never at paint or review.

The report API alone does not install or match. The runtime/authoring tranche
delivers actual matching,token-aligned reflection,copied named/span evidence,
revision-owned contexts and native staged installation. It does not migrate Chat
pickers/dialogs; see [REGEX-CATEGORIES.md](REGEX-CATEGORIES.md).

### Prerequisite evidence and performance scope

`node tests/eliza/host/regex-preflight-checks.mjs` passes52 checks per evaluator,
the111 word-category regression checks in fresh VMs,compiled CLI and plain-report
images. Log: `/tmp/opencode/eliza-phase31-regex-prerequisites-final.log`.
Copied source/runtime/compiler hashes and clock samples:
`/tmp/opencode/eliza-phase31-regex-XQczUX/evidence.json`.

The final clock samples use five direct primitive matches after one bounded
compile: greeting1ms in each VM,nested257-scalar input51ms reference/35ms compiled,
4096-scalar input504ms reference/197ms compiled. Preflight/compile samples round
to0–2ms. These are coarse one-run totals,not OS latency,paint time,an SLA or an
installed-profile aggregate workload. The long-input result is a reason to bound
actual per-turn aggregate matching work before enabling the adapter; instruction
limits alone do not establish responsiveness. No global cache is justified.

The author suite also passes169 assertions and27 workbench assertions per VM,
CLI,fresh images and owned-console painter checks after the bounded-copy change.
Log: `/tmp/opencode/eliza-phase31-regex-author-final.log`. An earlier simultaneous
author CLI run hit its existing30000ms deadline; a later isolated run passed.
That does not establish the deadline failure's cause.
The new full regression rerun **failed** in the Phase27 reference topic suite:
`error: interrupted: the form ran past its time budget`,before the131-check
completion marker. The preceding category/regex,ordinary both-VM regressions and
Expert/allowlist checks passed. Log:
`/tmp/opencode/eliza-phase31-prerequisites-full.log`.
The isolated topic runner reproduced it:
`/tmp/opencode/eliza-phase31-prerequisites-topics-retry.log`.
A disposable comparison overriding `lib/regex.lisp`, `authoring/model.lisp` and
`authoring/categories.lisp` with their committed HEAD sources reproduced the
same reference failure: `/tmp/opencode/eliza-phase31-topics-baseline.log`.
No working-tree files were reverted,and no VM budgets were widened. This does
not establish the cause or invalidate the earlier completed first-tranche run;
that prerequisite run was not green. Its remaining suites were not reached.
The later full adapter rerun now passes:
`/tmp/opencode/eliza-phase31-adapter-full-retry.log`. It includes79 runtime/
35 author assertions per VM,preflight52/categories111,teacher recovery and six
continuation cycles,Phase27 topics,BASELINE/PARRY,fresh images and exact71-file/
1450526-byte application packaging. This does not establish earlier timing causes.
The optional regex files are not silently added to the application allowlist.
No new physical acceptance or publication follows from these prerequisites.

## First-tranche verification — 2026-12-21

`node tests/eliza/host/category-checks.mjs` passes111 independently checked category
assertions per evaluator,plus legacy validation79 and trace173 checks. It covers
whole-word alternatives,no category expansion,named numbering,raw/reflected
insertion,required captures,shortest-prefix matching,Workshop conversational-rule
parity,rotation,independent sessions,atomic stage failure/Cancel,copying,Unicode,
contractions,topic memory,exact/one-over bounds and visible unsupported forms.
Compiled CLI runs the same suite and finite example. Fresh compiled VM images
preserve translated profile/stage data and rotation without a regex cache.
Log: `/tmp/opencode/eliza-phase31-categories.log`.

`node tests/eliza/host/author-checks.mjs` also passes:169 author and27 workbench checks
per evaluator,CLI,staged images,finite native-console painters and the compiled
single-owner Continue/Abort fixture. Log: `/tmp/opencode/eliza-phase31-author.log`.
The full ELIZA regression rerun also passes,including111 category checks per VM,
unexcluded teacher recovery,six continuation diagnostic cycles,BASELINE/PARRY
regressions,fresh images and the existing exact71-file application package.
Log: `/tmp/opencode/eliza-phase31-full.log`. The new optional category authoring
module is not silently added to that application's allowlist.
No physical app was launched,
no new human acceptance is inferred,and no application publication occurred.
