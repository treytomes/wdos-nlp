# Phase28 — wording-aware reply selection

Phase28 originally kept **ORIGINAL** as the startup profile. It changes actual reply
selection for six explicitly approved rule shapes; it does not replace matching,
topic memory or the conversation with Workshop. Application startup now selects
[BASELINE](BASELINE-PROFILE.md), whose authored character composes inside this
same staged selector. Phase24 remains a separate educational notice adapter.

## Default and off switch

`init.lisp` now defines:

```lisp
(define eliza-app-response-policy? #t)
(define eliza-app-profile 'baseline)
```

When ORIGINAL or BASELINE and VADER are selected at startup, the response policy is enabled
for both CLI/text and compiled Chat. Other profiles ignore this startup choice.
If `eliza-app-vader?` is false, startup does not enable wording selection or
secretly score input. BASELINE personality can still use the shared response
owner independently. Merely loading/requiring the initializer remains
quiet and core-only.

In the composed ORIGINAL/BASELINE Chat facade:

```text
/response off
/response on
/response status
/response why
```

Tools → **VADER reply selection** toggles enablement; **Reply selection decision**
inspects the actual last decision. Menus preserve the composer draft/caret.
Setting `eliza-app-response-policy?` to `#f` before a fresh launch selects the
non-wording-selection path; BASELINE personality has its own flag and `/traits`
controls. Nothing automatically edits personal initialization/settings.

For a reusable session, scoring and reply policy are separate opt-ins:

```lisp
(require "/home/nlp/eliza/integrations/response-policy.lisp")
(define reply-session (make-eliza))
(eliza-enable-sentiment! reply-session)
(eliza-enable-response-policy! reply-session)
(eliza-reply reply-session "I feel awful")
(eliza-response-selection reply-session)
(eliza-disable-response-policy! reply-session)
```

Enabling policy alone does not enable or change the scorer. Absent scoring uses
legacy responses, not invented neutral measurements. Plain and traced collection
carry the same compact provenance and choose the same reply.

## What changes

Supplementary, version1 banks are in `profiles/original-responses.lisp`. They
contain finite **drafted, author-reviewable templates**, not a new profile or a
runtime text generator. The user accepted the scoped walkthrough/style review;
this is not individual human review of every template.

| Rule | Eligible shape | Wording-sensitive question focus |
| --- | --- | --- |
| `feel` | `I feel …` | discuss/explore; describe; appreciate/notice |
| `want` | `I want …` | examine concerns; describe wanting; what appeals |
| `need` | `I need …` | discuss/explore needing; meaning; what is valued |
| `am` | `I am …` | explore the description; meaning; what is appreciated |
| `cannot` | `I cannot …` | discuss/explore the captured activity |
| `my` | `My …` | discuss/describe/appreciate the captured topic |

Each bank has negative, neutral and positive branches with two stable template
IDs each. These are questions about the user's words, not statements that
diagnose or claim to know their emotional state. Grammar remains the deliberately
simple ORIGINAL capture/reflection model; templates do not introduce semantic
understanding or correct every awkward reassembly.

For fresh sessions:

| Input | Actual policy reply |
| --- | --- |
| `I feel awful` | What about feeling awful would you like to discuss? |
| `I feel happy` | What do you appreciate about feeling happy? |
| `I feel table chair` | Why do you feel table chair? (legacy/no lexicon evidence) |
| `She said I feel awful` | Why do you feel awful? (legacy/syntactic scope) |

The same matched rule remains responsible in each case. No score selects a
different rule or topic. All unbanked/protected outputs use the existing rotation:
the fixed favorite Bible verse (including its exact spacing), greetings/farewells,
family and other rules, choice payloads, generic fallback and FIFO topic recall.

## Precedence, scope and measurements

1. Existing matching determines the winning rule/captures/priority as before.
2. Explicit task/intent, confirmed preference or declared limitation suppresses
   weak wording selection. The policy does not invent alternative task answers.
3. Only an eligible bank with complete compact numeric/provenance evidence may
   select a branch: compound <= -0.05 negative; >= +0.05 positive; otherwise neutral.

