 
import sqlite3
from pathlib import Path
from datetime import datetime, timezone

DATABASE_PATH = Path(__file__).parent / "floodshield.db"


def initialize_database():
    connection = sqlite3.connect(DATABASE_PATH)
    cursor = connection.cursor()

    # Create the table if it does not exist
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS sensor_readings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            water_level REAL NOT NULL,
            rainfall REAL NOT NULL,
            risk_level TEXT NOT NULL,
            recorded_at TEXT NOT NULL,
            data_source TEXT NOT NULL DEFAULT 'SIMULATED'
        )
    """)

    # Safely upgrade an existing database
    cursor.execute("PRAGMA table_info(sensor_readings)")
    columns = [column[1] for column in cursor.fetchall()]

    if "data_source" not in columns:
        cursor.execute("""
            ALTER TABLE sensor_readings
            ADD COLUMN data_source TEXT NOT NULL DEFAULT 'SIMULATED'
        """)

    connection.commit()
    connection.close()


def save_reading(
    water_level,
    rainfall,
    risk_level,
    data_source="SIMULATED"
):
    connection = sqlite3.connect(DATABASE_PATH)
    cursor = connection.cursor()

    recorded_at = datetime.now(timezone.utc).isoformat()

    cursor.execute("""
        INSERT INTO sensor_readings
        (water_level, rainfall, risk_level, recorded_at, data_source)
        VALUES (?, ?, ?, ?, ?)
    """, (
        water_level,
        rainfall,
        risk_level,
        recorded_at,
        data_source
    ))

    connection.commit()
    connection.close()


def get_all_readings(limit=20):
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    cursor = connection.cursor()

    cursor.execute("""
        SELECT * FROM sensor_readings
        ORDER BY id DESC
        LIMIT ?
    """, (limit,))

    readings = [dict(row) for row in cursor.fetchall()]

    connection.close()
    return readings
