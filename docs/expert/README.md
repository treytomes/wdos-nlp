# Expert user manual

Expert is an optional knowledge-base and inference system in `lisp-wdos`.
You supply facts and rules, ask questions, and inspect the evidence behind an
answer. It is not a language model: it does not invent missing knowledge.

Start with the lessons below. Examples labelled **Expert input** are data
commands, not Lisp; examples labelled **wdos Lisp** run at the wdos prompt.
Shell commands run on your computer, from the `lisp-wdos` repository root.

1. [Getting started](01-getting-started.md) — choose a host and get an answer.
2. [Facts, rules and questions](02-facts-rules-questions.md) — build a small family.
3. [Domains and schema](03-domains.md) — organize and validate `.kb` files.
4. [Inference and explanations](04-inference.md) — backward search, forward
   inference, retained networks, reasons and diagrams.
5. [Time, confidence and sources](05-evidence.md) — understand what an answer means.
6. [Sessions, correction and saving](06-sessions.md) — edit safely and use Undo.
7. [Notebooks](07-notebooks.md) — cells, guided answers, cancellation and batch use.
8. [VS Code](08-vscode.md) — configure the optional offline workbench.
9. [Services and native providers](09-services.md) — declarations, reply mapping
   and explicitly authorized acquisition.
10. [Embedding the Lisp library](10-lisp-api.md) — core APIs and owned contexts.
11. [Troubleshooting and limits](11-troubleshooting.md) — diagnose refusals without
    destroying your work.
12. [Scope and evidence](12-scope.md) — supported boundaries and historical results.

The [sample notebook](examples/first-family.kbnb) follows the first four lessons.
The [finite Lisp sample](examples/core-and-contexts.lisp) demonstrates core queries
and independent contexts. Neither performs network I/O or saves files.

Paths such as `/home/nlp/expert` are **virtual wdos paths**: they assume the
repository is mounted at `/home`. `/tmp` inside wdos is ephemeral. A memory-only
home is not persistent. Keep original source and backups on a known persistent
backend.

[Unfinished work](../../nlp/expert/docs/remaining-work.md) is separate from this
manual. [Maintainer evidence](../../dev/nlp/expert/documentation/README.md)
preserves historical documents, pins and failed outcomes; it is not a second
current user guide.
