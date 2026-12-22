# Ordered decompositions, delegation and recall experiments

These are explicit data-driven extensions, not simulated understanding.
Six-field rules remain valid; existing ORIGINAL behavior is retained except
for the small documented reflection preposition extension.

## Rules and topics

```lisp
#(specific 10 (* "i" "feel" "very" *) (2)
  (("What makes you very " 2 "?")) #f feeling)
#(general 10 (* "i" "feel" *) (2)
  (("Why do you feel " 2 "?")) #f feeling)
```

An optional **seventh symbol field** is the topic id. Without it, the rule id
is its topic id. Rule ids must remain unique; decompositions of one topic must
have equal priority. They need not be adjacent, but grouping them improves
readability. The first accepted decomposition suppresses later ones in that
topic, including their memory templates.

Order of decisions:

1. Normalize the entire bounded input.
2. Visit declarations in source order. For each topic, try decompositions in
   that order; each tries clauses in input order.
3. Required-empty rejection permits later clauses/decompositions; it does not
   search another wildcard allocation in that same clause.
4. Rank accepted topics by priority; equal priority retains the earlier
   accepted declaration. A later high-ranked topic may still win.
5. Independently collect memory from each topic's accepted decomposition.
6. Use the selected response, otherwise permitted recall, otherwise fallback.

Counters belong to **decomposition ids**, never topic ids. Two decompositions
do not share a response index. This preserves old per-rule rotation and makes
“specific response, general response, specific again” predictable.

## Bounded interior matching

`*` can appear anywhere, including adjacent wildcards. Matching is whole-clause,
shortest-prefix-first from left to right; a final wildcard takes the remainder.
Literals consume but do not capture; `(@ group)` captures one matching word.

The matcher memoizes suffix `(pattern-offset, word-offset)` answers. Maximums
are **32 atoms, 128 words, 33×129 suffix states**. A wildcard state considers at
most 129 lengths. Answers are independent of previously accumulated captures,
so memoization is sound and avoids exponential search. Cached `#f` is failure;
`'()` is a successful zero-capture answer. There is no regex or `read`/`eval`.

## Delegation is not next-keyword retry

```lisp
#(how 10 (* "how" *) () ((delegate question)) #f)
#(question 0 (*) () (("What interests you about " 1 "?")) #f)
```

`(delegate rule-id)` is one response-list alternative, not a callback, macro or
string to execute. It rotates like a normal response. On selection:

- Retain the original candidate's priority and compact trace decision.
- Rematch **all original normalized clauses** against the named target rule,
  with new captures and required checks. Never pass source captures by number.
- Use that target's own rotation. Links may chain; each visited id advances
  only once on successful rendering.
- Targets do not collect memory a second time. They may already have
  participated in the ordinary scan; links themselves cause no collection.
- A target miss consumes the source alternative and uses generic fallback.
  It does not consume memory, try another source alternative or retry the
  next candidate topic. Target rotation is unchanged on a miss.
- Rotation updates are staged until rendering succeeds.

Validation checks all possible alternatives, rejects missing targets and cycles
and rejects chains longer than **16 visited rules**. Memoized graph depths avoid
exponential validation through shared subgraphs. A runtime 16-visit guard
remains even for unsupported private corruption. Fallback and memory templates
cannot delegate.

No NEWKEY feature was added: the recovered script does not require it, and
the explicit target-miss example demonstrates why delegation and keyword retry
should not be conflated.

Trace events `delegation` contain source, target, one-based hop and match/miss.
The compact rule decision retains the originating rule when a link succeeds;
a target miss replaces it with `fallback` and clears compact rule/priority.
Chronological events show the originating selection and actual target/template.
Rendering/copying trace never reruns it.

## Memory timing belongs to the profile

`memory-policy` remains `fifo` or `none`. Optional **`recall-policy`** is:

- `immediate` (default): unmatched eligible input consumes the oldest topic.
- `periodic-4`: unmatched input consumes it only on eligible turns 4, 8, 12…

Clock state starts at zero and is `(completed eligible turns modulo 4)`. It
advances only after a **successful nonblank, nonquit reply**, whether matched,
fallback or memory. Blank/punctuation-only, complete quit, EOF, rejected input,
stale-session refusal and scoring errors do not advance it. Reset/profile
switch clears it. NONE never collects/recalls, regardless of timing.
The clock is a bounded conversation field, not wall-clock time.

The historical LIMIT cycles 1..4 and gates recall at 4 when no keyword was
selected. Our rule-success eligibility and turn definition differ: this is
an experiment, not an exact emulator. No branch checks whether the id is
`doctor`; any profile may choose this policy.

| Input | Immediate FIFO | Periodic-4 FIFO |
| --- | --- | --- |
| 1. `my cat` | matched reply, queues topic | same |
| 2. `table` | recalls cat | first fallback, retains cat |
| blank / quit / rejected oversized line | no clock advance | no clock advance |
| 3. `chair` | first fallback | second fallback, retains cat |
| 4. `lamp` | second fallback | recalls cat, fallback index unchanged |

The copied settings include recall policy. Optional VADER analyzes each eligible
input once before any conversation mutation; changing the policy cannot rerun
scoring. Trace `recall-policy` records the policy and completed-turn clock.

## Small language experiments, not an NLP parser

The preposition heuristic now covers `of`, `near`, `against` and `between`:
`because of you today` reflects to `because of me today`. Existing subject
`you are kind` still reflects to `I am kind`. The heuristic uses original
neighbors within **each capture**, never neighbors outside it. Standalone
`you` is treated as an object; coordination and agreement remain ambiguous.

Comma and `but` were evaluated with explicit regression cases but left
unchanged: `I feel sad, but I am learning` remains one clause; replacing the
comma with a period produces two. No historical tokenizer switch is hidden
inside the DOCTOR profile.

ORIGINAL's response coverage was reviewed without adding speculative factual/
medical assertions or churn to its teaching baseline. Richer examples and the
historical response vocabulary live in selected profiles, not new default rules.

## Exercises and release checks

1. Reverse the two `feeling` declarations. Explain why priority cannot make the
   now-unreachable specific decomposition win within that topic.
2. Give two decompositions different ranks; predict the exact validation error
   and prove the registry/session are unchanged.
3. Link a suffix-capturing rule to a whole-clause target. Compare captures in the
   trace and explain why the source's capture 2 is not the target's capture 2.
4. Create a missing target, a two-node cycle and chains of 16/17 rules. Check
   the specific error reason, not just that some error occurred.
5. Derive two profiles from copied ORIGINAL settings, setting only one to
   `periodic-4`. Run the finite table above with separate sessions.
6. Enable VADER and trace. Review a reply twice and confirm analyzed-turn count
   and both source/target rotation counters did not advance.
7. Select DOCTOR, compare a scan-based reference case, then list three deliberate
   differences from [DOCTOR.md](DOCTOR.md). Do not call the result a therapist.

Run `node tests/eliza/run-eliza-tests.mjs` from the project root for both actual VMs,
compiled CLI and headless console fixtures. For a focused compiled suite:
`node tests/eliza/run-eliza-tests.mjs` (includes the extensions suite).
The finite comparison runs with
`node ../wdos/bin/wdos.mjs nlp/eliza/example.lisp policies`.
Fresh-VM image identity/data and actual-console explicit reattachment now have
dedicated headless checks. These gates do not certify physical IME/paste or native
resize/review/interrupt/reattachment cleanup; see [ACCEPTANCE.md](ACCEPTANCE.md).
