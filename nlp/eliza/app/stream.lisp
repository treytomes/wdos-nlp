;;; Stream/CLI adapter. The core owns replies/state, never this input/output loop.
(library eliza-stream (export eliza-run))
(unless (guard (e ((error-object? e) #f)) (procedure? make-eliza))
  (require "../core/eliza.lisp"))
(require "evaluate.lisp")
(define %eliza-stream-command-handler (make-parameter #f))
(define %eliza-stream-reply-handler (make-parameter #f))
(define (eliza-run . sessions)
  "(eliza-run [session]) -- read from current input and write to current output until quit/EOF.
Uses a fresh session by default; a supplied session retains its state afterwards.
Recoverable conditions are reported and another line is accepted. Returns
unspecified, not the session. No transcript is saved or sent anywhere.
Page interruption uses Host+C; the headless CLI's Ctrl+C/SIGINT is cancellation.
This adapter installs no custom keyboard handler."
  (when (> (length sessions) 1) (error "ELIZA: expected at most one session"))
  (let* ((session (if (null? sessions) (make-eliza) (car sessions)))
         (emotion-command (guard (e ((error-object? e) #f)) eliza-emotion-command!)))
    (%eliza-session-check session)
    (display (%eliza-profile-greeting (eliza-session-profile session))) (newline)
    (when (eliza-choice-offer session)
      (display (%eliza-choice-text (%eliza-offer session))) (newline))
    ;; The same ordinary ports support native stdin and finite file-backed tests.
    (let loop ()
      (display "YOU> ")
      (let ((line (read-line)))
        (cond
          ((eof-object? line) (display "ELIZA> ")
           (display (%eliza-profile-farewell (eliza-session-profile session))) (newline))
           (else
             (let ((quit? #f))
               (guard (e ((error-object? e)
                          (display "ELIZA> ") (display (error-object-message e)) (newline)))
                 (let* ((offer (eliza-choice-offer session))
                        (command (string-downcase (string-trim line)))
                        (number (and offer (<= 1 (string-length command) 2)
                                     (every (lambda (c) (char<=? #\0 c #\9)) (string->list command))
                                     (string->number command))))
                     (cond
                       ((and emotion-command (emotion-command session line))
                        => (lambda (notice) (display "ELIZA> ") (display notice) (newline)))
                       ((and (%eliza-stream-command-handler)
                            ((%eliza-stream-command-handler) session line))
                       => (lambda (notice) (display "ELIZA> ") (display notice) (newline)))
                     ((and (> (string-length line) 0) (char=? (string-ref line 0) #\=))
                      (let ((datum (eliza-read-evaluation line)))
                        (when offer (eliza-dismiss-choice! session (car offer)))
                        (display "LISP> ") (display (eliza-evaluate-datum datum)) (newline)))
                     ((and offer (string=? command "cancel"))
                      (eliza-dismiss-choice! session (car offer))
                      (display "ELIZA> Choice cancelled.") (newline))
                     ((and number (not (<= 1 number (length (caddr offer)))))
                      (display "ELIZA> Invalid choice number; choose again or cancel.") (newline))
                     (else
                      (let ((source (if number (eliza-choice-input session (car offer) (- number 1)) line)))
                        (set! quit? (eliza-quit? source (eliza-session-profile session)))
                         (display "ELIZA> ")
                         (display (if (%eliza-stream-reply-handler)
                                      ((%eliza-stream-reply-handler) session source)
                                      (eliza-reply session source))) (newline))))))
               (unless quit? (loop)))))))
    (if #f #f)))

;;; The caller supplies an enabled topic adapter. Importing the stream alone
;;; must not start a reader or import topic policy, Expert or graphical Chat.
(define (eliza-topics-stream-run adapter)
  "Existing stream loop with the same bounded controls; no competing input owner."
  (%eliza-topics-check adapter)
   (let ((controls (and (eq? (eliza-profile-id (eliza-session-profile (eliza-topics-session adapter))) 'baseline)
                        (guard (e ((error-object? e) #f)) (make-eliza-baseline-controls (eliza-topics-session adapter))))))
   (parameterize
    ((%eliza-stream-command-handler
      (lambda (session text)
         (and (eq? session (eliza-topics-session adapter))
           (or (eliza-topics-command! adapter text)
               (and controls (eliza-baseline-control! controls text))))))
     (%eliza-stream-reply-handler
       (lambda (session text)
         (unless (eq? session (eliza-topics-session adapter)) (%eliza-topics-error "foreign stream submission"))
         (eliza-topics-reply adapter text))))
     (eliza-run (eliza-topics-session adapter)))))
