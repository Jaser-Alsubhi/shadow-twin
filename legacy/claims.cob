>>SOURCE FORMAT IS FREE
*> Decides a car insurance claim. Written for this project. Not to be shown to the model.
*> Input: claim (6 digits), car age in years (2), driver age (2), earlier claims (1), days until reported (3).
identification division.
program-id. claims.
data division.
working-storage section.
01 in-claim-rec.
   05 in-claim    pic 9(6).
   05 in-car      pic 9(2).
   05 in-driver   pic 9(2).
   05 in-earlier  pic 9.
   05 in-days     pic 9(3).
01 ws-excess      pic 9(6) value 500.
01 ws-paid        pic 9(6) value 0.
01 ws-share       pic 9v99 value 1.
01 ws-answer      pic x(6) value "PAY".
01 paid-out       pic z(5)9.
procedure division.
main-para.
    accept in-claim-rec
    if in-days > 30 and in-claim < 10000
        move "REFUSE" to ws-answer
    end-if
    if in-days > 90 or in-earlier > 5
        move "REFUSE" to ws-answer
    end-if
    if ws-answer not = "REFUSE"
        perform find-excess
        perform find-share
        perform find-payment
    end-if
    move ws-paid to paid-out
    display function trim(ws-answer) " " function trim(paid-out)
    stop run.

find-excess.
    if in-driver < 23
        add 1000 to ws-excess
    end-if
    compute ws-excess = ws-excess + in-earlier * 250
    if in-earlier = 0 and in-driver >= 23
        move 250 to ws-excess
    end-if.

find-share.
    evaluate true
        when in-car <= 3  move 1.00 to ws-share
        when in-car <= 8  move 0.85 to ws-share
        when in-car <= 15 move 0.60 to ws-share
        when other        move 0.40 to ws-share
    end-evaluate.

find-payment.
    if in-claim > ws-excess
        compute ws-paid = (in-claim - ws-excess) * ws-share
    end-if
    if ws-paid > 50000
        move "MANUAL" to ws-answer
    end-if
    if ws-paid = 0
        move "REFUSE" to ws-answer
    end-if.
