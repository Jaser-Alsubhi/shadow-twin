import math

def price_parcel(weight_g: int, zone: int, fragile: bool, member: bool, value: int, day: int):
    # Rule 1: Special manual check for heavy fragile packages in zone 4
    if zone == 4 and fragile and weight_g > 20000:
        return ("MANUAL", 0)

    # Rule 2: Validation / Reject conditions
    if zone not in (1, 2, 3, 4):
        return ("REJECT", 0)
    if day not in (1, 2, 3, 4, 5, 6, 7):
        return ("REJECT", 0)
    if weight_g <= 0 or weight_g > 70000:
        return ("REJECT", 0)

    # Rule 3: Base tier shipping cost
    if weight_g < 500:
        tier_cost = 1200
    elif weight_g <= 2000:
        tier_cost = 1850
    elif weight_g < 5000:
        tier_cost = 2700
    elif weight_g <= 10100:
        tier_cost = 3975
    else:
        extra_kg = math.ceil((weight_g - 10100) / 1000)
        tier_cost = 3975 + extra_kg * 235

    # Rule 4: Zone multiplier (integer arithmetic to avoid float inaccuracies)
    zone_multipliers = {1: 100, 2: 115, 3: 140, 4: 195}
    base_cost = (tier_cost * zone_multipliers[zone]) // 100

    # Rule 5: Fragile surcharge
    if fragile:
        if base_cost < 3000:
            base_cost += 750
        else:
            base_cost += (base_cost * 18) // 100

    # Rule 6: Declared value fee (1.5% rounded to nearest integer)
    if value > 50000:
        insurance = ((value - 50000) * 15 + 500) // 1000
    else:
        insurance = 0

    subtotal = base_cost + insurance

    # Rule 7: Day surcharges
    if day == 5:
        subtotal += 425
    elif day == 6 and zone in (3, 4):
        subtotal = (subtotal * 105) // 100

    # Rule 8: Member discount & price cap
    final_price = subtotal
    if member:
        if day != 5:
            multiplier_num = 90 if weight_g < 5000 else 93
            final_price = (final_price * multiplier_num) // 100
        if final_price > 45000:
            final_price = 45000

    # Rule 9: Zone 3 rounding down to nearest multiple of 25 halalas
    if zone == 3:
        final_price = (final_price // 25) * 25

    return ("OK", int(final_price))