Both positive and negative score shares together use legacy/mixed-wording
fallback. Both shares zero use legacy/no-lexicon fallback, separately from
unavailable analysis. A neutral numeric branch remains defined and boundary-tested.
Declared unsupported/unknown language/domain, quotation, third-person or sarcasm
limits suppress selection. There is no automatic detector for these meanings.

Default eligible rule shapes need no `/wording reviewed` before every input.
They are restricted to reflective wording choices. An explicit quotation mark
or nonempty leading capture uses the legacy/syntactic-scope route; these are
**syntactic guards**, not reliable subject, quotation or sarcasm recognition.

Optional explicit commands in the response facade:

```text
/intent debugging
/preference no-acknowledgment
/wording quotation
```

Intent values: `unspecified`, `debugging`, `factual-answer`, `continue`, `clarify`.
Preference values: `unspecified`, `concise`, `no-acknowledgment`, `ask-help`.
Wording values: `reviewed`, `unknown`, `quotation`, `third-person`, `sarcasm`,
`unsupported-language`, `unsupported-domain`. `reviewed` removes declared limits;
it does not certify suitability. Any specified intent/preference suppresses
wording selection, retaining the existing reply. Preferences persist until
changed/reset; intent and limits apply to one accepted turn.

The programmatic equivalent is
`eliza-response-policy-context! session intent preference limitations`.
Rejected/scorer-failed turns retain next-turn constraints for explicit retry.
Commands, review and USER-only Lisp evaluation do not score or consume them.
An active radio offer retains its existing keyboard scope; Cancel first to use
composer commands. Switching away from ORIGINAL detaches policy; returning to
ORIGINAL requires explicit enablement rather than leaking the prior policy.

VADER numbers measure wording, not probability, certainty factor, logical truth,
mastery, mood, diagnosis or a fact for Expert. No scores enter topic recall,
PARRY state or another inference engine.

## Exactly-once state and failure ordering

The existing scorer stages original accepted input once before selection. A new
compact provenance slot accompanies both collection modes; the optional full
analysis remains the same single pass. Diagnostic-detail truncation does **not**
truncate the four measurements: compact score/provenance survives, and the reply
selector does not depend on retaining every diagnostic event. Missing/invalid
measurement provenance cannot silently become a neutral branch.

The selector has no VADER calls, user-text replay or input owner. It sees the
matched rule, copied banks, staged scores and explicit constraints. Banks rotate
independently by `(rule, cue)`; choosing an alternative advances only that bank
once. Legacy rule counters do not advance on bank selections. Unbanked/suppressed
turns advance the existing rule counter once. Disabling resumes legacy rotation
where it was left; re-enabling resumes bank rotation. Reset clears both.

Policy-enabled sessions run on a private staged session. Rendering, scoring,
selector, quota or trace-construction failure before publication leaves live
topics, stats, counters, offers, constraints and latest selection unchanged.
Successful completion publishes these together. This stages the library's owned
effects, not arbitrary side effects from user-replaced private callbacks.
An accepted Chat presentation failure retains its existing honest “Do not resend”
handling; no automatic responder retry occurs.

## Format, quotas and lifecycle

A bank is:

```lisp
#(rule-id exact-pattern
  ((negative #(template-id ("parts " 2)) ...)
   (neutral  #(template-id ("parts " 2)) ...)
   (positive #(template-id ("parts " 2)) ...)))
```

Only the six rule IDs above are admitted. Pattern signatures must match the
current script and begin with a capture. Choice/delegating rules refuse banks.
All three cue branches are required; up to four alternatives per branch; unique
printable IDs1..128 scalars; templates up to64 parts with validated captures;
content <=32768 scalars plus existing script limits. At most6 banks/18 rotation
keys, six bank visits and four alternatives per chosen branch. Source data is
fully validated before copying/publication; cyclic/dotted list tails refuse
within the existing bounded script validator.

`eliza-enable-response-policy! session [banks]` accepts explicit replacement banks.
Replacement resets bank state, not legacy topic/counters. Repeated ordinary
enable preserves current bank counters. Staging globals are not live bank data.
Reset with enabled policy revalidates bank/script compatibility before effects;
an incompatible installed script refuses rather than migrating indices. Disable,
then reset, permits the legacy path. Reset while disabled drops policy attachment.

Session ownership includes policy/version/banks/counters/constraints/latest
decision. No global session map, cross-session sharing, automatic persistence,
logging, telemetry, export or networking is added.

