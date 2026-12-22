# Phase19: comparative chatbot research

**Research and native-feature planning,2026-12-20.** This is a source-backed research
ledger and an independently authored comparison corpus, not three new ELIZA
profiles or a faithful reproduction. ORIGINAL/DOCTOR remain unchanged.
No public chatbot was operated, historical software executed, conversation
dataset downloaded, model trained or knowledge base imported.

## Selected evidence and version boundaries

| Id | Source inspected | What it supports / limits |
| --- | --- | --- |
| P1 | [RFC439](https://www.rfc-editor.org/rfc/rfc439),21 January1973 | Published evidence of the18 September1972 pairing: PARRY at SAIL, DOCTOR at BBN Tenex, accessed from UCLA/SEX. Not an executable/version hash or architecture specification. |
| P2 | [Pinned PARRY reanimation report](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/blog/parry-parries-again.html),26 April2026 | Kenneth Colby's PARRY, MLISP/SAIL environment, late1974 WAITS image/support-file choices and visible configuration/trace options. Its original-CTSS-ELIZA/manual-transfer pairing differs from RFC439. See [Phase16](FAILURES.md). |
| P3 | [Stanford's version1 scan of *Artificial paranoia*](https://purl.stanford.edu/zw825gz9528/version/1),1971 | Kenneth Mark Colby, Sylvia Weber and Franklin Dennis Hilf, *Artificial Intelligence*2,1–25. Primary model description, not the1972 RFC executable or1974 image. See section4,printed pp6–15, and section5,pp15–16. |
| J1 | [Archived creator's Jabberwacky about page](https://web.archive.org/web/20170107185820id_/http://www.jabberwacky.com/j2about),capture7 January2017 | Rollo Carpenter's own account: project begun1988, web launch1997, contextual matching over stored conversation material; distinct general-learning and commercial scripting paths. Page displays legacy label16-2, not an executable checksum. |
| A1 | [Preserved Wallace communiqué and AIML report](https://xml.coverpages.org/aiml-ALICE.html),6 January2000/10 July2001 | Early Program B/ALICE CD-ROM and XML/category authoring descriptions. The2000 description's single-wildcard claim belongs to that version, not every AIML. |
| A2 | [AIML1.0A transitional DTD](https://xml.coverpages.org/aimlDTD-Transitional20010710.txt),10 July2001,covering9 July content | Exact schema artifact: Alan Moss/ALICE AI Foundation notice; category/pattern/optional-that/template, topic, redirection, variable, history, condition and random constructs. Grammar is not complete matching/precedence/runtime semantics. |
| A3 | [Wallace's later foundation AIML repository](https://github.com/drwallace/aiml-en-us-foundation-alice/tree/06bf75be7749424de9a3239958cca8e3fe2340eb) | Pinned HEAD `06bf75be7749424de9a3239958cca8e3fe2340eb`,commit dated15 October2013. Only metadata/README inspected; “Free ALICE AIML” does not establish the license of each file. No categories fetched/imported. |
| A4 | [Preserved Alicebot technology history](https://web.archive.org/web/20171230095936id_/http://www.alicebot.org/history/technology.html),capture30 December2017 | Foundation retrospective:1995 SETL edition,1998 Java Program A,1999 Program B,2000 C/C++ streams and November2000 Program D. These are implementation streams, not one uniform AIML version. |

Secondary discovery leads, **not primary architecture authority**:
[Jabberwacky revision1388535430](https://en.wikipedia.org/w/index.php?title=Jabberwacky&oldid=1388535430)
and [ALICE revision1388544430](https://en.wikipedia.org/w/index.php?title=Artificial_Linguistic_Internet_Computer_Entity&oldid=1388544430).
They help distinguish the later Cleverbot product and give the commonly cited
23 November1995 ALICE origin. A4 supports1995, not that precise day; the day
remains unverified here and is unnecessary for the selected A1/A2 feature study.

P2 cites Colby, Weber and Hilf's *Artificial paranoia* (1971),*Artificial
Intelligence*2(1),1–25,with a
[university-hosted scan](https://courses.cs.umbc.edu/671/fall12/resources/colby_71.pdf).
That university URL was unavailable; P3 supplies an independently located scan
and its section4 architectural description was reviewed instead. Scan SHA256:
`83ebcdee7b4c2bddad5aac7a8da9bef108da44b24faa2d3a4bdf95ef0609283b`.
The scan/text remain in `/tmp/opencode`, not committed or bundled. Its OCR
contains errors, especially equations; no coefficients or equations are copied
into code. Stanford identifies14 scanned pages; the printed article is pp1–25.
Live Jabberwacky/Cleverbot about pages and the attempted modern Pandorabots
reference were also unavailable; J1/A1/A2 are explicitly versioned alternatives,
not evidence of current service behavior.

## Architectural comparison: evidence, not guessed implementations

| Dimension | PARRY evidence selected here | Jabberwacky J1 | ALICE/AIML A1–A2 |
| --- | --- | --- | --- |
| Response selection | P3 pp6–12: ordered input situations, affect/context checks, prepared replies and concept insertion; topic/follow-up answering. Not ELIZA's decomposition policy | Creator describes contextual matching against learned conversation material; scoring/search algorithm undisclosed | Authored pattern/category/template structure; exact historical priority and recursion semantics unverified and not our implementation target |
| Internal state/context | P3 pp8–11: Fear,Anger,Mistrust with distinct persistence/threshold roles; weak/strong configurations and mentioned-topic tracking. Names refer to the fictional model, not measured users | Creator claims contextual matching; context window, identity and updates unspecified | `that`,topic,history and get/set constructs are present in A2; they do not prove a psychological model |
| Knowledge representation | P3 pp10–13: separate personal/topic data, a weighted eight-concept flare hierarchy and directed topic links; keyword/concept recognition with explicit linguistic limitations | Stored utterances according to creator; indexes, representation and retention unknown | Declarative XML rules/templates; variable storage is not logical proof or general knowledge inference |
| Authoring/learning | P3 describes constructed model/data and parameter choices, not online training from users | General learning claims differ from a separately described commercial scripted tree | Human category/template authoring; presence of scripting/redirection tags is not automatic learning |
| Stored data | Source/image/support files in P2; transcript is a separate artifact | Creator says conversational contributions are stored; no dataset inspected or licensed here | Interpreter code,rule content and conversation logs are distinct artifacts |
| Nondeterminism | P3 describes alternate defaults and context-dependent responses; this does not establish random selection or an executable seed | Varied/contextual responses are claimed; random seed or tie policy unknown | A2 declares `random`; grammar alone does not specify sampling or reproducibility |
| Traceability | P2 shows an optional state-trace interface; no trace captured by us | No inspectable source/proof trace obtained | Category/redirection/variable evidence could be exposed by an interpreter; no interpreter was executed |
| Evaluation | P3 section5 labels its author-conducted interviews demonstrations and notes independent judges would be needed for an indistinguishability test. RFC439 is another published exchange, not our local test or clinical validation | Creator's entertainment/learning claims are not controlled evaluation | Contemporary report describes authorability; awards/fluency are not mechanism or understanding tests |

None of these are an LLM, an alternative VADER score or merely an ORIGINAL
response-bank setting in this study. Historical psychiatric framing is a
simulation context, not authority to diagnose users or reinforce harmful beliefs.

## Artifact-specific reuse ledger

Research access and publication are **not** copying/execution permission.
Unknown rights remain unknown; no neighboring file's license is inherited.

| Material | Observed terms/evidence | Current decision |
| --- | --- | --- |
| PARRY MLISP/interpreter/source/image/support files | P2 locates artifacts, but no artifact-specific license inspected | Links/research only; exact version, dependencies, notices and isolated-execution approval still required |
| RFC439 transcript | Published RFC inspected; redistribution terms not assessed here | No transcript fixture copied; publication is evidence, not blanket licensing |
| P2 reconstruction/article/additions | Separate modern scholarship and selected image/file repairs | Factual summary/citation only; do not apply original ELIZA CC0 terms |
| P3 scanned article | Stanford permits research/non-commercial use with attribution; printed article separately states copyright1971 North-Holland | Read/cite only; do not resolve conflicting/broader reuse by assumption; no software license or bundled PDF |
| Jabberwacky interpreter/general-learning system | J1 copyright footer identifies Rollo Carpenter; no code license provided | No implementation import or claim of open-source availability |
| Jabberwacky learned conversation data/transcripts | Creator's storage claim does not supply participant consent, data provenance or redistribution rights | No scraping/training/import; any future independently written retrieval toy needs its own consented data |
| Jabberwacky commercial scripting / Cleverbot successors | J1 distinguishes commercial tools; successor version/data contract unreviewed | No inference of the historical selector from a later product, no service observations |
| A2 DTD | Header says GNU GPL,without a stated version in that notice | Schema study only; version/applicable terms must be resolved before copying; not an AIML interpreter license |
| ALICE interpreter code (Program B/D/AB etc.) | A1 says open-source code existed; exact interpreter notices not yet inspected | Select/pin/review code separately before any implementation reuse |
| ALICE rule/knowledge-base A3 | README says “Free ALICE AIML”; GitHub metadata did not identify a license | Inspect per-file/whole-distribution notices before reuse; no rule content imported |
| ALICE datasets/transcripts/reconstructions | No dataset or reconstruction reuse notice inspected | Keep separate from code/DTD licenses; no fixtures copied |
| Our new corpus | Independently written in `experiments/traditions.lisp` | Local educational tests only; no claim of historical expected outputs |

## Shared finite corpus and evidence protocol

`eliza-tradition-cases` returns copied version1 corpus data. Every tradition
should be asked the **same questions**, but unsupported/untested systems are
recorded as `not-observed`, never filled with guessed replies.

| Case | Question investigated |
| --- | --- |
| Repetition | Does the same accepted input rotate, reject, retrieve or update state? |
| Ambiguity | How do two plausible clauses compete? |
| Off-topic | What does fallback or abstention look like? |
| Context shift | Does an unrelated task displace or preserve an earlier topic? |
| Contradiction | Is conflicting wording just matched, stored, corrected or resolved? |
| Code-as-text | Does code-looking conversation remain inert text? |
| Blank/quit | What bypasses conversational state updates? |
| Malformed input | Is an oversized input refused without inventing a fluent reply? |
| Bot pair | Do bounded alternating exchanges repeat, and why? |

`eliza-tradition-baseline` runs only **our local ELIZA profiles**:
one fresh unscored session per case, within-case sequential state, independently
owned bot-pair sessions, actual single-pass traces and no registry changes.
Normal inputs use Phase16's256-scalar/32-word/4-clause limits; replies retain256
scalars plus full length/truncation metadata and an8192 cumulative full-output
budget. The malformed recipe generates one4097-scalar string for the unchanged
core4096 refusal. The bot pair is explicitly limited to6 turns/1024 input/
2048 output scalars. Review is read-only; no default Chat behavior changes.

Evidence classes must stay separate:

1. **Local-observed:** executable/profile/source revision,corpus version,actual
   replies/errors,traces,counters and bounds from a fresh local run.
2. **Published:** cited artifact/version and author's claims or recorded exchange;
   not a measured result of our corpus.
3. **Public-service-observed:** currently **none**; needs separate consent/scope,
   timestamp,terms,privacy policy and explicit recognition of an unknown changing
   backend. It cannot certify a historical version.

An independently implemented sibling toy would be labeled **original
experiment**, not a faithful PARRY/Jabberwacky/ALICE recreation. A schema
declaration does not certify evaluator behavior; a text recurrence does not
prove a whole-state cycle; VADER is not any bot's internal state.

## Selected plans and remaining evidence gates

- Keep shared traces,fixture witnesses and bounded comparisons in ELIZA's
  optional experiment layer. Do not alter ORIGINAL or DOCTOR.
- For Phase20, use P3's state/strategy distinction to plan a separate independently
  written finite task-state toy with visible transitions. No clinical claims or
  borrowed historical parameter equations; executable-source review is separate.
- For Phase21, learn from retrieval/data ownership in a **separate sibling**
  experiment using only explicitly consented or authored examples. J1 does not
  specify enough to reconstruct its indexing/scoring/retention.
- For Phase22, **capture AIML-inspired features in native Lisp**, not AIML syntax
  or an interpreter. Reuse authoring,captures,rank,delegation and rotation first;
  consider opt-in previous-reply/topic context,slots,conditions and bounded history.
  A1/A2 identify the source ideas; our semantics are explicit original designs.
- Keep proprietary selectors,unlicensed datasets and unqualified historical
  replication claims documentation-only.

The [native feature catalogue and three finite plans](TRADITION-FEATURES.md)
specify scope,bounds,ownership,witnesses and permission gates. This concludes
Phase19's **research/design scope**, not historical replication or Phase20–22
runtime implementation. All third-party code/rule/dataset reuse is declined.
Unknown licenses remain explicit no-use gates rather than inferred permission.

Still unverified: PARRY executable-source details and equation fidelity; exact
ALICE birthday; Jabberwacky's proprietary selector/runtime; interpreter/KB/
dataset/transcript/reconstruction reuse rights. These are gates for future
reuse or fidelity claims, not prerequisites to independently authored native
features. No absent evidence is repaired by operating a bot or downloading data.

## Run and validate the local tranche

```lisp
(run-file "nlp/eliza/examples/traditions.lisp")
(run-file "tests/eliza/traditions.lisp")
```

Host CLI uses the root launcher to keep parent imports within scoped home:

```sh
node ../wdos/bin/wdos.mjs nlp/eliza/example.lisp traditions
node tests/eliza/run-eliza-tradition-tests.mjs
node tests/eliza/run-eliza-tradition-tests.mjs
```

The focused runner passes39 checks per actual evaluator and compiled CLI,
covering the shared nine cases,independent profiles,actual errors/rotation/
selection,bounds,copied corpus,unchanged live sessions and no invented historical
outputs. It also checks design-vs-observation labels,copy ownership,native reuse,
opt-in proposals,excluded effects and unchanged DOCTOR/registry. Quiet imports
and no VADER dependency are checked. It is registered in the unified regression.
These checks validate our baseline and plan data—not proposed feature runtime
behavior. The example prints the design catalogue separately from local results.
The full `node tests/eliza/run-eliza-tests.mjs` regression also exited0 on2026-12-20,
including existing suites,Phase16 and this39-check suite/compiled CLI example.
No historical execution,physical acceptance or Phase26 failure explanation is
inferred from that passing run.
