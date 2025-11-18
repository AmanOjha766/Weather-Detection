const apiKey = "0591f47cffd67991d8d218d2d75290ac"; // <-- put your real API key here
const apiUrl = "https://api.openweathermap.org/data/2.5/";

// DOM elements
const btn = document.getElementById("getWeather");
const cityInput = document.getElementById("city");
const card = document.getElementById("weatherCard");
const themeBtn = document.getElementById("themeBtn");

const cityNameEl = document.getElementById("cityName");
const flagEl = document.getElementById("flag");
const tempEl = document.getElementById("temp");
const descEl = document.getElementById("desc");
const feelsEl = document.getElementById("feels");
const humidityEl = document.getElementById("humidity");
const windEl = document.getElementById("wind");
const forecastEl = document.getElementById("forecast");
const adviceEl = document.getElementById("advice");

// Safe flag setter
function setFlag(countryCode) {
  if (!flagEl) return;
  if (!countryCode) {
    flagEl.src = "";
    flagEl.alt = "";
    flagEl.style.display = "none";
    return;
  }

  flagEl.style.display = "";
  flagEl.src = `https://flagsapi.com/${countryCode}/flat/64.png`;
  flagEl.alt = countryCode;

  flagEl.onerror = () => {
    flagEl.style.display = "none";
  };

  flagEl.onload = () => {
    flagEl.style.display = "";
  };
}

// Theme toggle
if (themeBtn) {
  themeBtn.addEventListener("click", () => {
    document.body.classList.toggle("light");
    themeBtn.textContent = document.body.classList.contains("light") ? "🌞" : "🌙";
  });
}

// Button and Enter handlers
if (btn) {
  btn.addEventListener("click", handleSearch);
}
if (cityInput) {
  cityInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleSearch();
  });
}

// Load last city
window.addEventListener("load", () => {
  try {
    const last = localStorage.getItem("lastCity");
    if (last) {
      cityInput.value = last;
      getWeather(last);
    }
  } catch (e) {
    // ignore storage errors
    console.warn("localStorage unavailable", e);
  }
});

function handleSearch() {
  const city = cityInput.value.trim();
  if (!city) {
    alert("Please enter a city name!");
    return;
  }
  try {
    localStorage.setItem("lastCity", city);
  } catch (e) {
    console.warn("Could not save last city", e);
  }
  getWeather(city);
}

async function getWeather(city) {
  if (!apiKey || apiKey === "YOUR_API_KEY_HERE") {
    alert("Please set your OpenWeatherMap API key in script.js (apiKey).");
    return;
  }

  const currentUrl = `${apiUrl}weather?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`;
  const forecastUrl = `${apiUrl}forecast?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`;

  try {
    const [currentRes, forecastRes] = await Promise.all([fetch(currentUrl), fetch(forecastUrl)]);

    if (!currentRes.ok) {
      let msg = `Unable to fetch current weather (${currentRes.status})`;
      try {
        const j = await currentRes.json();
        if (j && j.message) msg = j.message;
      } catch (_) {}
      throw new Error(msg);
    }

    if (!forecastRes.ok) {
      let msg = `Unable to fetch forecast (${forecastRes.status})`;
      try {
        const j = await forecastRes.json();
        if (j && j.message) msg = j.message;
      } catch (_) {}
      throw new Error(msg);
    }

    const current = await currentRes.json();
    const forecast = await forecastRes.json();

    if (!current || !current.main) throw new Error("Invalid current weather data");
    if (!forecast || !Array.isArray(forecast.list)) throw new Error("Invalid forecast data");

    displayWeather(current, forecast.list);
  } catch (err) {
    console.error(err);
    alert("Error: " + (err.message || "Something went wrong"));
  }
}

