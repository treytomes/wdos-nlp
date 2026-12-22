# BASELINE profile: the independent development fork

The ELIZA folder was committed at `dfa01b4` before this fork. `original` preserves
the project's shipped, independently authored ELIZA-inspired script—not the
historical1965/1966 DOCTOR. The separately labeled `doctor` adaptation is unchanged.
New script/personality development should target `baseline`,not rewrite ORIGINAL.

`profiles/baseline.lisp` contains its own complete version6 declaration: rules,
groups,contractions,reflections,fallbacks,FIFO policy and greeting/quit behavior.
It does not derive settings from ORIGINAL on load or share its installed script.
Version1 initially matched ORIGINAL's legacy rotation. Version2 deliberately
adds its own voice,coverage and personality while keeping the exact favorite
Bible verse. Version3 added verse-choice introspection; version4 added
[fictional emotion drift](EMOTION.md); version5 adds shared
[workflow,modes,context and display](CHARACTER-COHERENCE.md); version6 adds bounded
topic follow-through and a one-attempt generic clarification policy. Intentional future changes should increment BASELINE's
version and update its own fixtures,not change ORIGINAL's preservation expectations.

## Select explicitly

Standard startup loads BASELINE alongside the other selectable profiles:

```text
/profile baseline
```

BASELINE is now `eliza-app-profile`'s application default. Standard startup enables
VADER/panel/summary,trace/per-message analysis,authored response selection,
BASELINE personality and structured topic recall. Markdown,standard radio,
EDIT menus and sequential authoring retain their existing defaults. Workshop/
wdos-lisp wording context is enabled when the selected profile/Chat host supports it.
The pure core's no-argument constructor remains ORIGINAL for compatibility;
application startup passes BASELINE explicitly. No personal configuration is edited.

For pure library use:

```lisp
(require "nlp/eliza/profiles/baseline.lisp")
(require "nlp/eliza/core/eliza.lisp")
(define baseline-session (make-eliza 'baseline))
(eliza-reply baseline-session "Hello")
```

Registration is quiet and require is cached. Normal profile replacement rules
apply: version must increase; only that profile's sessions become stale; an
explicit reset rebinds the current version. Sessions own independent counters
and memory. Chat/trace uses the existing machinery and records `baseline`.

## Curious,candid,gently proactive and playful

BASELINE's character composes inside the existing eight-slot staged response
state. It does not compete with response selection or install another matcher,
scorer,input reader or inference engine. The separate `strategy/1` experiment
and its APIs remain unchanged; this is broader rule-backed candidate selection,
not lifting that toy's profile restriction.

Defaults are curiosity65,directness60,initiative45,verbosity35. Exact integer
settings use the same authored bands0..33/34..66/67..100. Six conversational rule IDs
and two verse-introspection IDs
offer four script-validated candidates; eligible strategy,traits,stable ties and
bounded four-index recent-use avoidance select one actual template. Explicit
intent/preference precedes style; factual/identity/fixed-verse rules remain intact.
Weak wording banks are still available where personality does not select a
candidate. VADER supplies wording evidence,not user emotion or personality.

An explicit goal,pending-question flag and misunderstanding flag are separate
from stable traits. Correction holds off suggestions until explicit clarification
or a genuinely new goal; repeating the same goal does not clear it.
Repetition selects unused eligible alternatives before cycling; this is
bounded variety,not a guarantee that conversations never repeat.

Concern,irritation and guardedness now drift independently of those traits.
BASELINE starts10/5/10 and returns toward that resting vector over accepted
turns. Already-staged VADER evidence can affect concern; bounded authored
challenge/repair/reassurance cues affect the character separately. Tension
biases eligible replies and suppresses humor/proactivity without overriding
explicit preferences,factual rules or the exact verse. `How do you feel?`
reports the fictional response mode,not subjective feelings or user diagnosis.
Copied APIs,coefficient and evidence contracts are in [EMOTION.md](EMOTION.md).
`next`,`that worked`,`that did not help`,`I mean ...` and `new topic` manage
actual pending suggestions and bounded repair. `/emotion status/why/reset` inspects
or resets fictional drift without scoring. Chat shows Bot emotion below VADER;
latched modes use different entry and exit thresholds instead of flickering.

