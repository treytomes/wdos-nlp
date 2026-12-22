# Implementation milestones and validation

The original ten-phase ELIZA roadmap is complete within its stated scope.
Completed work is documented here and in the focused guides.
[The remaining-work roadmap](../../nlp/eliza/TODO.md) contains unfinished tasks and optional
decision gates,not completed-phase checklists. Subsequent delivered work is
indexed below; [the source-review ledger](ROADMAP-SOURCES.md) preserves the
roadmap's research/provenance record separately.

This remains an independently written educational rule engine—not an LLM,
therapist, medical-advice system or exact historical reconstruction. ORIGINAL
is still the default. No conversation text is read/evaluated as Lisp, and no
framework, download dependency or automatic persistence was added.

## Completed milestones

| Phase | Completed work | Detailed documentation |
| --- | --- | --- |
| 1. Historical grounding | Pinned sources, per-artifact reuse evidence, historical distinctions and deterministic original-script baseline | [History](HISTORY.md), [baseline](BASELINE.md) |
| 2. Explainable tracing | Opt-in single-pass decisions/captures/rotation/memory events, bounded copies, readable and syntax-highlighted why view | [Guide](GUIDE.md), [reference](REFERENCE.md), [trace acceptance](TRACE-ACCEPTANCE.md) |
| 3. Trusted-rule validation | Whole-script preflight, deeply copied installation, actionable errors and explicit stale-session reset | [Guide](GUIDE.md), [reference](REFERENCE.md) |
| 4. Conversation profiles | Versioned declarative registry, independent sessions, copied settings, explicit switch/reset, original Workshop profile | [Profile format](../../nlp/eliza/profiles/README.md), [architecture](ARCHITECTURE.md) |
| 5. Decomposition/delegation | Ordered topic decompositions, per-rule counters, bounded memoized interior matching, acyclic links capped at16 visited rules | [Operational policy](POLICY.md) |
| 6. Memory experiments | Immediate FIFO default, explicit periodic-4 accepted-turn clock, finite comparisons and small reflection heuristics | [Policy](POLICY.md), [`examples/policies.lisp`](../../nlp/eliza/examples/policies.lisp) |
| 7. Optional sentiment/panel | Observational VADER, mean plus count, copied per-message scores, persistent scoped console header and CLI summaries | [Guide](GUIDE.md), [reference](REFERENCE.md), [acceptance](ACCEPTANCE.md) |
| 8. Chat UX | Bounded history/draft, wrapped colored turns, CP437 sentiment meters, review/resize, one input owner, restoring screen and clear/new actions | [Guide](GUIDE.md), [reference](REFERENCE.md) |
| 9. DOCTOR study profile | Explicitly selected adaptation of the recovered1965 CC0 scan, independently encoded script data, attribution and deliberate differences | [DOCTOR artifact and scope](DOCTOR.md) |
| 10. Learning/release checks | Worked traces/exercises, reason-specific failures, boundary/state-preservation tests, both VMs, compiled CLI and console fixtures | [Guide](GUIDE.md), [policy](POLICY.md), validation below |

Implementation and early regression checkpoints were completed on
2026-12-15/16. Physical Tauri acceptance was subsequently reported passing
by the user on 2026-12-16. Phase references in older design explanations are
historical labels, not outstanding implementation tasks.

## Subsequent delivered work

### Independent BASELINE fork — 2026-12-20

The ELIZA folder's pre-fork work is committed as `dfa01b4`. The separately
authored-source [`baseline/1` declaration](BASELINE-PROFILE.md) copies the shipped
ORIGINAL tables without sharing installed script authority or deriving future
settings from ORIGINAL. New development targets BASELINE; ORIGINAL/DOCTOR source
remained unchanged at the initial fork checkpoint. Standard startup then loaded
BASELINE for explicit selection; personality and topic/wording adapters were
outside that initial clone's scope.

Focused verification passed **64 BASELINE checks,85 profile checks and138 core
checks per evaluator**, including full initial settings/sequential reply parity,
detached copies,independent memory/rotation,ORIGINAL-install isolation,BASELINE
replacement/reset and Chat selection. The compiled CLI test entry also passed;
isolated configured BASELINE startup/stream verified rotation,Unicode contraction
normalization and quit/remaining-input boundaries. Package/link and whitespace
checks passed. No fresh-image or physical console acceptance was run for this
initial fork,and no new personality behavior was claimed at that checkpoint.

### BASELINE default character and PARRY-inspired study — 2026-12-20

BASELINE/2 now deliberately expands the authored voice and becomes the application
default. Compatible personality,wording selection,structured topics,VADER and
inspection features are enabled. Its traits,explicit preferences and bounded
dialogue state share the existing staged response owner; ORIGINAL/DOCTOR and the
pure core's compatibility default remain unchanged. See [BASELINE](BASELINE-PROFILE.md).

[PARRY source review](PARRY.md) found incomplete,nonportable MLISP/PDP-10 material
without verified redistribution rights. `parry/1` is independently authored and
clearly labeled,not a historical reconstruction or clinical model.

Focused checks passed per evaluator: **61 BASELINE,47 BASELINE personality,
16 PARRY,136 response-policy,118 strategy personality,131 topics,85 profiles
and138 core**. Fresh compiled-image identity/state/continuation and portable topic
snapshots passed. Exact68-file application allowlist startup passed for default
BASELINE and explicitly selected PARRY; historical archives are not bundled.
Synthetic compiled-console qualification passed trait preview/Cancel,explicit
humor preferences,BASELINE→PARRY→BASELINE switching alongside the existing
recall/controls,Ctrl+E/D,resize/recovery,Continue/Abort and portable-image checks.
It caught and fixed an incompatible reply-selection menu query after switching
to PARRY. Panel/context checks also passed after their fixtures explicitly
isolated older feature scopes from the newly enabled defaults. Full regression
passed in the final unified run (`node tests/eliza/run-eliza-tests.mjs`,exit0),
including the existing personality grid/isolation/compiled Chat and the new
BASELINE/PARRY suites. Earlier failed runs identified inherited-default fixture
assumptions; their scopes/data inventories were corrected before this pass.
No new human usefulness or physical certification is claimed.

### BASELINE verse introspection — 2026-12-20

BASELINE/3 adds bounded how/why favorite-verse patterns and four authored
rationale candidates inside the existing personality selector. Curiosity,
directness,initiative and verbosity affect presentation; explicit concise and
no-suggestions preferences constrain it. The explanation connects the
command-based character to the greatest command without claiming personal
spiritual experience. The exact verse,ORIGINAL and DOCTOR remain unchanged.

The focused runner passed **61 BASELINE and65 BASELINE personality checks per
evaluator**,plus the existing PARRY16/response136/personality118/topics131/
profiles85/core138 checks,fresh compiled images and exact-allowlist CLI startup.
The synthetic compiled-console fixture also passed real Chat verse-choice
and concise-rationale replies alongside profile switching and existing controls.
The prior full-regression pass above applies to version2; version3's additional
scope is recorded separately.

### Shared fictional emotion drift — 2026-12-20

The documented [emotion tasks](EMOTION.md) are implemented for BASELINE/4 and
PARRY/2. A shared original model retains concern/irritation/guardedness0..100,
with different resting states/sensitivities and gradual per-turn recovery.
VADER supplies only already-staged,scope-guarded wording evidence; explicit
authored interpersonal cues are separate. One staged update latch covers rule,
delegation,fallback and topic recall; accepted completion releases it. Blank/
quit,inspection,slash controls and early/late failure do not publish drift.

The focused runner passed **101 emotion checks per actual evaluator**,plus
BASELINE61/personality65/PARRY16/response136/strategy118/topics131/profiles85/
core138,tense-state fresh compiled images and exact-allowlist both-profile CLI
startup. The synthetic compiled-console fixture passed emotion introspection,
independent profile switches and PARRY-startup→BASELINE state/traits attachment
alongside the existing controls/recovery/Continue/Abort/images. ORIGINAL/DOCTOR
and the exact verse remain unchanged. The full unified regression is tracked
separately; no human calibration,clinical validity or historical fidelity is claimed.
The first broad run passed through the existing personality/compiled-console
suites,but its hard600s background command limit stopped it before the final
focused suite finished. This was a harness timeout,not a reported assertion
failure; a non-hard-deadline full rerun was then started.
The subsequent full unified rerun completed with exit0,including the final
both-evaluator emotion/BASELINE/PARRY checks,fresh images and69-file exact
application allowlist startup. Full automated regression is therefore passed
for this scope; human calibration and physical certification remain separate.

