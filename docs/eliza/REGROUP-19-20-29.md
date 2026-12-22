# Regroup: what19,20 and29 give this chatbot

## The actual gain

**19 gives us an architectural map and comparison discipline.** ELIZA's
pattern/reassembly approach is not the only way to organize conversation.
PARRY contributes the lesson of explicit state and strategy; Jabberwacky the
lesson of retrieval and data ownership; A.L.I.C.E. useful authoring/context ideas.
The independent corpus asks the same bounded questions without inventing
historical outputs. We selected features—not AIML compatibility or imported bots.

**20 makes state an observable part of our own experiment.** The `strategy/1`
workshop has a goal,pending question,misunderstanding flag and conversation phase.
The same `yes` can be handled differently depending on whether a clarification
is pending. Correction,cancellation and abstention have explicit transitions.
This is a tiny authored task model,not a recreation of PARRY's mental model.

**29 makes strategy preferences explicit and adjustable.** Curiosity favors
clarification; initiative favors an offered next step; directness favors compact
answers/acknowledgment; verbosity favors explanation. Settings select real
strategies under eligibility constraints. Old replies retain the traits and state
that actually selected them. Numeric controls are detached,unscored and reversible.

Together: **a small inspectable state machine with authored response choices**,
where factual availability and explicit instructions outrank personality.
The main ELIZA is still unchanged; this is a separately selected experiment.

## What we did not gain

- No larger factual knowledge base,general natural-language understanding,
  autonomous action or training process.
- No inferred user personality,emotion,diagnosis or therapeutic capability.
- No historical PARRY/Jabberwacky/ALICE fidelity,AIML parser or imported “brain”.
- No automatic change to ORIGINAL/DOCTOR,Phase27 remembered-topic policy or
  Phase28 sentiment-based wording. VADER still describes wording independently.
- No physical UI or human-usefulness certification from synthetic tests.

The small exact-input vocabulary makes this an educational mechanism witness.
It will be brittle outside its declared notes/testing domain. That is a useful
limit to expose,not hide behind a more fluent reply.

## The overlap was worth keeping small

Phase20 and29 share one independent profile,one existing selector seam and one
session-owned state object. We did not add another matcher,inference engine,
global conversational KB or input reader. State answers **what is eligible now**;
traits answer **which eligible strategy is preferred**. This is the important
separation to retain as the experiment grows.

The first control surface uses the existing Chat composer as labeled numeric
fields. A polished slider panel is still optional work,not a reason to build a
second interaction framework before we know whether these four traits are useful.

## What to decide together now

1. **Are all four traits useful?** Directness and verbosity can compete on a known
   answer. If the distinction is not predictable,collapse or reweight them rather
   than adding subtler numbers.
2. **Are the stateful follow-ups useful?** Does `notes` → clarification → `yes`
   feel coherent? Does `cancel` → `next` abstain honestly?
3. **Should this stay a workshop or become a reusable policy?** Keep it separate
   until a broader independently authored corpus demonstrates benefit. Do not
   route it into ORIGINAL by default.
4. **Which feature should come next?** Previous-reply/topic guards from the
   Phase19 native-feature plan could broaden context without importing AIML.
   Retrieval is a different experiment with distinct ownership/safety questions.
   Neither is automatically authorized by this regroup.

The [short walkthrough](PERSONALITY.md#scoped-user-walkthrough) was completed
with the user on2026-12-20. The initiative contrast felt appropriately pushier;
verbosity/concise,task transitions and controls worked as expected. This closes
the initial card,not independent directness or broader policy usefulness review.

The [next-round automated work](PERSONALITY-NEXT-ROUND.md) is now delivered:
the complete trait grid,multi-turn witnesses,bounded two-bot/repetition studies,
cross-policy isolation and synthetic narrow controls. Its findings sharpen the
questions above. The scoped actual-console control card now passes; remaining
policy/directness decisions and broader platform cases still need joint review.
