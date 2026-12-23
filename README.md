# Drone GPS Dashboard

A Python Flask website for viewing drone GPS locations, selecting destinations on a map, and watching live camera streams.

The dashboard can run on a laptop or be hosted on Render.

#Features

- Interactive map using Leaflet and OpenStreetMap
- Search for locations using street addresses
- Enter latitude and longitude manually
- Select a location by clicking the map
- Display live GPS coordinates
- Show the recorded GPS path
- Mark the start and end locations
- View compatible live camera streams
- Deploy the website on Render

# Project Structure

```
DroneDashboardProject/
├── app.py
├── gps_reader.py
├── requirements.txt
├── requirements-reader.txt
├── .gitignore
├── README.md
├── templates/
│   └── index.html
└── static/
    ├── css/
    │   └── style.css
    └── js/
        └── dashboard.js
```

# How It Works

```
Drone GPS
    |
    v
Pixhawk Flight Controller
    |
    v
Python GPS Reader
    |
    v
Flask Backend
    |
    v
Dashboard Map
```

The camera provides a separate video stream that opens in the dashboard.

The website displays GPS data and selected locations. It does not automatically fly or land the drone.



# 1. Requirements

You need

- Python 3
- VS Code
- Git
- Internet connection for map tiles and address search

For real GPS tracking, you also need

- A compatible Pixhawk flight controller
- A GPS module connected to the flight controller
- A computer receiving MAVLink telemetry

For live video, you need a camera and a streaming service that provides a browser-compatible video URL.



## 2. Open the Project

Open `DroneDashboardProject` in VS Code.

Open the terminal using

```

The commands below are for Windows PowerShell.

Check Python

```powershell
python --version
```

Check Git

```powershell
git --version
```

---

#3. Install Python Libraries

Create a virtual environment

```powershell
python -m venv .venv
```

If `.venv` already exists, skip that command.

Install Flask and the website dependencies

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Install GPS reader dependencies

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-reader.txt
```

The GPS reader dependencies are only needed on the computer receiving drone telemetry.



## 4. Enable Address Search

The dashboard uses Geoapify to convert street addresses into latitude and longitude.

1. Open https://www.geoapify.com/
2. Create a project.
3. Obtain a Geocoding API key.
4. Set the key in PowerShell.

```powershell
$env:GEOAPIFY_API_KEY="YOUR_API_KEY"
```

Replace `YOUR_API_KEY` with your actual key.

Set this variable in the same terminal where you start Flask.

Do not put your API key directly into the project files.

### Search Example

Enter

```text
Ramghat Road, Aligarh, Uttar Pradesh, India
```

Click **Search Location**.

Select a matching result.

A road may cover a large area. Zoom in and click the intended point to confirm its coordinates.

---

## 5. Start the Dashboard

Run

```powershell
.\.venv\Scripts\python.exe app.py
```

Open

http://127.0.0.1:5000

You should see the dashboard.

To stop Flask, press

```text
Ctrl + C
```

### Using the Map

- Search for a location name.
- Enter latitude and longitude.
- Click a point on the map.
- View the selected location marker.

GPS can remain disconnected while you use these features.

---

## 6. Connect Real GPS

This section assumes a Pixhawk-compatible flight controller using MAVLink.

The exact connection depends on the hardware.

### Step 1 — Prepare the Hardware

Have the team member responsible for the drone follow the manufacturer's bench-safety procedures.

Keep the aircraft disarmed during the initial test.

Connect the flight controller to the computer using its supported USB connection.

### Step 2 — Find the COM Port

On Windows, open

```text
Device Manager → Ports (COM & LPT)
```

Find the flight controller's COM port.

For example

```text
COM5
```

Use the actual port shown on your computer.

### Step 3 — Start Flask

In terminal 1

```powershell
.\.venv\Scripts\python.exe app.py
```

### Step 4 — Start the GPS Reader

Open a second VS Code terminal.

Run

```powershell
.\.venv\Scripts\python.exe gps_reader.py --port COM5
```

Replace `COM5` with your actual COM port.

The reader expects the flight controller to provide MAVLink heartbeat and GPS messages.

The reader writes the latest GPS reading into

```text
gps.json
```

This file is created automatically.

### Step 5 — Check GPS Data

Open

http://127.0.0.1:5000/api/position

When fresh, valid GPS data is available, the response should look like

```json
{
  "connected": true,
  "position": {
    "lat": 27.89,
    "lon": 78.08,
    "timestamp": 1797940000
  }
}
```

These numbers are examples.

The real coordinates and timestamp come from the GPS reader.

The dashboard should show GPS Connected when valid readings arrive.

### GPS Reader Troubleshooting

| Problem | What to check |
|---|---|
| GPS Disconnected | Check whether the GPS reader is running. |
| GPS file not found | Check whether `gps.json` has been created. |
| Waiting for GPS fix | The reader needs a valid 3D GPS fix. |
| GPS data is stale | The latest reading is too old. Check whether the reader is still running. |
| COM port error | Check the actual COM port and whether another application is using it. |
| No heartbeat | Check whether the selected connection provides MAVLink telemetry. |