### Both-profile coherence and Bot emotion display — 2026-12-20

BASELINE/5 and PARRY/3 extend shared emotion model2 with bounded reported-goal/
pending-action/repair/outcome/context data,mode hysteresis and broader authored
calm/concerned/direct/guarded/recovering replies. `that worked` closes an actual
suggestion; `that did not help` changes approach; unresolved correction persists
until explicit clarification,a genuinely new goal or cancellation. Declined and
answered questions are distinct. Topic/Expert ownership and protected factual/
verse replies remain unchanged.

Both adapters expose unscored `/emotion status/why/reset` and bounded explicit
context controls. Natural tone explanations separate the latest transition from
the retained last contributing input; neither diagnoses the user. Full statistics
show **Bot emotion** directly below VADER's cumulative mean/count,
then mode and C/I/G0..100. All Chat hit/layout paths share the nine-row header;
compact hiding and standalone owned eight-row-header cleanup are tested.

The focused runner passed141 coherence checks and101 emotion checks per actual
evaluator,all existing focused suites,repair/mode fresh images and70-file exact
allowlist CLI startup/commands for both profiles. The compiled-console fixture
passed actual row order,unscored commands,reset independently of VADER,resize/
compact hiding,profile switching,workflow replies and standalone header cleanup,
alongside existing recovery/Continue/Abort/Ctrl+E/D/images. Full unified regression
completed with exit0,including the final141-check both-evaluator coherence suites,
fresh images and70-file exact application allowlist. [CHARACTER-COHERENCE.md](CHARACTER-COHERENCE.md) records the
exact authored bounds,transcript and remaining human/physical limitations.

### BASELINE observed fallback-cycle correction — 2026-12-20

The user reported repetitive generic topic-selection questions and the wrong
reply to `no pressure`. BASELINE/6 now gives exact reassurance precedence,
retains an explicit requested topic and the answer to its own part/follow-up
question,and asks for one concrete example before honestly declining to keep
clarifying. The selected policy is documented in
[CHARACTER-COHERENCE.md](CHARACTER-COHERENCE.md).

The existing staged personality3 owner carries bounded BASELINE-only conversation
state. No new input/scorer/Expert owner is installed. Optional fallback text uses
the existing bypass and normal inert rendering; ORIGINAL/DOCTOR,PARRY and normal
memory/structured-topic precedence are preserved.

52 conversation checks pass per actual evaluator,alongside all previous focused
suites. Compiled Chat and exact71-file allowlist CLI pass the screenshot transcript;
fresh images preserve the pending topic question. Reset/clear,quotation/explicit
constraints,single-pass scoring and failure atomicity are covered. Full unified
regression completed with exit0,including the final both-evaluator52-check
conversation suites,fresh images and71-file allowlist. The user subsequently
accepted the scoped reassurance/burgers/bread/crunch,fallback stopping and repair
walkthroughs; see [CHARACTER-COHERENCE.md](CHARACTER-COHERENCE.md).

### Selected personality review complete — 2026-12-21

The four selected practical checks are accepted:PARRY's revised natural caution/
recovery explanations,BASELINE rule-specific repetition,preferences with a natural
concise acknowledgment correction,and controlled directness/verbosity. Retain
current trait weights; the user judged the three comparison replies good enough.
The exact evidence and unobserved extensions are recorded in
[CHARACTER-COHERENCE.md](CHARACTER-COHERENCE.md). This closes the selected review,
not broader calibration,historical fidelity or Phase26 platform qualification.
Latest focused tests pass229 coherence and66 BASELINE-personality checks per
evaluator,existing suites,fresh images and exact71-file packaging. The natural-why
compiled Chat fixture passes. The review-completion release includes the final
wording fixes and these acceptance records.

The subsequent expanded BASELINE voice/gentle-humor card and both-profile emotion
buildup/reassurance/restart comparisons were accepted by the user. These close the
two remaining selected personality follow-up reviews; retain current emotion
coefficients/thresholds. BASELINE has screenshot evidence; PARRY trajectory acceptance
is user-reported without independently captured intermediate statuses. Only optional
broader personality studies/presets remain in that section. Phase26 qualification
was completed subsequently as recorded below,not another personality walkthrough.

The completed roadmap tasks are folded into these application contracts and
focused guides. “Complete” applies only to each recorded scope; untested physical,
historical,learner or broader usefulness claims do not follow from delivery.
Optional Phase26 work,historical recovery diagnosis and broader personality decisions remain in
[TODO.md](../../nlp/eliza/TODO.md),not hidden in this completion index.

| Phase | Delivered behavior and contracts | Application documentation |
| --- | --- | --- |
| 11. Profile authoring | Copied bounded stages,field/rule edits,independent real preview,whole-stage validation,explicit versioned install/reset and separate console-ui authoring. Failure/Cancel preserve live sessions; no export/autosave or automatic installation. Scoped practical acceptance includes the reproduced debugger scratch fix and targeted browser retests. | [Authoring](AUTHORING.md),[browser evidence](AUTHORING-BROWSER.md) |
| 12. Educational profiles | Independently authored Pattern Lab and nine-unit wdos Lisp Teacher; named contrast activities,hints,independent keys and finite free/guided/hint-led routes. Explicit choices and USER-only Lisp trials reuse the existing owner; no grading,hidden lesson position or learner/mastery claim. Consented content review accepted the selected activities. Tutorial bookmarks were deliberately deferred. | [Lessons](LESSONS.md),[teacher](WDOS-LISP.md),[activities](TEACHER-ACTIVITIES.md),[choices](CHOICES.md),[Markdown](MARKDOWN.md),[evaluation](EVALUATION.md),[Hayward reading](HAYWARD-READING.md) |
| 13. Historical/reference comparison | Pinned engine/script/presentation matrix,independent corpus,capture mappings,known reconstruction defects,per-artifact permission review and finite manual reference protocol. No historical emulator execution or blanket “original ELIZA” compatibility claim. | [Comparison](COMPARISON.md),[review](COMPARISON-REVIEW.md) |
| 14. Historical memory study | Pure six-character-cell HASH,validated collection/four transforms,LIMIT initialization/clock,rendered versus raw-replay comparisons and finite CLI/image evidence. Separate bounded research policy; no MAD-SLIP reader,reimplementation or ORIGINAL/DOCTOR change. User-reported wdos suites/example and isolated compiled checks passed. | [Historical memory](HISTORICAL-MEMORY.md),[policy](POLICY.md) |
| 16. Failures/repetition/two-bot studies | Actual failure classes,fixture coverage/shadow/repetition witnesses,independent rotation/rejection comparison and finite private two-session exchanges with budgets/recurrence/single-pass traces. No claim of complete rule coverage,intelligence or generated human sentiment. | [Failure studies](FAILURES.md) |
| 19. Comparative traditions | Versioned primary-source/reuse ledger for PARRY,Jabberwacky and A.L.I.C.E.; architectural comparison,nine-case original corpus and bounded native-feature/sibling plans. Unknown mechanisms/licenses remain explicit gates; historical systems remain unexecuted. | [Traditions](TRADITIONS.md),[native features](TRADITION-FEATURES.md) |
| 20. PARRY architectural lessons | Original publication/preservation review distinguishes the1972 exchange from the2026 pairing; independently authored strategy/1 task state and strategy selection demonstrate the architectural lesson. No clinical model,PARRY reconstruction or sentiment-to-emotion mapping. | [Personality/state](PERSONALITY.md),[regroup](REGROUP-19-20-29.md) |
| 23. Expert-domain integration | Existing Expert schema/rules/admission/query/proof APIs with context-owned facts,derived state,caches,listeners and correction history. Independent contradictory sessions,staged publication,fault handling and explicit exact-version snapshots; no parallel inference engine,temporary global KB swaps or automatic conversational extraction. | [Expert adapter](EXPERT.md) |
| 24. Supporting wording context | Separately enabled Workshop/wdos-lisp notice adapter with explicit intent/preference/limitations,copied accepted-message evidence and deterministic precedence. Does not change reply policy,rescore input or infer emotion/facts. Ordinary Chat controls/images and scoped four-turn user walkthrough passed. | [Context](CONTEXT.md) |
| 25. Per-message VADER analysis | Same-pass score/token/adjustment/sentence arithmetic,source/version provenance,bounded omissions and independently checked intermediate evidence. Stable-message copies,Ctrl+D/older-newer review,CLI queries and images do not rescore; Ctrl+E remains separate. User legibility acceptance closes the agreed scope,not universal hardware delivery. | [VADER analysis](VADER-ANALYSIS.md),[browser evidence](PHASE25-BROWSER.md) |
| 26. Delivered UI tranche only | Parser/state/action separation,approved standard radio,projection/damage/hit caches,retained-message pointer/wheel review,EDIT menus/status and sequential Chat/Author/stale-gate workbench. No nested loop,default composer replacement or inferred broad recovery certification. | [Phase26 contract/evidence](PHASE26.md),[architecture](ARCHITECTURE.md) |
| 27. Structured topic recall | Versioned per-session reported-topic records,finite extraction,Expert-supported eligibility,separate relevance/recency/cooldown ranking,provenance,correction/supersession/forget controls and staged single-pass publication. No automatic logging,shared facts,verified-truth claim or default-policy change. Scoped gentle recall/correction/forgetting walkthrough passed. | [Topics](TOPICS.md),[Expert](EXPERT.md) |
| 28. ORIGINAL wording policy | Finite authored banks tied to existing rule/template IDs; explicit intent/preferences and protected content outrank weak VADER wording cues. Matching,FIFO memory,fixed verse and exact off-mode rotation remain intact; selection uses accepted evidence once. Default/configuration,Ctrl+E/D,warm/cold images and scoped style/usefulness acceptance passed. Foreign-state access now refuses safely. | [Response policy](RESPONSE-POLICY.md),[next-round isolation](PERSONALITY-NEXT-ROUND.md) |
| 29. Initial numeric personality tranche | Four exact0..100 authored-band traits,eligibility-before-ranking,typed task/pending/misunderstanding/phase state,stable ties,actual trace evidence,detached numeric Begin/Apply/Cancel/defaults,independent owners and portable snapshots. All81 band combinations,finite studies and isolation tests pass; seven-step user walkthrough accepted appropriately pushier initiative and verbosity/concise precedence. Independent directness and broader policy decisions remain open. | [Personality](PERSONALITY.md),[next round](PERSONALITY-NEXT-ROUND.md) |

