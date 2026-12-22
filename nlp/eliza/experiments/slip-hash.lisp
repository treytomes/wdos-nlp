;;; Phase14 first tranche: independently implemented pure SLIP HASH arithmetic.
;;; Consult docs/eliza/HISTORICAL-MEMORY.md for the pinned source and limits.
;;; No engine imports, registration, state, I/O or automatic policy installation.
(library eliza-slip-hash
  (export eliza-slip-bcd-code eliza-slip-cell-datum eliza-slip-word-cells
          eliza-slip-hash eliza-slip-memory-selection))

(define (eliza-slip-bcd-code character)
  "(eliza-slip-bcd-code character) -- exact six-bit IBM7090 BCD code.
Accept supported uppercase ASCII only; prime is octal14, space octal60.
Refuse undefined characters, never transliterate or silently encode zero."
  (unless (char? character) (error "ELIZA SLIP: expected a character"))
  (let ((n (char->integer character)))
    (cond
      ((<= 48 n 57) (- n 48))
      ((<= 65 n 73) (+ 17 (- n 65)))
      ((<= 74 n 82) (+ 33 (- n 74)))
      ((<= 83 n 90) (+ 50 (- n 83)))
      (else
        (let ((entry (assv n '((32 . 48) (39 . 12) (61 . 11) (43 . 16)
                              (46 . 27) (41 . 28) (45 . 32) (36 . 43)
                              (42 . 44) (47 . 49) (44 . 59) (40 . 60)))))
          (if entry (cdr entry) (error "ELIZA SLIP: unsupported BCD character")))))))

(define (eliza-slip-cell-datum cell)
  "(eliza-slip-cell-datum cell) -- encode0..6 supported characters as a36-bit datum.
Left-justify and pad RIGHT with BCD spaces; empty means six spaces.
This encodes textual cells, not the historical reader's numeric datum type."
  (unless (and (string? cell) (<= (string-length cell) 6))
    (error "ELIZA SLIP: expected a cell of at most6 characters"))
  (let loop ((at 0) (datum 0))
    (if (= at 6) datum
        (loop (+ at 1)
          (+ (* datum 64)
             (if (< at (string-length cell))
                 (eliza-slip-bcd-code (string-ref cell at)) 48))))))

(define (eliza-slip-word-cells word)
  "(eliza-slip-word-cells word) -- copied six-character chunks of a processed word.
Require1..4096 uppercase ASCII letters/digits/prime; no spaces or punctuation.
Chunks start at the LEFT, with only the final chunk space padded. No normalization."
  (unless (and (string? word) (<= 1 (string-length word) 4096))
    (error "ELIZA SLIP: expected a word of1..4096 characters"))
  ;; Validate the complete source, including prefixes that will not be hashed.
  (for-each
    (lambda (c)
      (let ((n (char->integer c)))
        (unless (or (<= 65 n 90) (<= 48 n 57) (= n 39))
          (error "ELIZA SLIP: expected an uppercase processed word"))))
    (string->list word))
  (let loop ((at 0) (out '()))
    (if (= at (string-length word)) (reverse out)
        (let* ((end (min (+ at 6) (string-length word)))
               (chunk (substring word at end))
               (cell (string-append chunk (make-string (- 6 (string-length chunk)) #\space))))
          (loop end (cons cell out))))))

(define (eliza-slip-hash datum bits)
  "(eliza-slip-hash datum bits) -- middle0..15 bits of a squared35-bit magnitude.
Datum is an exact UNSIGNED36-bit word: drop its sign bit before multiplication.
Use exact arithmetic, shift right by35-floor(bits/2), then mask bits.
Negative host integers and floats are not representations of a machine word."
  (unless (and (exact-integer? datum) (<= 0 datum) (< datum 68719476736))
    (error "ELIZA SLIP: expected an unsigned36-bit datum"))
  (unless (and (exact-integer? bits) (<= 0 bits 15))
    (error "ELIZA SLIP: expected0..15 hash bits"))
  (let* ((magnitude (modulo datum 34359738368))
         (shift (- 35 (quotient bits 2))))
    (modulo (quotient (* magnitude magnitude) (expt 2 shift)) (expt 2 bits))))

(define (eliza-slip-memory-selection word)
  "(eliza-slip-memory-selection word) -- copied data explaining a2-bit memory index.
Input is a processed textual word, NOT an arbitrary raw input sentence.
Return cell/datum/magnitude/hash/index; index is1..4. Never collect or recall."
  (let* ((cells (eliza-slip-word-cells word))
         (cell (list-ref cells (- (length cells) 1)))
         (datum (eliza-slip-cell-datum cell))
         (hash (eliza-slip-hash datum 2)))
    (list (cons 'cell (string-copy cell))
          (cons 'datum datum)
          (cons 'magnitude (modulo datum 34359738368))
          (cons 'hash hash)
          (cons 'index (+ hash 1)))))