Some controllers may not provide `GPS_RAW_INT` on the selected connection. The reader must match the controller's telemetry output.

---

## 7. Connect Live Video

The dashboard supports browser-compatible video, HLS and MJPEG streams.

### Step 1 — Obtain a Stream URL

The camera or companion computer must provide a working video stream.

Examples of URL formats

```text
https://example.com/live.m3u8
```

```text
https://example.com/mjpeg
```

These are examples only.

The dashboard does not create a camera stream automatically.

### Step 2 — Open the Viewer

1. Open the dashboard.
2. Click **Open Live Video**.
3. Enter the actual stream URL.
4. Select HLS / Video or MJPEG.
5. Click **Connect Camera**.

### If Video Does Not Play

Check that

- The stream URL is correct.
- The camera streaming application is running.
- The browser can reach the stream.
- The stream format is supported.
- An HTTPS dashboard uses a compatible HTTPS stream.

A camera connected to another computer may need a separately hosted streaming service before the dashboard can access it remotely.

---

## 8. How GPS Tracking Works

The dashboard receives successive GPS readings.

- Start location is the first valid recorded position.
- Current position is the latest valid reading.
- The blue line shows the recorded GPS points.
- Finish Tracking marks the last recorded position as the end.
- New Session clears the browser's current recording.

GPS readings have limited accuracy.

The recorded line connects received points. It may not show the exact movement between readings.

The recording is stored in browser memory and is cleared when the page is refreshed.

---

## 9. Deploy on Render

First upload the project to GitHub.

Then

1. Open https://render.com/
2. Select **New → Web Service**.
3. Connect your GitHub repository.
4. Choose Python as the runtime.

Use these settings.

| Setting | Value |
|---|---|
| Build Command | `pip install -r requirements.txt` |
| Start Command | `gunicorn app:app --bind 0.0.0.0:$PORT` |

### Render Environment Variables

Add the following under the service's Environment settings.

| Variable | Purpose |
|---|---|
| `GEOAPIFY_API_KEY` | Enables address search |
| `GPS_FEED_URL` | Reads an existing remote GPS JSON feed |

Set `GPS_FEED_URL` only when your team has a working remote telemetry endpoint.

### Important GPS Limitation

Render cannot directly access a teammate's USB port or local `gps.json`.

For remote GPS tracking, the team needs a telemetry service that receives the drone's data and provides a JSON endpoint reachable by Render.

The endpoint must return

```json
{
  "valid": true,
  "lat": 27.89,
  "lon": 78.08,
  "timestamp": 1797940000
}
```

The timestamp must be current.

The local GPS reader does not upload data to Render by itself. Remote telemetry transport is a separate integration.

### Render Video

Enter the working browser-accessible stream URL in the dashboard's video viewer.

A stream available only on the teammate's local network may not work from another location.

---

## 10. Project File Guide

| File | Purpose |
|---|---|
| `app.py` | Flask backend, GPS API and address search |
| `gps_reader.py` | Reads local MAVLink GPS telemetry |
| `requirements.txt` | Website Python libraries |
| `requirements-reader.txt` | GPS reader Python libraries |
| `templates/index.html` | Dashboard layout |
| `static/css/style.css` | Dashboard design |
| `static/js/dashboard.js` | Map, forms, GPS display and video viewer |
| `gps.json` | Latest local GPS reading, generated by the reader |

---

## 11. GitHub Commands

From the project folder

```powershell
git status
```

Add your changes

```powershell
git add .
```

Commit

```powershell
git commit -m "Update drone dashboard"
```

Push to the connected GitHub repository

```powershell
git push
```

Keep API keys, `.venv`, `.env` and generated GPS files out of the repository.



## 12. Team Responsibilities

#Dashboard Developer

- Maintain Flask and the dashboard UI.
- Test address search and map selection.
- Maintain the Render deployment.

#Hardware Teammate

- Confirm the flight controller and GPS hardware.
- Verify read-only GPS telemetry.
- Provide a working camera stream.
- Coordinate the remote telemetry service with the dashboard developer.

#Flight Testing

The dashboard is for monitoring and location visualization.

Real flight and landing require a separately validated flight-control system and supervised testing.



# Current Limitations

- Real GPS requires a working telemetry source.
- Remote GPS requires an additional telemetry service.
- Live video requires an existing camera stream.
- Address search accuracy depends on mapped address data.
- MATLAB route integration is not included in the current dashboard.
- Automatic drone movement and landing are not implemented.

## Useful Documentation

- Flask — https://flask.palletsprojects.com/
- Render — https://render.com/docs/deploy-flask
- Leaflet — https://leafletjs.com/
- MAVLink — https://mavlink.io/
- Geoapify — https://apidocs.geoapify.com/docs/geocoding/