### Phase26 automated qualification — 2026-12-21

The user subsequently passed all three physical acceptance groups in Tauri on
Ubuntu Linux: composer/review/menu responsiveness,pointer/radio/resize/focus,and
real Host+C arithmetic/Continue/Abort with fresh Chat re-entry. The selected
automated and physical qualification is complete for that reported setup; no
further mandatory walkthrough remains. Build identifier,zoom and window size
were not reported. Historical `busy` cause and broader certification remain
separate. This qualification does not publish a new application build.

The dedicated eight-fixture qualification passed without omissions,including the
original teacher raw-wait debugger arithmetic/Continue/Abort case,closed-image
reattachment,one-effect USER evaluation,radio focus and sequential workbench owners.
Expanded radio and hash-identified render/continuation captures also pass. Current
measurements include173-cell composer updates,zero drawing for ignored events,
partial/full unchanged-region cell/color parity and tiny/zero-page data preservation.

An isolated Chromium158 fixture exercised canvas rendering,separate Ctrl+E/D,F10,
radio selection/Choose and raw-wait Continue/Abort with caller restoration. These
are scoped browser-tool observations,not OS/hardware certification. wdos typecheck,
the compiled scratch regression and both-VM toolkit regressions pass.

[PHASE26-QUALIFICATION.md](PHASE26-QUALIFICATION.md) retains sources,metrics,receipts
and limitations. The historical intermittent `busy` cause remains unresolved;
current passes are not a fix. [PHASE26-ACCEPTANCE.md](PHASE26-ACCEPTANCE.md) is the
completed human card. Optional editor/dialog/loop work stays unselected.
The separate full ELIZA regression rerun completed successfully with no recovery
exclusion,both-evaluator suites,fresh images and exact71-file packaging:
`/tmp/opencode/eliza-phase26-final-full.log`. Later expanded radio/hash-capture
fixture additions also passed their focused runs. No product behavior was changed.

### Phase31 word-category first tranche — 2026-12-21

An optional native quoted category/pattern/templates translator is implemented.
Word alternatives compile to existing synonym groups without multiplying rules;
named captures/reply references become numbered legacy captures. Explicit raw
insertion is separately validated/copied/traced; reflected placeholders retain
their existing semantics. Whole-profile validation precedes stage changes or
installation. Default profiles,matcher precedence and input ownership are unchanged.

111 category checks pass per evaluator,plus legacy validation/trace,compiled CLI,
the finite example,Workshop conversational-rule parity and fresh compiled images.
The existing author suite/workbench and its compiled Continue/Abort fixture pass.
[PHASE31.md](PHASE31.md) records syntax,bounds and exact scope. The full regression
rerun passed,including the unexcluded teacher recovery path,six diagnostic cycles,
BASELINE/PARRY,fresh images and existing exact71-file application packaging
(`/tmp/opencode/eliza-phase31-full.log`). Regex compilation/adapter,phrase alternatives,optional phrases
and source-preserving category editing remain open; no AIML compatibility or
physical certification is claimed.

### Phase31 bounded regex prerequisites — 2026-12-21

