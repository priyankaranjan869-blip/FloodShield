 
import random
from datetime import datetime, timezone

# 1 real minute = 1 simulated hour
SIMULATION_SPEED = 60

# Demonstration scenarios.
# These are illustrative values, not validated hydrological measurements.
SCENARIOS = {
    "normal": {
        "name": "Normal Conditions",
        "rainfall_min": 0,
        "rainfall_max": 5,
        "water_rate_min": -0.005,
        "water_rate_max": 0.005
    },

    "continuous_rain": {
        "name": "Continuous Rainfall",
        "rainfall_min": 10,
        "rainfall_max": 20,
        "water_rate_min": 0.01,
        "water_rate_max": 0.04
    },

    "heavy_rain": {
        "name": "Heavy Rainfall",
        "rainfall_min": 42,
        "rainfall_max": 58,
        "water_rate_min": 0.05,
        "water_rate_max": 0.10
    },

    "rapid_rise": {
        "name": "Rapidly Rising Water",
        "rainfall_min": 72,
        "rainfall_max": 88,
        "water_rate_min": 0.25,
        "water_rate_max": 0.35
    },

    "severe_flood": {
        "name": "Severe Flood Conditions",
        "rainfall_min": 82,
        "rainfall_max": 95,
        "water_rate_min": 0.45,
        "water_rate_max": 0.60
    },

    "receding_water": {
        "name": "Receding Water",
        "rainfall_min": 0,
        "rainfall_max": 5,
        "water_rate_min": -0.65,
        "water_rate_max": -0.50
    }
}


simulation_state = {
    "water_level": 1.20,
    "rainfall": 2.0,
    "scenario": "normal",
    "last_simulated_at": datetime.now(timezone.utc),
    "last_updated": None
}


def set_scenario(scenario_name):

    if scenario_name not in SCENARIOS:
        raise ValueError("Invalid simulation scenario")

    simulation_state["scenario"] = scenario_name

    # Reset the simulation clock when changing scenarios.
    # This prevents a long pause from causing a sudden jump.
    simulation_state["last_simulated_at"] = datetime.now(timezone.utc)

    return {
        "scenario": scenario_name,
        "scenario_name": SCENARIOS[scenario_name]["name"]
    }


def generate_sensor_reading():

    now = datetime.now(timezone.utc)

    previous_level = simulation_state["water_level"]

    elapsed_seconds = (
        now - simulation_state["last_simulated_at"]
    ).total_seconds()

    simulated_hours = (
        elapsed_seconds / 3600
    ) * SIMULATION_SPEED

    # Prevent unusually large jumps after long pauses.
    simulated_hours = min(simulated_hours, 6)

    scenario_name = simulation_state["scenario"]
    scenario = SCENARIOS[scenario_name]

    # Generate rainfall and water movement for this scenario.
    rainfall = random.uniform(
        scenario["rainfall_min"],
        scenario["rainfall_max"]
    )

    water_rate = random.uniform(
        scenario["water_rate_min"],
        scenario["water_rate_max"]
    )

    # Calculate gradual water-level movement.
    water_change = water_rate * simulated_hours

    new_level = previous_level + water_change

    # Keep water level within the simulator's limits.
    new_level = max(0.0, min(new_level, 10.0))

    # Update simulation state.
    simulation_state["water_level"] = round(new_level, 3)
    simulation_state["rainfall"] = round(rainfall, 2)

    simulation_state["last_simulated_at"] = now
    simulation_state["last_updated"] = now.isoformat()

    return {
        "water_level": simulation_state["water_level"],
        "rainfall": simulation_state["rainfall"],

        "previous_water_level": round(previous_level, 3),
        "water_change": round(new_level - previous_level, 3),

        "water_rate_per_hour": round(water_rate, 4),
        "simulated_hours": round(simulated_hours, 3),

        "scenario": scenario_name,
        "scenario_name": scenario["name"],

        "recorded_at": now.isoformat(),
        "data_source": "SIMULATED"
    }


if __name__ == "__main__":

    print("FLOODSHIELD TIME-BASED SIMULATOR")
    print("--------------------------------")
    print("Simulation speed: 1 real minute = 1 simulated hour")
    print()

    for _ in range(10):

        reading = generate_sensor_reading()

        print(
            f"Water Level: {reading['water_level']} m | "
            f"Rainfall: {reading['rainfall']} mm/hour | "
            f"Water Rate: {reading['water_rate_per_hour']} m/hour | "
            f"Scenario: {reading['scenario_name']}"
        )
