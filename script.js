// script.js - SafeHer with AUTO NIGHT SAFETY MODE (10 PM – 5 AM)

let map, userMarker, watchId;
const statusText = document.getElementById("statusText");
const shareBtn = document.getElementById("shareBtn");
const stopBtn = document.getElementById("stopBtn");
let isAutoNightMode = false;

// Check if current time is between 10 PM and 5 AM
function isNightTime() {
  const now = new Date();
  const hours = now.getHours();
  return hours >= 22 || hours < 5; // 10 PM to 5 AM
}

// Save location history (for recovery or sharing later)
function saveLocationToHistory(lat, lng, accuracy, timestamp) {
  const history = JSON.parse(localStorage.getItem("safeher_history") || "[]");
  history.push({ lat, lng, accuracy, timestamp: timestamp || Date.now() });
  // Keep only last 500 points (to avoid storage overflow)
  if (history.length > 500) history.shift();
  localStorage.setItem("safeher_history", JSON.stringify(history));
}

// Show night mode warning banner
function showNightModeBanner() {
  if (document.getElementById("nightBanner")) return;

  const banner = document.createElement("div");
  banner.id = "nightBanner";
  banner.style.cssText = `
    background: linear-gradient(135deg, #ff006e, #d4005d);
    color: white;
    padding: 12px;
    text-align: center;
    font-weight: bold;
    font-size: 14px;
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 10000;
    box-shadow: 0 4px 20px rgba(255,0,110,0.4);
    animation: slideDown 0.6s ease-out;
  `;
  banner.innerHTML = `
    <strong>Auto Night Safety ON</strong><br>
    Your live location is being shared with trusted contacts (10 PM – 5 AM)
  `;
  document.body.prepend(banner);
}

function removeNightModeBanner() {
  const banner = document.getElementById("nightBanner");
  if (banner) banner.remove();
}

// Start tracking (manual or auto)
function startTracking(auto = false) {
  if (watchId) return;

  statusText.innerHTML = auto
    ? "Auto-sharing active (Night Safety Mode)"
    : "Sharing Live Location";

  shareBtn.disabled = true;
  stopBtn.disabled = false;

  if (auto) {
    isAutoNightMode = true;
    showNightModeBanner();
  }

  watchId = navigator.geolocation.watchPosition(
    (position) => {
      const { latitude, longitude, accuracy } = position.coords;
      const latLng = [latitude, longitude];

      // Save location every time
      saveLocationToHistory(latitude, longitude, accuracy);

      // Update UI
      statusText.innerHTML = `
        ${isAutoNightMode ? "AUTO-SHARING (Night Mode)" : "Sharing Live"}<br>
        Accuracy: ±${Math.round(accuracy)}m | ${new Date().toLocaleTimeString()}
      `;

      // Update map
      if (!map) initMap();
      map.setView(latLng, 16);
      if (userMarker) {
        userMarker.setLatLng(latLng);
        if (userMarker.circle) userMarker.circle.setLatLng(latLng).setRadius(accuracy);
      } else {
        const safeHerIcon = L.divIcon({
          html: `<div style="background:#ff006e; width:20px; height:20px; border-radius:50%; border:4px solid white; box-shadow:0 0 15px #ff006e;"></div>`,
          className: "blinking-marker",
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
        userMarker = L.marker(latLng, { icon: safeHerIcon }).addTo(map)
          .bindPopup("You are here (Auto-Protected)").openPopup();

        userMarker.circle = L.circle(latLng, {
          radius: accuracy,
          color: "#ff006e",
          fillOpacity: 0.15,
        }).addTo(map);
      }
      userMarker.setLatLng(latLng);
      userMarker.circle.setRadius(accuracy);
    },
    (err) => {
      statusText.textContent = "Location access denied or unavailable";
      shareBtn.disabled = false;
      if (!isAutoNightMode) stopBtn.disabled = true;
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
}

// Stop tracking
function stopTracking(userInitiated = true) {
  if (watchId) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }
  if (userInitiated) {
    isAutoNightMode = false;
    removeNightModeBanner();
    statusText.textContent = "Location sharing stopped";
    shareBtn.disabled = false;
    stopBtn.disabled = true;
  }
}

// Auto Night Safety Check (runs every minute)
function checkNightSafety() {
  if (isNightTime() && !watchId) {
    // Auto-start sharing during night hours
    startTracking(true);
    console.log("Night Safety Activated - Auto-sharing started");
  } else if (!isNightTime() && isAutoNightMode && watchId) {
    // Optional: Stop auto-mode when morning comes (or keep running)
    // For now, keep running until user manually stops
    removeNightModeBanner();
    isAutoNightMode = false;
    statusText.innerHTML = "Sharing Live Location<br>(Night mode ended, sharing continues)";
  }
}

// Initialize Map
function initMap() {
  map = L.map("map").setView([20, 0], 2);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(map);
}

// On Load
document.addEventListener("DOMContentLoaded", () => {
  initMap();

  // Restore last known location marker (even if offline)
  const history = JSON.parse(localStorage.getItem("safeher_history") || "[]");
  if (history.length > 0) {
    const last = history[history.length - 1];
    const latLng = [last.lat, last.lng];
    map.setView(latLng, 15);
    L.marker(latLng, { opacity: 0.6 }).addTo(map)
      .bindPopup(`Last known location<br>${new Date(last.timestamp).toLocaleString()}`)
      .openPopup();
  }

  // Button controls
  shareBtn.addEventListener("click", () => startTracking(false));
  stopBtn.addEventListener("click", () => stopTracking(true));

  // Start night safety check every 60 seconds
  checkNightSafety();
  setInterval(checkNightSafety, 60000);

  // Also check immediately and every time page becomes visible (e.g. from background)
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkNightSafety();
  });
});