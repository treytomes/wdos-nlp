# 3. Domains and schema

[Previous](02-facts-rules-questions.md) · [Contents](README.md) · [Next](04-inference.md)

A domain is a directory containing:

| File | Contents |
| --- | --- |
| `schema.kb` | Predicate field types and uniqueness |
| `facts.kb` | Authored ground knowledge |
| `rules.kb` | Conclusions and their conditions |

These files are data, not executable Lisp. Keep them together and under source
control. Loading validates the complete candidate before replacing active domain
knowledge; it clears stale derived state but does not infer.

## Try the bundled family

From a fresh owned session, **Expert input**:

```text
/load-schema /home/nlp/expert/domains/family/schema.kb
/load-rules /home/nlp/expert/domains/family/rules.kb
/load-facts /home/nlp/expert/domains/family/facts.kb
is-uncle-of(?who,tim)
```

For a fixed-date reproducible age question, use the **wdos Lisp** domain API
outside an owned session:

```lisp
(require "/home/nlp/expert/domain/init.lisp")
(expert-domain-load! "/home/nlp/expert/domains/family")
(expert-domain-query "is-uncle-of(?who,tim)" "2026-12-16")
(expert-domain-query "has-age(tim,?age)" "2026-12-16")
```

The frozen family gives George and Henry as Tim's uncles and age 24 on that
date. Date-dependent rules such as `years-since` require a canonical explicit
as-of day; do not substitute the computer clock or assume the session picked one.
Do not use the global domain loader to replace a live session's leased KB.

The notebook CLI can preload the same three-file snapshot explicitly:

```sh
node nlp/expert/notebook/cli.mjs --runtime /absolute/wdos \
  --domain nlp/expert/domains/family tests/expert/tours/family.kbnb
```

## Make your own schema

```text
is-parent-of(text,text)
has-age(text,number)
has-gender(text,unique(male|female))
has-birthdate(text,unique(date))
is-grandparent-of(text,text)
```

Supported primitive fields are `text`, `number`, `boolean`, `date`, `time` and
`datetime`. Boolean values are the words `true` and `false`. Enums such as
`male|female` accept only the listed values.

Typed calendar values require canonical spellings: `2026-12-21`,
`09:30:00`, and `2026-12-21 09:30:00`. The calendar validates leap years and
actual dates. Short annotation moments are a separate feature, not permission
to use short schema dates.

Unknown predicates are permitted; a schema is not an exhaustive allowlist.
A repeated schema entry uses its last definition.

## Understand uniqueness

`has-gender(text,unique(male|female))` allows one authored object per subject
at the exact written-time identity. In an owned session, typing a different
authored value corrects the old value at its position and can be undone.

```text
has-gender(alice,female)
has-gender(alice,male)
/undo
```

The first value is restored. A conflicting duplicate in a file load is not the
same interactive correction workflow: validation can refuse the file.
Uniqueness can apply in either field direction; it is about the pair, not a
global ban on reusing the same value. Do not put nested uniqueness or uniqueness
on a rule-derived predicate.

Provider evidence cannot overwrite an authored source-free unique field.
Provider disagreements may be retained separately in the supported annotated
session policy.

## Reading, loading and saving are different

The pure readers take `(filename text)`:

```lisp
(expert-domain-read-schema "schema.kb" "link(text,text)")
(expert-domain-read-facts "facts.kb" "link(one,two)")
(expert-domain-read-rules "rules.kb" "reverse(?b,?a) => link(?a,?b)")
```

They produce validated documents without opening files or installing them.
`expert-domain-load-components!` takes schema, facts and rules paths for a
complete staged replacement.

Canonical writers preserve representable types, ordered rules and metadata.
They refuse unsupported signed CF, numeric half-open intervals, rule
confidence/salience or other unrepresentable fields rather than dropping them.
[Saving](06-sessions.md) is explicit and non-atomic.
