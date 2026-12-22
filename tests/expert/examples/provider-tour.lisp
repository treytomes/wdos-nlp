;;; Finite canned example. Import is quiet; execution uses no network, credential or output file.
(require "../../../nlp/expert/services/online.lisp")
(define %provider-tour-root
  (string-join (reverse (cdr (reverse (string-split (current-load-path) #\/)))) "/"))
(define (expert-provider-fixture-tour! output)
  "Fresh owned VM tour with honest fixture sources, fixed weather units/time/CF and no live HTTP."
  (let* ((ip (expert-provider-declaration (expert-service-read
           (%svc-file-text (string-append %provider-tour-root "/../../../nlp/expert/services/providers/ipwhois.grfon")))))
         (weather (expert-provider-declaration (expert-service-read
           (%svc-file-text (string-append %provider-tour-root "/../../../nlp/expert/services/providers/openmeteo.grfon")))))
         (location-json (json-read (%svc-file-text (string-append %provider-tour-root "/provider-ip.json"))))
         (weather-json (json-read (%svc-file-text (string-append %provider-tour-root "/provider-weather.json")))))
    ;; These are canned documents, not live observations from those real services.
    (hash-table-set! ip "service" "fixture-ipwhois")
    (hash-table-set! weather "service" "fixture-openmeteo")
    (let ((s (expert-session-open)))
      (dynamic-wind (lambda () #f)
        (lambda ()
          (let* ((ctx (expert-provider-open s (vector ip weather)
                   (lambda (prepared timeout)
                     (%svc-map "ok" #t "status" 200 "json"
                       (if (string-search (%svc-get prepared "url") "ipwho.is") location-json weather-json)))
                   (lambda () (make-hash-table)) "2026-12-18" #t))
                 (text (open-output-string)))
            (expert-provider-where! ctx text)
            (let* ((location (%provider-held (%expert-session-claims s) "session" "has-location" "2026-12-18" #t))
                   (place (caddar location)))
              (unless (and (%svc-get (expert-provider-acquire! ctx (list place 'has-temperature-2m '?t)) "ok")
                           (%svc-get (expert-provider-acquire! ctx (list place 'has-precipitation '?rain)) "ok"))
                (error "provider fixture did not answer"))
              (for-each (lambda (c)
                (when (and (cadddr c) (equal? (car (cadddr c)) "fixture-openmeteo/forecast"))
                  (display (%expert-domain-write-fact (cons 'domain-claim c)) text) (newline text)))
                (%expert-session-claims s)))
            (display "Canned fixture tour, not live location or weather.\n" output)
            (display (get-output-string text) output) 'complete))
        (lambda () (expert-session-close! s))))))
(when (main-module?) (expert-provider-fixture-tour! (current-output-port)))
