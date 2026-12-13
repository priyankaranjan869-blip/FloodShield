
def calculate_flood_risk(water_level, rainfall):

    # Prototype thresholds for simulated data
    if water_level >= 4.0 or rainfall >= 100:
        risk = "CRITICAL"

    elif water_level >= 3.0 or rainfall >= 70:
        risk = "HIGH"

    elif water_level >= 2.0 or rainfall >= 40:
        risk = "MODERATE"

    else:
        risk = "LOW"

    return {
        "water_level": water_level,
        "rainfall": rainfall,
        "risk_level": risk
    }
