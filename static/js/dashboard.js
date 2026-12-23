const el = id => document.getElementById(id);

const map = L.map("map").setView(
    [12.9716, 77.5946],
    13
);

L.tileLayer(
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19
    }
).addTo(map);

let selectedMarker = null;

function selectLocation(lat, lon, name) {

    if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 || lat > 90 ||
        lon < -180 || lon > 180
    ) {

        el("location-message").textContent =
            "Invalid coordinates.";

        return;
    }

    if (selectedMarker) {
        map.removeLayer(selectedMarker);
    }

    selectedMarker = L.circleMarker(
        [lat, lon],
        {
            radius: 9,
            color: "white",
            fillColor: "#8b5cf6",
            fillOpacity: 1
        }
    ).addTo(map);

    const label = document.createElement("span");
    label.textContent = name;

    selectedMarker.bindPopup(label);

    map.setView([lat, lon], 16);

    el("latitude").value = lat.toFixed(6);
    el("longitude").value = lon.toFixed(6);

    el("location-message").textContent =
        "Selected: " + name;
}

el("coordinate-form").addEventListener(
    "submit",
    function(event) {

        event.preventDefault();

        const lat = Number(el("latitude").value);
        const lon = Number(el("longitude").value);

        selectLocation(
            lat,
            lon,
            "Entered coordinates"
        );
    }
);

map.on("click", function(event) {

    selectLocation(
        event.latlng.lat,
        event.latlng.lng,
        "Map selection"
    );
});

el("search-form").addEventListener(
    "submit",
    async function(event) {

        event.preventDefault();

        const query = el("place-name").value.trim();
        const results = el("search-results");

        results.replaceChildren();

        el("location-message").textContent =
            "Searching...";

        try {

            const response = await fetch(
                "/api/search?q=" +
                encodeURIComponent(query)
            );

            const places = await response.json();

            if (!response.ok) {
                throw new Error(
                    places.error || "Search failed"
                );
            }

            if (places.length === 0) {

                el("location-message").textContent =
                    "No matches. Try coordinates or click the map.";

                return;
            }

            for (const place of places) {

                const button =
                    document.createElement("button");

                button.type = "button";
                button.className = "secondary";
                button.textContent = place.name;

                button.onclick = function() {

                    selectLocation(
                        place.lat,
                        place.lon,
                        place.name
                    );

                    results.replaceChildren();
                };

                results.appendChild(button);
            }

            el("location-message").textContent =
                "Choose a matching location.";

        } catch (error) {

            el("location-message").textContent =
                error.message;
        }
    }
);
let startPoint = null;
let endPoint = null;

let startMarker = null;
let endMarker = null;
let currentMarker = null;

let pathLine = null;

let segments = [];

let recording = true;
let newSegment = true;

let lastTimestamp = null;
let session = 0;

function redMarker(point, label) {

    return L.circleMarker(
        point,
        {
            radius: 9,
            color: "white",
            weight: 2,
            fillColor: "#ef4444",
            fillOpacity: 1
        }
    ).addTo(map).bindPopup(label);
}

function formatPoint(point) {

    return (
        point[0].toFixed(6) +
        ", " +
        point[1].toFixed(6)
    );
}

function recordGPS(gps) {

    const point = [
        gps.lat,
        gps.lon
    ];

    if (gps.timestamp === lastTimestamp) {
        return;
    }

    lastTimestamp = gps.timestamp;

    if (!startPoint) {

        startPoint = point;

        startMarker = redMarker(
            point,
            "Start location"
        );

        el("start-location").textContent =
            "Start: " + formatPoint(point);

        map.setView(point, 16);
    }

    endPoint = point;

    if (newSegment) {

        segments.push([]);
        newSegment = false;
    }

    segments[segments.length - 1].push(point);

    if (!pathLine) {

        pathLine = L.polyline(
            segments,
            {
                color: "#2563eb",
                weight: 5
            }
        ).addTo(map);

    } else {

        pathLine.setLatLngs(segments);
    }

    if (!currentMarker) {

        currentMarker = L.circleMarker(
            point,
            {
                radius: 6,
                color: "#ffffff",
                fillColor: "#f59e0b",
                fillOpacity: 1
            }
        ).addTo(map);

        currentMarker.bindPopup(
            "Current GPS position"
        );

    } else {

        currentMarker.setLatLng(point);

        if (!map.hasLayer(currentMarker)) {
            currentMarker.addTo(map);
        }
    }
}

async function updateGPS() {

    const currentSession = session;

    try {

        const response = await fetch(
            "/api/position",
            {
                cache: "no-store"
            }
        );

        const data = await response.json();

        if (!response.ok || !data.connected) {

            throw new Error(
                data.message || "GPS unavailable"
            );
        }

        const gps = data.position;

        el("gps-status").textContent =
            "GPS Connected";

        el("gps-status").classList.add(
            "connected"
        );

        el("gps-message").textContent =
            recording
                ? "Recording GPS path"
                : "GPS available · Recording finished";

        el("live-lat").textContent =
            gps.lat.toFixed(6);

        el("live-lon").textContent =
            gps.lon.toFixed(6);

        if (
            recording &&
            currentSession === session
        ) {

            recordGPS(gps);
        }

    } catch (error) {

        el("gps-status").textContent =
            "GPS Disconnected";

        el("gps-status").classList.remove(
            "connected"
        );

        el("gps-message").textContent =
            error.message;

        el("live-lat").textContent = "—";
        el("live-lon").textContent = "—";

        newSegment = true;

        if (
            currentMarker &&
            map.hasLayer(currentMarker)
        ) {

            map.removeLayer(currentMarker);
        }
    }
}

async function pollGPS() {

    await updateGPS();

    setTimeout(
        pollGPS,
        2000
    );
}

