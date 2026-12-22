;;; Generated from frozen independent reference records and owner-approved policy.
;;; Do not replace expected values with outputs from the expert implementation.
(define-test g4-documented-round
  (%expert-g4-case "documented-round" "round(2.567,2)" #t 5787125521171087/2251799813685248 #f))
(define-test g4-documented-conversion
  (%expert-g4-case "documented-conversion" "round(divide(multiply(subtract(50.72,32),5),9),6)" #t 5854679515581645/562949953421312 #f))
(define-test g4-positive-half-even
  (%expert-g4-case "positive-half-even" "round(2.5,0)" #t 6755399441055744/2251799813685248 #f))
(define-test g4-positive-half-odd
  (%expert-g4-case "positive-half-odd" "round(3.5,0)" #t 4503599627370496/1125899906842624 #f))
(define-test g4-negative-half-even
  (%expert-g4-case "negative-half-even" "round(-2.5,0)" #t -6755399441055744/2251799813685248 #f))
(define-test g4-negative-half-odd
  (%expert-g4-case "negative-half-odd" "round(-3.5,0)" #t -4503599627370496/1125899906842624 #f))
(define-test g4-positive-small-half
  (%expert-g4-case "positive-small-half" "round(0.5,0)" #t 4503599627370496/4503599627370496 #f))
(define-test g4-negative-small-half
  (%expert-g4-case "negative-small-half" "round(-0.5,0)" #t -4503599627370496/4503599627370496 #f))
(define-test g4-below-half
  (%expert-g4-case "below-half" "round(2.4999999999999996,0)" #t 4503599627370496/2251799813685248 #f))
(define-test g4-above-half
  (%expert-g4-case "above-half" "round(2.5000000000000004,0)" #t 6755399441055744/2251799813685248 #f))
(define-test g4-negative-below-half
  (%expert-g4-case "negative-below-half" "round(-2.4999999999999996,0)" #t -4503599627370496/2251799813685248 #f))
(define-test g4-negative-above-half
  (%expert-g4-case "negative-above-half" "round(-2.5000000000000004,0)" #t -6755399441055744/2251799813685248 #f))
(define-test g4-decimal-1-005
  (%expert-g4-case "decimal-1-005" "round(1.005,2)" #t 4503599627370496/4503599627370496 #f))
(define-test g4-decimal-negative-1-005
  (%expert-g4-case "decimal-negative-1-005" "round(-1.005,2)" #t -4503599627370496/4503599627370496 #f))
(define-test g4-decimal-2-675
  (%expert-g4-case "decimal-2-675" "round(2.675,2)" #t 6034823500676465/2251799813685248 #f))
(define-test g4-decimal-negative-2-675
  (%expert-g4-case "decimal-negative-2-675" "round(-2.675,2)" #t -6034823500676465/2251799813685248 #f))
(define-test g4-tens-half
  (%expert-g4-case "tens-half" "round(125,-1)" #t 4573968371548160/35184372088832 #f))
(define-test g4-negative-tens-half
  (%expert-g4-case "negative-tens-half" "round(-125,-1)" #t -4573968371548160/35184372088832 #f))
(define-test g4-hundreds-half
  (%expert-g4-case "hundreds-half" "round(250,-2)" #t 5277655813324800/17592186044416 #f))
(define-test g4-negative-hundreds-half
  (%expert-g4-case "negative-hundreds-half" "round(-250,-2)" #t -5277655813324800/17592186044416 #f))
(define-test g4-fractional-positive-places
  (%expert-g4-case "fractional-positive-places" "round(2.567,1.9)" #f 0 #f))
(define-test g4-fractional-negative-places
  (%expert-g4-case "fractional-negative-places" "round(125,-1.9)" #f 0 #f))
(define-test g4-precision-12
  (%expert-g4-case "precision-12" "round(1.2345678901234567,12)" #t 5559999489921522/4503599627370496 #f))
(define-test g4-precision-13
  (%expert-g4-case "precision-13" "round(1.2345678901234567,13)" #f 0 #f))
(define-test g4-precision-15
  (%expert-g4-case "precision-15" "round(1.2345678901234567,15)" #f 0 #f))
(define-test g4-precision-16
  (%expert-g4-case "precision-16" "round(1.2345678901234567,16)" #f 0 #f))
(define-test g4-precision-100
  (%expert-g4-case "precision-100" "round(1.2345678901234567,100)" #f 0 #f))
(define-test g4-precision-minus-12
  (%expert-g4-case "precision-minus-12" "round(1500000000000,-12)" #t 8192000000000000/4096 #f))
(define-test g4-precision-minus-13
  (%expert-g4-case "precision-minus-13" "round(15000000000000,-13)" #f 0 #f))
(define-test g4-precision-minus-400
  (%expert-g4-case "precision-minus-400" "round(1,-400)" #f 0 #f))
(define-test g4-large-finite
  (%expert-g4-case "large-finite" "round(1e100,2)" #t 10000000000000000159028911097599180468360808563945281389781327557747838772170381060813469985856815104 #f))
(define-test g4-small-finite
  (%expert-g4-case "small-finite" "round(1e-100,12)" #t 0 #f))
(define-test g4-zero
  (%expert-g4-case "zero" "round(0,2)" #t 0 #f))
(define-test g4-negative-zero
  (%expert-g4-case "negative-zero" "round(-0.0,2)" #t 0 #f))
(define-test g4-unresolved-value
  (%expert-g4-case "unresolved-value" "round(?x,2)" #f 0 #t))
(define-test g4-unresolved-places
  (%expert-g4-case "unresolved-places" "round(2.567,?p)" #f 0 #t))
(define-test g4-text-value
  (%expert-g4-case "text-value" "round(\"2.567\",2)" #f 0 #f))
(define-test g4-text-places
  (%expert-g4-case "text-places" "round(2.567,\"2\")" #f 0 #f))
(define-test g4-division-zero
  (%expert-g4-case "division-zero" "round(divide(1,0),2)" #f 0 #f))
(define-test g4-nested-arithmetic
  (%expert-g4-case "nested-arithmetic" "round(add(divide(1,3),multiply(2,3)),6)" #t 7130699034703316/1125899906842624 #f))
