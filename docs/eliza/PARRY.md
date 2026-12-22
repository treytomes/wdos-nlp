# PARRY-inspired profile: source review and original experiment

`parry/3` is **not historical PARRY**,a port of its MLISP sources,a clinical
model or a claim about the user. It is an independently authored,finite cautious
character demonstrating how fictional state can alter a conversational strategy.
Standard startup loads it for explicit `/profile parry` selection. BASELINE,
not this profile,is the default.

## Source review — 2026-12-20

The [pinned reanimation report](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/blog/parry-parries-again.html)
links a [preserved source folder](https://drive.google.com/drive/folders/12A9lXzcrdUsxT0oO1iUEuJ855Fd8tAZT).
Both archive containers were inspected locally,not executed or extracted into
the application:

| Container | SHA256 | Observation |
| --- | --- | --- |
| `parry.zip` | `dfdad097bb400b474ad7a3d1058f7f52c4c412e3462da24a7806443c14dc1544` |59 named members; local Python cannot decode its legacy compression method |
| `parry.tar` | `b0e8bc8ad6eb10354c9c9df39808a386e307c9b2347379341edffe6609c051ba` |Matching member names; selected text read directly without filesystem extraction |

The README is signed Martin Frost,Stanford,5September1991. It describes
probably most of the source,explicitly warns that pieces may be missing,and
requires MLISP on WAITS/PDP-10 with assembly and possibly other translators.
This does not identify one reproducible historical executable version.

Reviewed `all.doc`,`bel`,`pmem`,`pmem2`,`pmem3`,`pmem4`,`pdatb`,`rdata` excerpts
show separate concept/property data,input situations,mentioned-topic machinery,
fear/anger/mistrust state and threshold-based response modes. `pmem2` includes
state updates and floors; `pmem4` includes response-mode selection and tracing.
`rdata`'s eleven weighted flare concepts differ from the eight-concept
description summarized from the1971 paper; version correspondence remains
unresolved. Encoding/control characters and incomplete dependencies prevent
treating these excerpts as a verified executable specification.

No reusable license was found in the reviewed notices. Public access is not
permission to redistribute or port the code,data or reply templates. Archives
remain under `/tmp/opencode`,outside the repository and app bundle. **No historical
code,equations,coefficients,replies,patient stories or transcripts were copied
into the profile.** The [earlier research ledger](TRADITIONS.md) retains the
separate1971 paper,1972 exchange and1974 reanimation boundaries.

## Our deliberately different experiment

`profiles/parry.lisp` supplies newly authored identity,trust,challenge,
reassurance,interest and general-question rules. `integrations/parry.lisp`
uses the existing staged selector with private session-owned state:

- Version1 used three small0..3 counters. Version2 introduced shared fictional
  concern/irritation/guardedness integers0..100,starting15/10/35 and returning
  toward rest by1 per accepted turn. Legacy fear/anger/mistrust queries are
  coarse derived bands,not the primary model or measured emotions.
- Explicit trust/challenge/fear phrases can raise the corresponding state;
  `no pressure` or `take your time` lowers it without erasing a tense history.
- Already-staged VADER wording can affect concern,not anger or trust.
  Guardedness no longer rises merely because a general rule repeats.
  [EMOTION.md](EMOTION.md) freezes our original coefficients and evidence guards.
- Version3 adds shared goal/follow-through/repair,answered-versus-declined
  questions,mode hysteresis,reported context,read-only `/emotion` controls and
  the Bot emotion display. Guarded need not mean evasive; concerned/direct/
  recovering modes have independently authored alternatives. Exact limits and
  both-evaluator/compiled-host evidence are in [CHARACTER-COHERENCE.md](CHARACTER-COHERENCE.md).
- A higher fictional state selects the rule's guarded alternate. Identity
  stays honest; no real conspiracies,clinical assertions or user diagnosis.
- Blank/quit bypass state,failed input does not publish changes,and reset
  clears only this session. Unsupported/quoted/mixed wording suppresses evidence.
- Ctrl+E records actual emotion/rule/state/strategy/template evidence. The profile has
  no structured-topic/BASELINE trait adapter or independent input loop.

Example:

```text
/profile parry
who are you?
do you trust me?
you are lying
no pressure
how do you feel?
what do you like?
```

Pure library users explicitly load `integrations/parry.lisp`,make a `parry`
session and call `eliza-enable-parry!`. `eliza-parry-settings` returns copied
fictional state/evidence. No historical emulator or live chatbot is involved.

`tests/parry.lisp` checks bounded transitions,session isolation,tracing,
failure/blank/quit/reset and switching back to ORIGINAL. Historical fidelity,
clinical validity and broad usefulness are not claimed.
