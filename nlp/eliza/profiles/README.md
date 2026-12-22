# Conversation profiles

Phase31 [inline categories](../../../docs/eliza/PROFILE-CATEGORIES.md) put all55 BASELINE and
all7 Workshop rules directly in these profile scripts as readable quoted
category/pattern/template declarations,with named captures and no policy changes.
The shared core lowers them once to the original native data. A separate finite
Pattern Lab regex exercise adds character classes,optional groups and greedy/lazy
capture splits without changing the registered teacher profiles.

A profile is **declarative conversation policy for the same ELIZA engine**:
rules, word groups, normalization/reflection maps, responses and memory behavior.
It is not another interpreter, a trained model or a genuine personality.

[`patterns.lisp`](patterns.lisp) is the independently written **Pattern Lab**:
four learner-chosen units on captures, selection, reflection and rotation.
The standard initializer makes `/profile patterns` available without changing
the default. [The finite lesson plan and keys](../../../docs/eliza/LESSONS.md) distinguish
facts/demonstrations/practice/hints from grading, and document explicit named
return, no hidden lesson state and the local-only historical study boundary.

For copied human editing, isolated real previews and explicit install/reset,
see [Human profile authoring](../../../docs/eliza/AUTHORING.md). The pure
`eliza-validate-profile` entry produces a detached copied descriptor without
registration; only `eliza-register-profile!` changes the registry. Detached
descriptors cannot be selected by public `make-eliza`.

This folder contains the built-in base profile and optional profiles.
Start with **[`original.lisp`](original.lisp)** as the complete base-policy
example: it isolates ORIGINAL's metadata, English rules, synonym groups,
contractions, reflections and fallback templates in one data-only file.
ORIGINAL is loaded automatically by the core and remains the default.
Its `favorite-bible-verse` rule answers requests containing **“favorite Bible
verse”** with the user-authored Deuteronomy 6:4-5 quotation. This is a fixed
conversation preference, not inferred belief; it does not change other profiles.

[`doctor-memory.lisp`](doctor-memory.lisp) is a **separate finite research policy**,
not an automatically registered Chat profile. It is explicitly selected with
`make-eliza-memory-study` and uses an ordinary base profile without modifying it.
See [the Phase14 experiment](../../../docs/eliza/HISTORICAL-MEMORY.md) for the LIMIT/hash
contract, supported data, raw-replay comparison and deliberate bounds.

## Where the original lives

| File | Responsibility |
| --- | --- |
| **[`original.lisp`](original.lisp)** | Complete base policy: metadata, rules, groups, contractions, reflections and fallbacks |
| [`../core/rules.lisp`](../core/rules.lisp) | Compatibility loader for the former policy path |
| [`../core/profile.lisp`](../core/profile.lisp) | Registry and lazy ORIGINAL descriptor assembly using the isolated policy and installed script revision |
| [`../core/validation.lisp`](../core/validation.lisp) | Validation, copying and installation of script tables |
| [`../core/eliza.lisp`](../core/eliza.lisp) | Sessions, reply selection, response rotation and topic memory |
| [`../core/matcher.lisp`](../core/matcher.lisp) | Normalization, decomposition, reflection and reassembly |

“Original” means **this project's independently written script**, not
Weizenbaum's historical DOCTOR source. See
[history and provenance](../../../docs/eliza/HISTORY.md) for that distinction.

The source tables are staging data. Loading an edited `profiles/original.lisp` does
not silently change active conversations. `eliza-install-script!` validates
and copies them into the ORIGINAL slot; existing ORIGINAL sessions then need
an explicit reset or replacement. Registered custom profiles are unaffected.
The old `core/rules.lisp` direct-load path forwards to this file for compatibility.

Unlike `workshop.lisp`, the base file does not call `eliza-register-profile!`:
`original` is a reserved built-in id, and its version follows explicit script
installation. To author a new registered profile, use this file to understand
the base tables and use Workshop's complete registration declaration as the
entry-point example. Requiring either file never starts a conversation.

## What `workshop.lisp` does

[`workshop.lisp`](workshop.lisp) requires the profile registry and calls
`eliza-register-profile!` with a complete version-1 profile declaration.
Loading/requiring it registers data quietly; it does not read input, start the
app, load VADER, write files or select a global default session.

**Workshop replaces the original policy for sessions selecting it. It does
not inherit, append to or mutate ORIGINAL's rules.**

Its declaration supplies:

- Three rules: greetings, `I want …` goals and `I cannot …` obstacles.
- Its own greeting group, fallback responses and small contraction/reflection maps.
- `none` memory policy, instead of ORIGINAL's FIFO topic collection/recall.
- Its own startup greeting, blank response and farewell.
- Complete quit commands, including `done`.
- Description/provenance and supported engine requirements.

Thus a Workshop session does not use ORIGINAL's FAMILY, COMPUTER or MY rules
unless those rules are explicitly added to its declaration. The engine itself
is unchanged, and separate sessions have independent counters/topics/statistics.
VADER remains an optional session integration, not a profile dependency.

```lisp
(require "nlp/eliza/core/eliza.lisp")
(require "nlp/eliza/profiles/workshop.lisp")
(define original-session (make-eliza))
(define workshop-session (make-eliza 'workshop))

(eliza-reply original-session "Hello")
; => "Hello. What would you like to discuss?"
(eliza-reply workshop-session "Hello")
; => "Choose a project you would like to move forward."
```

