# Phase 4: English text to phonemes

Phase3's final listening task has user-approved scoped acceptance. Phase4 supplies
an inspectable English pronunciation frontend and an explicit text-to-speech
bridge. It does not add a trained model, remote TTS service, automatic downloads,
sentence prosody or an unbounded audio stream.

## Try it

With lisp-wdos mounted as `/home`, use a current compiled session:

```lisp
(load "/home/nlp/tts/init.lisp")
(tts-pronounce-word "hello")
(tts-pronounce "Hello, world!")
(tts-pronounce "Dr. Smith has 12 cats.")
(tts-text-clip "Hello, world!" 42) ; pure PCM; does not play
```

`tts-pronounce-word` returns copied word/original/source/phones/variants/selected/
selection/syllables/rules/warnings fields. `tts-pronounce` adds the original text,
normalized tokens, per-word input/spans/phone offsets, timed events, flat phones
and `phone-count`. `tts-text-clip` connects those events to the existing continuous
renderer, with seed/voice validation before optional dictionary reads.

Explicit listening (lower volume, ensure readiness, one call at a time):

```lisp
(load "/home/nlp/tts/examples/text-audition.lisp")
(tts-say "Hello, world!")
(tts-say "I can read.")
(tts-say "I have read.")
```

The helper uses one local voice, seed42/gain0.15 and an observed duration+3s deadline.
No activation, retry queue, unrelated voice stop, global token, file write or
personal-init change. Loading is quiet; `run-file` explicitly speaks Hello, world.
Use [PHASE4-ACCEPTANCE.md](PHASE4-ACCEPTANCE.md) for the new listening scope.

## Input and normalization

`tts-normalize` accepts1..2048 scalars and returns at most128 tokens:
`#(kind normalized-word original-token start end)`. Word spans are in the **mapped**
text, not necessarily original offsets after a one-to-many mapping such as ellipsis.
The original full text and original token are retained separately.

- ASCII letters/digits, spaces/tab/CR/LF, internal apostrophes, quotes, hyphens,
  parentheses, `. , ; : ! ?` and `%` are supported.
- Curly apostrophes/quotes map to ASCII, en/em dash to hyphen, ellipsis to `...`.
  Other scalars and controls, including NUL, refuse before dictionary I/O.
- Case is retained for words, while dictionary/override keys use lowercase.
  Whitespace/hyphens/outer quotes/parentheses separate words. No phonetic inference
  is made from capitalization except an unknown all-caps2..8-letter word.
- Internal apostrophes are supported; malformed/leading/trailing apostrophe
  constructions are not a general contraction parser.
- Adjacent punctuation coalesces to one pause:0.16s if it includes `. ! ?`,
  otherwise0.08s. These are neutral pauses, not sentence intonation.
- Dotted `Mr./Mrs./Ms./Dr./Prof./etc./vs.` have explicit expansions. Dotted uppercase
  initialisms with2..8 letters combine (U.S.A.→USA). Their dots are consumed, not
  extra sentence pauses. Ambiguous St./No. are not guessed.
- Nonnegative integers through999999 are cardinal words. Larger or leading-zero
  sequences spell digits, with a32-digit token limit. Grouping commas require
  a1..3-digit initial group and exactly3 following digits.
- Decimals (including `.5` at a number boundary) spell fractional digits after
  “point”; minus signs at number boundaries produce “minus.” `%` becomes percent.
  “1, 2” is a list; “1,2” refuses malformed grouping. A trailing decimal punctuation
  dot remains a sentence pause.
- No currency, fraction, date, ordinal, scientific-notation or unit grammar is
  implemented. Unsupported characters refuse; remaining alphanumeric pieces are
  ordinary tokens, not an inferred number format.

Each normalized word is at most64 characters. Expanded phonemes/pauses total at
most256, then normal sequence/sample limits apply. Overflow refuses rather than
truncating a sentence. Empty/whitespace-only input refuses; punctuation-only input
can produce an explicit silent pause.

## Pronunciation precedence and options

```lisp
(tts-pronounce-word "cog"
  '((overrides . (("cog" ("K" "AA1" "G"))))))
(tts-pronounce-word "read" '((variants . (("read" . 1)))))
(tts-pronounce-word "read" '((previous . "to")))
```

Options are a proper, unique alist:

| Option | Meaning |
| --- | --- |
| `overrides` | Dictionary rows `(word pronunciation ...)`; copied and fully validated. |
| `dictionary` | Explicit memory dictionary or prepared disk-dictionary object. |
| `variants` | Unique `(word . index)` choices, exact0..15, zero-based retained order. |
| `previous` | Optional normalized preceding word for the standalone word API. |

Precedence is **caller override → dictionary → fallback rules**.
Unknown all-caps2..8-letter words spell letter names if no override/dictionary
entry exists. Known HELLO remains a word, not an initialism. Single uppercase A
retains the dictionary's article default; choose a variant explicitly for a letter.

Every source retains all variants and the chosen index. Explicit variant selection
wins context. Without it, limited previous-word rules choose:

- Read after have/has/had→EH1; after to/will/can/would→IY1.
- Record after a/an/the→initial-stress noun; after to/will/can/would→verb.

Otherwise the first retained pronunciation is chosen with `multiple-pronunciations`
when alternatives remain. This is **not** a POS/semantic parser. “Can you read?”
does not meet the immediate-previous-word rule; use an explicit variant rather
than assuming context was solved. Lead/wind/live and accent alternatives remain
inspectable rather than silently reinterpreted.