Humor is independently authored and self-directed,limited to computer/joke
rules. Negative wording or declared wording limitations suppress it; it is
never appended to personal/feeling/topic-recall replies. This is a syntactic/
wording guard,not a guarantee of perfect context comprehension.

Try:

```text
who are you?
I want to organize notes
I want to organize notes
no suggestions
be concise
I do not understand
tell me a joke
no humor
```

`suggestions on`,`usual length`,`humor on` reverse those explicit preferences.
`cancel` clears the pending task. Four-trait controls use detached
`/traits begin`, `/traits curiosity 100`, `/traits apply` or `/traits cancel`;
`defaults`,`on`,`off`,`status`,`reset-state` are also available. They compose
with existing Chat/topic controls and do not score or submit a turn. No slider
panel is added. With personality off,the authored rule rotation remains.

### Bounded conversational follow-through

`no pressure` and `take your time` now have exact reassurance rules ahead of the
broad `no` keyword. VADER may still classify their wording negatively; that does
not justify the reply “You sound doubtful.”

With character selection enabled,`Let's talk about burgers` or `Let us discuss
books` starts an explicit reported topic. The bot asks which part interests you.
`The bread. I love bread.` answers that question and narrows the topic to bread,
instead of asking whether to change topics. A short answer to the new follow-up
is acknowledged and closes the question. This is bounded textual follow-through,
not knowledge of burgers or general semantic understanding.

An unmatched message gets at most one request for a concrete example in the
current unresolved run. Another unmatched turn receives an honest limitation;
further fallback turns do not keep asking generic questions. A supported new
context or explicit topic resets that budget. Rule-specific clarification and
structured-topic recall are not silently replaced.

The copied `conversation` entry in `eliza-baseline-personality-settings` retains
topic/part,pending question,clarification count and actual latest decision.
Fields are bounded to128 scalars; quotations/declared limitations do not create
topic answers. Facts and explicit preferences remain protected. Reset,Chat
Clear,`/traits reset-state` and personality-off clear the new conversation state.
Personality3/BASELINE6 requires fresh compatible state,not migration of old images.

Response and topic adapters now explicitly support ORIGINAL and BASELINE.
Unsupported profiles still refuse library attachment. Standard startup applies
only compatible defaults; unsupported integrations are skipped on other profiles.
An explicit switch to PARRY attaches its fictional state in the composed Chat
scope. Switching away disables unsupported topics; returning does not silently
re-enable cleared topics—use `/topics on`.

Keep stable persona preferences separate from evolving dialogue state,reported
facts and VADER wording scores. Fact availability and explicit user requests
must outrank style. PARRY's distinctive clinical simulation is a historical
study,not the persona we automatically assign to BASELINE. Select the desired
character and test recognizable behavior before adding more dimensions.

## Authored introspection

Ask `How did you choose your favorite Bible verse?` or
`Why is that your favorite Bible verse?`. These bounded patterns precede the
fixed verse rule and explain the authored connection between a command-based
dialog model and the greatest command: loving YHWH wholeheartedly.

Each candidate keeps that rationale. Curiosity can add an invitation to explore
the connection,directness selects a brief explanation,initiative can offer an
optional discussion,and verbosity can explain the authored preference more
fully. `be concise` and `/preference concise` take precedence; `no suggestions`
excludes the optional offer. A factual-answer request retains this known authored
rationale rather than pretending it is an unknown factual question.

This is an explanation of authored character,not a claim of religious experience,
conscious reflection or a reconstructed chain of thought. Asking what the favorite
Bible verse is still returns the original exact verse,without stylistic rewriting.
The patterns require an explicit favorite/verse question; general pronoun-only
follow-ups do not gain new contextual interpretation.

## Validation

`tests/baseline.lisp` covers shared normalization/memory contracts,independent
scripts,memory/rotation,trace identity,version replacement and Chat selection.
`tests/baseline-personality.lisp` covers actual strategy decisions,traits,
preferences,humor/repair/refusal,combined topics/Chat and single-pass scoring.
Run through a project-root wrapper when sibling VADER/Expert files are needed:

```sh
node tests/eliza/run-eliza-baseline-tests.mjs
```

Both-evaluator checks and isolated compiled CLI evidence are recorded in
[STATUS.md](STATUS.md). They do not certify physical console input or broad
personality usefulness.
