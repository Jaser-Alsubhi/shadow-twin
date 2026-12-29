>>SOURCE FORMAT IS FREE
*> SEALED FILE. Do not read this until your agent has published its rulebook.
identification division.
program-id. parcel.
data division.
working-storage section.
01 in-rec.
   05 in-weight    pic 9(6).
   05 in-zone      pic 9.
   05 in-fragile   pic x.
   05 in-member    pic x.
   05 in-value     pic 9(7).
   05 in-day       pic 9.
01 ws-base         pic 9(7)v99 value 0.
01 ws-extra        pic 9(7)v99 value 0.
01 ws-total        pic 9(7)v99 value 0.
01 ws-kilos        pic 9(4) value 0.
01 ws-over         pic 9(6) value 0.
01 ws-rem          pic 9(4) value 0.
01 ws-rate         pic 9(3)v99 value 0.
01 ws-insure       pic 9(7)v99 value 0.
01 ws-cents        pic 9(9) value 0.
01 ws-out          pic 9(9).
01 ws-status       pic x(6) value "OK".
procedure division.
main-para.
    accept in-rec
    perform check-input
    if ws-status = "OK"
        perform base-price
        perform heavy-price
        perform zone-price
        perform fragile-price
        perform insurance-price
        perform day-price
        perform member-price
        perform final-caps
    end-if
    compute ws-cents = ws-total * 100
    move ws-cents to ws-out
    display function trim(ws-status) " " ws-out
    stop run.

check-input.
    if in-weight = 0
        move "REJECT" to ws-status
    end-if
    if in-zone < 1 or in-zone > 4
        move "REJECT" to ws-status
    end-if
    if in-day < 1 or in-day > 7
        move "REJECT" to ws-status
    end-if
    if in-weight > 70000
        move "REJECT" to ws-status
    end-if
    if in-zone = 4 and in-fragile = "Y" and in-weight > 20000
        move "MANUAL" to ws-status
    end-if.

base-price.
    evaluate true
        when in-weight < 500   move 12.00 to ws-base
        when in-weight <= 2000 move 18.50 to ws-base
        when in-weight < 5000  move 27.00 to ws-base
        when other             move 39.75 to ws-base
    end-evaluate.

heavy-price.
    if in-weight > 10000
        compute ws-over = in-weight - 10000
        divide ws-over by 1000 giving ws-kilos remainder ws-rem
        if ws-rem > 100
            add 1 to ws-kilos
        end-if
        compute ws-base = ws-base + ws-kilos * 2.35
    end-if.

zone-price.
    evaluate in-zone
        when 1 move 1.00 to ws-rate
        when 2 move 1.15 to ws-rate
        when 3 move 1.40 to ws-rate
        when 4 move 1.95 to ws-rate
    end-evaluate
    compute ws-total = ws-base * ws-rate.

fragile-price.
    if in-fragile = "Y"
        if ws-total < 30
            add 7.50 to ws-total
        else
            compute ws-total = ws-total * 1.18
        end-if
    end-if.

insurance-price.
    if in-value > 50000
        compute ws-insure rounded = (in-value - 50000) * 0.00015
        if ws-insure < 2 and in-zone not = 1
            move 2.00 to ws-insure
        end-if
        add ws-insure to ws-total
    end-if.

day-price.
    if in-day = 5
        add 4.25 to ws-total
    end-if
    if in-day = 6 and in-zone > 2
        compute ws-total = ws-total * 1.05
    end-if.

member-price.
    if in-member = "Y" and in-day not = 5
        if in-weight < 5000
            compute ws-total = ws-total * 0.90
        else
            compute ws-total = ws-total * 0.93
        end-if
    end-if.

final-caps.
    if ws-total > 450 and in-member = "Y"
        move 450 to ws-total
    end-if
    compute ws-extra = function integer-part(ws-total * 4) / 4
    if in-zone = 3
        move ws-extra to ws-total
    end-if.
