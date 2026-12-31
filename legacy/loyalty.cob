>>SOURCE FORMAT IS FREE
*> A program with memory, written for this project. Not to be shown to the model.
*> Reads one order amount per line (6 digits, halalas) until the input ends.
identification division.
program-id. loyalty.
data division.
working-storage section.
01 line-in    pic x(6).
01 amount     pic 9(6).
01 spent      pic 9(9) value 0.
01 orders     pic 9(4) value 0.
01 price      pic 9(9).
01 price-out  pic z(8)9.
01 finished   pic x value "N".
procedure division.
    perform until finished = "Y"
        move spaces to line-in
        accept line-in
            on exception move "Y" to finished
        end-accept
        if line-in = spaces
            move "Y" to finished
        else
            perform price-order
        end-if
    end-perform
    stop run.

price-order.
    move line-in to amount
    move amount to price
    add 1 to orders
    if spent >= 200000
        compute price = price * 92 / 100
    end-if
    if function mod(orders, 4) = 0 and price >= 1500
        subtract 1500 from price
    end-if
    add price to spent
    move price to price-out
    display function trim(price-out).
