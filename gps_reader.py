import argparse
import json
import os
import time
from pathlib import Path

from pymavlink import mavutil


parser = argparse.ArgumentParser()

parser.add_argument(
    "--port",
    required=True,
    help="Serial port, for example COM5"
)

parser.add_argument(
    "--baud",
    type=int,
    default=115200
)

args = parser.parse_args()

output = Path(__file__).resolve().parent / "gps.json"
temporary = output.with_suffix(".json.tmp")


def write_reading(data):

    temporary.write_text(
        json.dumps(data),
        encoding="utf-8"
    )

    os.replace(temporary, output)


print("Opening telemetry connection...")

connection = mavutil.mavlink_connection(
    args.port,
    baud=args.baud
)

print("Waiting for flight controller heartbeat...")

system_id = None
component_id = None
deadline = time.monotonic() + 30

try:

    while time.monotonic() < deadline:

        message = connection.recv_match(
            type="HEARTBEAT",
            blocking=True,
            timeout=1
        )

        if message is None:
            continue

        if (
            message.autopilot
            != mavutil.mavlink.MAV_AUTOPILOT_INVALID
        ):

            system_id = message.get_srcSystem()
            component_id = message.get_srcComponent()
            break

    if system_id is None:
        raise RuntimeError("No autopilot heartbeat received.")

    print("Flight controller detected.")
    print("Waiting for GPS fix...")

    while True:

        message = connection.recv_match(
            type="GPS_RAW_INT",
            blocking=True,
            timeout=2
        )

        if message is None:
            continue

        if message.get_srcSystem() != system_id:
            continue

        if message.get_srcComponent() != component_id:
            continue

        if message.fix_type < 3:

            write_reading({
                "valid": False,
                "timestamp": time.time()
            })

            print("Waiting for a 3D GPS fix...")
            continue

        latitude = message.lat / 10000000
        longitude = message.lon / 10000000

        if not (
            -90 <= latitude <= 90
            and -180 <= longitude <= 180
        ):
            continue

        reading = {
            "valid": True,
            "lat": latitude,
            "lon": longitude,
            "timestamp": time.time(),
            "fix_type": message.fix_type
        }

        write_reading(reading)

        print(
            f"GPS: {latitude:.7f}, "
            f"{longitude:.7f}"
        )

except KeyboardInterrupt:

    print("\nGPS reader stopped.")

finally:

    connection.close()