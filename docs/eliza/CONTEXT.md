# Phase24: conservative wording context

The implementation is a separately enabled **presentation adapter** for
Workshop and `wdos-lisp`. It does not replace their responder, alter answers or
assert facts. ORIGINAL and DOCTOR refuse adapter enablement. Ordinary Chat and
its Ctrl+E/Ctrl+D behavior are unchanged.

Phase28's [ORIGINAL reply-selection policy](RESPONSE-POLICY.md) is separate:
it can select actual response templates and now defaults on at ORIGINAL/VADER
startup. Phase24 still changes only notices; startup enables it only for
compatible Workshop/`wdos-lisp` compiled Chat.

## Explicit use

### Ordinary Chat startup

In `init.lisp`, select `workshop` or `wdos-lisp` and set
`eliza-app-context?` to `#t`. Keep `eliza-app-chat?` enabled. Then explicitly
run the directory normally. The flag now defaults to `#t`; incompatible profiles
skip it at startup. Direct adapter attachment still refuses unsupported profiles,
and non-Boolean flags or an applicable non-console setup refuse.

Context and scoring remain separate choices: `eliza-app-vader?` controls
measurement; context does not authorize scoring. Without measurements, only
explicit intent/preferences can affect the notice, never a manufactured neutral
observation. Importing the initializer is quiet and loads neither context nor
the lexicons.

The normal Chat composer accepts these **commands**, without scoring them:

```text
/context on
/context off
/context status
/context why
/intent debugging
/preference no-acknowledgment
/wording reviewed
```

`/context` alone is status. Tools → Wording context toggles enablement; Tools →
Context decision inspects the actual latest decision. Invalid commands retain
their draft and settings. These commands exist only while explicitly using the
context facade; ordinary Chat submission semantics remain unchanged.

Intent and wording limitations apply to the **next accepted user turn only**.
After that turn, intent returns to `unspecified` and suitability returns to
unknown language/domain. A rejected/scorer-failed turn retains declarations for
explicit retry; commands/review/evaluation do not consume them. Confirmed
preferences last until reset or explicit change. View clear drops next-turn
metadata, but preserves preferences.
An active radio offer keeps its existing keyboard ownership: Escape/Cancel first
to use composer commands, or configure a retained adapter before attaching.
Choosing a canonical option still produces exactly one contextual user turn and
preserves the separate composer draft/caret.

Use `/wording reviewed` only after explicitly reviewing the next input's
suitability. Default unknown scope suppresses wording-based action. This is not a
“detect sarcasm” switch or an inferred intent/personality/preference.

### Retained model or finite application

```lisp
(require "/home/nlp/eliza/integrations/context-chat.lisp")
(require "/home/nlp/eliza/profiles/workshop.lisp")
(define context-chat (make-eliza-chat (make-eliza 'workshop)))
(define context-adapter (make-eliza-context context-chat))
(eliza-chat-set-sentiment-detail! context-chat #t)
(eliza-context-enable! context-adapter)
(eliza-context-resume! context-adapter)
```

The facade uses the existing Chat/workbench reader and scopes, including
Chat↔Author navigation. Return to the REPL before saving the adapter; no live
screen, input queue, menu or callback is retained. Reopen the same adapter with
`eliza-context-resume!` after restore.

For a finite caller, edit the chat draft normally, then call:

```lisp
(eliza-context-submit! context-adapter 'debugging 'unspecified '())
(eliza-context-history context-adapter)
(eliza-context-lines context-adapter)
```

The three metadata arguments are explicit caller/user declarations:

- Intent: `unspecified`, `debugging`, `factual-answer`, `continue`, `clarify`.
- User-confirmed preference: `unspecified`, `concise`,
  `no-acknowledgment`, `ask-help`.
- Limitations: a unique list of `quotation`, `third-person`, `sarcasm`,
  `unsupported-language`, `unsupported-domain`, `unknown-language`,
  `unknown-domain`. Empty means the caller explicitly reviewed suitability.
  This implementation does **not** automatically understand language, quotation,
  subject, sarcasm, factual tasks or preferences.

Use `/intent NAME`, `/preference NAME` and `/wording NAME` with the corresponding
values above. `/wording unknown` declares both unknown language and domain;
`reviewed` declares an empty limitation list. Programmatic
`eliza-context-configure!` accepts the same validated values (including multiple
limitations), and `eliza-context-settings` returns copied settings. The explicit
finite `eliza-context-submit!` arguments are per-call data and do not replace
these facade settings.

Use unknown limitations when suitability has not been established. A negative
debugging request is tested with explicit `debugging` intent, not keyword-based
task recognition. This avoids disguising a heuristic as semantic knowledge.

Run the finite, independently authored contrast example:

```lisp
(run-file "/home/nlp/eliza/examples/context.lisp")
```

## Actual precedence and effects

1. Debugging, factual-answer and continue intent suppress wording-based action.
   Explicit clarification requests produce a neutral help question.
2. Confirmed preferences suppress acknowledgment, request brief presentation
   or ask what help the user prefers.