Sources are `override`, bundled `cmudict`, explicit `dictionary`, prepared
`cmudict-disk`, `letters`, or `rules`. Disk's label identifies its format, not
cryptographic runtime authenticity. Rule fallback warns `heuristic-pronunciation`.

## Dictionary data and safe parsing

`cmudict-core.lisp` bundles **215 selected words**, including function/number/
abbreviation words and basic examples. It is generated **quoted validated data**
at the pinned CMUdict revision, with source SHA and artifact hashes in
`sources.json`. Ordinary import loads only this small core, not the full lexicon.
The generator validates keys/phones before JSON-escaping them into quoted source;
raw dictionary text is never loaded as executable Lisp.

`tts-dictionary` accepts0..1024 copied rows, up to16 variants/64 phones each and
65536 total phones. Keys are ASCII letters/internal apostrophes, case-folded,
unique and at most64 characters. Vowels require stress0/1/2, consonants refuse
stress, and SIL is not a dictionary word phone.

`tts-dictionary-from-text` parses inert ASCII TSV:

```text
word<TAB>PHONES ...|ALTERNATE PHONES ...<LF>
```

At most65536 characters and1024 rows. It never invokes Lisp's `read`, `eval`,
or `load` on this data. Invalid/executable-looking phones and duplicate keys
refuse before a dictionary object is returned. Returned variants are copies;
lookup does not mutate a caller's dictionary or install global settings.

### Optional full supported dictionary pack

From the **lisp-wdos repository**, in a host terminal:

```sh
node dev/nlp/prepare-tts-dictionary.mjs --fetch --full nlp/tts/cmudict-full
node tests/tts/run-tts-tests.mjs --dictionary nlp/tts/cmudict-full
```

The target directory must be **new**. Existing files/directories/symlinks refuse;
there is no overwrite/pruning/recursive-delete option. A failed preparation can
leave a partial new target; use a different fresh target rather than trusting it.
`--source FILE` replaces `--fetch` for an already downloaded exact pinned source.
`--core NEWFILE`, `--heldout NEWFILE`, and `--sample WORD --shard NEWFILE` are
explicit fresh-output maintainer modes.

Preparation verifies the exact3,618,488-byte source and SHA-256 at
`74790861f652b15e4ac49015a90074ad62a27690`. It includes **124,101 supported words**,
retaining source variant order. **2,093 source rows** with unsupported spelling
forms are excluded; this is the full supported-ASCII subset, not every CMUdict row.
The256 hash buckets use `h=(33*h+ASCII-code) modulo256`. Each generated ASCII shard
is <=65536 bytes/1024 words, with its bucket header, plus manifest and license.

At the wdos prompt after preparing that new mounted directory:

```lisp
(define dictionary (tts-disk-dictionary "/home/nlp/tts/cmudict-full"))
(tts-pronounce-word "quasar" (list (cons 'dictionary dictionary)))
(tts-say "This computer can speak."
  (list (cons 'dictionary dictionary)))
```

The constructor does no I/O. Lookup reads just the chosen shard through **ordinary
scoped binary VFS ports**, validates header/ASCII/bucket/phones, closes before
publishing results, and keeps no mutable global cache or live port. Missing or
malformed files refuse, rather than secretly using fallback after failed acquisition.
Overrides are checked before any disk lookup. Paths are canonical absolute
non-device directories; no cwd mutation, native-path bypass, network or writes.

Use the compiled target for larger disk-backed texts. Repeated lookup deliberately
does not cache mutable filesystem results, preserving bounded reference replay
behavior; long I/O-heavy reference datums can exceed unchanged limits. This is not
a filesystem snapshot, signature verification, lock or concurrency guarantee.
Host preparation/manifest checks are separate from runtime structural validation.

## Original fallback rules, syllables and evidence

`tts-spell-word` applies ordered original rules for silent initials, digraphs,
soft c/g, final-e, common vowel/rhotic patterns, doubling and suffixes. It emits a
rule trace `(offset consumed-spelling rule phones)`. First-vowel stress is the
default; multisyllabic ic/tion/sion endings use a penultimate-vowel heuristic.
No rules, code or pronunciation model were copied from eSpeak.

`tts-syllables` uses a declared maximal-onset heuristic with a small legal-cluster
table. CMUdict does **not** supply these boundaries. Stress in dictionary choices
is retained, not recomputed. Boundary/stress heuristics are not linguistic ground
truth; Phase5 still owns reductions, rhythm, stress timing and intonation.

The pinned24-word fixture is disjoint from the core. Current rules match a retained
CMUdict alternative for **21/24** words; cheese/wanted/robotic expose errors.
This selected regression sample is not blind research, a general accuracy
estimate, or permission to claim unseen-word reliability. Full dictionary lookup
and explicit overrides remain preferable for difficult spellings.

Validation includes144 Phase4 checks per actual VM, preserved earlier suites,
inert-code tests, ambiguity/context/overrides, Unicode mapping, digits/abbreviations,
copying, binary shard refusal/lookup, all256 optional pack hashes/heldout lookups,
text-plan images, one-buffer recording playback/cancellation and CLI trace.
No physical text listening or platform-wide intelligibility is inferred from it.
