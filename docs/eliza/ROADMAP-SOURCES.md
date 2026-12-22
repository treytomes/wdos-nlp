# Roadmap source-review ledger

Research leads moved from the roadmap on2026-12-20. These record what was read
and why; they are not runtime dependencies,executable observations,redistribution
permission or new tasks. Current behavior and completion are in
[STATUS.md](STATUS.md); version-specific findings are in
[HISTORY.md](HISTORY.md),[TRADITIONS.md](TRADITIONS.md) and their focused guides.

## Research references

ELIZAGEN was rechecked at commit
`077a08117e24780bfba087f1986892800198effd`. Linked references were read as
research,not executed or imported. Further execution/import needs its own pinned scope.

- **R1:** [ELIZA's teachability](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/blog/the-mystery-of-elizas-teachability.html).
- **R2:** [Recovered source transcription](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/1965_Weizenbaum_MAD-SLIP/MAD-SLIP_transcription.txt);
  [Hay's comparison with the paper](https://github.com/anthay/ELIZA/blob/8c8a4e96cf7d6159fef66d4ab37ded6a1755d778/doc/Eliza_part_2.md).
  Validate uncertain readings against the scan,not later annotations alone.
- **R3:** [Educational resources](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/resources.html);
  [Hayward's1967 thesis and its reuse notice](https://hdl.handle.net/1721.1/142746).
  The verified local80-page PDF remains ignored and unbundled; see
  [provenance](HAYWARD-1967.md) and [reading notes](HAYWARD-READING.md).
- **R4:** [Elizabeth learning resources](https://www.philocomp.net/ai/elizlearn.htm).
- **R5:** [CTSS script100/200 distinction](https://github.com/rupertl/eliza-ctss/blob/3af426b7da48224a55af682d0de1562c1af666ea/SCRIPTS.md);
  [known issues](https://github.com/rupertl/eliza-ctss/blob/3af426b7da48224a55af682d0de1562c1af666ea/KNOWN-ISSUES.md).
- **R6:** [Reconstruction card](https://github.com/rupertl/eliza-ctss/blob/3af426b7da48224a55af682d0de1562c1af666ea/RECONSTRUCTION-CARD.md).
- **R7:** [Genealogy paper source](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/genealogy/paper/ELIZAGen/elizagen.tex);
  [LLM-assisted pipeline description](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/genealogy/readme.txt).
  The non-chatbot control clustered among ELIZAs; structural similarity alone
  does not establish conversational identity,descent or authorship.
- **R8:** [Historical HASH analysis](https://github.com/anthay/ELIZA/blob/8c8a4e96cf7d6159fef66d4ab37ded6a1755d778/doc/Eliza_part_3.md).
- **R9:** [Nolan's documented memory behavior](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/Other_Elizas/1997_Nolan_Chatbot-Eliza-1.08/lib/Chatbot/Eliza.pm);
  [finite two-bot example](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/Other_Elizas/1997_Nolan_Chatbot-Eliza-1.08/examples/twobots).
- **R10:** [PRE/Turing-machine study](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/blog/eliza-is-turing-complete.html).
  This concerns the1966 specification,not the recovered1965 engine or our bounded
  acyclic delegation implementation.
- **R11:** [Shrager/North BASIC repetition check](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/Other_Elizas/20120310ShragerNorthEliza.c64basic).
- **R12:** [PARRY reanimation and pairing caveat](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/blog/parry-parries-again.html).
- **R13:** [French ELIZA33 description](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/ELIZA33/French/README.md).
- **R14:** [RFC439: PARRY Encounters the DOCTOR](https://www.rfc-editor.org/rfc/rfc439),
  published January1973,recording18September1972. Assess transcript reuse
  separately. The later reanimation used a different ELIZA pairing.
- **R15:** [Archived AIML/A.L.I.C.E. technology report](https://xml.coverpages.org/aiml-ALICE.html),
  recording Wallace's2000 communiqué and2001 DTD work. This is an early source
  lead,not a complete/current AIML specification. Borrow native authoring/context
  ideas,not an AIML parser/interpreter or knowledge-base import.
- **R16:** Local `~/projects/lisp-expert`,reviewed at commit
  `9af692cc77d756cd12ad51c3f05708090f0cb6ed` on2026-12-16:
  `expert/README.md`,`expert/inference-core.lisp`,`expert/backward-chaining.lisp`,
  `expert/forward-chaining.lisp`,`expert/explanation.lisp`,`expert/TODO.md`.
  That review was read-only: no suites/examples executed or source imported;
  existing changes were preserved. Its separate NLP pipeline was not required.
  R19 superseded its portability assumptions,not this historical review record.
- **R17:** Local [VADER scorer](../../nlp/vader/vader.lisp),
  [ELIZA sentiment adapter](../../nlp/eliza/integrations/sentiment.lisp) and
  [VADER provenance/validation](../../nlp/vader/README.md).
  Phase25 supplies scoring evidence,Phase24 changes contextual notices,and
  Phase28 selects ORIGINAL wording. Their subsequent completion and scoped
  acceptance supersede the old roadmap's pending-review wording.
- **R18:** Local wdos `lib/console-ui/` and manual chapter12's “Console UI
  applications,”reviewed2026-12-16 against `app/chat.lisp`. The focused toolkit
  pacing run passed10 checks including both-VM libraries. That was toolkit
  evidence,not an accepted ELIZA migration. Custom rendering and transient/model
  separation remain application duties; current [Phase26 evidence](PHASE26.md)
  records later implementation and remaining qualification.
- **R19:** Current local [Expert package](../../nlp/expert/README.md),reviewed2026-12-19:
  [domain readers/schema](../../nlp/expert/domain/init.lisp),
  [knowledge base](../../nlp/expert/knowledge-base.lisp),
  [core claims](../../nlp/expert/core-claims.lisp),
  [query projection](../../nlp/expert/claim-projection.lisp),
  [inference core](../../nlp/expert/inference-core.lisp),
  [backward queries](../../nlp/expert/backward-chaining.lisp),
  [explanations](../../nlp/expert/explanation.lisp),
  [singleton session](../../nlp/expert/session/session.lisp),
  [retained mutations](../../nlp/expert/session/network.lisp).
  The review itself ran no tests or implementation changes. Singleton ownership
  was not multi-context proof; the later [Phase23 context implementation](EXPERT.md)
  and its tests establish the separate delivered contract.

**Jabberwacky lead:** the [project website](https://www.jabberwacky.com/) timed out
during the original planning review. Accessible primary/archived descriptions
are still needed for version-specific algorithms or permissions.

## Unreviewed research leads

**CMU NELL — added2026-12-21:** the user requested research into Carnegie Mellon's
Never-Ending Language Learning project. Locate official project material and
primary papers before making version-specific architectural claims. No NELL
sources were reviewed or executed when this lead was added; no code,ontology,
extracted knowledge or dataset import is authorized.
[Phase32](../../nlp/eliza/TODO.md#phase-32--carnegie-mellon-nell-continual-knowledge-learning-research)
tracks the documentation-only questions and permission boundaries independently
of Phase31 implementation.