The shared library now provides bounded preflight/compilation and copied public
capture metadata; all884 regex checks pass in both evaluators and compiled CLI.
The optional ELIZA report API passes52 checks per evaluator,aggregate/profile
refusals,CLI,plain-image persistence and the111 word-category regression checks.
Both successful and refused reports acquire zero instruction emitters.
[PHASE31.md](PHASE31.md) records budgets,normalized full-clause semantics,clock
samples and limitations. The runtime/author tranche now delivers token-aligned
reflection,revision lifecycle,native staged installation and per-turn work
admission. Chat picker/dialog migration remains unselected.
No default profile change,new input owner,physical app launch or publication.
The earlier prerequisite full regression failed in the Phase27 reference topic suite at the
existing form time budget. Isolated current and committed-source comparison runs
reproduce it; cause remains unknown. The earlier first-tranche full pass stands,
that run did not reach later suites. The current adapter full rerun now passes,
including Phase27 topics; this does not establish the earlier failure's cause.
See [PHASE31.md](PHASE31.md#prerequisite-evidence-and-performance-scope).

### Phase31 opt-in regex runtime and authoring — 2026-12-21

The [inline profile rewrite](PROFILE-CATEGORIES.md) now places all55 BASELINE and
all7 Workshop categories directly in their profile files,not separate generated
blocks. Shared core lowering preserves frozen entire pre-change native settings.
All49 assertions pass per evaluator and CLI,plus quiet-load boundaries and six
protected source snapshots. Two core files are explicitly added to the application
manifest (73 files); no optional regex/staging imports. The current unified rerun
passes: `/tmp/opencode/eliza-inline-profiles-full.log`,including BASELINE/PARRY,
Phase27 topics,teacher recovery/six continuation cycles,fresh images,exactly-once
VADER and the73-file/1469256-byte application package. No new physical
qualification or publication. This supersedes the earlier separate-source
experiment recorded in `/tmp/opencode/eliza-phase31-profile-full.log`.

`integrations/regex.lisp` owns an independent revision-bound teaching session and
compile-once patterns,using private scoped seams in the existing responder.
`authoring/regex.lisp` retains category source and the native metadata model
through validation,preview,Cancel and failure-safe installation. Protected
personalities remain unchanged; no new Chat/input loop or automatic publication.
Ordinary replies refuse installed regex scaffolding.

Focused qualification passes79 runtime and35 author assertions per evaluator,
compiled CLI,the finite example and detached installed-context/stage images.
Word categories/legacy validation/trace and native author/workbench regressions
also pass. [REGEX-CATEGORIES.md](REGEX-CATEGORIES.md) records semantics,budgets,
near-bound clocks and limitations. The full regression gate now passes; no new
physical qualification is inferred.
The current adapter full rerun passes:
`/tmp/opencode/eliza-phase31-adapter-full-retry.log`.
The first attempt caught a capability-list parity regression; keeping the optional
context requirement separate from ORIGINAL's unchanged capabilities fixes it.
Focused comparison/corpus/85-profile checks pass in both evaluators.
The full run includes preflight52/categories111,teacher recovery and six
continuation cycles,Phase27's131 topic assertions per VM,BASELINE/PARRY and fresh
images. Exact application packaging passes71 files/1450526 bytes; the optional
regex modules are not silently added to the application's allowlist. No publication.

### Completed Phase26 tasks, not new work

The partial phase's delivered tasks are recorded here rather than retained as
checked TODO entries. [PHASE26.md](PHASE26.md) contains exact APIs,source snapshots,
measurements,approved UX and the still-open qualification gates:

- Authoring already has one console-ui application; shared Markdown and pretty
  syntax,stable message IDs,owned VADER detail,choice receipts and unscored initial
  menus are established foundations.
- Parser-only row projection and cold state/action separation preserve source,
  caret,history,trace and explicit `=` semantics. Both actual VMs and plain CLI
  verify absent widget/painter/evaluator imports in the appropriate state entry.
- The user approved arrows/Home/End changing focus **and selection** without
  submission; no initial selection,Space/Enter/primary release select,Choose
  confirms and Cancel preserves draft. Standard radio is default; the explicit
  legacy fallback remains available.
- Bounded rectangular damage,identity/scalar projection keys and stable-ID hit
  maps avoid irrelevant pointer/empty-frame/composer history repaint. Partial
  review repairs leave composer/title/separator/statistics untouched; genuine
  resize/recovery/submit/reset/profile/overlay changes retain full repair.
- Retained-message clicks use CSS-to-cell coordinates and matching press/release;
  drag-out/reflow/recovery cancel the gesture. Body-only wheel uses40 CSS pixels
  per row,line/page units and a four-page cap; zero offset follows latest.
- Approved EDIT row0/last-row chrome keeps body/composer/VADER/trace geometry.
  Chat releases scopes before Author; Author releases them before reattachment.
  Up to8 copied stages by profile can survive closed images; callbacks,menus,
  capture and live input/screen authority are never model fields.
- Confirmed Install remains registry-only. Stale Chat requires explicit Reset,
  preserving draft/caret while clearing history/counters. No automatic rebasing.
  A larger editor and frame-driven loop were deliberately deferred for lack of
  measured benefit. Chat does not invoke OS clipboard APIs.

### Evidence and acceptance boundaries

Later validation below retains exact counts,failures/retries and dates rather
than treating an index row as certification. In particular:

- Historical code,bot images and real conversational datasets were not imported
  or executed. Hayward's local PDF remains ignored/unbundled; teaching content is
  independently authored. The historical comparison's manual protocol is not an
  empirical CTSS result or complete historical HASH-vector certification.
- Expert's original singleton/provider adapter is not the integration's ownership
  mechanism. Phase23 adds engine-owned contexts; structured claims,proofs,
  confidence,recency,wording scores and conversational relevance stay distinct.
- Phase25 and Phase28 have their own scoped user acceptance. Phase27's user
  accepted gentle recall,inspection,corrected tulips recall and forgetting.
  Phase29's user accepted the seven-step actual-console card; platform/hardware,
  independent directness and physical defaults were not established.
- Phase26's earlier intermittent debugger `busy` refusal remains unexplained.
  The later Phase27 CLI deadline failure also remains unexplained despite isolated
  and full successful reruns. No budgets were widened to obtain a pass.

## Organization and ownership

Runtime implementations have one canonical path, grouped into `core/`, `app/`,
`integrations/`, `diagnostics/` and `profiles/`. Import-only root wrappers were
removed; `init.lisp`, `tests.lisp` and `example.lisp` remain because they
orchestrate execution. Hand-authored suites/examples live in their own folders.
Node fixtures and the recursive source inventory live outside the runtime in
`tests/eliza/host/`. See [ARCHITECTURE.md](ARCHITECTURE.md).

Quiet/cached `require`, explicit execution and independent sessions are
preserved. Installing default rules affects only ORIGINAL; replacing a named
profile stales only its sessions. Reset/switch is explicit and retains the
tracking choice. Topics and response/policy counters never become shared
conversation state.

## Latest automated validation

**Scoped user acceptance,2026-12-20:** the seven-step
[personality walkthrough](PERSONALITY.md#scoped-user-walkthrough) passed in the
user's actual console: factual answer/readable Ctrl+E,preview/Cancel,curiosity/
initiative contrast,verbosity/concise,correction/cancel/abstention,draft/caret/
resize/leave-return and normal exit. Higher initiative was appropriately pushier.
This closes the initial practical card,not independent directness comparison,
physical defaults,broader policy or unspecified platform/hardware qualification.

[Next-round personality evidence](PERSONALITY-NEXT-ROUND.md) adds1812 full-grid/
multi-turn/study checks and38 VADER/Expert/cross-policy checks per actual evaluator,
beside the118 existing checks. The full matrix and study example pass compiled
CLI; compiled Chat passes synthetic narrow controls/recovery/defaults/cancellation
and draft/caret/earlier-evidence preservation. Phase28 foreign-state access is
fixed. Separate VADER regressions pass again. The expanded full ELIZA/Expert
rerun stopped at Phase27's existing30000ms compiled CLI deadline after both
topic model suites passed. Isolated Phase27 rerun exited0 (models,CLI,compiled
Chat/allowlist). The second full run exited0,including Phase27,the new personality
checks,existing Phase28 regression,compiled CLI and expanded Chat/image fixtures.
No deadline was widened; the first failure's cause remains unestablished.
The earlier completed regression below is not this new run.
The136-check existing Phase28 wording-policy/fault-injection regression also
passes in both evaluators after the ownership fix.
Two-reply suggestion repetition,unknown bot prose and the observational unresolved
flag are explicit limits for joint review—not silently changed policies.

Phase20's architectural/original-toy scope is complete; Phase29's first
[numeric-control implementation](PERSONALITY.md) shares its strategy/1 profile
and existing staged selector seam. Four authored-band traits rank eligible
strategies; explicit task state drives follow-ups/correction/cancellation.
The focused suite passes118 checks per actual evaluator and compiled CLI,
including exact disabled-mode parity,copied evidence,band contrasts,explicit
constraints,scorer/quota failure preservation and data-only snapshots.
Compiled Chat fixtures pass detached numeric controls,actual strategy,
Ctrl+E/D,exactly-once VADER,draft/caret,resize/recovery,Continue/Abort,repeated
attachment and fresh-worker images. Separate VADER4703 scorer/5832 trace checks
pass in each evaluator. The full `node tests/eliza/run-eliza-tests.mjs` rerun exited0,
including existing ELIZA/Expert/Phase27 suites,Phase16/19,118 personality checks
per evaluator,compiled CLI and compiled Chat/image fixtures.
No graphical slider panel,historical model execution or clinical claims are
implied. Phase29's user walkthrough gate now has the scoped acceptance above;
broader usefulness and policy decisions remain separate.
[Regroup](REGROUP-19-20-29.md) records what these phases add and what they do not.

Phase19's [source/version/reuse ledger and shared corpus](TRADITIONS.md) and
[native feature/sibling plans](TRADITION-FEATURES.md) complete its research/design
scope. PARRY's1971 primary architectural account is now reviewed separately from
RFC439 and the later reanimation. AIML is a source of features, **not** a parser/
interpreter or compatibility target. The focused suite passes39 checks per actual
evaluator and compiled CLI: nine independent local cases,11-row copied feature
plan,design-vs-observation labels,native reuse,opt-in scope,excluded effects and
unchanged ORIGINAL/DOCTOR/registry. Quiet imports and no VADER dependency pass.
The plan is not runtime implementation of its proposed features.
Historical/public bots remain unexecuted; proprietary mechanisms,exact executable
details and unknown artifact licenses remain explicit no-use/fidelity gates.
The unified `node tests/eliza/run-eliza-tests.mjs` rerun exited0, including the existing
ELIZA/profile/authoring/teacher,CLI,synthetic Chat/recovery/Continue/Abort,
Phase14/24/28/23/27 and fresh-worker image checks, followed by Phase16's73 and
Phase19's39 checks per evaluator plus their compiled CLI examples. This does not
resolve Phase26's intermittent qualification refusal or certify physical UI.

Phase16's [failure/repetition studies](FAILURES.md) pass73 independently authored
checks per actual evaluator and compiled CLI. Existing173 trace and103 extension
checks per evaluator also pass. Compact actual-path failure counts preserve the
unchanged trace quotas; coverage has exact/narrow shadow checks and witness
inputs, and both bounded experiments use independent unscored sessions.
Invalid drafts still fail validation. The finite report example and quiet imports
pass. The unified `node tests/eliza/run-eliza-tests.mjs` rerun exited0, including
existing ELIZA/profile/authoring/teacher, CLI, synthetic Chat/controls/recovery/
Continue/Abort, Phase14/24/28/23/27 and fresh-worker image checks, followed by
the73-check Phase16 suite in both evaluators and compiled CLI.
Phase16 is complete within its declared educational/mechanism scope.
No human usefulness, physical UI or historical-execution acceptance
is inferred. ORIGINAL and Phase26's remaining qualification scope are unchanged.

Phase27's [structured topic adapter](TOPICS.md) passes131 checks per actual
evaluator and compiled CLI, finite examples and synthetic compiled Chat
startup/recall/controls/menus/Ctrl+E/D/scoring/resize/recovery/Continue/Abort/
cleanup and independent portable fresh-worker image checks. First Chat/stream
imports now preserve existing canonical core session types. Defaults remain
unchanged and topic relevance is independent of VADER. The63-file exact allowlist/
configured CLI sequence passes recall/why/show/off/quit. VADER4703 scorer and5832
trace checks per evaluator pass. The initial combined run passed its existing
ELIZA/Phase14/24/28/23 cases but exposed the selected stream continuation bug;
that bug is fixed, and the final combined rerun exited0, including all existing
ELIZA/Phase14/24/28/23 suites and the new Phase27 fixtures. The finite20-input
workload measured300ms reference/220ms compiled (headless, not physical latency).
The separate user walkthrough was accepted on2026-12-20: gentle related recall,
working inspection, corrected tulips recall and expected forgetting/helpful
non-intrusive memory. Phase27 is complete within its declared opt-in scope;
broader conversational/native qualification is not implied. See TOPICS for the
specific observations and limits.

Phase23's [Expert adapter](EXPERT.md) passes60 independent engine/domain
ownership checks and31 ELIZA checks per actual evaluator, compiled CLI, the
finite authored example and exact-version data-only fresh-worker snapshots.
Two live contexts use contradictory facts and identical IDs without answer,
listener, cache, proof or history leakage. Staged candidate failures preserve
the last publication; successful-but-mutating hooks are also rejected by
authoritative candidate verification. Unknown backend faults quarantine only their owner.
The full ELIZA regression rerun passed, including Phase14/24/28, VADER observation,
CLI, Chat and images. The complete legacy Expert catalog passed8626 checks over101
runs across the initial900-second timed-out aggregate and targeted completion
of the remaining CLI/G3/console cases. G3 captures the new state-module dependency
explicitly; its original12 fixture hashes and runtime checks remain intact.
Phase23 is complete for the agreed domain/context scope. This is an explicit
data/query adapter, not Phase27's conversational extraction/relevance or
physical/clinical/usefulness certification.

Phase28's [ORIGINAL response-selection policy](RESPONSE-POLICY.md) passed136
focused checks per actual evaluator and compiled CLI, with legacy/sentiment/
trace/profile regressions, finite examples and the shipped enabled default.
Actual compiled-console tests passed changed replies, off/on/menu sequencing,
Ctrl+E/D and source IDs, exactly-once scoring, USER evaluation, resize/recovery,
Continue/Abort, profile/choice isolation and warm/cold fresh-worker images.
ORIGINAL remained the default at that checkpoint; matching/FIFO memory/fixed
verse were protected. BASELINE's later default is recorded above.
The full ELIZA integration rerun passed, followed sequentially by VADER4703 scorer
and5832 trace checks per evaluator. The user completed the six-turn walkthrough,
including the explicit-intent notice and protected verse/exit, and closed the
final style/usefulness review on2026-12-20. Phase28 is complete for that agreed
scope. This does not claim individual review of all templates, human authorship,
an identified platform/build/scale or broader physical qualification.

Phase24's [context adapter and Chat integration](CONTEXT.md) passed113 adapter
and53 Chat checks in each actual evaluator and the compiled CLI, alongside
sentiment156/profile85 regressions. It preserves
answers/rotation/topics and uses copied accepted-message evidence only for an
optional notice. Explicit metadata wins; missing/truncated/mixed/limited evidence
does not become speaker emotion or logical facts. Ordinary Chat/configuration,
Enter/menu/choice routing, exactly-once scoring, Ctrl+E/D separation, resize/
recovery, draft/caret/cleanup and fresh-worker adapter images/real reattachment
passed the compiled-console fixture. Context stays off by default; metadata is
explicit and bounded, never guessed from polarity. The earlier adapter-only full
regression passed; the full integration rerun also passed in both evaluators,
including CLI, console, workbench, loading and images. Phase24's implementation
and scoped automated validation are complete. Broader physical
qualification is deferred, not implied by synthetic host evidence.
The user subsequently completed the entire four-turn VADER/context walkthrough
and confirmed that the results work on2026-12-19. Phase24 now also has scoped
practical user acceptance; no platform/build/scale or broader qualification is
inferred from that report. See the recorded script scope in [CONTEXT](CONTEXT.md).

Phase25 now has [browser DOM acceptance automation](PHASE25-BROWSER.md):
35 checks passed in Linux Chromium152, with15 native canvas captures and exact
working-source/runtime hashes. Warm and data-only fresh-worker image reattachment
passed after preserving canonical model/UI definitions across transient import
caches. The strengthened isolated image regression and full both-evaluator ELIZA
rerun for these import changes passed. The user confirmed legibility and
explicitly closed Phase25 on2026-12-19. Physical Tauri key delivery and broader
hardware qualification remain deferred; no such run or certification is claimed.

Phase13's [source-review/manual-protocol deliverables](COMPARISON.md) are
implemented with [reviewed evidence and scoped completion](COMPARISON-REVIEW.md),
not historical execution acceptance. Its focused command is
`node tests/eliza/run-eliza-comparison.mjs` (offline) or `--verify-sources` (read-only
hash checks). The36 mechanism,20 corpus and85 profile checks pass per wdos VM.
Historical execution remains unperformed.

Phase14's [finite historical-memory study](HISTORICAL-MEMORY.md) is implemented
with separate LIMIT/queue state, copied policy data, shared reassembly, optional
scoring and rendered/raw-replay comparison. Phase14's bounded research scope is
complete: user-reported wdos suites/example, isolated compiled fresh-VM images,
standalone compiled CLI102 checks/example and the full both-evaluator ELIZA
regression passed on2026-12-19. No MAD-SLIP reimplementation, historical emulator
execution or broader physical certification is implied.

`node tests/eliza/run-eliza-tests.mjs`, from the project root, passes **1399 Lisp
checks in each actual evaluator** (803 original,161 Phase25,169 authoring,27
injected workbench and239 Pattern Lab checks):

| Suite | Checks |
| --- | ---: |
| Core | 138 |
| Sentiment | 156 |
| Chat | 85 |
| Trace | 173 |
| Validation | 79 |
| Profiles | 69 |
| Extensions | 103 |
| Per-message VADER detail | 161 |
| Human profile authoring | 169 |
| Injected author workbench | 27 |
| Pattern Lab educational profile | 239 |

The earlier validation suite had80 checks; its interior-wildcard refusal was
superseded by positive and exact-boundary extension cases after bounded matching
was implemented. Historical checkpoint totals are not the current suite totals.

Additional gates pass:

- Compiled CLI quiet loading, live stdin, quit, EOF and oversized-input recovery.
- Explicit DOCTOR selection, delegation, periodic recall and finite policy examples.
- Actual-console headless panel anchoring/padding, resize, protected scrolling,
  active input, caret/style/backing restoration and scoped cleanup.
- Actual-console chat rendering in both VMs; compiled live editing, review,
  recovery, resize, reset, debugger continue/abort and single-pass why view.
- Compiled save → **fresh VM** restore of canonical/shared profile/session/chat
  records, response counters, periodic recall, VADER closure/state, history/draft,
  copied message scores and trace data.
- Explicit `eliza-chat-resume!` reattachment after restore: new screen/input
  ownership, resize, repeat attachment, no rescoring and restoration of the
  current caller's screen. Closed panel receipts retain no authority; newly
  acquired panels reattach and release.
- Dependency/runtime inventory, documentation links, example syntax and
  whitespace checks.

Focused fixtures are `tests/eliza/host/panel-checks.mjs`, `chat-checks.mjs` and
`image-checks.mjs`. They use isolated in-memory homes and do not launch the
personal app or publish anything.

## Human acceptance

Phase25's **new detail-interaction physical gate remains open**, independently
of the earlier accepted chat. Its card is in
[VADER wording analysis](VADER-ANALYSIS.md); headless evidence below is not a new
Tauri/browser acceptance report.

The user reported the complete guided workflow passing in **Tauri**:
panel typing/resize/transcript scroll and cleanup; chat/trace review, exact
count/rotation, memory/rejected captures, resize and debugger/ordinary exit;
DOCTOR switching/recall; image save/restore, repeated chat/new-panel attachment;
and clear-versus-new with no stale trace.

[ACCEPTANCE.md](ACCEPTANCE.md) records the tested steps, image workflow and
resolved cached-adapter/path/reboot issues. Exact OS, Tauri/WebKit version,
wdos build, ELIZA revision and numeric surface/scale were not reported. The
tested local Lisp changes were uncommitted at the time. Do not generalize this
user-reported result to other builds or platforms.

## Deliberate limits, not unfinished ELIZA phases

- Indefinitely suspended reference graphical loops need separate wdos runtime
  continuation work. Core/stream dialogue and individual finite redraws work;
  live graphical chat/panel is a compiled-console capability.
- Chat is single-line CP437/raw-key input. TEXT/IME/paste, selection, multiline
  editing and Unicode font rendering are not promised.
- Images require compatible compiled code. They carry explicitly retained
  conversation data—not old screen contents, active input ownership or a live
  computation. Close scopes before saving and reattach explicitly.
- DOCTOR is an adaptation. Historical HASH, keyword substitution/selection and
  exact MAD-SLIP execution are not emulated or certified.
- The separate wdos full WebAssembly pacing setup timed out during earlier
  milestone validation. Successful ELIZA compiled-worker tests do not resolve
  that timeout or claim the full wdos suite passed.
- Other engines/platforms and broader native certification remain untested.

## Phase25 — implemented; physical gate remains open

The scorer's opt-in version-1 API observes the same computation as plain scoring,
including source/emoji scalar correspondence, actual operations, mutating
first-equal `but` destinations and sentence arithmetic. Final scores/classification
survive bounded detail omissions. Chat keeps per-message copies with stable IDs,
aggregate budgets, explicit collection/reset/disable/eviction semantics and
Ctrl+D navigation. Ctrl+E remains ELIZA's separate reply trace. CLI queries and
worked exercises are in [VADER wording analysis](VADER-ANALYSIS.md).

`node dev/nlp/run-vader-tests.mjs` passes **4,703 original checks** (1,145 pinned
upstream fixtures) plus **5,832 trace checks** per actual evaluator. Exact
traced/plain parity and independently calculated intermediate arithmetic are
both tested. The reference fixture uses its UTF-8 source hook rather than the
Machine's legacy byte-per-character reader. No VM limits or scoring rules changed.

ELIZA validation covers old-message selection, history/detail eviction, compact
omission snapshots, no-rescoring review/reflow, failed-stage preservation and
non-replaying postcommit presentation refusal. Compiled CLI, actual-console
Ctrl+D/older/newer selection, draft/review/resize/debugger and fresh-VM image/
explicit reattachment fixtures cover new data and interaction.

The legibility follow-up replaces the default raw token-coordinate dump with
spaced sections, a signed result, retained lexical base/final values and concise
arithmetic. Titles/headings/results/positive and negative terms have distinct
colors. A neutral no-hit message has an explicit summary; truncation is visible
and complete retained audit data remains available. The actual-console fixture
checks yellow headings, green lexical evidence and the user's neutral example
with a cyan result, without rescoring or changing composer/ownership behavior.

These are headless checks. **The new physical card is still unchecked.**
No publishing, native application launch, personal-image restore, console-ui
migration or sentiment-driven policy was performed. No new runtime dependency
files were introduced: the existing standalone allowlist includes all modified
modules; new tests/examples/docs do not require broadening it.

## Phase11 — implementation and scoped practical acceptance complete

Copied staging owns independent baseline/current declarations, with atomic
bounded field/decomposition edits and explicit cancel. Whole-profile validation
now has a pure detached-descriptor entry separate from registration.
Preview uses the existing decision pass and trace collector in a new unscored
session, not registry swapping or a second responder. Version replacement,
stale-session refusal and explicit reset remain separate; live chat/VADER,
unrelated profiles, counters and topics are unchanged by authoring/preview.

The full runners were executed **sequentially**:

- `node tests/eliza/run-eliza-tests.mjs`:1160 checks in each actual evaluator plus
  existing CLI/panel/chat/images and new compiled author CLI, stage-only
  fresh-VM image, finite both-VM painter and actual compiled-console controls.
- `node dev/nlp/run-vader-tests.mjs`:4703 original checks (1145 pinned fixtures)
  plus5832 trace checks in each actual evaluator. VADER sources were not changed.
- `git diff --check`: passes.

The optional `console-ui` workbench is a new application, not a chat migration.
It uses one restoring screen/input loop and in-loop choice/prompt/confirm
dialogs, F2–F7 actions, declaration paging, stored-preview review, cancellation,
resize/recovery and cleanup. Stage data contains no transient UI authority.
No export, autosave, publication, Tauri launch, personal-image restore or VM/
toolkit modification was performed.

The agent additionally drove the actual compiled browser workbench through
cancel/install, version replacement/stale refusal/reset, revert, frame-boundary
continue/abort/ordinary exit and model save/restore/reopen. CSS-surface resize
preserved a prompt; actual DOM focus loss cancelled it without a commit.
[Browser evidence](AUTHORING-BROWSER.md) records Chromium152, served-resource
hashes, geometry and isolation, without claiming physical/Tauri equivalence.

The reproduced partial modal-uncover/continue `/dev/console` refusal is now fixed:
the compiled break loop preserves its fixed3072-byte console scratch window
before debugger reporting/input controls can overwrite suspended packet bytes.
A deterministic regression fails on the old runtime and passes on the corrected
one. Four targeted Chromium152 retests resumed/exited with unchanged staging/
registry/VADER and restored caller backing. No syscall/VM-budget widening,
fd reset, mutation replay or refusal suppression was introduced.

Phase11's scoped practical acceptance is complete in [AUTHORING.md](AUTHORING.md).
The user supplied Tauri editing/preview/validation/recovery observations; the
agent supplied isolated browser lifecycle/images and semantic-interrupt evidence.
Broader physical/Tauri chord/platform certification is explicitly deferred.

The recursive developer inventory includes the new authoring files. Normal
standalone chat does not import them and its allowlist remains unchanged.
An optional standalone authoring bundle needs separately approved inclusion of
`authoring/model.lisp`, `authoring/data.lisp`, `authoring/init.lisp` and
`app/author.lisp`, plus the current standard `console-ui` dependency.

## Phase12 — data-only Pattern Lab implemented and verified

`profiles/patterns.lisp` registers the independently written `patterns` profile
with four learner-chosen units: captures, selection, reflection and rotation.
Facts, demonstrations, practice, hints, fixed answer keys and limitations are
explicitly labeled. Existing literal/group/wildcard matching, ordered
decompositions, priority, reflection, rotation and one-hop return delegation
supply the behavior. No lesson-context adapter, grading, factual assertion,
sentiment-driven policy or new renderer/input/dialog loop was added.

The standard initializer makes `/profile patterns` explicitly selectable while
keeping ORIGINAL the default. Named return opens the named unit's next reply,
not a saved curriculum position. Memory policy is `none`; ordinary session/
chat/VADER state remains bounded and follows existing explicit reset/image rules.

Final full validators were run **sequentially**:

- `node tests/eliza/run-eliza-tests.mjs`:1399 checks per actual evaluator, including
  239 new independent lesson checks, plus all existing CLI/console/image/authoring
  gates and new lesson CLI/console/ordinary-profile image fixtures.
- `node dev/nlp/run-vader-tests.mjs`:4703 original checks plus5832 trace checks
  per actual evaluator, unchanged.
- Source parsing, inward dependency/recursive inventory/documentation links
  and `git diff --check` pass.

The first combined run exhausted a120-second outer shell allowance after its
Lisp/CLI checks; the completed rerun used300 seconds for the **outer** two-runner
command only. Individual fixture/CLI deadlines and production VM/fuel budgets
were not changed.

The [lesson plan and keys](LESSONS.md), inspectable profile, independent
`tests/lesson-corpus.lisp` and guarded `examples/learning.lisp` are separate.
Tests cover both topic orders, ambiguity/paraphrases/off-topic/repetition,
required-empty/priority/tie decisions, actual captures/reflection/rotation/
delegation, authoring preview/install, unchanged default profiles/VADER and
existing chat selection/why/wording-detail/draft/resize/reset/quit ownership.

Hayward's1967 thesis supplied structural teaching ideas only. Its printed
abstract pages5–6 were verified against local page images. No protected lesson,
script, transcript or scanned code was reproduced/imported. The parent-owned
source/permissions note and ignored local PDF were left untouched.

The clean standalone manifest gained exactly
`nlp/eliza/profiles/patterns.lisp`; no PDF, docs, corpus or training assets were
added. The current accepted shell remains the baseline. The optional new
content walkthrough is unchecked in [LESSONS.md](LESSONS.md), not inferred
physical acceptance. No commits, publishing, native launch, personal image
restore, networking or autosave occurred.

## wdos Lisp Teacher — requested Phase12 extension

The existing ELIZA folder (including Phases11/12, not the ignored local PDF)
was committed as `0ee8e03` before starting this extension. Nothing was pushed.

`profiles/wdos-lisp.lisp` registers `wdos-lisp`, with nine learner-chosen units:
expressions, values, quote, lists, names, functions, files, repl and interrupts.
The lessons/keys are independently authored and checked against actual VM
arithmetic, quoting, Scheme-like truth, lexical scope and procedure calls.
No arbitrary chat input is read/evaluated or graded.

`app/teacher.lisp` is optional explicit composition, not a new engine or UI.
`make-wdos-lisp-teacher` creates a fresh model (tracing on, VADER off);
`wdos-lisp-teacher` reattaches the supplied model without resetting it.
The [guide](WDOS-LISP.md) distinguishes Escape to the ordinary REPL,
debugger continue versus abort, and reopening a retained model after cleanup.
It warns against starting a second view inside the suspended debugger and
against treating a standalone packaged chat as a general REPL.

Validation completed **sequentially**:

- Full ELIZA: **1532 checks per actual evaluator**, including **133 teacher
  checks**, plus CLI/console/images and existing authoring/Pattern Lab fixtures.
- VADER: unchanged **4703 original +5832 trace checks per actual evaluator**.
- Actual compiled console: Escape → real REPL arithmetic → reattach; semantic
  interrupt → debugger arithmetic → continue; interrupt → abort → reattach.
  The same history/draft survive, VADER is not implicitly enabled/scored and
  screen/input scopes release. Closed-model fresh-VM image checks pass.
- Source/guide parsing, dependency/inventory/doc links, wdos typecheck and
  whitespace checks pass.
- A fresh local exact-allowlist package builds: **20 runtime files /805071 bytes**.
  The manifest adds only `profiles/wdos-lisp.lisp` beyond Pattern Lab. No teacher
  helper, PDF, tests or examples are bundled; no publication occurred.

The full runner exceeded its120-second foreground allowance and completed
successfully in the harness background, without changing production or fixture
budgets. These are headless actual-host/semantic-interrupt tests, not physical
OS-chord/hardware certification. An optional human content walkthrough remains
unperformed. The new teacher changes are uncommitted.

## Hayward full-thesis review — Phase12 process follow-ups

The teacher was subsequently committed as `150043d`. The user now reports that
wdos interrupt/continue works fine; no VM/debugger changes are proposed.

The complete extracted thesis text was read, including the narrative/programming
sections, both appendix conversations and the script listing. Scan checks on
pages19,29,32,61 verified important route, interruption, trial and explanation
coverage claims. This is a research reading, not a verified executable edition,
physics validation or port of protected material.

[HAYWARD-READING.md](HAYWARD-READING.md) records cited findings and their limits.
Phase12 follow-ups prioritize small activities, misconception-specific contrasts,
finite alternative routes and consented formative review. Explicit tutorial
bookmarks are a later optional design decision, not present functionality.
The working VM debugger, current profiles and chat renderer are unchanged.

Eight independent compiled CLI checks verify the new contrast-exercise keys;
documentation links/dependency checks and whitespace checks pass. These
documentation/process additions are uncommitted; no runtime source changed.

## Phase12 follow-ups — version2 teacher content implemented

`wdos-lisp` v2 adds six small contrast/prediction cards and targeted hints/keys:
prefix/nested calls, truth/empty list, quote/evaluation, tail/element,
local/outer bindings and evaluated procedure arguments. `patterns` v2 adds
four cards on literals/captures, successful selection, reflection and rotation.
Both expose `route free`, `route guided` and `route hints` as finite plans.
Original topic/practice/key requests and Pattern Lab echo/mirror remain.

Plans are explicit authored replies, not a stored curriculum or hidden
prerequisite/visit/mastery model. Singleton activity templates do not turn
repetition into advancement. No chat input is evaluated or graded. Working
wdos interrupt/continue, renderer/composer, default ORIGINAL, independent
sessions and observational VADER are unchanged. `wdos-lisp` now uses all64
permitted rules; Pattern Lab uses32. No validator/VM quota was widened.

[TEACHER-ACTIVITIES.md](TEACHER-ACTIVITIES.md) documents requests, independent
keys, endpoints, content coverage and an explicit consented review sheet.
The remaining Phase12 task is closed by the **2026-12-18 consented in-chat
content review**: guided navigation plus Quote/Lists activity excerpts, hints
and fixed keys. The user accepted the content for the time being; no navigation
or explanation/key issue was reported and no revision was requested.
[Review record](TEACHER-ACTIVITIES.md#recorded-content-review--2026-12-18) preserves
the limited scope: not a novice learner trial, mastery assessment, full profile
walkthrough or physical/native acceptance. No content installation occurred.
A separate
tutorial bookmark is deferred pending learner need, not implemented as a
covert global; no automatic activity position currently needs saving.

Validation ran sequentially:

- Full ELIZA: **1737 checks per actual evaluator**, including **205 follow-up
  checks** plus the existing239 Pattern Lab and133 Lisp Teacher checks.
- VADER: unchanged **4703 original +5832 trace checks per actual evaluator**.
- CLI: selected v2 teacher, route/card/hint/key text, code-as-text and quit.
- Actual compiled console: both v2 profiles' route/activity/why rendering,
  targeted hints/keys, plus preserved Escape/real REPL/reattach and semantic
  debugger continue/abort lifecycle.
- Closed-model fresh-VM image fixtures retain route/activity history, trace,
  draft and ordinary profile identity; no hidden curriculum state.

These are actual-evaluator/headless-host tests, not new physical OS/hardware
certification. Fresh version2 definitions are required; restoring an old image
can restore old code. Human rule edits still need explicit version installation
and separate session reset. Changes remain uncommitted.

Source parsing, dependency/inventory/documentation-link and whitespace checks
also pass. The expanded finite teacher example ran through the actual compiled
CLI. A fresh local exact-allowlist package builds with20 runtime files /
812093 bytes; it adds no dependencies, PDF, review data or lesson-state adapter.
No publishing, automatic transcript capture or native app launch occurred.

## Console Markdown — both conversation roles and Lisp-colored blocks

`app/markdown.lisp` adds bounded display rows for headings, flat lists,
paragraph/newline separation, emphasis, inline code and fenced blocks.
`chat-model.lisp` applies the same parser to user and assistant source messages,
without changing stored text or the original responder/VADER input.
Error/trace/VADER report formatting remains separate; composer/input ownership
and history/rotation/image semantics are unchanged.

`diagnostics/syntax.lisp` now owns the existing display-only Lisp lexer, retaining
the `eliza-trace-syntax` API and adding its `eliza-lisp-syntax` alias. Lisp fences
receive syntax colors across physical lines/wraps, including multi-line strings.
Other-language fences stay plain code; no read/eval, HTML, clickable links,
network, external renderer or native file I/O was introduced.
Teacher route/card sources and the list hint/key now use Markdown structure.

Validation:

- Full ELIZA: **2044 checks per actual evaluator**, including **307 Markdown
  checks**. Existing303 lexical/rendering checks plus4 exact-input/single-score
  checks cover the shared renderer and unchanged user-source flow.
- VADER: unchanged **4703 original +5832 trace checks per actual evaluator**.
- Actual compiled console checks cyan symbols/magenta numbers, hidden delimiters,
  both teacher layouts and the existing REPL/debugger/scope lifecycle.
- Isolated actual Chromium152 browser at1000×630 CSS/DPR1: native browser keys
  selected the route/activity; screenshot confirms numbered routes, separated
  fact/demo/prediction/help and Lisp-colored code. No personal home/native bridge.
  This visual run preceded the final both-role change; final both-role behavior
  has actual-evaluator regression coverage, not new physical OS certification.

The first full run found the current uncommitted shared console-ui recovery
policy now retains modals. ELIZA's authoring workbench explicitly closes its own
pending modal on recovery, preserving its already documented cancellation
contract. The shared toolkit was not modified/reverted. Full rerun passes.

See [MARKDOWN.md](MARKDOWN.md) for syntax, bounds, colors and source semantics.
Source parsing, dependency/doc links and whitespace checks pass. New renderer/
shared lexer enter only the exact standalone allowlist. No publishing or commit
was performed; all current changes remain uncommitted.

The fresh local Markdown bundle builds successfully:22 selected runtime files,
823843 bytes. No PDF, review data or developer fixture is included.

## Generic profile choices — implemented and reviewed (2026-12-18)

`(choice title options [text])` is now a validated reply alternative shared by
all profiles. Static options contain printable labels and canonical input text,
not callbacks or evaluated expressions. Ordinary `eliza-reply` still returns
a numbered compatibility string; `eliza-choice-offer` returns a copied current
offer with a session-local receipt. Metadata commits after the same successful
matching/scoring pass. New accepted turns, Cancel, reset, profile changes and
history clearing invalidate old offers; failed scoring permits explicit retry.

Chat's transient radio overlay uses its one existing screen/general-input loop,
including pointer input. No default selection; release selects/activates once.
Choose submits canonical input through the ordinary reply/trace/VADER path,
preserving draft/caret. Cancel adds no turn or scoring/rotation effects.
Recovery drops gestures while retaining selection; abort/reattach creates fresh
UI state. `eliza-run` has a numbered fallback and visible invalid-number refusal.
Closed-model images preserve only bounded offer data, not live input/gestures.

The complete profile review is in [CHOICES.md](CHOICES.md):
`wdos-lisp` offers9 topics/activities, Pattern Lab4; Workshop v2 adds an opt-in
three-tool `options` menu without changing its existing greeting/goal responses.
ORIGINAL and DOCTOR stay open-ended. Other Markdown lists are not auto-controls.
The authoring data grammar accepts choice syntax, and shared previews/traces
observe the same selected alternatives. Script/VM budgets were not widened.

Validation ran sequentially:

- Full ELIZA: **2119 checks per actual evaluator**, including **75 choice checks**
  and all existing profile/authoring/teacher/Markdown suites and CLI/console/images.
- VADER: unchanged **4703 original +5832 trace checks per actual evaluator**.
- CLI: number mapping, invalid number, Cancel, one canonical activity and quit.
- Compiled host: select/Choose/Cancel, preserved draft, canonical history,
  debugger continue/abort/reattach, fresh UI selection and scope cleanup.
  The focused rerun additionally verifies held-Choose/blur/focus/stale-release
  refusal while preserving the selected radio.
- Isolated Chromium152,1000×630 CSS/DPR1: native browser keys opened the view;
  injected DOM primary pointer press/releases selected Lists and Choose through
  the production canvas provider/conversion. Exactly one `activity lists` user
  turn was recorded, draft retained, offer consumed and Escape restored line
  ownership. Screenshot captured. This is not physical mouse/OS certification.

The full run's Workshop fixture was updated to expect v2 and to mutate the
greeting rule by id, not its old positional index. Choice events were added to
the public bounded trace-copy allowlist; closed-image trace-copy checks pass.
Source parsing, dependencies/doc links and whitespace checks pass.
The final local exact-allowlist bundle builds with24 runtime files /844512 bytes;
only `core/choice.lisp` and `app/choice-view.lisp` are new dependencies beyond
the Markdown bundle. No PDF, developer fixture or personal data is bundled.
No publishing or commit was performed.

## Explicit `=` and extracted standard renderer (2026-12-18)

Raw user input beginning with `=` parses exactly one datum and evaluates it
through real wdos `eval`. The result is formatted with `pretty-string`, stored
as text and painted with Lisp syntax colors. This is full-power user-owned code,
not a sandbox. It can mutate globals, perform permitted I/O, hang/halt/crash the
VM and require reboot; file effects may persist. Only formatting is bounded.
Ordinary dialogue, Markdown, profile replies and canonical choice inputs remain
inert. No automatic ELIZA/VADER call or response/recall advancement is made.

The draft clears when execution starts; render/reflow/continue/abort/reattach do
not implicitly evaluate again. Parse failures keep editable input, runtime/
format errors report possible surviving effects, and old decision views close.
The reader's string port closes before evaluation. Multiple/zero/unspecified
results are honest; live returned objects are not rooted in the chat model.
See [EVALUATION.md](EVALUATION.md) for semantics and user responsibility.

Reusable Markdown moved to wdos `lib/console-ui/markdown.lisp`, independently
loadable and included by full console-ui. `ui-markdown-rows` returns generic
body/heading/code rows; `ui-write-markdown-row!` / `ui-draw-markdown!` honor
clipping and existing UI staging without acquiring input/screens. ELIZA keeps a
small role shim and delegates row painting. Standard `pretty` now owns the
shared lexer and exports `pretty-syntax`, `pretty-text-rows`, `pretty-rows`;
the old `pretty-string` and ELIZA syntax aliases remain compatible.

Validation:

- Full ELIZA **2162 checks per actual evaluator**, including **43 evaluation
  checks**, plus existing CLI/console/image/authoring/teacher/choice suites.
- VADER unchanged **4703 original +5832 trace checks per actual evaluator**.
- Compiled CLI verifies explicit evaluation, pretty output and trailing-form
  rejection. Actual compiled host verifies colors, no scoring, resize/reflow,
  deliberate endless frame-loop interrupt/continue/abort/reopen with one effect.
- Standard pretty **8 checks**, console-ui **15 checks**, including independent
  Markdown loading, scalar spans, staged colors, invalid-span refusal and repair.
- Source parsing, dependency/doc links, source-file whitespace and wdos typecheck
  pass. The regenerated glossary retains its intentional Markdown hard-break
  spaces, including pending documentation entries from other work.
- Manual glossary regenerated; atlas → shell → site rebuild succeeded. The new
  standard module enters COG_LIBRARY and the offline inventory. No compiler/
  VM/ABI change was needed; unrelated compiler work was not overwritten.
- Exact local package builds with25 selected runtime files /840788 bytes;
  the only new ELIZA file is `app/evaluate.lisp`, with standard-library Markdown/
  pretty supplied by wdos. No publishing, native launch or personal VM operation.

The interrupt fixture initially waited for a prompt after continue of an
endless expression; correcting it to wait for execution and then abort fixed the
test, without changing production interruption. Native/hardware certification
is not inferred from headless evidence. Current changes remain uncommitted in
both repositories.

## Initial teacher radio menus — startup/profile selection correction

The user's empty `wdos-lisp` view showed the old one-line `blank-response` hint
with0 messages: the choice rule was only activated by `topics`. This was missing
startup integration, not evidence of a failed renderer or scored response.

Profiles now optionally declare `(initial-choice . rule-id)`. Validation requires
that rule's first reply to be a validated choice. Session construction/reset
copies it as metadata, without invented input, matching/scoring/rotation/recall
or history. Both teachers name `topics`; open profiles remain unchanged.
Chat reset preserves the new offer through history clearing. Cancel stays
cancelled on redraw/reopen; explicit `/new` or switching profiles reseeds it.
The CLI prints a numbered initial offer. An active initial offer uses a short
empty-view instruction instead of the clipped old choice hint.

Evidence:

- **106 choice checks per actual evaluator**, including31 initial-choice cases:
  initial/reset data, zero counters/messages/scoring, Cancel/reopen, switching,
  stale receipts and invalid initial references.
- Compiled start/switch path opens `wdos-lisp` without `topics`; choosing Lists
  produces just its real user/assistant pair and one sentiment turn. Pattern Lab
  startup, reset and Cancel also pass.
- Isolated Chromium152 at1000×630/DPR1 reproduces the user's exact launch then
  `/profile wdos-lisp` sequence: radio visible with0 messages/0 turns and no
  default selection; selecting Lists gives2 messages/1 turn. Pattern Lab switch
  and settled Cancel remain empty/unscored and keep the app open. Screenshot
  captured; no personal Tauri/home/image was operated.
- A full run passed **2193 checks per evaluator** plus CLI/console/images before
  the short empty-view instruction was added. Subsequent full/focused reruns
  again passed the startup checks, but hit a repeated `input-read-event: busy`
  on the existing synthetic debugger-continue case. This continuation issue
  remains open; do not claim a clean final broad regression run or ask the user
  to repeat their already-working physical interrupt test. No VM changes,
  refusal suppression, descriptor reset or replay workaround was applied.

The reader/authoring metadata field inventory now includes the one optional
`initial-choice` field; script/VM limits are unchanged. Source parsing,
dependency/doc links and whitespace checks pass. The exact local package builds
with25 selected files /843000 bytes. All changes remain uncommitted.
Fresh compatible VM definitions are required; an old restored image can retain
the previous types/code. Preserve unsaved work before a fresh boot.