function displayWeather(current, list) {
  if (card) card.classList.remove("hidden");

  const name = current.name || "Unknown";
  const country = (current.sys && current.sys.country) ? current.sys.country : "";
  const temp = (current.main && typeof current.main.temp === "number") ? Math.round(current.main.temp) : "--";
  const feels = (current.main && typeof current.main.feels_like === "number") ? Math.round(current.main.feels_like) : "--";
  const humidity = (current.main && typeof current.main.humidity === "number") ? current.main.humidity : "--";
  const wind = (current.wind && typeof current.wind.speed === "number") ? current.wind.speed : "--";
  const weatherDesc = (Array.isArray(current.weather) && current.weather[0] && current.weather[0].description) ? current.weather[0].description : "";

  if (cityNameEl) cityNameEl.textContent = `${name}${country ? ", " + country : ""}`;
  if (tempEl) tempEl.textContent = `${temp}°C`;
  if (descEl) descEl.textContent = weatherDesc;
  if (feelsEl) feelsEl.textContent = `${feels}`;
  if (humidityEl) humidityEl.textContent = `${humidity}`;
  if (windEl) windEl.textContent = `${wind}`;

  setFlag(country);

  // Build 3-day forecast (prefer 12:00)
  if (forecastEl) {
    forecastEl.innerHTML = "";
    try {
      const grouped = {};
      list.forEach((item) => {
        if (!item || !item.dt_txt) return;
        const date = item.dt_txt.split(" ")[0];
        grouped[date] = grouped[date] || [];
        grouped[date].push(item);
      });

      const dates = Object.keys(grouped).sort();
      let nextDates = dates.slice(1, 4); // skip today
      if (nextDates.length === 0) nextDates = dates.slice(0, 3); // fallback

      nextDates.forEach((d) => {
        const items = grouped[d];
        if (!items || items.length === 0) return;
        const pick = items.find(x => x.dt_txt.includes("12:00")) || items[0];
        const pickTemp = pick?.main?.temp ? Math.round(pick.main.temp) : "--";
        const pickIcon = pick?.weather?.[0]?.icon || "";
        const pickDesc = pick?.weather?.[0]?.description || "";

        const div = document.createElement("div");
        div.className = "forecast-item";
        const dateParts = d.split("-");
        const dayDisplay = dateParts.length === 3 ? `${dateParts[2]}/${dateParts[1]}` : d;
        div.innerHTML = `
          <div>${dayDisplay}</div>
          ${pickIcon ? `<img src="https://openweathermap.org/img/wn/${pickIcon}@2x.png" width="40" alt="${pickDesc}"/>` : ""}
          <div>${pickTemp}°C</div>
        `;
        forecastEl.appendChild(div);
      });
    } catch (e) {
      console.warn("Forecast render error", e);
      forecastEl.innerHTML = "<div class='forecast-item'>No forecast available</div>";
    }
  }

  if (adviceEl) adviceEl.textContent = generateAdviceSafe(current);
}

function generateAdviceSafe(current) {
  try {
    if (!current || !current.weather || !current.weather[0] || !current.main) return "No advice available.";

    const t = typeof current.main.temp === "number" ? current.main.temp : null;
    const main = (current.weather[0].main || "").toLowerCase();
    let advice = "";

    if (main.includes("rain") || main.includes("drizzle")) advice += "Carry an umbrella ☔. ";
    else if (main.includes("clear")) advice += "Great weather for a walk 🌤️. ";
    else if (main.includes("cloud")) advice += "Light jacket recommended ☁️. ";
    else if (main.includes("snow")) advice += "Bundle up, it's snowy ❄️. ";

    if (t !== null) {
      if (t < 10) advice += "It's cold — wear warm clothes.";
      else if (t < 20) advice += "Mild — a light sweater is fine.";
      else if (t < 30) advice += "Nice and warm — enjoy outdoors.";
      else advice += "Hot — stay hydrated and avoid long sun exposure.";
    }

    return advice.trim();
  } catch (e) {
    console.warn("Advice error", e);
    return "No advice available.";
  }
}