The core session layout now includes optional selector/state fields. Use a
**fresh compiled session after updating sources**; do not reload core definitions
over retained old records (manual chapter9). Earlier images are not promised an
automatic migration; the optional module refuses an earlier core layout clearly.
Matching-source warm and data-only images are tested in fresh workers, preserving
canonical graph identity, scorer closures, counters and settings. Save only after
all screen/input scopes have closed; do not restore over personal work for testing.

## Explanation

`eliza-response-selection` returns copied actual rule/reason/cue/template IDs,
used/next bank indices, source turn, scores/provenance and applied metadata.
`eliza-response-policy-settings` copies enable/version/constraints/counters.
Neither query scores or selects a reply.

Ctrl+E now exposes the actual selection in its compact summary and chronological
`VADER-AWARE REPLY SELECTION` event, alongside the original matching/capture trace.
Compact selection survives detail quota exhaustion. The Chat trace carries its
stable user-message ID. Ctrl+D remains the separate VADER arithmetic explanation.
`/response why` and the Tools decision item inspect, never manufacture, a rationale.

## Validation and user acceptance

```sh
node tests/eliza/run-eliza-response-tests.mjs
node tests/eliza/run-eliza-tests.mjs
node dev/nlp/run-vader-tests.mjs
```

On2026-12-20,136 focused policy checks passed in each actual evaluator and compiled
CLI, plus legacy/sentiment/trace/profile regression suites and the finite example.
This includes a same-rule/same-normalized-capture contrast: `I feel good` selects
a positive alternative, whereas `I feel good :-(` retains the legacy question
because the complete original wording has mixed evidence.
The CLI also tested the shipped enabled ORIGINAL default with exactly two scores.
The compiled-console fixture passed default replies, off/on/menu sequencing,
Ctrl+E/D and message IDs, USER evaluation, resize/recovery, debugger Continue/Abort,
profile/choice isolation and warm/cold fresh-worker images. These are synthetic
host checks, not physical input or human approval of conversational quality.

The full ELIZA integration rerun passed in both evaluators, including Phase24,
Phase28, CLI, console, workbench and images. The sequential retained VADER rerun
also passed4703 scorer checks (1145 upstream fixtures) and5832 trace checks per
evaluator. No scorer algorithm/lexicon change was made.
The authored alternatives are **agent-proposed drafts for human review**; no
runtime LLM generation occurs, and human authorship/acceptance is not fabricated.
The user completed the walkthrough below, confirmed the explicit-intent notice
after its location was clarified, and responded “Done!” to the final fixed-verse,
exit and style/usefulness review. This closes the scoped walkthrough/content
acceptance on2026-12-20. Phase28 is complete; prior ORIGINAL/Phase24/Phase25
acceptance remains separate. No platform/build/scale or broader physical
qualification was supplied or inferred.
The exact standalone-app allowlist preflight passed with40 runtime files and
979214 total source/notice bytes, including all three new policy files. No bundle
was written or published.

### Finite walkthrough

In a fresh compiled session with the updated source folder mounted:

```lisp
(run-file "/home/nlp/eliza")
```

Enter each composer line separately:

1. `I feel awful` → first negative-bank question above; Turns1.
2. `I feel happy` → first positive-bank question above; Turns2.
3. Press Ctrl+E: look for `feel-positive-1`; Ctrl+D shows its separate measured
   wording analysis. Close Ctrl+D before continuing. Counts stay2.
4. `/response off`, then `I feel awful` → `Why do you feel awful?`; Turns3.
5. `/response on`, then `I feel awful` →
   `What would you like to explore about feeling awful?`; Turns4.
6. `/intent debugging`, then `I feel awful` →
   `When do you feel awful?`; Turns5. `/response why` says `explicit-intent`.
7. `favorite bible verse` → the original exact fixed response; Turns6.
8. Escape returns to the REPL and releases presentation/input ownership.

Review whether the drafted questions preserve ORIGINAL's style and whether the
contrasts are useful. Test evidence alone cannot answer those human review questions;
the user has now closed this scoped review. The walkthrough exercises the feel
bank and protected verse, not individual human review of every bank/template.
The finite no-UI example is `(run-file "/home/nlp/eliza/examples/response-policy.lisp")`.
