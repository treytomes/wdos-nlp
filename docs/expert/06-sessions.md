# 6. Sessions, correction and saving

[Previous](05-evidence.md) · [Contents](README.md) · [Next](07-notebooks.md)

## One owner per singleton session

An owned session exclusively leases an empty VM knowledge base. It refuses a
second live owner, existing legacy facts/rules/OAV frames, or foreign replacement
of the leased state. Separate notebook VMs provide independent sessions.
The [backward-only context API](10-lisp-api.md) is different; it does not make
provider sessions multi-context.

Importing is quiet:

```lisp
(require "/home/nlp/expert/session/init.lisp")
(define s (expert-session-open))
;; Use s only through its owned APIs.
(expert-session-close! s)
```

Close only your own object. A close refusal after foreign state appears is not
permission to clear the caller's KB. Preserve source and move to a fresh VM.

## Edit and Undo

| Operation | History behavior |
| --- | --- |
| Add/retract an authored fact | Undoable fact snapshot |
| Correct an authored unique field | Replace at its accepted position |
| Re-add a removed fact | Append |
| Repeat an exact fact | No new change |
| Register a rule | Not a fact-history entry |
| Admit a provider answer group | One undo group |
| Load replacement facts | Clear fact history |
| Replace rules/schema | Retain fact history; Undo revalidates it |

```text
/retract is-parent-of(alice,bob)
/undo
/facts
```

Undo does not restore file bytes, remembered component paths, rules or schema.
It can refuse if old facts no longer fit current schema/rules. A refused Undo
keeps its history rather than pretending to succeed.

Exact metadata-aware correction/retraction is available through structured
session APIs; see [embedding](10-lisp-api.md).

## Common owned-session commands

| Command | Purpose |
| --- | --- |
| `/help [NAME]` | Command help |
| `/facts`, `/rules`, `/depth` | Inspect current state/settings |
| `/verbose [ON|OFF]` | Proof reporting |
| `/nlp [ON|OFF]` | Deterministic dashes-to-words presentation, not NLP generation |
| `/retract FACT`, `/undo` | Edit authored history |
| `/network`, `/forward [PREDICATE]` | Retained editing and explicit reconciliation |
| `/why QUESTION`, `/conflicts` | Evidence reports |
| `/mermaid [BASE|ALL]` | Graph text; standalone notebook cell also emits SVG |
| `/load-facts`, `/load-rules`, `/load-schema` | Explicit component replacement |
| `/save-facts`, `/save-rules`, `/save-schema` | Fresh component output |
| `/export-diagram PATHBASE` | Fresh non-atomic graph pair |
| `/exit` | Close the ordinary session |

Notebook `/exit` refuses; use the notebook host's Stop/close controls.
Provider commands are available only in the separate provider-aware wrapper.

## Save to a new destination

**Expert input:**

```text
/save-facts /tmp/family-facts-copy.kb
/save-rules /tmp/family-rules-copy.kb
/save-schema /tmp/family-schema-copy.kb
```

These are tutorial ephemeral files. For real work, choose a known persistent
writable mount and a fresh destination. Existing output refuses, including a
remembered path that already exists. Quote paths containing spaces.

Newly typed bare filenames gain `.kb`; explicitly remembered extensionless
paths are reused exactly. Omitted paths use a previously successful path or
refuse if none exists. URL/device paths refuse before I/O.

To save a whole legacy loaded domain from **wdos Lisp**:

```lisp
(require "/home/nlp/expert/domain/writer.lisp")
(expert-domain-save! "/tmp/my-new-family")
```

The directory must be fresh. Do not call this on a live owned session's global
state; use its component commands instead.

Validation precedes writing, but storage is **not atomic or crash durable**.
Failures can leave partial new files/directories. Three complete component writes
are not an atomic domain update. No automatic deletion, rollback, rename/fsync
or concurrent-writer protection is promised.

Canonical output refuses unsupported core metadata instead of silently losing
it. Legacy version-1 persistence is an explicitly limited migration format,
not a solution for multiple claims, general OAV/settings or source annotations.

## Ordinary-error recovery

For a legacy inference failure caused by a trusted hook:

1. Stop and repair/remove the failing callback or adapter.
2. Restore any deliberately changed matching/calendar policy.
3. Call `expert-reset-derived-state`.
4. Explicitly rebuild with `expert-run-inference` (or the domain wrapper with
   the same selected date).
5. Reacquire derived views and justifications; do not reuse stale aliases.

Reset also notifies callbacks, so repair them first. A faulted owned lease,
unknown native failure, forced termination or cleanup refusal may require a
fresh VM. This recovery contract is not arbitrary-effect rollback.
