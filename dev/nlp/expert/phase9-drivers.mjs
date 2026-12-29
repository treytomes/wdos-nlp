/** Independent corpus renderers; expected values are never taken from either engine. */
const ms=text=>'"'+text.replaceAll('"','""').replaceAll('\n','" + char(10) + "')+'"';
export function referenceDriver(c) {
  const prelude=`import "temporal"
import "triples"
import "knowledge"
import "rule"
d = globals["temporal"]
t = globals["triples"]
k = globals["knowledge"]
t.today = {"year":2026,"month":12,"day":17}
`;
  const body=c.reference??`
facts = k.parseFacts(t, (${ms(c.facts)}).split(char(10)))
rules = k.parseRules(t, (${ms(c.rules)}).split(char(10)))
goal = k.parseFact(t, ${ms(c.query)})
answers = t.proveGoals(goal, facts, rules, 8)
if answers.len != 1 then
  print "P9 BAD-COUNT " + answers.len
else
  a = answers[0]
  source = "none"
  if a.source != null then source = a.source
  result = str(a.confidence) + "|" + a.at + "|" + source
end if
`;
  return prelude+body+`\nprint "P9 ${c.id} " + result\nprint "P9 END"\n`;
}
export function targetDriver(c) {
  const body=c.target??`
(define s (expert-session-open))
(for-each (lambda (line) (expert-session-assert! s line)) (string-split ${JSON.stringify(c.facts)} #\\newline))
${c.rules?`(expert-session-rule! s ${JSON.stringify(c.rules)})`:''}
(define answers (expert-session-answers s ${JSON.stringify(c.query)} 'reference))
(unless (= (length answers) 1) (error "independent answer count"))
(define claim (expert-answer-claim (car answers)))
(define result (string-append (number->string (* 100 (caddr claim))) "|" (cadr claim) "|"
  (if (cadddr claim) (car (cadddr claim)) "none")))
(expert-session-close! s)
`;
  return `(require "/home/nlp/expert/session/init.lisp")\n`+body+
    `\n(display "P9 ${c.id} ") (display result) (newline)\n(display "P9 END") (newline)\n`;
}
