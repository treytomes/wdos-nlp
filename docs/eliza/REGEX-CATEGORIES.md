# Opt-in regex teaching categories

Phase31 runtime/authoring tranche,2026-12-21. This is native quoted Lisp data,
not AIML,an imported category corpus,automatic learning or a default personality.
BASELINE,ORIGINAL/DOCTOR and PARRY are protected. No new input loop is introduced.

## Use

```lisp
(require "nlp/eliza/authoring/regex.lisp")
(require "nlp/eliza/profiles/workshop.lisp")
(define data (eliza-profile-settings (eliza-profile 'workshop)))
(set-cdr! (assq 'id data) 'my-regex-study)
(set-cdr! (assq 'version data) 1)
(define categories
  '((category greeting (priority 50)
      (pattern (regex "hi|hello|howdy"))
      (templates ("Hello.") ("Howdy.")))
    (category feeling (priority 40)
      (pattern (regex "i feel (?<feeling>.+)")) (required feeling)
      (templates ("You said " (capture feeling) ".")
                 ("What makes you feel " (reflect feeling) "?")))))
(define stage (make-eliza-regex-author data categories))
(eliza-regex-author-preview stage '("hello" "hello"))
(define context (eliza-regex-author-install! stage))
(eliza-regex-reply context "I feel my worry")
(eliza-regex-reply/trace context "I feel my worry")
```

Install uses native registry capacity/increasing-version rules and returns a
fresh attached context,not a default switch. Repeating version1 refuses.
Installed settings contain native rule scaffolding and a `regex-context`
requirement. Ordinary `eliza-reply` and native author preview refuse that
requirement **before effects**,rather than treating scaffolding as word rules.

For an uninstalled experiment over an independent registered profile,use
`(make-eliza-regex 'workshop categories)`. It owns a fresh session/separate source
without changing the registry. Drive that session only through the adapter;
ordinary/adapter mixed mode is unsupported. `eliza-regex-session` allows explicit
optional scorer configuration. No VADER activation or second scorer pass occurs.

## Authoring and lifecycle

- `make-eliza-regex-author` owns original categories plus an ordinary native author
  model. `eliza-regex-author-model` supports existing metadata edits; edit rules
  through category source,not through native scaffold fields.
- `eliza-regex-author-categories` returns a copy.
  `eliza-regex-author-set-categories!` validates/translates atomically; failure
  preserves source and native draft. Neither operation compiles.
- `eliza-regex-author-validate` checks declarations,metadata and exact scaffolding.
  Direct rule edits refuse until categories are explicitly translated again.
- `eliza-regex-author-cancel!` restores initial translated data and source.
  It never rolls back an installed registry revision.
- `eliza-regex-author-preview` compiles once for a detached temporary context,
  runs1..4 traced turns (8192 total original input scalars),then releases it.
  It never installs,scores or alters the stage.
- `eliza-regex-author-install!` compiles before native installation. Compilation,
  version or capacity refusal preserves registry,draft and existing sessions.
  Successful replacement stales only that id's old contexts.
- `eliza-regex-settings` returns copied source/attachment/revision metadata,
  not compiled patterns or a session reference.
- Explicitly call `eliza-regex-detach!` before a portable image. It drops programs,
  preserving source and counters. After restore,`eliza-regex-attach!` validates and
  rebuilds once for the exact current owner; repeated attach refuses.
  There is no automatic image hook or global cache.
- `eliza-regex-release!` permanently drops programs,including for stale owners.
  No file,device,input or other-session work is involved.

Category source belongs to the stage/context and is not reconstructible from
registry scaffolding. Save source or detached stage/context explicitly.
No Chat picker/editor migration is delivered: these are optional native APIs and
a finite example,not a second UI loop.

## Matching,reflection and evidence

