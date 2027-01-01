>>SOURCE FORMAT IS FREE
*> A made-up income tax. Written for this project. Not to be shown to the model.
*> Input: income (7 digits), children (1), filing alone or together (1), gifts to charity (5).
identification division.
program-id. tax.
data division.
working-storage section.
01 in-return.
   05 in-income    pic 9(7).
   05 in-children  pic 9.
   05 in-filing    pic 9.
   05 in-gifts     pic 9(5).
01 ws-base         pic 9(7).
01 ws-gifts        pic 9(5).
01 ws-tax          pic s9(7)v99 value 0.
01 ws-help         pic 9(5) value 0.
01 tax-out         pic z(6)9.99.
procedure division.
main-para.
    accept in-return
    perform take-gifts-off
    perform find-tax
    perform help-for-children
    if in-filing = 2
        compute ws-tax = ws-tax * 0.9
    end-if
    move ws-tax to tax-out
    display function trim(tax-out)
    stop run.

take-gifts-off.
*>  Gifts count up to 12,000, and never for more than half of the income.
    move in-gifts to ws-gifts
    if ws-gifts > 12000
        move 12000 to ws-gifts
    end-if
    if ws-gifts * 2 > in-income
        divide in-income by 2 giving ws-gifts
    end-if
    subtract ws-gifts from in-income giving ws-base.

find-tax.
    evaluate true
        when ws-base <= 30000
            move 0 to ws-tax
        when ws-base <= 90000
            compute ws-tax rounded = (ws-base - 30000) * 0.10
        when ws-base <= 250000
            compute ws-tax rounded = 6000 + (ws-base - 90000) * 0.20
        when other
            compute ws-tax rounded = 38000 + (ws-base - 250000) * 0.35
    end-evaluate.

help-for-children.
*>  500 for each child, up to three, and only under 150,000.
    if in-income < 150000
        if in-children > 3
            move 1500 to ws-help
        else
            multiply in-children by 500 giving ws-help
        end-if
    end-if
    if ws-help > ws-tax
        move 0 to ws-tax
    else
        subtract ws-help from ws-tax
    end-if.
