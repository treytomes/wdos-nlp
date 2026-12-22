# Inline profile categories

The readable author source is now **inside**
[`profiles/baseline.lisp`](../../nlp/eliza/profiles/baseline.lisp) and
[`profiles/workshop.lisp`](../../nlp/eliza/profiles/workshop.lisp),not in a separate generated
block. All **55 BASELINE rules and 7 Workshop rules** use native quoted Lisp
`category`/`pattern`/`templates` declarations.

```lisp
(category goal
  (priority 60)
  (pattern (words (* word) "i" "want" (capture goal (+ word))))
  (templates
    ("What is one small step towards " (reflect goal) "?")
    ("What would help you begin " (reflect goal) "?")))
```

## Selected design principles

Borrow AIML's readable category/pattern/template organization,not its XML,
interpreter or imported content. Borrow regex's explicit named captures and
nonempty/optional distinctions,without silently changing word-boundary matching.

- Priority and declaration order remain explicit; equal-priority ties do not move.
- `(* word)` preserves a zero-or-more-word wildcard; `(+ word)` preserves a
  required nonempty capture. Existing full normalized-clause matching stays intact.
- `(group greeting)` references the existing synonym table,without creating a
  new private alternative group or renumbering downstream captures.
- `(capture goal (+ word))` names reported content.
  `(reflect goal)` explicitly applies the existing reflection map.
  `(capture goal)` in a template would explicitly insert raw normalized text.
- `(memory ("Earlier..." (reflect subject)))` names the same capture as the reply.
  FIFO behavior remains the native engine's,not learned state.
- Workshop's original `(choice title options text)` stays an intact template
  under its `options` category,not a new UI/input loop.
- Native `(delegate target)` templates and optional topic labels remain subject
  to existing target/cycle/decomposition validation; these profiles gain no new redirects.

`wording`,`goal`,`need`,`action` and `subject` name phrases,not inferred user
emotion,intent,traits or facts. Character emotion and reported context stay separate.

## Lowering and runtime boundaries

Each profile defines its complete quoted `eliza-*-category-source`,then registers
`(eliza-categories-profile-data source)`. The shared
[`core/categories.lisp`](../../nlp/eliza/core/categories.lisp) lowers and validates once when
the profile loads. The result is the **same native profile data as before**.
The existing matcher,responder,rotation,scoring and Chat adapters are unchanged.

The earlier author translator is now shared core code,not a duplicate compiler.
`authoring/categories.lisp` retains its optional stage-edit wrapper.
`core/data.lisp` contains the unchanged bounded inert-data copying routines
previously in the author model. Plain profile loads do not import the author
model,trace adapter or regex library.

The application manifest explicitly adds these **two core files**,changing the
allowlist from71 to73 files. It does not add optional regex/staged-category modules.
No compiler seed,personal home initialization,device permission or input owner changes.

BASELINE stays version6 and Workshop version2: every rule id,priority,pattern,
required capture,template,memory entry,group,map and metadata field is unchanged
after lowering. The exact Bible verse,preferences,Bot emotion and natural replies
are preserved. ORIGINAL/DOCTOR,PARRY,Pattern Lab and Lisp Teacher remain unchanged.
No conversational expansion was needed to justify this structural improvement.

## Editing and verification

Edit the quoted categories **in the profile file**. There is no generated-block
rewrite or `--write` command anymore.

```sh
node tests/eliza/host/profile-category-checks.mjs
node tests/eliza/run-eliza-tests.mjs
```

The focused runner freezes hashes of the **entire pre-rewrite native profile
settings**,captured before this migration. It checks those exact settings in both
evaluators and compiled CLI,not regenerated expected answers from the new source.
Six other profile scripts retain frozen source-token snapshots.

**49 Lisp assertions per evaluator and CLI** cover all-category lowering,owned
source copies,native synonym/choice refusals,full actual preview traces/replies,
rotation,empty captures,multi-clause inputs,preferences,choices,quit/fallback and
failure isolation. Quiet-load tests separately verify no author/trace/regex imports.
The unified regression also checks the explicitly expanded application allowlist.

Focused log: `/tmp/opencode/eliza-inline-categories-final.log`.
The full regression passes: `/tmp/opencode/eliza-inline-profiles-full.log`.
It includes BASELINE/PARRY,Phase27 topics,teacher recovery and six continuation
cycles,fresh images,exactly-once VADER and the explicitly expanded73-file/
1469256-byte application package. No earlier timing root cause is inferred.
No physical qualification,publication,automatic learning or data collection.

For optional detached author experiments,the existing
[`authoring/profile-categories.lisp`](../../nlp/eliza/authoring/profile-categories.lisp) helpers
now take their selected categories from the inline sources. They no longer maintain
duplicate reply declarations. Preview/install remain explicit separate operations.

## Separate Pattern Lab regex exercise

The earlier finite [`examples/pattern-regex.lisp`](../../nlp/eliza/examples/pattern-regex.lisp)
remains available for cases where character-level matching actually adds value:

```lisp
(run-file "nlp/eliza/examples/pattern-regex.lisp")
```

| Input | Expected reply |
| --- | --- |
| `code ab12` | `Letters: ab; optional digits: 12.` |
| `code ab` | `Letters: ab; optional digits: .` |
| `greedy red green blue` | `Greedy left: red green; right: blue.` |
| `lazy red green blue` | `Lazy left: red; right: green blue.` |

Retained regex traces distinguish an absent optional capture from a matched
empty group; full-clause matching refuses an extra suffix. Its fresh local context
is released on unwind,and no new profile revision is installed.
Actual regex matching remains opt-in,not a replacement for BASELINE/Workshop's
word matcher. Their existing rules do not benefit from character classes or lazy
repetition enough to justify changing their matching behavior.
