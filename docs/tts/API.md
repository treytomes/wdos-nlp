# Phase 6 public API and application integration

Phase5 code is committed as `094ac77`. Supplied Phase4/5/6 listening groups passed;
see [STATUS.md](STATUS.md) for scope and limitations.
Phase6 supplies a stable entry layer without changing older neutral/prosody APIs.

```lisp
(load "/home/nlp/tts/api.lisp")
(define prepared (tts-prepare "Hello world."))
(tts-ref prepared 'trace)
(tts-play-prepared prepared)
(tts-play-prepared prepared 0.1) ; reuse the same immutable PCM
(tts-speak "Hello world?" '((prosody . ())))
```

Use a sound-ready compiled session, lower volume, run playback calls one at a time.
No API activates audio or queues a refused request. `tts-prepare` does not acquire
audio; explicit disk pronunciation options can read ordinary VFS files.

Preparation options are unique dotted `pronunciation`, `voice`, `seed`, `prosody`.
Seed defaults42. Prosody defaults#f (neutral); an alist, including empty, enables
explicit prosody. Voice is copied/validated. A top-level voice wins over nested
prosody voice settings; otherwise the nested voice is retained. Diagnostics and
immutable PCM return in `version/mode/trace/voice/seed/clip` fields. No live token,
port, audio owner, native node or input reader is retained in prepared data.

`tts-play-prepared` takes a finite gain0..1 (default0.15) and owns one local tracked
voice. Its deadline is observed clip duration+3seconds. It returns ordinary
`(observed completed/cancelled/...)`, `(deadline stopped)` or `(not-ready state)`
data, never the token. Cleanup attempts canonical Stop directly even if a user
state getter fails. A failed stop is suppressed only when the load-time captured
state getter confirms a stale/disposed token; other failures remain visible.
No owner is reopened to fabricate successful cleanup, and no unrelated voice is
stopped. Do not replace provider APIs before importing this module and assume their
behavior is still the stock contract.

`tts-speak` is prepare/play convenience with optional options and gain.
`application.lisp` is a quiet-loading guarded finite workbench; explicit `run-file`
prepares a summary and attempts one Hello-world playback. It is not an automatic
startup app, a general output pipe, a competing input loop or an application packager.

```lisp
(run-file "/home/nlp/tts/examples/application.lisp")
```

The existing sample cap1179647 and token/phoneme/sequence bounds are retained,
without truncation or a five-second cap. Pure prepared data and clips can survive
images; reachable tracked tokens cannot. The reference evaluator's journal/time
limits are unchanged—large cold playback and interactive workflows target the
compiled evaluator. H6 native streaming/scheduling remains separate.

## Automated integration evidence

```sh
node tests/tts/run-tts-api-tests.mjs
```

Both actual VMs check neutral compatibility, explicit prosody, copied voice,
invalid options/gain, prepared reuse, guarded blocked refusal and user getter
fault cleanup and caller-voice isolation. A compiled5.3-second prepared text checks
the long-form path without audio acquisition. The actual compiled debugger checks Abort/Continue without replay,
active-voice halt/reboot and late completion cleanup, refused/accepted restore and
fresh playback. Prepared data also passes an image round trip.

Those are recorded implementation results. The current ordinary runner stops
at its initial reference API datum with a time-budget interrupt, reproduced with
both baseline and candidate acoustic sources. Compiled assertions pass separately;
no budget was widened. The deviation is tracked in
[#5](https://github.com/treytomes/wdos-nlp/issues/5).

Restore in the debugger may retain its debugger prompt; an explicit Abort leaves
it after the accepted restore has reset audio. A stale old token does not stop a
new restored owner's voice. No physical app launch, clipboard access, home/init
edit, system suspend or measured audio timing occurred during these checks.

For physical testing reuse Phase4/5 cards, then compare `tts-speak` neutral versus
explicit prosody and prepared replay. Additional input/UI adapters and broader
platform/renderer qualification are not implied by this API layer.