Sources are text or proper lists of quoted `rx` forms,including character
literals/ranges. [PHASE31.md](PHASE31.md#regex-prerequisite-tranche--2026-12-21)
records their declaration/compilation bounds. Text gets `\A(?:source)\z`; data
gets `bos`/`eos`. Matching uses existing normalized clauses,not original
punctuation/case. Case flags remain explicit; source is not lowercased for you.

Private scoped matcher/renderer seams reuse the existing responder pass:
rank/declaration ties,ordered topics,rotation,FIFO,blank/quit and scoring retain
native behavior. Turns use a private session copy and publish only after success.
Scoring/output refusals retain counters,memory,stats and offer receipts.
Reentrant calls cannot capture another session's matcher.

Raw insertion retains actual normalized substrings,including partial words and
edge spaces. Absent groups insert empty text,but retain absent spans and
`present? #f`,distinct from matched zero-width groups. Required captures must be
present with nonspace text. Reflection requires whole-token boundaries for every
reflected reply/memory reference; partial-word or space-padded captures reject that
candidate,then try later clauses. Empty/absent optional groups may reflect to
empty text. This filters candidates,not a different capture split.

`regex-match` events retain actual normalized clause,printable derived pattern,
names,one-based capture indices,scalar spans,text and acceptance/refusal.
`regex-work` records admission cost. Trace copy,pretty/rows and review consume
retained evidence without matching,scoring or compiling. Existing128-event/
16384-scalar/4096-node detail bounds may truncate explicitly; spans are not
original-source offsets.

## Runtime budgets and measurements

Before a nonblank/nonquit turn invokes any scorer or matcher:

- At most4096 scalars across normalized clauses.
- At most2000000 conservative work units:
  `(normalized-scalars + clause-count) × sum(instructions × (1 + 2 × captures))`.
  This charges all categories/clauses even if an early match might be cheap.
- Each rendered reply/memory string is limited to8192 scalars.

Admission cost is not an exact instruction counter,RSS measurement or
millisecond guarantee. One-run actual-context/shared-engine samples:

| Case | Work units | Reference build/turn ms | Compiled build/turn ms |
| --- | ---: | ---: | ---: |
| Greeting |402 |10 /0 |41 /16 |
| One4096-scalar capture |110619 |3 /130 |37 /124 |
|24 greeting rules,4096-scalar miss |1868232 |51 /913 |72 /528 |

Build includes validation/profile construction and bounded compilation. These
headless coarse clock observations are not physical input/paint latency,an SLA
or proof of worst-case wall time. Near-budget turns can be visibly slow; use
tighter application admission when needed. No VM limit was widened.

## When words are enough

Greeting alternatives are simpler as
`(pattern (words (alt "hi" "hello" "howdy")))`. Word categories already provide
readable whole-word alternatives,named captures and reflection.
Regex is useful for character-level classes/captures,optional groups,nested
alternation and explicit greedy/lazy repetition. Raw `(?<piece>he)llo` can insert
`he`; reflecting that partial word deliberately refuses. Anchored `a|ab` may
accept `ab`,without changing the library's ordinary first-alternative semantics.
Prefer word categories unless these differences justify regex.
Lookaround,backreferences,redirects,learned categories and predicates are unselected.

## Verification

`node tests/eliza/host/regex-adapter-checks.mjs` passes79 runtime and35 staged-author
assertions per actual evaluator,compiled CLI,the finite
[example](../../nlp/eliza/examples/regex-categories.lisp),and fresh-VM images of detached
installed context/source/native stage. Real emitter/search instrumentation covers
compile-once/no-review-rematch; tests cover reentry,scoring/render rollback,
stale revisions,raw/reflected boundaries,optional/required groups,Unicode,case,
contractions,rank and rotation.
Log: `/tmp/opencode/eliza-phase31-regex-adapter-final.log`.

The111 word-category/legacy validation/trace checks and169 native author/27
workbench checks also pass,including native author CLI,images and painters.
The full regression gate now passes; the prior Phase27 reference form-time
failure remains recorded in [PHASE31.md](PHASE31.md).
The current adapter rerun passed:
`/tmp/opencode/eliza-phase31-adapter-full-retry.log`,including Phase27 topics,
teacher recovery/six continuation cycles,BASELINE/PARRY,fresh images and the exact
71-file/1450526-byte application package. Optional regex files remain outside that
allowlist. Earlier timing causes remain unknown.
The first adapter full run caught a legacy capability-list parity regression.
The optional `regex-context` requirement is now separate from ORIGINAL's unchanged
capability list; focused comparison/corpus/85-profile checks pass in both VMs.
Logs: `/tmp/opencode/eliza-phase31-regex-profile-compat.log` and
`/tmp/opencode/eliza-phase31-regex-adapter-compatible.log` (79/35 plus CLI/image).
No physical app,new human acceptance,website publication or automatic learning.
