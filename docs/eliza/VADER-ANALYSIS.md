# Per-message VADER wording analysis

Phase25 captures descriptive evidence from the **actual offline scoring pass**.
It does not explain the writer's feelings, intention, diagnosis or ELIZA's reply.
ORIGINAL, DOCTOR, response rotation, memory and sentiment aggregation are unchanged.
The existing console adapter and its one input loop remain in use; no console-ui
migration or sentiment-driven reply policy is part of this feature.

## Chat controls

The explicitly started graphical chat collects bounded detail when VADER is
enabled. Existing CP437 sentiment strips stay compact; analyzed messages add
`Detail #ID`.

| Action | Result |
| --- | --- |
| Ctrl+D | Expand the selected message, initially the latest analyzed message; press again to collapse |
| Ctrl+Shift+D | Select/expand the preceding retained analyzed message |
| Ctrl+Alt+D | Select/expand the following retained analyzed message |
| `/vader ID` | Select an explicit displayed stable message ID |
| `/vader` | Toggle detail without submitting/scoring the command |
| PgUp/PgDn, Ctrl+Home/End | Review the current explanation or conversation |
| Ctrl+E, `/why` | The existing, separate latest **ELIZA reply** explanation |

Exact key-down shortcuts ignore repeats. Ctrl+D avoids native paste bindings.
The explanation shows the ID, classification/score, original wording, expanded
text, token/rule evidence and sentence arithmetic. Expanded emoji words are
attributed to the original emoji scalar, never presented as literal typed words.
Token indices and scalar `[start,end)` spans are zero-based. The CP437 display
may substitute `?` for Unicode; copied data stays intact.

Selection, expansion, collapse, review and resize never score or generate a
reply. Keyboard actions preserve draft/caret. Collapse restores the saved
conversation review offset, clamped on current geometry. Command text is cleared
like `/why`; it is not conversation input. Successful submission follows latest.
The explanation views are mutually exclusive.

The console uses a concise, sectioned view rather than a raw event dump:
white titles, yellow section headings, cyan result/arithmetic text, green
positive and red negative lexical contributions, and dim secondary audit notes.
MESSAGE, LEXICON EVIDENCE, TOKEN ADJUSTMENTS and SENTENCE ARITHMETIC are separated
by whitespace. Lexical rows show the base value and recorded final value;
missing final detail is labeled `not retained`, never reconstructed.

A neutral message without retained lexical hits says so directly instead of
listing every neutral token and its coordinates. Truncated evidence is visibly
flagged; absence of retained hits/adjustments is not proof that omitted evidence
does not exist. Numbers may be abbreviated for presentation only.
The unchanged `eliza-chat-message-analysis`, `eliza-chat-analysis-lines` and
VADER audit APIs still expose complete retained events, exclusions, scalar
origins and original arithmetic. No scoring is repeated for either view.

Blank/farewell, rejected, assistant, disabled and unscored entries have no trace
and cannot inherit an earlier observation. IDs increase up to2147483647 and do
not alias old messages after clear/new; exhaustion refuses before scoring.

## Copied API and CLI example

```lisp
(require "nlp/eliza/integrations/sentiment.lisp")
(require "nlp/eliza/app/chat-model.lisp")
(define chat (make-eliza-chat))
(eliza-chat-set-sentiment-detail! chat #t)
(for-each (lambda (c) (eliza-chat-edit! chat 'insert c))
          (string->list "The book was very GOOD!!!"))
(eliza-chat-submit! chat)
(eliza-chat-message-id chat 0)       ; 1
(eliza-chat-message-analysis chat 0) ; fresh version-1 plain scoring data
(for-each (lambda (line) (display line) (newline))
          (eliza-chat-analysis-lines chat 0))
```

Query indices are zero-based in current history; displayed IDs remain stable
while their messages exist. Queries copy strings/lists without scoring,
lexicon lookups, responder calls or presentation ownership.

`eliza-chat-set-sentiment-detail! chat #f` clears retained detail/selection,
keeps scores/statistics and selects ordinary future tracking if sentiment is
enabled. Re-enable is explicit and never retroactively scores old messages.
`eliza-enable-sentiment-trace! session` selects traced scoring without a chat;
`eliza-enable-sentiment!` selects ordinary final-score tracking.

The finite [example](../../nlp/eliza/examples/vader.lisp) makes two messages and queries the
older positive one after a negative turn:

```lisp
(run-file "nlp/eliza/examples/vader.lisp")
```

For the native CLI, put that form in a fresh project-root wrapper and invoke
`node ../wdos/bin/wdos.mjs WRAPPER.lisp`. Its mounted folder must contain both
sibling `nlp/eliza` and `nlp/vader`; invoking the nested ELIZA directory alone
does not expose its sibling dependency.

## Worked arithmetic and exercises

For `very good!!!`, the lexicon gives `good`1.9. The modifier contributes0 to
its own token but adds0.293 to `good`, making2.193. Capitalization contrast is off.
Positive tally adds1, giving3.193; the modifier adds one neutral token.
Three exclamations add0.876, giving adjusted sum3.069 and positive tally4.069.
The denominator is5.069. Compound is
`3.069 / sqrt(3.069*3.069 + 15)`, rounded to four decimal places.
Proportions come from adjusted tallies, not additive token percentages.

For `very GOOD`, capitalization adds0.733 before the booster, giving2.926.
In `GOOD` alone there is no contrast, so its valence stays1.9.
`not good` multiplies1.9 by−0.74, giving−1.406.
`without doubt good` instead records the special exception.

