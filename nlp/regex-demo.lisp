;;; regex-demo.lisp -- a line of input, asked for and read with the regex library
;;;
;;;   (require 'regex)
;;;   (load "nlp/regex-demo.lisp") ; from the project root
;;;
;;; It asks for a line, reads one, and says what the library finds in it. A
;;; line such as 2026-12-13 is a date, and the demo names its three parts; any
;;; other line is not a date, and the demo lists the words it holds.
;;;
;;; The pattern is text, as most tools write one: a year, a dash, a month, a
;;; dash, a day. Each part has a name, which a match answers to. In the text a
;;; backslash leads a class, so the source writes \\d for the pattern's \d.

(require 'regex)

(define demo-date
  (regexp "(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})"))

;; A word is a run of letters, digits and underscores, in any script.
(define demo-word (regexp "\\w+"))

;; (demo-ask prompt) -- the line typed at prompt, or #f when there is none.
(define (demo-ask prompt)
  (display prompt)
  (read-line))

;; (demo-words line) -- the words of the line, in order, as regexp-fold collects them.
(define (demo-words line)
  (reverse (regexp-fold (lambda (m words) (cons (rx-match-string m) words))
                        '() demo-word line)))

;; (demo-report line) -- what the library finds in the line.
(define (demo-report line)
  ;; regexp-matches? asks for the whole line, so the pattern needs no anchors.
  (if (regexp-matches? demo-date line)
      (let ((date (regexp-search demo-date line)))
        (display "That is a date. Year ") (display (rx-match-string date 'year))
        (display ", month ") (display (rx-match-string date 'month))
        (display ", day ") (display (rx-match-string date 'day))
        (display ".") (newline)
        ;; The same date the other way round: \k<name> is a named group.
        (display "Written another way: ")
        (display (regexp-replace-all demo-date "\\k<day>/\\k<month>/\\k<year>" line))
        (newline))
      (begin
        (display "That is not a date.")
        (newline)))
  (let ((words (demo-words line)))
    (display "The line has ") (display (length words))
    (display " word(s): ") (display words) (newline)))

(define (regex-demo)
  (display "The date pattern, as text: ") (display (regexp->string demo-date)) (newline)
  (let ((line (demo-ask "Type a line, then press Enter: ")))
    (if (eof-object? line)
        (begin (newline) (display "No line to read.") (newline))
        (begin (newline) (demo-report line)))))

(regex-demo)
