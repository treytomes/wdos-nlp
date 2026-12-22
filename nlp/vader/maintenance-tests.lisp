;;; Offline, finite tests for Lisp maintenance; writes only to fresh VM /tmp.
;;; Run directly: wdos nlp/vader/maintenance-tests.lisp
(require "refresh-data.lisp")

(define %vader-maintenance-checks 0)
(define (%vader-maintenance-check condition label)
  (unless condition (error "VADER maintenance test failed" label))
  (set! %vader-maintenance-checks (+ %vader-maintenance-checks 1)))
(define (%vader-maintenance-error thunk fragment)
  (%vader-maintenance-check
    (guard (e (#t (string-search (error-object-message e) fragment)))
      (thunk) #f)
    fragment))
(define (%vader-maintenance-write path text)
  (call-with-output-file path (lambda (out) (display text out))))

(define %vader-maintenance-test-root "/tmp/vader-maintenance-tests")
(when (or (file-exists? %vader-maintenance-test-root)
          (directory? %vader-maintenance-test-root))
  (error "VADER maintenance tests require a fresh /tmp/vader-maintenance-tests"))
(make-directory %vader-maintenance-test-root)
(define %vader-maintenance-test-bundle
  (%vader-maintenance-path %vader-maintenance-test-root "bundle"))
(make-directory %vader-maintenance-test-bundle)
(define %vader-maintenance-test-files
  '("LICENSE.txt" "vader_lexicon.txt" "emoji_utf8_lexicon.txt"
    "constants.lisp" "fixtures.lisp" "sources.json"))
(define %vader-maintenance-source-digests
  (map (lambda (name) (%vader-maintenance-sha256
                        (%vader-maintenance-path %vader-maintenance-root name)))
       %vader-maintenance-test-files))
(for-each
  (lambda (name)
    (%vader-maintenance-copy (%vader-maintenance-path %vader-maintenance-root name)
                             (%vader-maintenance-path %vader-maintenance-test-bundle name)))
  %vader-maintenance-test-files)

(%vader-maintenance-check
  (= (hash-table-ref (vader-verify) "fixtures") 1145) "verify committed data")
(%vader-maintenance-check
  (= (hash-table-ref (vader-verify %vader-maintenance-test-bundle) "fixtures") 1145)
  "verify copied bundle")
(%vader-maintenance-check
  (string=? (with-output-to-string (lambda () (load "refresh-data.lisp"))) "")
  "maintenance load is quiet")

; Fixed independent SHA-256 vectors, and repeated scopes exceeding the device's
; maximum simultaneous sessions. Refused reads must also release their sessions.
(define %vader-maintenance-empty (%vader-maintenance-path %vader-maintenance-test-root "empty"))
(define %vader-maintenance-abc (%vader-maintenance-path %vader-maintenance-test-root "abc"))
(%vader-maintenance-write %vader-maintenance-empty "")
(%vader-maintenance-write %vader-maintenance-abc "abc")
(for-each
  (lambda (i)
    (%vader-maintenance-check
      (string=? (%vader-maintenance-sha256 %vader-maintenance-empty)
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")
      "empty SHA-256 and session closure"))
  (iota 20))
(%vader-maintenance-error
  (lambda () (%vader-maintenance-sha256
               (%vader-maintenance-path %vader-maintenance-test-root "missing")))
  "missing")
(%vader-maintenance-check
  (string=? (%vader-maintenance-sha256 %vader-maintenance-abc)
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
  "abc SHA-256 after refused read")
(let ((path (%vader-maintenance-path %vader-maintenance-test-root "binary")))
  (call-with-binary-output-file path
    (lambda (out) (for-each (lambda (byte) (write-u8 byte out)) '(0 255 195 169))))
  (%vader-maintenance-check
    (string=? (%vader-maintenance-sha256 path)
      "f913f951fee20a999f5360abd89d13db26473126d9c5942dcc37b29eeef7dacb")
    "binary NUL, high octet and UTF-8 bytes are hashed without decoding"))
(%vader-maintenance-error
  (lambda ()
    (let ((saved %vader-maintenance-limit))
      (dynamic-wind
        (lambda () (set! %vader-maintenance-limit 2))
        (lambda () (%vader-maintenance-sha256 %vader-maintenance-abc))
        (lambda () (set! %vader-maintenance-limit saved)))))
  "file limit exceeded")

; Corrupt only owned temporary artifacts. The verifier must refuse, not repair.
(for-each
  (lambda (name)
    (let ((path (%vader-maintenance-path %vader-maintenance-test-bundle name)))
      (%vader-maintenance-write path "corrupt")
      (%vader-maintenance-error (lambda () (vader-verify %vader-maintenance-test-bundle))
        "SHA-256 mismatch")
      (%vader-maintenance-check
        (string=? (%vader-maintenance-text path 100) "corrupt") "no repair on failure")
      (delete-file path)
      (%vader-maintenance-copy (%vader-maintenance-path %vader-maintenance-root name) path)))
  (append (map cdr %vader-maintenance-downloads) %vader-maintenance-generated))

(define %vader-maintenance-manifest-path
  (%vader-maintenance-path %vader-maintenance-test-bundle "sources.json"))
(define %vader-maintenance-manifest-text
  (%vader-maintenance-text %vader-maintenance-manifest-path 8192))
(for-each
  (lambda (change)
    (let ((manifest (json-read %vader-maintenance-manifest-text)))
      (change manifest)
      (%vader-maintenance-write %vader-maintenance-manifest-path
        (with-output-to-string (lambda () (json-write manifest))))
      (%vader-maintenance-error
        (lambda () (vader-verify %vader-maintenance-test-bundle)) "VADER maintenance:")
      (%vader-maintenance-write %vader-maintenance-manifest-path %vader-maintenance-manifest-text)))
  (list
    (lambda (m) (hash-table-set! m "revision" "wrong"))
    (lambda (m) (hash-table-set! m "base" "wrong"))
    (lambda (m) (hash-table-set! m "fixtures" 0))
    (lambda (m) (hash-table-set! m "fixtures" #t))
    (lambda (m) (hash-table-set! m "generated_sha256" (make-hash-table)))
    (lambda (m) (hash-table-set! (hash-table-ref m "sha256") "../escape" (make-string 64 #\0)))
    (lambda (m) (hash-table-set! (hash-table-ref m "sha256") "LICENSE.txt" "not-a-hash"))
    (lambda (m) (hash-table-set! (hash-table-ref m "coverage") "random_seed" 1))
    (lambda (m) (hash-table-set! (hash-table-ref m "coverage") "unexpected" 1))))
(%vader-maintenance-write %vader-maintenance-manifest-path "[]")
(%vader-maintenance-error
  (lambda () (vader-verify %vader-maintenance-test-bundle)) "unexpected upstream")
(%vader-maintenance-write %vader-maintenance-manifest-path %vader-maintenance-manifest-text)

; Fixtures are read as data, never executed or regenerated.
(%vader-maintenance-check
  (equal? (%vader-maintenance-fixture-data
            (open-input-string "(define %vader-fixtures '((error \"never execute\")))")
            '%vader-fixtures)
          '((error "never execute")))
  "fixture verification does not evaluate data")
(%vader-maintenance-error
  (lambda () (%vader-maintenance-fixture-data
               (open-input-string "(begin (error \"never execute\"))") '%vader-fixtures))
  "malformed retained fixture")

; Simulated downloads exercise the same fresh-tree path as net-download.
(define %vader-maintenance-fetch-count 0)
(define (%vader-maintenance-fixture-fetch url target)
  (let ((entry (find (lambda (entry)
                       (string=? url (string-append %vader-maintenance-base (car entry))))
                    %vader-maintenance-downloads)))
    (%vader-maintenance-check (if entry #t #f) "only pinned raw assets are requested")
    (set! %vader-maintenance-fetch-count (+ %vader-maintenance-fetch-count 1))
    (%vader-maintenance-copy
      (%vader-maintenance-path %vader-maintenance-root (cdr entry)) target)))
(define %vader-maintenance-good-stage
  (%vader-maintenance-path %vader-maintenance-test-root "refreshed"))
(%vader-maintenance-check
  (string=? (%vader-refresh-with-fetch %vader-maintenance-good-stage
               %vader-maintenance-root %vader-maintenance-fixture-fetch)
            %vader-maintenance-good-stage)
  "successful staged refresh")
(%vader-maintenance-check (= %vader-maintenance-fetch-count 3) "exactly three downloads")
(%vader-maintenance-check
  (equal? (map (lambda (name)
                 (%vader-maintenance-sha256 (%vader-maintenance-path %vader-maintenance-good-stage name)))
               %vader-maintenance-test-files)
          %vader-maintenance-source-digests)
  "staging retains every artifact byte-for-byte")
(%vader-maintenance-error
  (lambda () (%vader-refresh-with-fetch %vader-maintenance-good-stage
               %vader-maintenance-root %vader-maintenance-fixture-fetch))
  "already exists")
(%vader-maintenance-check (= %vader-maintenance-fetch-count 3) "existing stage never downloads")
(define %vader-maintenance-bad-stage
  (%vader-maintenance-path %vader-maintenance-test-root "bad-download"))
(%vader-maintenance-error
  (lambda () (%vader-refresh-with-fetch %vader-maintenance-bad-stage %vader-maintenance-root
               (lambda (url target) (%vader-maintenance-write target "bad bytes"))))
  "SHA-256 mismatch")
(%vader-maintenance-check
  (not (file-exists? (%vader-maintenance-path %vader-maintenance-bad-stage "fixtures.lisp")))
  "bad downloads never copy golden fixtures")
(%vader-maintenance-check (directory? %vader-maintenance-bad-stage)
  "failed staging is retained, never recursively deleted")
(let ((stage (%vader-maintenance-path %vader-maintenance-test-root "transport-failure"))
      (calls 0))
  (%vader-maintenance-error
    (lambda ()
      (%vader-refresh-with-fetch stage %vader-maintenance-root
        (lambda (url target)
          (set! calls (+ calls 1))
          (if (= calls 3) (error "simulated transport failure")
              (%vader-maintenance-fixture-fetch url target)))))
    "simulated transport failure")
  (%vader-maintenance-check (directory? stage) "transport failure retains staging")
  (%vader-maintenance-check
    (not (file-exists? (%vader-maintenance-path stage "fixtures.lisp")))
    "transport failure does not copy golden fixtures"))
(let ((stage (%vader-maintenance-path %vader-maintenance-test-root "invalid-source"))
      (path (%vader-maintenance-path %vader-maintenance-test-bundle "fixtures.lisp"))
      (calls 0))
  (%vader-maintenance-write path "(error \"must never execute\")")
  (%vader-maintenance-error
    (lambda () (%vader-refresh-with-fetch stage %vader-maintenance-test-bundle
                 (lambda (url target) (set! calls (+ calls 1)))))
    "SHA-256 mismatch")
  (%vader-maintenance-check (= calls 0) "invalid source never downloads")
  (%vader-maintenance-check (not (directory? stage)) "invalid source never creates staging")
  (delete-file path)
  (%vader-maintenance-copy (%vader-maintenance-path %vader-maintenance-root "fixtures.lisp") path))
(unless (directory? "/dev/net")
  (let ((stage (%vader-maintenance-path %vader-maintenance-test-root "no-network")))
    (%vader-maintenance-error (lambda () (vader-refresh stage)) "desktop /dev/net required")
    (%vader-maintenance-check (not (directory? stage)) "no network means no staging effects")))
(for-each
  (lambda (root)
    (%vader-maintenance-error (lambda () (%vader-maintenance-stage root %vader-maintenance-root))
      "canonical absolute"))
  '("" "relative" "/tmp/../elsewhere" "/tmp//double" "/tmp/end/" "/tmp/./dot" "/tmp/back\\slash"))
(%vader-maintenance-error
  (lambda () (%vader-maintenance-main '("--unknown"))) "Usage:")
(%vader-maintenance-error
  (lambda () (%vader-maintenance-main '("--verify-offline" "/tmp" "--refresh"))) "Usage:")

(%vader-maintenance-check
  (equal? (map (lambda (name)
                 (%vader-maintenance-sha256 (%vader-maintenance-path %vader-maintenance-root name)))
               %vader-maintenance-test-files)
          %vader-maintenance-source-digests)
  "maintenance never changes original files")
(vader-verify)
(display (format #f "VADER maintenance: ~D checks passed.~%" %vader-maintenance-checks))
