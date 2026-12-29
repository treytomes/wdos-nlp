# Casual / tweet tokenization

`casual-tokenizer.lisp` ports NLTK 3.9.2's `casual_tokenize` convenience function
and its `TweetTokenizer` rules to wdos Lisp. It is separate from the Treebank
tokenizer: contractions usually remain intact, and informal/web tokens get
special treatment.

```scheme
(require "nlp/casual-tokenizer.lisp")
(write (casual-tokenize "Hey @Alice, this is coooool! :-) #NLP"))
(newline)
; ("Hey" "@Alice" "," "this" "is" "coooool" "!" ":-)" "#NLP")

(write (casual-tokenize "@Alice: SOOOOO cool :-D" #f #t #t))
(newline)
; (":" "sooo" "cool" ":-D")
```

## API

```scheme
(casual-tokenize text
  [preserve-case [reduce-len [strip-handles [match-phone-numbers]]]])
```

All four options are booleans, positional, with defaults **`#t #f #f #t`**,
matching NLTK's argument order:

- **preserve-case:** when false, lowercase tokens except those containing an
  ASCII emoticon. That exception also applies inside tokens such as URLs.
- **reduce-len:** when true, cap repeated character runs at three.
- **strip-handles:** replace qualifying Twitter handles with spaces before
  tokenization. NLTK's context checks, 15-character limit and email-like
  exclusions are retained.
- **match-phone-numbers:** treat recognized phone numbers as single tokens,
  potentially including spaces.

The result is a list of strings. Input must be a string and is never mutated;
empty/whitespace-only input returns `()`. Requiring the file is quiet.
`(require 'regex)` is its only standard-library dependency. Keep the adjacent
`casual-tokenizer-data.lisp` file with it.

Two normalization helpers are also available:

```scheme
(display (casual-reduce-lengthening "cooooool")) (newline) ; coool
(display (casual-remove-handles "@Alice: hello")) (newline) ; " : hello"
```

No sentence segmentation, token spans, training, filesystem writes or network
access is performed. This is a procedure API, not a Python `TweetTokenizer`
class or a general HTML parser.

## Behavior and compatibility

Ordered rules recognize URLs/naked domains, optional phone numbers, emoticons,
compact HTML tags, arrows, mentions, hashtags, email addresses, modifier/ZWJ
emoji, regional and supported subdivision flags, words, numbers and ellipses.
Other non-whitespace characters are retained individually.

Preprocessing follows NLTK's order:

1. Decode HTML4 named and numeric entities, including Windows-1252 references.
   Unknown/illegal references are removed, not passed through.
2. Optionally remove handles and reduce lengthening.
3. Always shorten runs of four or more identical **non-ASCII-alphanumeric**
   characters to three. This includes punctuation and repeated non-ASCII letters,
   even when `reduce-len` is false.
4. Tokenize, then optionally lowercase while preserving emoticon case.

This is not full grapheme-cluster tokenization: for example, a variation-selector
sequence can split unless another NLTK rule groups it.

wdos regexes do not support lookaround/backreferences. Handle and naked-domain
context checks and repeated-character normalization are explicit Lisp code.
Token matches are anchored at the current position, preserving rule priority.
An equivalent small-pattern path handles ASCII-only prepared text; Unicode
input uses frozen word/digit supplements. Dotted capital `İ` expansion and Greek
final sigma implement Python's locale-independent lowercasing behavior.

The baseline is **NLTK 3.9.2 with `regex` 2026.12.10**; provenance and frozen-file
hashes are in `casual-tokenizer-sources.json`. Unicode category/casing changes in
future runtime/dependency versions can require new tables and comparisons.
Numeric references to surrogate code points are removed because wdos operates
on Unicode scalars; Python can represent lone surrogates. Python bytes decoding,
truthy non-boolean options and private HTML-conversion options are not supported.

Compiled patterns are cached lazily. This is intended for short informal texts;
no linear-time or arbitrary-size input performance guarantee is claimed.

## Tests

From the repository root, run the offline suite directly:

```sh
wdos --timeout 120000 nlp/casual-tokenizer-tests.lisp
# Or:
node ../wdos/bin/wdos.mjs --timeout 120000 nlp/casual-tokenizer-tests.lisp
```

**1,127 checks** include **1,116 frozen expectations from actual NLTK**:
all 16 option combinations for selected edge cases; every HTML4 entity name;
Windows-1252 numeric references; Unicode words/casing, emoji and flags; URL/handle
boundaries; and 64 mixed-token texts generated with seed `20261217`.
The remaining checks cover input/options validation, defaults, helpers and
immutability. Tests require no Python, corpus download or Internet connection.

## Attribution

Adapted from
<https://github.com/nltk/nltk/blob/3.9.2/nltk/tokenize/casual.py>.
Copyright © 2001–2025 NLTK Project. Authors include Christopher Potts, Ewan Klein,
Pierpaolo Pantone and Tom Aarsen. See `casual-tokenizer-LICENSE.txt` (Apache-2.0).
Frozen HTML entity mappings come from Python's HTML4 entity table.