pollGPS();

el("finish-track").onclick = function() {

    if (!endPoint || !recording) {
        return;
    }

    recording = false;

    if (currentMarker) {
        map.removeLayer(currentMarker);
        currentMarker = null;
    }

    endMarker = redMarker(
        endPoint,
        "End location"
    );

    el("end-location").textContent =
        "End: " + formatPoint(endPoint);

    el("gps-message").textContent =
        "Tracking finished";

    if (pathLine) {

        map.fitBounds(
            pathLine.getBounds(),
            {
                padding: [30, 30],
                maxZoom: 17
            }
        );
    }
};

el("reset-track").onclick = function() {

    session += 1;

    for (const marker of [
        startMarker,
        endMarker,
        currentMarker,
        pathLine
    ]) {

        if (marker && map.hasLayer(marker)) {
            map.removeLayer(marker);
        }
    }

    startMarker = null;
    endMarker = null;
    currentMarker = null;
    pathLine = null;

    startPoint = null;
    endPoint = null;

    segments = [];

    lastTimestamp = null;
    newSegment = true;
    recording = true;

    el("start-location").textContent =
        "Start: —";

    el("end-location").textContent =
        "End: —";
};
const dialog = el("video-dialog");
const video = el("camera-video");
const image = el("camera-image");

let hls = null;

el("open-video").onclick = function() {

    dialog.showModal();
};

function clearVideo() {

    stopVideoRecording();

    if (hls) {
        hls.destroy();
        hls = null;
    }

    video.pause();
    video.removeAttribute("src");
    video.load();

    image.removeAttribute("src");
    image.hidden = true;
    video.hidden = false;
}

el("close-video").onclick = function() {

    dialog.close();
};

dialog.addEventListener(
    "close",
    clearVideo
);

el("video-form").onsubmit = async function(event) {

    event.preventDefault();

    clearVideo();

    const url = el("video-url").value;
    const type = el("video-type").value;

    try {

        const parsed = new URL(url);

        if (
            !["http:", "https:"].includes(
                parsed.protocol
            )
        ) {
            throw new Error("Invalid URL");
        }

        el("video-message").textContent =
            "Connecting...";

        if (type === "mjpeg") {

            video.hidden = true;
            image.hidden = false;
            image.src = url;

            return;
        }

        if (
            parsed.pathname.toLowerCase().endsWith(".m3u8") &&
            !video.canPlayType(
                "application/vnd.apple.mpegurl"
            )
        ) {

            if (
                !window.Hls ||
                !Hls.isSupported()
            ) {

                throw new Error(
                    "HLS playback unavailable"
                );
            }

            hls = new Hls();

            hls.loadSource(url);
            hls.attachMedia(video);

            hls.on(
                Hls.Events.MANIFEST_PARSED,
                function() {

                    video.play().catch(function() {

                        el("video-message").textContent =
                            "Press play to start.";
                    });
                }
            );

            hls.on(
                Hls.Events.ERROR,
                function(event, data) {

                    if (data.fatal) {

                        el("video-message").textContent =
                            "HLS stream unavailable.";
                    }
                }
            );

        } else {

            video.src = url;
            await video.play();
        }

    } catch (error) {

        el("video-message").textContent =
            error.message;
    }
};

video.addEventListener(
    "playing",
    function() {

        el("video-message").textContent =
            "Video playing";
    }
);

video.addEventListener(
    "error",
    function() {

        if (video.getAttribute("src")) {

            el("video-message").textContent =
                "Video unavailable";
        }
    }
);

image.addEventListener(
    "load",
    function() {

        el("video-message").textContent =
            "Camera stream loaded";
    }
);

image.addEventListener(
    "error",
    function() {

        el("video-message").textContent =
            "Camera stream unavailable";
    }
);

let videoRecorder = null;
let recordingChunks = [];
let recordingStream = null;

function startVideoRecording() {

    if (videoRecorder && videoRecorder.state !== "inactive") {
        return;
    }

    const status = document.getElementById("recording-status");

    if (!video.captureStream || !window.MediaRecorder) {
        status.textContent = "Recording unsupported in this browser.";
        return;
    }

    try {

        recordingStream = video.captureStream();

        if (!recordingStream.getVideoTracks().length) {
            status.textContent = "Video track unavailable.";
            return;
        }

        recordingChunks = [];

        videoRecorder = new MediaRecorder(recordingStream);

        videoRecorder.ondataavailable = function(event) {
            if (event.data.size > 0) {
                recordingChunks.push(event.data);
            }
        };

        videoRecorder.onstop = function() {

            const mime = videoRecorder.mimeType || "video/webm";

            const blob = new Blob(recordingChunks, {
                type: mime
            });

            if (blob.size > 0) {

                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");

                const extension = mime.includes("mp4")
                    ? "mp4" : "webm";

                const timestamp = new Date()
                    .toISOString()
                    .replace(/[:.]/g, "-");

                link.href = url;
                link.download = `drone_${timestamp}.${extension}`;
                link.textContent = "Download recording";
                link.style.color = "#35d6b5";

                document.getElementById("recording-status")
                    .replaceChildren(link);

                link.click();
            }

            recordingStream.getTracks().forEach(track => track.stop());
            videoRecorder = null;
        };

        videoRecorder.start(1000);

        status.textContent = "🔴 Recording automatically";

    } catch (error) {
        status.textContent = "Could not record this stream.";
    }
}


function stopVideoRecording() {

    if (videoRecorder && videoRecorder.state === "recording") {
        videoRecorder.stop();
    }
}


// Automatically start when video plays
video.addEventListener("playing", startVideoRecording);


// Manual save button
document.getElementById("save-recording")
    .addEventListener("click", stopVideoRecording);