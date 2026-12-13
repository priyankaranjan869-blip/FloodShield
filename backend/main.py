 
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from risk_engine import calculate_flood_risk
from sensor_simulator import (
    generate_sensor_reading,
    set_scenario,
    SCENARIOS
)
from database import (
    initialize_database,
    save_reading,
    get_all_readings
)

app = FastAPI(
    title="FloodShield API",
    description="Smart Flood Monitoring and Early Warning System",
    version="1.4.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

initialize_database()


@app.get("/")
def home():
    return {
        "project": "FloodShield",
        "status": "Running",
        "message": "Welcome to FloodShield!"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


class SensorData(BaseModel):
    water_level: float = Field(ge=0, le=10)
    rainfall: float = Field(ge=0, le=500)


# MANUAL SENSOR ANALYSIS
@app.post("/analyze")
def analyze_flood(data: SensorData):

    result = calculate_flood_risk(
        data.water_level,
        data.rainfall
    )

    save_reading(
        result["water_level"],
        result["rainfall"],
        result["risk_level"],
        data_source="MANUAL"
    )

    return {
        **result,
        "data_source": "MANUAL",
        "message": "Manual sensor reading analyzed and saved successfully"
    }


# AVAILABLE SIMULATION SCENARIOS
@app.get("/scenarios")
def get_scenarios():
    return {
        "available_scenarios": [
            {
                "id": scenario_id,
                "name": details["name"]
            }
            for scenario_id, details in SCENARIOS.items()
        ]
    }


# CHANGE SIMULATION SCENARIO
@app.post("/scenario/{scenario_name}")
def change_scenario(scenario_name: str):
    try:
        return set_scenario(scenario_name)
    except ValueError:
        raise HTTPException(
            status_code=404,
            detail="Scenario not found"
        )


# SIMULATED SENSOR READINGS
@app.get("/simulate")
def simulate_flood():

    reading = generate_sensor_reading()

    result = calculate_flood_risk(
        reading["water_level"],
        reading["rainfall"]
    )

    save_reading(
        result["water_level"],
        result["rainfall"],
        result["risk_level"],
        data_source="SIMULATED"
    )

    return {
        **result,
        "previous_water_level": reading["previous_water_level"],
        "water_change": reading["water_change"],
        "water_rate_per_hour": reading["water_rate_per_hour"],
        "simulated_hours": reading["simulated_hours"],
        "scenario": reading["scenario"],
        "scenario_name": reading["scenario_name"],
        "recorded_at": reading["recorded_at"],
        "data_source": "SIMULATED"
    }


# LATEST SENSOR HISTORY
@app.get("/readings")
def view_readings(
    limit: int = Query(default=20, ge=1, le=100)
):
    return get_all_readings(limit)
