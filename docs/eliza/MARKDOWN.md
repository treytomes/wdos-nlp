# Console Markdown and wdos Lisp colors

ELIZA's chat view renders **both user and assistant messages** with a small,
bounded Markdown subset. It is a console text renderer, not HTML or CommonMark.
Error messages, Ctrl+E trace reports and Ctrl+D VADER reports keep their existing
specialized presentation.

The implementation now lives in **`console-ui/markdown`**. ELIZA's
`app/markdown.lisp` adapts generic roles; its painter delegates to
`ui-write-markdown-row!`. The standard `pretty` library supplies the shared lexer.
Leading-`=` input is a separate [explicit Lisp command](EVALUATION.md), not
automatic evaluation of Markdown.

## Supported display syntax

- `#`, `##`, `###` headings at the start of a line.
- Blank lines for paragraph separation; physical newlines remain breaks.
- Flat `- ` / `* ` bullets and `1. ` numbered items, with hanging wrap.
- Single-backtick inline code, `**strong**` and `*emphasis*`.
- Triple-backtick fenced blocks, preserving indentation and blank lines.
- Backslash escapes for `\`, `*`, backtick and `#` outside code.

Unmatched/empty inline delimiters and unclosed fences remain literal.
Links/images, tables, nested lists/emphasis, setext headings and HTML are not
interpreted; there are no clickable URLs or automatic actions.
Literal fenced code is not parsed as inline Markdown.

Teacher route plans and activity cards now use paragraphs, lists, emphasis and
fenced examples. For a short check, send `route guided`, then `activity lists`,
`hint lists`, `answer lists` in `wdos-lisp`. The rows—not raw stored replies—hide
the formatting delimiters.

The existing composer is still single-line. User inline Markdown such as
`**a question**` works; this change does not add multiline editing or paste/IME
support. The same renderer supports multiline messages already in the model.

## Lisp syntax-colored fences

An untagged fence or `lisp`, `scheme`, `wdos`, `cog-lisp` tag uses the shared
display-only wdos Lisp lexer:

| Token | Color |
| --- | --- |
| Parentheses and quote punctuation | Light gray |
| Procedure/variable names and symbols | Light cyan |
| Numbers | Light magenta |
| Strings | Light green |
| Booleans and character literals | Yellow |
| Semicolon comments | Dark gray |

The lexer preserves string state across physical lines and wraps. It handles
quoted symbols, escaped quotes and character literals without using the Lisp
reader. It is a small lexical highlighter, not compiler analysis or a complete
syntax validator.

Other language tags stay plain code color. Inline code uses light green rather
than lexical colors. The monochrome CP437 font conveys emphasis through color,
not a claim of native bold/italic font variants.

## Original data is untouched

The model retains each original message, including Markdown punctuation.
The responder and VADER receive **exact original user input**; formatting is
not stripped before matching/scoring. Therefore markup in a user message may
affect ordinary normalization/token matching, just like other source text.
There is no special semantic interpretation of “correct” answers in code.

Rendering/reflow/scrolling never regenerates a reply, advances response rotation,
evaluates a form, rescans sentiment or changes stored history/trace data. No
transient style rows are saved into the model; images retain the original source
and reacquire display rows. An assistant's echoed text is also safely inert.

## Bounds and host scope

- Source limit:8192 scalars per message; width1..512 display cells.
- Existing CP437-only display mapping remains: unsupported scalars show `?`;
  tabs become four spaces; other controls become spaces.
- List markers can clip on tiny widths, but body text still wraps.
- Each source message and code block is parsed independently, without a cache.
  Spans are projected in forward passes onto physical lines/wraps.
- Lisp lexical coloring is bounded to8192 displayed scalars per block. Larger
  tab-expanded blocks keep all code text with plain code color.
- The same owned console screen/input scopes and graphics/error barriers remain.
  No DOM, network, Markdown library download, native writer or popup is added.

No wdos VM/compiler/ABI change is required. Standard library/offline inventories
supply `lib/console-ui/markdown.lisp`; ELIZA uses a shim. Its existing
`eliza-trace-syntax` alias now points to `pretty-syntax`. No JavaScript dependency.

Source: [markdown renderer](../../nlp/eliza/app/markdown.lisp),
[shared Lisp lexer](../../nlp/eliza/diagnostics/syntax.lisp),
[row painter](../../nlp/eliza/app/chat.lisp), [independent tests](../../tests/eliza/markdown.lisp).
See [STATUS.md](STATUS.md) for executed evidence and limits.
