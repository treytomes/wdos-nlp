# 9. Services and native providers

[Previous](08-vscode.md) · [Contents](README.md) · [Next](10-lisp-api.md)

The inference engine does not depend on services. Service **declarations**,
reply **mapping**, and actual **acquisition** are three separate operations.
Start offline; enable native acquisition only in an explicitly configured,
supported host with consent for the selected destination and data.

## Read and validate declarations offline

**wdos Lisp:**

```lisp
(require "/home/nlp/expert/services/init.lisp")
(expert-service-describe)
```

Import does not discover files, register providers, read keys, infer or send HTTP.

| API | Task |
| --- | --- |
| `expert-service-read text` / `write value` | GRFON data serialization |
| `expert-service-resolve document` | Typed groups/fragments and substitutions |
| `expert-service-schema` / `describe` | Fresh machine schema / Markdown |
| `expert-service-discover folder` | Explicit sorted declarations; any bad file refuses catalog |
| `expert-service-prepare decl endpoint options credentials` | Typed GET request data only |
| `expert-service-map decl endpoint json asked held about` | Pure reply-to-facts mapping |
| `expert-service-admit! session decl endpoint json asked about stamp` | Explicit owned group admission |

GRFON uses braces, colon pairs, semicolon/newline separators and escaped
structure. Bare `true`/`false` are text; flags are 1/0. `{x}` is a singleton
value, `{x;}` a singleton vector and `{}` an empty map. Empty text is not
representable. It is not JSON or Lisp: use its reader and the actual schema,
not another language's evaluator.

Groups, typed fragments, `use` overrides and `takes` substitutions resolve
within bounded depth/expansion. Unknown keys, cycles, wrong kinds/arity and
unfilled references refuse.

## Prepare, map, then admit

Preparation validates required parameters, types, ranges, enums, coordinates,
lists and calendar fields. Its result includes `ok`, `error`, `method`, a
redacted public `url`, and private `request` data.

**Never log `request`: it can contain an explicitly supplied secret.**
`keyEnv` is a label looked up in an explicit credential map, not an environment
read. Preparation itself sends nothing.

Mapping accepts strict JSON text or copied data. `asked` is an explicit map;
`held` contains raw facts; `about` optionally rebinds a declared subject to an
explicit caller binding. Raw facts are:

```text
#(subject predicate object at confidence-percent source)
```

The raw null value is `()`, not an invented time/source. Admission converts
to core `(triple written-at cf source)` claims with an explicit fetched-day
stamp.

Missing fields are named in `skipped`. Conflicting units, identities or unequal
parallel arrays refuse the whole result. There is no automatic unit conversion.
Series windows end at the next supplied instant; the last row is an instant,
not an invented duration.

Mapping permits up to 128 facts, but admission remains **at most 32 facts in
one undo group**, within session capacity. A large mapped reply is not silently
split into many groups.

## Learn with a canned provider example

In a fresh compiled wdos VM with the repository mounted at `/home`:

```lisp
(run-file "/home/tests/expert/examples/provider-acceptance.lisp")
```

This finite example uses packaged fixture declarations/replies, no credentials,
network or writes. It reports 56 checks and cleanup, or refuses an existing
owner rather than taking over. It teaches admission, refresh, grouped Undo,
stale fallback and whole-reply refusal—not live weather.

## Explicit provider orchestration

`services/providers.lisp` adds pure registry/request selection and injected
acquisition. `services/online.lisp` wraps the same command reader.

* `/providers` and `/attempts` inspect copied data.
* `/online on` explicitly enables supported acquisition; `/online off` prevents
  new acquisition while retaining facts/attempts.
* `/undo` removes an answer group and reconciles its originating attempt.
* `/forget-attempts` clears request memory, not facts.
* `/where` prints selected session/place/UTC-offset facts; it writes no file
  and does not claim GPS.

Providers fill declared dependencies with typed authored facts first, then
fresh readings. First success stops later providers; bounded failures can
fall through. Repeat questions reuse held evidence/attempts. A trusted day change
permits refresh. An old reading used after failed refresh is labelled stale,
not relabelled as freshly fetched.

## Native authority is supplied by the host

Only the supported compiled Tauri transport can make remote requests. Selecting
a boolean in notebook text cannot manufacture Tauri identity. Plain CLI and
VS Code always refuse live networking.

The native notebook factory requires actual Tauri identity, trusted independent
isolation, same-origin runtime bytes/source pairs and an explicit calendar day.
Trusted configuration selects `--providers`, optional `--credentials` and
`--current-user`. A cell selects `/online on`; it cannot choose credential paths,
runtime or adapters.

The current-user declaration's known MiniScript body is adapted to a trusted
callback, never executed. No automatic IP/GPS/current-user lookup occurs.
IP-location requests disclose the network address to a provider and need
separate consent.

Credentials are lazy and explicitly selected. The current file adapter recognizes
only `GEOCODE_MAPS_API_KEY`, ignores unrelated/CARTO entries and does not evaluate
shell text. Its snapshot can be requested on the first acquisition even if that
request is public/local. Relevant keys go only to declared keyed destinations.
Do not print credential thunks or save credential-bearing contexts in images.
No zero-memory-residue or image-safe credential promise exists.

## Transport and cancellation boundaries

Providers require destination containment and **no redirects**. Old backends
refuse rather than falling back to redirect-following requests. The native page
and app must both include the matching commands/permissions.

Bodies are bounded to 64 KiB, strict UTF-8/JSON, with checked HTTP status and
1–30 second head/idle limits. A blocked read can overrun a total observation
deadline until its idle bound fires; exact physical stop latency is not promised.
Close refusal is visible and latches the affected transport off until a fresh
Host; do not retry an unsafe descriptor.

Running native notebook cancellation terminates its VM, settles asks/jobs and
closes owned streams. Restart begins empty/offline and never replays cells.
An issued remote request may already have reached its server: cancellation
cannot undo that external effect.

The [scope chapter](12-scope.md) records the accepted isolated Ubuntu/Tauri
profile. It is not permission to launch the personal app or run more live tests.