3. Only otherwise, available, provenance-backed, untruncated evidence in a
   caller-reviewed scope can offer: “Would you like a smaller next step, or to
   continue as planned?” This requires compound <= -0.05 and no simultaneous
   positive/negative score shares. Other cues do not change presentation.

The optional presentation occupies the existing chat **notice**, not the reply
or transcript. The decision record contains the exact notice and reason.
This is not emotion detection, diagnosis, safety advice, mastery assessment or
an important decision. No compound-to-probability/CF/truth conversion, mood mean,
PARRY state or Expert assertion occurs. Stronger task intent preserves factual
responses; no new factual/safety authority is added.

## Evidence and ownership

The adapter never calls VADER. It reads only the newly accepted user message's
owned score/analysis snapshots. Message ID, profile, four scores, classification,
availability, truncation, scorer revision and lexicon/emoji hashes are copied
into version1 plain contexts. Full analysis remains on that same chat message;
the adapter does not replay or duplicate raw input or scoring events.

Absent scores are unavailable, not neutral. Plain scores without retained
analysis have unknown completeness/provenance and cannot trigger a wording cue.
Truncation preserves measurements but disables wording-based presentation.
Explicit intent/preferences can act without sentiment because their authority
does not come from the score.

Contexts hold at most32 retained user messages, each tied to a stable chat ID.
Queries copy nested data and never score/reply. Use separate chats/sessions and
one adapter per chat. No singleton KB, automatic logs, telemetry or exports.

## Lifecycle and failures

- `eliza-context-disable!` clears contexts, not chat history or scoring choices.
- `eliza-context-reset! [profile]` resets chat/session and contexts; enabling is
  retained only for supported profiles.
- Chat `/new`, `/clear` and `/profile` clear the corresponding retained IDs;
  in the integrated route, Ctrl+N/Ctrl+L and workbench reset do so immediately
  through a scoped lifecycle seam. Reset clears confirmed preferences. Unsupported
  profile switching disables the adapter. Re-enabling never processes past messages.
- Use the adapter reset for session lifecycle; direct low-level session reset
  while retaining its old chat is not a supported context lifecycle operation.
- Invalid metadata fails before submission. Scorer/reply failures preserve
  previous contexts subject to ordinary chat-history eviction (an Error entry may
  evict an older message and its context). Commands, blank input and explicit Lisp evaluation produce
  no new context.
- Context faults **after reply acceptance** clear/disable the adapter and show
  “Reply accepted; context disabled after failure. Do not resend.” They never
  retry the responder. This is quarantine, not atomic rollback or secure erasure.

## Scope and validation

Focused runner: `node tests/eliza/run-eliza-context-tests.mjs`.
The suite covers disabled/enabled reply/rotation/topic parity, exactly-once
scoring, independent contexts, copied evidence, declared limitations, precedence,
retention, rejection/scorer/context faults and clear/reset/profile switching in
both actual evaluators. The full regression runner includes both suites and the
production compiled-console fixture.

On2026-12-19,113 context and53 Chat-integration checks passed per evaluator,
together with156 sentiment and85 profile regression checks. The compiled CLI
passed both context suites and the finite example in a disposable source package.
Quiet imports and invalid/unsupported setup refuse before lexicon loading.

`node tests/eliza/host/context-checks.mjs` also passed actual compiled Chat tests:
configured startup, Enter/menu/canonical graphical choice routing, exactly-once
scoring, Ctrl+E/D separation, resize/recovery, preserved draft/caret, cleanup and
warm and data-only-before-first-UI fresh-worker adapter images/real reattachment.
The image preserves context/chat
identity, copied evidence and explicit settings; reimport does not replace their
canonical types or replay earlier scoring. Scope-local hooks are restored on exit.
These checks use a synthetic keyboard and native cell recorder, not physical
Tauri keys, a browser DOM run, subjective legibility or universal hardware proof.
No personal init/image, OS clipboard, telemetry or publishing was used.

The full both-evaluator regression rerun for integration passed, including CLI,
console, workbench, loading, existing images and the integrated context fixture.
The additional data-only-before-first-UI image scenario passed its focused rerun.
Phase24's implementation and scoped automated validation are complete. Automatic intent/
language/sarcasm detection remains deliberately absent. Wider physical
qualification is deferred, not fabricated from headless success.

### User walkthrough acceptance — 2026-12-19

The user reported completing the entire four-turn walkthrough and confirmed:
“The results work.” The script exercised:

- Negative wording measured at compound -0.5461 while unknown suitability
  suppressed contextual action; Ctrl+D inspection and `/context why`.
- Explicit `/wording reviewed` permitting an optional next-step clarification.
- Explicit debugging intent overriding the wording cue.
- A confirmed no-acknowledgment preference overriding the cue.
- Return to the REPL and retained-context/statistics inspection, with four
  contexts and four measured turns expected.

This is user-reported practical acceptance of that script, alongside the
automated evidence above. No platform, engine, build or scale was supplied;
it does not certify untested menu/choice/restore paths or broader hardware.
Phase24 is complete with this scoped user acceptance.

The standalone application manifest includes exactly the two new context runtime
modules. Its read-only allowlist preflight passed (37 selected runtime files,
946366 bytes including notices); no bundle was written or published.
