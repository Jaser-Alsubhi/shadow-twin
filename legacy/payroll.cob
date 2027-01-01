>>SOURCE FORMAT IS FREE
*> Monthly pay with a running total for the year. Written for this project. Not to be shown to the model.
*> One month per line: basic pay (5 digits), extra hours (2), shift (1 day, 2 evening, 3 night).
identification division.
program-id. payroll.
data division.
working-storage section.
01 line-in      pic x(8).
01 in-month redefines line-in.
   05 in-basic  pic 9(5).
   05 in-hours  pic 9(2).
   05 in-shift  pic 9.
01 ws-hourly    pic 9(5)v99.
01 ws-pay       pic 9(7)v99.
01 ws-fund      pic 9(5)v99.
01 ws-funded    pic 9(7)v99 value 0.
01 ws-year      pic 9(9)v99 value 0.
01 ws-months    pic 99 value 0.
01 pay-out      pic z(6)9.99.
01 finished     pic x value "N".
   88 no-more   value "Y".
procedure division.
main-para.
    perform until no-more
        move spaces to line-in
        accept line-in
            on exception set no-more to true
        end-accept
        if line-in = spaces
            set no-more to true
        else
            perform pay-month
        end-if
    end-perform
    stop run.

pay-month.
    add 1 to ws-months
    compute ws-hourly = in-basic / 240
    move in-basic to ws-pay
    perform extra-hours
    perform shift-money
    perform fund-money
    if ws-months = 12
        add 500 to ws-pay
    end-if
    add ws-pay to ws-year
    move ws-pay to pay-out
    display function trim(pay-out).

extra-hours.
    if in-hours > 40
        compute ws-pay = ws-pay + 40 * ws-hourly * 1.5 + (in-hours - 40) * ws-hourly * 2
    else
        compute ws-pay = ws-pay + in-hours * ws-hourly * 1.5
    end-if.

shift-money.
    evaluate in-shift
        when 2     add 350 to ws-pay
        when 3     compute ws-pay = ws-pay + in-basic * 0.12
        when other continue
    end-evaluate.

fund-money.
*>  The fund takes 9.75 in a hundred until it has taken 9,000 in the year.
    compute ws-fund rounded = in-basic * 0.0975
    if ws-funded + ws-fund > 9000
        compute ws-fund = 9000 - ws-funded
    end-if
    add ws-fund to ws-funded
    subtract ws-fund from ws-pay.