For the app, set `eliza-app-profile` to `'workshop` in `../init.lisp`.
During chat, `/profile` lists registered names and `/profile workshop`
explicitly switches-and-resets. It clears old conversation/UI state while
retaining VADER/tracing choices. `/new` keeps the selected profile.

## Reading a rule

Rules use six-field vectors:

```lisp
#(goal 60 (* "i" "want" *) (2)
  (("What is one small step towards " 2 "?")
   ("What would help you begin " 2 "?"))
  #f)
```

The fields are id, priority, decomposition, required captures, response
templates and optional memory template. Higher priority wins; declaration
order breaks ties. `*` captures words, strings match literals, and `(@ group)`
captures one group word. Literals do not create captures.

Here capture **2** is the suffix after `i want`; `(2)` requires it to be
nonempty. Template integer `2` inserts its reflected words. The two responses
rotate independently in each session. The final `#f` means no topic template.
See the [learning guide](../../../docs/eliza/GUIDE.md) for complete matching examples.

## Extending rather than replacing ORIGINAL

There is **no implicit inheritance or automatic rule merge**. To extend the
current installed ORIGINAL policy, obtain its copied settings, give the derived
profile a new id/version/provenance, and explicitly add or replace data.
The reserved id `original` cannot be registered as a custom profile.

For example, in a fresh VM or with an unused `study` id:

```lisp
(require "nlp/eliza/core/eliza.lisp")
(define copied (eliza-profile-settings (eliza-profile 'original)))
(define study-data
  (map (lambda (entry)
         (case (car entry)
           ((id) (cons 'id 'study))
           ((version) (cons 'version 1))
           ((description) (cons 'description "Original script plus a study rule"))
           ((provenance) (cons 'provenance "Derived from this project's ORIGINAL; adds an original study rule."))
           (else entry)))
       copied))

(define study-rule
  '#(study 110 (* "study" *) (2)
     (("What would help you practice " 2 "?"))
     #f))
(set-cdr! (assq 'rules study-data)
  (list->vector
    (append (list study-rule)
            (vector->list (cdr (assq 'rules study-data))))))

(eliza-register-profile! study-data)
(define study-session (make-eliza 'study))
(eliza-reply study-session "I study languages")
; => "What would help you practice languages?"
```

`eliza-profile-settings` copies the **installed snapshot**, not uninstalled
source edits. Modifying these copies cannot alter ORIGINAL. The derived profile
keeps all copied tables/policies unless you explicitly replace them; Workshop
instead provides its own complete tables from scratch.

## Registration and versions

A declaration requires `api` (exact 1), symbol `id`, positive exact `version`,
`description`, `provenance`, the five script tables, `memory-policy`, `greeting`,
`farewell`, `quit-commands` and `requires`; `blank-response` and `recall-policy`
are optional.

Validation rejects unsupported/malformed data before registration. Supported
memory policies are `fifo` and `none`; engine requirements are `literal`,
`wildcard`, `synonym`, `rotation`, `fifo`, `contractions`, `reflection`,
`decomposition`, `delegation` and `periodic-recall`.
Recall timing is `immediate` (default) or `periodic-4`; see
[the operational model](../../../docs/eliza/POLICY.md).
NEWKEY, PRE, historical hash-memory, macros and arbitrary callbacks are not
implemented merely by naming them.

Replacing an existing id requires a **strictly increasing version**. Old sessions
of that profile become stale; explicitly `(eliza-reset! session)` to refresh it,
or create a new session. To switch ids, use `(eliza-reset! session 'workshop)`.
No state is silently migrated. Other profiles' sessions remain valid.
`require` is cached; a direct reload/re-registration of the same version is
refused rather than silently replacing the profile.

For full bounds and APIs, see the [reference](../../../docs/eliza/REFERENCE.md) and
[architecture](../../../docs/eliza/ARCHITECTURE.md). The finite regressions are
[`../tests/profiles.lisp`](../../../tests/eliza/profiles.lisp).

## Optional historical study

[`doctor.lisp`](doctor.lisp) adapts the recovered 1965 CC0 scan through this same
profile interface, with independent response data and `periodic-4` recall.
It never replaces ORIGINAL. Read [DOCTOR.md](../../../docs/eliza/DOCTOR.md) for source
revision, permission evidence, scan records, corrections and omissions.
It is a rule-based study toy—not a therapist or exact MAD-SLIP reconstruction.
## wdos Lisp Teacher

[Radio choice alternatives](../../../docs/eliza/CHOICES.md) are available to every profile.
The teachers' initial menus use them; Workshop adds an opt-in `options` selector.
ORIGINAL and DOCTOR deliberately retain their existing open-conversation rules.

Both teachers' version2 content adds [small activities and route plans](../../../docs/eliza/TEACHER-ACTIVITIES.md).
The plans show explicit choices, not hidden progress or grading. Their independent
sessions and explicit version/reset behavior remain unchanged.

`wdos-lisp.lisp` quietly registers the independent beginner profile `wdos-lisp`.
Nine learner-chosen units teach Scheme-like wdos Lisp and safe REPL/debugger
round trips. No grading or execution of chat input. ORIGINAL stays default.
Use `/profile wdos-lisp`, or the explicit retained-model helper in
[WDOS-LISP.md](../../../docs/eliza/WDOS-LISP.md) to exit/reopen the same conversation.
