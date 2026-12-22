# TODO — a regexp library for wdos

## Current status and ELIZA priorities — 2026-12-21

Sections1–12 below are implementation history, not open work. The authoritative
library is `../wdos/lib/regex.lisp`; its suite now has fourteen parts and
**884 checks in each evaluator**, verified with:

```sh
npm run paces -- --module wasm --check "tests/regex/regex-test.lisp"
```

Run that command in the wdos checkout. Named captures, POSIX classes, scoped
case/dotall flags, cleaner printing and the documented Unicode case behavior
are delivered. Section13 records a measured **no-cache** decision; keep hot
patterns compiled once rather than adding shared cache state.
The new bounded-declaration part14 adds `regexp-preflight`, `regexp-bounded` and
`regexp-metadata`. It checks expanded instruction costs and reader/tree/source/
capture bounds before emission; the original779 checks remain intact.

ELIZA can already use these capabilities. Its remaining architectural work is
tracked in [Phase31](nlp/eliza/TODO.md#phase-31--readable-categories-and-opt-in-regex-matching).
On2026-12-21 the user accepted the native category/pattern/templates direction,
with explicit word versus regex patterns,named captures and explicit reflection.
Phase31 owns the four delivery work packages,including justified shared-library
extensions; this file retains library-specific prerequisites and completed history.
No AIML compatibility or imported categories are selected.
Prioritize it in this order:

1. Readable rule declarations and named captures translated into the existing
   token matcher. This improves authoring without making regex mandatory.
2. A bounded, opt-in regex declaration/adapter study for an independent profile:
   explicit normalization, anchors, capture/reflection semantics and unchanged
   rule precedence. Store plain declarations, not compiled records, in model data.
3. If that study exposes a shared-library gap, prioritize compile-size/depth
    preflight and safe capture metadata before integration. These APIs/bounds are
    now delivered as the opt-in part14; original callers are unchanged.
4. Actual match/capture evidence, compile-once lifecycle and measured both-VM
   acceptance. No render-time matching, rescoring or new input owner.

Neither lookaround/backreferences nor a global compiled-pattern cache is an
ELIZA prerequisite. The selected design permits justified library expansion,but
does not authorize unrelated regex expansion.
The optional runtime/staged adapter now passes79/35 checks per evaluator,CLI and
detached installed-context/source images. Actual-context near-bound work samples
and limits are recorded in [REGEX-CATEGORIES.md](docs/eliza/REGEX-CATEGORIES.md).
The full ELIZA regression gate now passes,including Phase27 topics,
BASELINE/PARRY,continuation recovery and exact71-file application packaging.
Log: `/tmp/opencode/eliza-phase31-adapter-full-retry.log`. Earlier timing causes
remain unknown; no new physical certification or publication.

## Original specification and completed stages

`regex-test.lisp`, with the seven files it loads, is the specification. This
file says what we build to make it pass.

We built the library and its tests here first, away from the wdos tree, and
moved both in when every check passed: the library is `wdos/lib/regex.lisp`,
the seven parts and their runner are `wdos/tests/regex/`, and `npm run paces`
runs them in the reference evaluator and in the compiled runtime.

## What we build

A regexp library for the Lisp that wdos and cog-lisp share: `regex.lisp`,
loaded with `(require 'regex)`. A program compiles a pattern, searches a string
with it, and reads the match, its groups and their indexes.

It is needed because wdos has no pattern matching for text. `grep`, a filter for
`ls`, and any program that reads a line of commands wants it, and each of those
would otherwise grow a matcher of its own.

### Where it lives

| Step | File | Loaded with |
| --- | --- | --- |
| Done | `wdos/lib/regex.lisp` | `(require 'regex)`, as `net.lisp` and `pretty.lisp`; in `lib/README.md`'s table of wdos's own |
| Done | `wdos/tests/compiler/programs/regex.lisp` | the paces, by its `;;; name` sections: each one runs compiled, and must print what the reference evaluator prints |
| Done | `wdos/tests/regex/regex-test.lisp` | the runner, with its seven parts beside it: loads them in order and runs every check; `npm run paces` runs the runner in both evaluators, 341 of 341 checks each |
| Done | `~/projects/lisp-wdos/nlp/regex-demo.lisp` | an example: a prompt, a line of input, and the same library on it |

`lib/regex.lisp` is a plain Lisp file, not part of the runtime. It uses no `%`
hook and no Smalltalk, so the reference evaluator and the compiled runtime run
the same file (`lib/README.md`). It is not built in: boot does not need it, and
a library that is built in costs bytes in every compiled module.

### The tests, one stage at a time

Each part is a file of its own and runs alone: load it after `(require 'test)`
and call `(run-tests)`. A part tests the stage it belongs to, so the work can go
in one stage at a time and each stage is proven before the next starts.

| Stage | Task section | Test file |
| --- | --- | --- |
| 1 | The pattern tree, and reading it | `regex-test-1-tree.lisp` |
| 2 | What a whole string matches | `regex-test-2-match.lisp` |
| 3 | Finding a match in a text | `regex-test-3-search.lisp` |
| 4 | Replace, split and quote | `regex-test-4-replace.lisp` |
| 5 | The `rx` macro | `regex-test-5-rx.lisp` |
| 6 | Errors, and patterns that must not run away | `regex-test-6-errors.lisp` |
| 7 | The whole system in use | `regex-test-7-whole.lisp` |

`regex-test.lisp` loads all seven in order and runs every check once: that is the
final test of the whole library, and the one that says it is ready for wdos.

### Rules

- **Plain Lisp, both evaluators.** No `%` hook, no Smalltalk, no new built-in.
  Every name is defined in `regex.lisp`.
- **Names.** The public procedures carry their own documentation strings, as
  `net.lisp`'s do, so `documentation.lisp` needs no entry and the glossary does
  not change. The record's own procedures are private, and the public ones call
  them, for the same reason.
- **One name space.** The file is a `(library regex (export ...))` form. A
  program reaches every export as `regex-name`, and as `regex:name` too.
- **Errors as conditions.** A bad pattern is an error at compile time, worded as
  `format.lisp` words its own: `regexp: nothing to repeat at position 2 in "a**"`.
  A procedure that is given the wrong kind of value says which one:
  `regexp-search: not a regexp: "abc"`.
- **No change to wdos.** The library lives here until it is proven.

### Semantics, settled now

These decide the tests, so they are settled before the code is written.

- **Leftmost, first alternative.** A match starts at the leftmost position that
  can start one, and takes the first alternative that works, as Perl and
  JavaScript do. `a|ab` finds `a` in `ab`. This is not POSIX leftmost-longest;
  POSIX would find `ab`, and it costs a second pass over every match.
- **Greedy by default, lazy with `?`.** `a+` takes as much as it can while the
  rest of the pattern still matches; `a+?` takes as little.
- **Linear time, no backtracking.** The pattern compiles to instructions and a
  Pike VM walks them, keeping one thread per position, so a run costs time in
  proportion to text length times program size. A pattern that would backtrack
  for hours in a backtracking engine runs here in one pass.
- **No back-references, no lookaround.** `\1` in a pattern, `(?=...)`, `(?<=...)`
  and `(?>...)` are errors that say they are not there yet, not silent
  misreadings. They need a backtracking engine, which this is not.
- **Indexes count code points**, as `string-ref`, `substring` and
  `string-length` do. A match that starts on `λ` reports the index of `λ`, not of
  its first byte. The text is read into a vector of characters once per call,
  because a compiled string is UTF-8 bytes and `string-ref` walks from the start.
- **A group that did not match answers `#f`**, and its start and end are `#f`
  too. It is not `""`, which is a match of nothing.
- **Empty matches still move.** `search-all`, `replace-all` and `split` advance
  one code point past an empty match, so a pattern such as `a*` ends.
- **A repetition is capped at 1000.** `a{5000}` is an error, not a program that
  runs out of memory; the cap keeps a compiled pattern small.
- **Records print by name.** A compiled pattern prints `#<regexp>`, a match
  prints `#<regexp-match>`.

### The three stages

```
"(\d{4})-(\d{2})"   or   (rx (seq (group (between 4 digit)) "-" (group (between 2 digit))))
        │                                  │
        └──────────┬───────────────────────┘
                   ▼
            the pattern tree                 (seq (group (repeat 4 4 digit)) "-" ...)
                   ▼
            the program                      (char ...), (split ...), (jump ...), (save n) ...
                   ▼
            the match                        #<regexp-match> with groups and indexes
```

1. **Read.** The text form is parsed into the same tree the `rx` macro builds.
   Both end in `regexp-compile`, so there is one compiler and one printer.
2. **Compile.** The tree becomes a vector of instructions: `char`, `class`,
   `any`, `split` (two ways on, the greedy or lazy order), `jump`, `save`
   (a group boundary), `bol`, `eol`, `bos`, `eos`, `wordb`, `nwordb`, `match`.
   A counted repetition is copied as many times as it counts, up to the cap.
3. **Run.** A Pike VM walks the program and the text together, with a list of
   threads. `save` writes an index into the thread's group slots; `match` keeps
   the group slots of the thread that gets there first. Each instruction also
   knows the fewest characters a thread at it must still take, so a thread with
   less text left than that is dropped: `a{1000}` on a thousand characters
   costs one pass, not a thousand threads per position.

### The API

| Procedure | Answers |
| --- | --- |
| `(regexp text)` | a compiled pattern from the text form; a bad pattern is an error |
| `(rx form ...)` | a compiled pattern from the S-expression form (a macro) |
| `(regexp? x)` | `#t` when `x` is a compiled pattern |
| `(regexp->string re)` | the pattern as text, which `regexp` reads back to the same pattern |
| `(regexp-matches? re string)` | `#t` when the whole string matches |
| `(regexp-search re string [start])` | the first match at or after `start`, or `#f` |
| `(regexp-search-all re string [start])` | a list of every match, in order |
| `(regexp-fold kons seed re string [start])` | `(kons match acc)` for every match, folded left to right |
| `(regexp-replace re replacement string)` | the string with the first match replaced |
| `(regexp-replace-all re replacement string)` | the string with every match replaced |
| `(regexp-split re string)` | a list of the text between matches |
| `(regexp-quote string)` | the string as a pattern that matches only itself |
| `(rx-match? x)` | `#t` when `x` is a match |
| `(rx-match-string m [group])` | the text of the match, or of group `n` or of the group named `name`; `#f` when the group did not match |
| `(rx-match-start m [group])` | the index where it starts, or `#f` |
| `(rx-match-end m [group])` | the index where it ends, or `#f` |
| `(rx-match-count m)` | how many groups the pattern has |

In a replacement, `&` is the whole match, `\1` to `\9` are the groups and
`\k<name>` is a named group; `\&` is a literal `&` and `\\` a literal
backslash.

### The `rx` forms

The pattern is data, so a program can build it, pass it and print it.

| Form | Means |
| --- | --- |
| `"text"` | that text, literally |
| `(seq p ...)` | each in turn; groups and does not capture |
| `(alt p ...)` | the first that matches |
| `(* p)`, `(+ p)`, `(? p)` | zero or more, one or more, zero or one; greedy |
| `(lazy (* p))` | the same, and the shortest match; `lazy` wraps a repetition |
| `(between n m p)`, `(between n p)` | from `n` to `m` times; exactly `n` times |
| `(char c)` | one character, `#\a` |
| `(range lo hi)` | a character from `lo` to `hi` |
| `(not p)` | a character that `p` does not match |
| `digit alpha space word any` | the named classes |
| `bos eos bol eol` | start and end of the string, start and end of a line |
| `wordb nwordb` | a word boundary, and not a word boundary |
| `(group p)` | a capturing group, numbered in the order of its opening |
| `(group name p)` | the same, with a name that a match answers to |
| `(nocase p)` | `p`, with case ignored |

### The text form

| Text | Means |
| --- | --- |
| `abc`, `λ` | those characters, literally |
| `.` | any character but a newline |
| `[abc]`, `[^abc]`, `[a-z]` | a set of characters, its complement, a range |
| `\d \D \w \W \s \S` | digit, not digit, word, not word, space, not space |
| `*` `+` `?` `{n}` `{n,}` `{n,m}` | repetition, greedy |
| `*?` `+?` `??` `{n,m}?` | repetition, lazy |
| `|` | either side |
| `(...)`, `(?:...)` | a capturing group, a group that does not capture |
| `(?<name>...)` | a capturing group with a name, letters, digits and `_` |
| `[[:alpha:]]` | a POSIX class in a set, with `[^...]` and beside a range |
| `(?-i)`, `(?-i:...)` | case kept again, inside a `(?i)` part |
| `(?s)`, `(?s:...)` | `.` takes a newline too, to the end of the group |
| `^` `$` | start and end of a line: the start of the text or after a newline, the end of the text or before a newline |
| `\A` `\z` | start and end of the string, always |
| `\b` `\B` | a word boundary, and not a word boundary |
| `(?i)`, `(?i:...)` | ignore case from here, or inside the group |
| `\n \t \r` | newline, tab, return |
| `\xHH`, `\x{H...}` | a character by its code, in hex |
| `\c` | the character `c` itself, for any other `c` |

Unsupported, and an error that says so: `\1` back-references, `(?=...)`,
`(?!...)`, `(?<=...)`, `(?<!...)`, `(?>...)`, `\p{...}` and `\P{...}`.

## Tasks

Build the stages in order. Each stage has its test file, and the stage is done
when that file passes. `regex-test.lisp` runs them all again at the end.

### 1. The pattern tree, and reading it

Tested by `regex-test-1-tree.lisp`.

- [x] `regex.lisp` with `(library regex (export ...))`, and the tree as lists:
      a character, a named class, a sequence, an alternative, a repetition with
      its least and most count, a group with its number, a set, an anchor.
- [x] `%rx-tree` from an S-expression: every form in the `rx` table above, a
      list of forms read as a sequence, and `#\c` read as one character.
- [x] `%parse-pattern` from text: literals, `.`, brackets with `^`, ranges and
      `\d` inside them, `]` first and `-` last as literals, groups, `(?:`,
      alternation, the quantifiers with their lazy forms, the escapes, the
      anchors, `(?i)` and `(?i:...)`.
- [x] Both readers answer the same tree for the same pattern, and
      `regexp-compile` takes that tree.
- [x] `regexp->string` reads back to the same pattern: printing a pattern and
      parsing it again does not change it.
- [x] A repetition over 1000 is an error that says `at most 1000`.
- [x] `regexp-quote`: every character that is not a letter, a digit or a space
      gets a backslash, so `a.b*c` becomes `a\.b\*c`.

### 2. What a whole string matches

Tested by `regex-test-2-match.lisp`.

- [x] Flatten the tree to instructions in a vector: `char`, `class`, `any`,
      `split` with the order that makes it greedy or lazy, `jump`, `save`,
      `bol`, `eol`, `bos`, `eos`, `wordb`, `nwordb`, `match`.
- [x] Group numbers: one `save` pair per opening bracket, in reading order; a
      group that does not capture gets none.
- [x] A counted repetition is copied, with its group boundaries saved again at
      each copy, as Perl does.
- [x] `nocase`: a class of the two cases at compile time, not a fold at run time.
- [x] `regexp-matches?` answers `#t` only for a match that covers the whole
      string, so `\bfoo\b` does not match `a foo b` as a whole.

### 3. Finding a match in a text

Tested by `regex-test-3-search.lisp`.

- [x] Read the text into a vector of characters once per call; indexes are
      indexes into that vector.
- [x] `regexp-search`: one walk over the text, with a thread that starts at
      each position added behind the threads already there, and the first
      thread to reach `match` kept.
- [x] Threads are a list per step, and a thread is only kept when it is new at
      its position, so a run is linear.
- [x] `regexp-search` with a start index, and an error that says `past the end`
      when the index is past the text.
- [x] `regexp-search-all`: from the end of each match; after an empty match,
      one code point on.
- [x] `regexp-fold` on `regexp-search-all`'s walk.
- [x] A match record: the text it was found in, the indexes of the whole match
      and of each group, `#f` for a group that did not match, and the count of
      groups. Prints `#<regexp-match>`; the pattern prints `#<regexp>`.

### 4. Replace, split and quote

Tested by `regex-test-4-replace.lisp`.

- [x] `regexp-replace` and `regexp-replace-all` with `&`, `\1` to `\9`, `\&` and
      `\\`; an empty match still moves on.
- [x] `regexp-split`, keeping the empty pieces at the ends.
- [x] `regexp-quote`'s text used as a pattern matches only that text.
- [x] `regexp->string`: print the tree back to text, with a bracket set for a
      set of characters, and the escapes that read back to the same tree.
- [x] The printed forms of a pattern and a match: `#<regexp>`, `#<regexp-match>`.

### 5. The `rx` macro

Tested by `regex-test-5-rx.lisp`.

- [x] `rx` as a `syntax-rules` macro over `regexp-compile`, so
      `(rx (seq "a" (+ digit)))` compiles when it is called, and is not read as
      Lisp arithmetic.
- [x] Every form in the `rx` table, including `(lazy ...)`, `(nocase ...)`,
      `(not ...)`, `(char ...)`, `(range ...)` and `(between ...)`.
- [x] A pattern made by a procedure: `rx` works inside a procedure body.
- [x] `rx` and the text form build the same pattern: `(regexp->string (rx (alt "cat" "dog")))`
      is `"cat|dog"`.
- [x] `bol` and `eol` are line anchors, and `^` and `$` read as them, so a
      pattern with one prints back as the same pattern; `bos` and `eos` stay the
      string's own ends and print as `\A` and `\z`.

### 6. Errors, and patterns that must not run away

Tested by `regex-test-6-errors.lisp`.

- [x] Every error worded as the tests ask: `nothing to repeat`, `unclosed group`,
      `unmatched )`, `unclosed [`, `bad range`, `bad repetition`, `trailing
      backslash`, `bad character code`, `at most 1000` and `unsupported`, each
      with `at position N in "<pattern>"` where a position is known.
- [x] Each public procedure says `not a regexp`, `not a string` or `not a match`
      when it is handed the wrong value.
- [x] A nested repetition such as `(a*)*b` on a long run of `a`, and
      `(a|aa)+$` on a long run of `a` and a `b`, answer at once.
- [x] A text of 2000 characters, and a repeat of 1000, answer in one pass.

### 7. The whole system in use

Tested by `regex-test-7-whole.lisp`.

- [x] A filter for the shell: the lines a pattern finds, and those lines with
      their numbers.
- [x] A date read with groups, a tokenizer folded over the matches, and one
      pattern that uses case, anchors, groups and classes at once.
- [x] The same answers in the reference evaluator and the compiled runtime.
      The reference evaluator answers 341 of 341 checks with the library where
      it now lives. The compiled runtime runs `tests/compiler/programs/regex.lisp`,
      whose every section must print what the reference evaluator prints for
      the same forms, and `npm run paces` holds it to that.
- [x] `regex.lisp` is `wdos/lib/regex.lisp`, and `lib/README.md` lists it among
      wdos's own. The paces program is `wdos/tests/compiler/programs/regex.lisp`,
      with a `;;; name` section per part. The move is noted in `lib/README.md`'s
      table and in this file; nothing in `TODO.md` or `DONE.md` described the
      library, so neither needed a line.

## The next stage

The seven parts do what the first stage asked. The next stage takes the open
questions a program meets first, one task at a time, in the same shape: a part
of its own, `regex-test-8-*.lisp` onward, loaded by `regex-test.lisp`, and run
in both evaluators by `npm run paces`. A stage is done when its part passes
both and `REGEX_CHECKS` in `tools/paces-wasm.mjs` is raised to the new count.

| # | Task | Why it comes here |
| ---: | --- | --- |
| 8 | Named groups | Reading a date or a record by name is what a caller asks for first |
| 9 | POSIX classes in brackets | A pattern written for another tool then needs no rewrite |
| 10 | Two flags a pattern can turn off: `(?-i)` and `(?s)` | A file read whole needs `.` to cross a newline, and a case-blind pattern needs a case-true part |
| 11 | The plainest text for a pattern | `regexp->string` writes `\-` outside a set today; a pattern a person reads should not carry escapes it does not need |
| 12 | Case folding past Latin-1 | Waits on the runtime's case tables (`TODO.md`, "Deferred from Track E"), so it starts when they arrive |
| 13 | A cached compiled pattern | Only if a measurement shows the compile cost matters in a loop |

Not in this stage, because each needs a backtracking engine and this is a Pike
VM: back-references, `(?=...)`, `(?!...)`, `(?<=...)`, `(?>...)`. `\1` and the
rest stay errors that say they are not there.

### 8. Named groups

`(?<year>\d{4})` names a group in the text form, and `(rx (group 'year
(between 4 digit)))` names it in the data form. `rx-match-string`,
`rx-match-start` and `rx-match-end` take the name or the number, and
`regexp->string` prints the name back, so printing and reading again gives the
same pattern.

- [x] A name table in the pattern, built by scanning the tree: the name and
      its group's number. A duplicate name is `regexp-compile: duplicate group
      name`, and a name of the wrong characters is `regexp-compile: bad group
      name`; the text reader says `bad group name at position N` as it reads.
- [x] A duplicate name, a name that is not a symbol, and a name the pattern
      does not have: each an error with its words. `(?<=` and `(?<!` still say
      `unsupported group syntax`, so lookbehind is not read as a name.
- [x] `(rx-match-string m 'year)` in both readers, and a number still works.
      The name is in the match, so a match answers it without the pattern.
- [x] `regexp->string` writes `(?<year>...)`, and the two readers agree again.
- [x] A replacement takes `\k<year>`, beside `\1` to `\9`, and says
      `no such group name in the replacement` when the pattern lacks it.
- [x] `regex-test-8-named.lisp` passes alone, 53 of 53 checks, and the whole
      suite is 394 of 394 in both evaluators.

### 9. POSIX classes in brackets

`[[:alpha:]]`, `[[:digit:]]`, `[[:alnum:]]`, `[[:space:]]`, `[[:upper:]]`,
`[[:lower:]]`, `[[:punct:]]`, `[[:xdigit:]]` and the rest, with `[^[:alpha:]]`
and a class beside a range. A class a program does not have is an error that
names it.

- [x] Each class compiled to the set `alpha`, `digit` and the others already
      are, so the engine does not change: `[[:alpha:]]` is a set whose one item
      is `alpha`. The twelve names are alnum, alpha, blank, cntrl, digit,
      graph, lower, print, punct, space, upper and xdigit.
- [x] `regexp->string` prints a class back as a class, not as a set of every
      character in it: `[[:alpha:]]` stays `[[:alpha:]]`, and `digit`, `space`
      and `word` keep their short `\d`, `\s` and `\w`.
- [x] `regex-test-9-posix.lisp` passes alone, 64 of 64 checks, and the whole
      suite is 458 of 458 in both evaluators.

### 10. `(?-i)` and `(?s)`

`(?i)` turns case off for the rest of its group; `(?-i)` turns it back on, and
`(?-i:...)` does it inside the brackets. `(?s)` lets `.` match a newline, as
Perl does, for a pattern that reads a whole file.

- [x] The two flags nest, as `(?i)` does today, and `regexp->string` prints the
      same flags back: `(case p)` prints `(?-i:p)` and `(dotall p)` prints
      `(?s:p)`. The reader takes `(?-i)`, `(?-i:...)`, `(?s)` and `(?s:...)`;
      `(?-s)` has no meaning here and is not read.
- [x] `(?s)` changes `.` only: a bracket set and `\S` keep their own meaning.
      The compiler swaps `any` for `anynl` in the flagged part, so the tree and
      its printed text keep the plain `.`.
- [x] `regex-test-10-flags.lisp` passes alone, 49 of 49 checks, and the whole
      suite is 507 of 507 in both evaluators.

### 11. The plainest text for a pattern

`regexp->string` writes `\-` and `\.` where a set or a literal would read the
same without the escape. The task is to print the shortest text that reads back
to the same tree, with the round-trip check as the rule.

- [x] A character that needs no escape outside a set prints plain: a character
      gets a backslash only for the eleven the reader would take as syntax, so
      `-`, `#`, `]` and `}` stand as they are and a date prints
      `2026-12-13`. A set keeps the escapes its own rules need, `[\-]` and
      `[\]]` included, and a range prints as a range.
- [x] Every part's round-trip check still passes: printing and reading again
      gives the same tree, whatever the printer chose, and printing twice
      answers the same text. `regex-test-11-plain.lisp` passes alone, 145 of
      145 checks, and the whole suite is 652 of 652 in both evaluators.

### 12. Case folding past Latin-1

`(?i)σ` finds `Σ` today and `(?i)ß` does not find `SS`. The fold follows
`char-upcase` and `char-downcase`, which answer for Latin-1, Greek and Cyrillic
only (`TODO.md`, "Deferred from Track E"). This task starts when those tables
extend, and it is one line of the library and a part of its own.

- [x] The tables extended: `tools/unicode-case.mjs` writes `%code-upcase`,
      `%code-downcase` and `%code-alphabetic?` their runs from the data the
      reference evaluator asks, V8's own, so both place answer for every code
      point; the runtime was rebuilt. A capital of two, `ß`'s `SS`, is left
      out of the tables and `string-upcase` makes it.
- [x] The one line: a set with the case ignored folds a character by its two
      cases without asking whether it is a letter first, so a Roman numeral,
      which has a case and is not one, folds.
- [x] `(?i)ς` is still not `σ` and `(?i)ß` still does not find `SS`; the part
      says so. `regex-test-12-unicode.lisp` passes alone, 70 of 70 checks, and
      the whole suite is 722 of 722 in both evaluators.

### 13. A cached compiled pattern

Measure first: a loop that searches with the same text a thousand times, and
the same loop with the pattern compiled once outside it. Build a cache only if
the measurement says the compile dominates; a cache needs a key (the text, the
flags and the library's version) and a place to live, and neither is worth it
without that number.

**Measured on 2026-12-14 with the reference evaluator**, pattern
`\b(fox)\s+(\w+)\b`, `(regexp-search (regexp pattern) text)` inside the loop
against the pattern compiled once:

| loop | text | compile inside | compiled once | compile's share |
| --- | --- | --- | --- | --- |
| 1000 | 600 chars | 523 ms | 314 ms | 0.21 ms of 0.52 ms, about 40 percent |
| 3000 | 600 chars | 1498 ms | 967 ms | 0.18 ms of 0.50 ms, about 36 percent |
| 1000 | 12 chars | 407 ms | 179 ms | 0.23 ms of 0.41 ms, about 55 percent |
| 5000 | 12 chars | 1823 ms | 911 ms | 0.18 ms of 0.36 ms, about 51 percent |

A compile is 0.18 to 0.23 ms, and a search is never cheaper than that, even on
a twelve-character text, so the compile never dominates: it is about half of
the work when the pattern is compiled again each time, and a pattern compiled
once costs nothing after the first call. A cache would save that half for a
program that writes the same pattern in a loop and does not keep it, and it
would need a key of the text, the flags and the library's version, a place to
live, and a rule for when a full cache forgets. **Decided: no cache.** A
program with a hot pattern compiles it once outside the loop, which is the
idiom the manual shows, and the library keeps one thing fewer to be wrong
about.

## Open questions

The earlier list duplicated work subsequently completed in sections8–12.
Do not implement those items again. Remaining integration decisions:

- [x] Determine whether ELIZA's bounded declaration validator can safely limit
  nested repetitions, tree depth, expanded instructions and capture count before
  compilation. A1000-repeat cap alone is not an aggregate program-size bound.
  Decision: parsing/instruction accounting belong to the shared library,not an
  ELIZA reimplementation of the regex grammar. ELIZA adds aggregate profile limits.
- [x] If application-side validation is insufficient or duplicated by another
  caller, design shared bounded compilation/preflight with visible refusals and
  both-evaluator tests. Preserve existing callers and the non-backtracking engine.
  Delivered by the three opt-in APIs above; existing regexp/rx callers are unchanged.
- [x] Determine whether public capture-name/count metadata is needed to validate
  named reply references before publication. Prefer existing APIs or validated
  declaration metadata; never couple ELIZA to private regex record accessors.
  Public preflight/metadata supplies copied names and counts. The application
  validates template/required names without compiling or accessing private records.
- [ ] Measure the selected ELIZA workload: install/compile, repeated match,
  maximum input, failure and aggregate rule-set cost in both evaluators. Use
  findings to choose limits; do not introduce a cache without new evidence.
  Preparatory both-VM clock samples,exact aggregate refusals and plain-image
  reports pass. The delivered adapter adds normalized-input/output and conservative
  per-turn match-work admission,with actual-context near-bound both-VM clock samples.
  See [adapter evidence](docs/eliza/REGEX-CATEGORIES.md); worst-case wall time,
  physical latency and a shared cache are not claimed.

`(?m)` remains unnecessary: `^`/`$` are line anchors and `\A`/`\z` are
string anchors. Backreferences/lookaround remain unsupported and unselected;
ELIZA's context/Expert mechanisms are not reasons to add them. Existing Unicode
case limitations, including no `ß`→`SS` match, remain explicit semantics rather
than promises of language understanding.

## How to run the tests

One stage, in `wdos/tests/regex`, in the wdos REPL (or cog-lisp), where
`regex.lisp` is on the library path as `lib/regex.lisp`:

```
(require 'test)
(require 'regex)
(load "regex-test-2-match.lisp")
```

All seven stages, as the final test of the whole library:

```
(require 'test)
(require 'regex)
(load "regex-test.lisp")
```

`(run-tests)` prints one line per check and exits 0 only when all pass. Each
part requires the library itself, so a stage runs alone. `npm run paces` runs
the whole suite in the reference evaluator and again in the compiled runtime,
and fails when either reports fewer than 341 passing checks.
