;;; tests.lisp -- optional host checks through dev/nlp/run-delivery-tests.mjs.
;;; Fixture fetchers supply native /dev/net in compiled tests and input streams
;;; in reference tests. All protocol, hash and filesystem assertions are Lisp.

(require "dataset-delivery.lisp")
(require "manifest.lisp")
(require "store.lisp")
(require "sha256.lisp")

(define *delivery-checks* 0)
(define (delivery-check condition label)
	(unless condition (error (string-append "Dataset test failed: " label)))
	(set! *delivery-checks* (+ *delivery-checks* 1)))
(define (delivery-error thunk)
	(guard (e (#t #t)) (thunk) #f))

(for-each
	(lambda (fixture)
		(delivery-check (string=? (sha256-ascii (car fixture)) (cadr fixture)) "SHA fixture"))
	*fixture-hashes*)
(let ((sha (sha256-begin)))
	(sha256-update! sha "a")
	(sha256-update! sha "")
	(sha256-update! sha "bc")
	(delivery-check (string=? (sha256-finish! sha)
		"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad") "incremental SHA")
	(delivery-check (delivery-error (lambda () (sha256-update! sha "x"))) "finished SHA update rejected")
	(delivery-check (delivery-error (lambda () (sha256-finish! sha))) "double finish rejected"))
(delivery-check (delivery-error (lambda () (sha256-ascii (string (integer->char 233))))) "non-ASCII rejected")
(delivery-check (delivery-error (lambda () (sha256-update! #f "x"))) "bad SHA state rejected")

(for-each
	(lambda (text)
		(delivery-check (delivery-error (lambda () (dataset-check-manifest text))) "bad manifest rejected"))
	*fixture-invalid-manifests*)
(for-each
	(lambda (root) (delivery-check (not (dataset-safe-root? root)) "unsafe root"))
	'("/" "relative" "/home/../bad" "/home//bad" "/home/bad/" "/home/a\\b"))
(for-each
	(lambda (url) (delivery-check (delivery-error (lambda () (dataset-url-base url))) "unsafe URL"))
	'("file:///etc/passwd" "http://example.com/manifest.json"
	  "https://user:password@example.com/manifest.json"
	  "https://example.com/../manifest.json" "https://example.com/m?x=1"
	  "https://example.com/m#fragment" "https:///manifest.json"))
(delivery-check (string=? (dataset-url-base "http://localhost:3001/release/manifest.json")
						 "http://localhost:3001/release/") "loopback HTTP")
(delivery-check (string=? (dataset-url-base "https://example.com/v1/manifest.json")
						 "https://example.com/v1/") "HTTPS base")

(define *delivery-root* "/home/.wdos-datasets")
(delivery-check (not (dataset-current *delivery-root* "wordnet")) "no active version initially")
(define *delivery-v1* (fixture-update *fixture-wordnet-v1* *delivery-root*))
(delivery-check (string=? (dataset-release-version *delivery-v1*) "v1") "first install")
(delivery-check (dataset-verify *delivery-v1*) "first data audit")
(define *delivery-v2* (fixture-update *fixture-wordnet-v2* *delivery-root*))
(delivery-check (string=? (dataset-release-version (dataset-current *delivery-root* "wordnet")) "v2") "new version active")
(delivery-check (file-exists? (string-append (dataset-release-directory *delivery-v1*) "/wordnet-noun.words")) "old data retained")
(delivery-check (not (string=? (dataset-release-directory *delivery-v1*) (dataset-release-directory *delivery-v2*))) "immutable distinct directories")

(for-each
	(lambda (url)
		(delivery-check (delivery-error (lambda () (fixture-update url *delivery-root*))) "failed update rejects")
		(delivery-check (string=? (dataset-release-version (dataset-current *delivery-root* "wordnet")) "v2")
			"failed update preserves active version"))
	*fixture-failed-updates*)

; A corrupt newest receipt must not destroy the older valid activation.
(let* ((directory (dataset-release-directory *delivery-v2*))
	   (generation (substring directory (- (string-length directory) 10) (string-length directory)))
	   (receipt (string-append *delivery-root* "/activations/wordnet/" generation "/receipt.json"))
	   (saved (dataset-read-text receipt 65536)))
	(dataset-save-text receipt "{")
	(delivery-check (string=? (dataset-release-version (dataset-current *delivery-root* "wordnet")) "v1") "partial receipt falls back")
	(dataset-save-text receipt saved)
	(delivery-check (string=? (dataset-release-version (dataset-current *delivery-root* "wordnet")) "v2") "receipt recovery"))

; Manual post-install modifications are caught by the explicit full audit.
(let* ((path (string-append (dataset-release-directory *delivery-v2*) "/wordnet-noun.words"))
	   (saved (dataset-read-text path 4194304)))
	(dataset-save-text path "a\ndeliverywidger\nz\n")
	(delivery-check (delivery-error (lambda () (dataset-verify *delivery-v2*))) "audit detects tampering")
	(dataset-save-text path saved)
	(delivery-check (dataset-verify *delivery-v2*) "audit after restoration"))

(define *delivery-pos* (fixture-update *fixture-pos-v1* *delivery-root*))
(delivery-check (string=? (dataset-release-version *delivery-pos*) "p1") "POS package installed")
(delivery-check (dataset-verify *delivery-pos*) "POS audit")

; These are the real application libraries, without bundled raw data seeded.
(require "../lemma/wordnet-lemma.lisp")
(require "../lemma/pos/english-pos.lisp")
(delivery-check (string=? (lemmatize "deliverywidgets") "deliverywidget") "WordNet consumes installed data")
(delivery-check (equal? (english-pos-tags '("deliveryverb")) '("VB")) "POS consumes installed data")
(fixture-update *fixture-pos-v2* *delivery-root*)
(delivery-check (string=? (dataset-release-version (dataset-current *delivery-root* "english-pos")) "p2") "POS update active")
(delivery-check (equal? (english-pos-tags '("deliveryverb")) '("VB")) "loaded model not hot-mutated")

; Pure Lisp preparation produces the exact files and a valid data-only manifest.
(let* ((manifest (dataset-prepare "/home/source-pos" "/home/prepared-pos" "english-pos" "published"
					 '#("https://example.test/source")))
	   (parsed (dataset-check-manifest manifest)))
	(delivery-check (string=? (hash-table-ref parsed "version") "published") "publisher manifest")
	(delivery-check (= (vector-length (hash-table-ref parsed "files")) 4) "publisher layout")
	(delivery-check (string=? (dataset-read-text "/home/prepared-pos/weights.tsv" 4194304)
							 (hash-table-ref fixture-bodies *fixture-pos-weight-url*)) "publisher preserves bytes")
	(delivery-check (delivery-error (lambda ()
		(dataset-prepare "/home/source-pos" "/home/prepared-pos" "english-pos" "published"
		 '#("https://example.test/source")))) "publisher never overwrites"))

(delivery-check (delivery-error (lambda () (dataset-prepare "/home/source-pos" "/home/bad-publish"
	"english-pos" "v1" '#("file:///bad")))) "publisher provenance rejected")
(delivery-check (not (file-exists? "/home/bad-publish")) "bad publisher has no effects")
(let ((manifest (dataset-check-manifest
		(dataset-prepare "/home/source-wordnet" "/home/prepared-wordnet" "wordnet" "published"
			'#("https://example.test/source")))))
	(delivery-check (= (vector-length (hash-table-ref manifest "files")) 10) "WordNet publisher layout")
	(delivery-check (= (hash-table-ref (dataset-file-meta manifest "wordnet-noun.words") "records") 3)
		"WordNet publisher derives counts"))
(delivery-check (delivery-error (lambda () (fixture-update *fixture-wordnet-v1* "/home/../unsafe"))) "bad install root rejected")

(format #t "Dataset delivery: ~D checks passed.~%" *delivery-checks*)