Exercises:

1. Why is `grinning` in `a😀 good` not a literal typed word?
2. Why can a `but` event's destination differ from its loop index?
3. Does zero contribution prove objective neutrality?
4. Why does a final score survive incomplete detail?
5. Can negative wording determine whether the user wants debugging help?

Answers: (1) it maps to original scalar `[1,2)` with kind `emoji`;
(2) upstream searches the first equal value in its **mutating** score list;
(3) unknown wording merely lacks lexicon evidence; (4) observation bounds stop
detail retention, not scoring; (5) no—intent, subjects, quotation, sarcasm and
domain/language limitations are not solved by VADER. The mean is not mood or
confidence; neg/neu/pos are not probabilities of emotions.

## Ownership, bounds and failures

Scores and trace are staged together before conversation effects in one pass.
The chat attaches a copy only when the accepted turn increments analysis count.
No rendering/latest-message reconstruction takes place.

Each trace retains at most128 token identities,256 events,8192 detail string
scalars,8192 copied detail nodes, depth12, and4096 scalars each for original/
expanded prefixes. Final scores, classification, sentence arithmetic, provenance
and omission metadata are fixed schema fields and survive truncation.
[VADER's README](../../nlp/vader/README.md) documents event fields and source mapping.

Chat keeps at most64 messages/32768 message-text scalars as before. Across
retained analyses, event/prefix detail is limited to32768 scalars and32768 nodes,
plus fixed schema per message. Newer detail has priority. Older detail that no
longer fits becomes an explicitly compact analysis with its own scores,
classification and sentence arithmetic—not a fabricated trace. Eviction removes
the message and clears an evicted selection. The session additionally holds at
most one bounded latest staged analysis.

View clear removes history/detail without changing statistics/draft. New/profile
switch resets session/history/detail/draft and retains collection choice.
Disabling sentiment stops future scoring; unchanged old messages may still show
clearly attached historical analyses. Explicitly disabling chat detail clears
them. Logical removal is not secure erasure of already copied strings.

Scoring/validation refusal preserves draft, previous selection/review and session
counters. A post-reply presentation failure is labeled accepted and clears the
submitted draft rather than inviting replay. Rendering exceptions are outside
the responder path; existing debugger continuation/abort and restoring scopes
do not execute a second reply/scoring attempt.

Saved model data is **private conversation data**. Close UI scopes before
`save`; explanations contain only plain data, no ports, screen/input receipts,
callbacks or live UI authority. Compatible image restore requires explicit
`eliza-chat-resume!` and fresh ownership. No autosave/export or personal image
restore is performed by this feature.

## Evidence and accepted completion

The browser subset now has an [isolated automation fixture](PHASE25-BROWSER.md):
`node tests/eliza/host/serve-vader-browser.mjs`, or the unattended
`run-eliza-vader-browser.mjs --browser /absolute/path/to/chromium`.
It uses actual compiled Chat/native canvas with canned memory-only data, copied
model diagnostics and fresh-worker image restoration. DOM automation does not
certify physical Tauri keys or human legibility by itself. The user separately
confirmed legibility and explicitly closed Phase25 on2026-12-19.
The35-check Chromium152 browser scenario and isolated image regression passed
on2026-12-19, including warm and data-only model restore/reattachment. The detailed
report links15 native canvas captures and exact source/runtime hashes. This is
browser DOM evidence, not a physical Tauri or universal acceptance sign-off.
Together with the passing full regression/image checks and user acceptance,
it closes the agreed Phase25 scope.

`node tests/eliza/run-eliza-tests.mjs` covers both actual evaluators, copied queries,
state parity, older-message ownership, eviction/truncation, failure ordering,
CLI, compiled console input/review/resize, debugger continue/abort and fresh-VM
image/explicit reattachment. `node dev/nlp/run-vader-tests.mjs` runs the unchanged
1145 upstream fixtures plus independent arithmetic, reason, duplicate-score,
emoji-offset, rounding and bound checks. The reference VADER fixture uses the
actual evaluator's UTF-8 source hook: the reference Machine's legacy
byte-per-character file reader is not a UTF-8 host certification.

**Extended qualification card (deferred, not a Phase25 blocker).** Earlier Tauri
acceptance does not certify physical Ctrl+D delivery, and no new physical run is
claimed. Retain this card for separately requested engine/platform/hardware work.
In an independently started test session:

- [ ] Record OS, Tauri/WebKit or browser version, wdos build, consumer revision,
  dimensions and scale.
- [ ] Submit positive/negative/mixed/no-hit wording; verify strips and counts.
- [ ] Draft text, review history, select older/newer detail and collapse; confirm
  draft/caret/review, original message and scores.
- [ ] Review arithmetic, resize narrow/large and recover focus; confirm clipping
  and no stale cells or added counts.
- [ ] Check section colors, positive/negative lexical rows and a neutral/no-hit
  message; the concise view is legible and raw offsets no longer dominate it.
- [ ] Continue/abort the debugger with detail open; verify ownership/cleanup.
- [ ] Exit, explicitly save a retained model, restore in a compatible clean test
  VM and reattach; verify old-message evidence without scoring.

Headless fixtures are not physical acceptance. Phase25 is complete by explicit
user acceptance of the automated browser/regression evidence and legibility;
extended physical Tauri/hardware qualification is not marked passed. No personal
application is launched automatically.
