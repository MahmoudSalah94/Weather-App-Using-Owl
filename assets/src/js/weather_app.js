

const {
    Component,
    mount,
    signal,
    xml,
    onWillStart,
    onMounted
} = owl;

class QuoteGenerator extends Component {
    static template = xml`
        <div class="bg-animation"></div>

        <div class="container py-4 weather-app">

            <div class="top-bar">
                <h1 class="app-title">Weather App</h1>

                <button class="btn btn-light" t-on-click="this.toggleTheme">
                    🌙 Theme
                </button>
            </div>

            <!-- SEARCH -->
            <div class="search-box">

                <input class="city-input"
                    t-model="this.city"
                    t-on-keyup="this.onKeyUpSearch"
                    placeholder="Search city..." />

                <button class="action-btn search-btn"
                        t-on-click="this.onSearch">
                    🔍 Search
                </button>

                <button class="action-btn location-btn"
                        t-on-click="this.onLocation">
                    📍 My Location
                </button>

            </div>

            <!-- LOADER -->
            <div t-if="this.loading()" class="loader">
                <div class="spinner-border text-light"></div>
            </div>

            <!-- ERROR -->
            <div t-if="this.error()" class="error-box">
                <t t-out="this.error()"/>
            </div>

            <!-- WEATHER -->
            <div t-if="this.weather()" class="current-weather">

                <div>

                    <h2>
                        <t t-out="this.weather()?.city"/>
                        <t t-if="this.weather()?.country">, </t>
                        <t t-out="this.weather()?.country"/>
                    </h2>

                    <p id="currentDate"></p>
                    <p id="currentDate">
                        <t t-out="new Date().toLocaleString()"/>
                    </p>

                        <img id="weatherIcon" t-att-src="this.weatherIcon(this.weather().current.weather_code)" alt=""/>

                    <h1 id="temperature">
                        <t t-out="Math.round(this.weather().current.temperature_2m)"/>°
                    </h1>

                    <h5>
                        <t t-out="this.weatherDescription(this.weather().current.weather_code)"/>
                    </h5>

                </div>

                <div class="weather-info">

                    <div class="info-card">
                        <span>Feels Like</span>
                        <h4>
                            <t t-out="this.weather().current.apparent_temperature"/>°
                        </h4>
                    </div>

                    <div class="info-card">
                        <span>Humidity</span>
                        <h4>
                            <t t-out="this.weather().current.relative_humidity_2m"/>%
                        </h4>
                    </div>

                    <div class="info-card">
                        <span>Wind</span>
                        <h4>
                            <t t-out="this.weather().current.wind_speed_10m"/> km/h
                        </h4>
                    </div>

                    <div class="info-card">
                        <span>Pressure</span>
                        <h4>
                            <t t-out="this.weather().current.pressure_msl"/> hPa
                        </h4>
                    </div>

                </div>

            </div>

            <!-- FORECAST -->
            <div t-if="this.forecast()">

                <h3 class="forecast-title">5 Day Forecast</h3>

                <div class="forecast-grid">

                    <t t-foreach="this.forecast().time.slice(1,6)"
                       t-as="day"
                       t-key="day">

                       <t t-set="forecastIndex" t-value="this.forecast().time.indexOf(day)"/>

                        <div class="forecast-card">

                            <h6>
                                <t t-out="new Date(day).toDateString().slice(0,3)"/>
                            </h6>

                            <img t-att-src="this.weatherIcon(
                                    this.forecast().weather_code[forecastIndex]
                                )"/>

                            <h4>
                                <t t-out="this.forecast().temperature_2m_max[0]"/>°
                            </h4>

                            <p>

                                <t t-out="this.weatherDescription(this.forecast().weather_code[forecastIndex])"/>
                                    
                            </p>

                        </div>

                    </t>

                </div>

            </div>

        </div>
    `;

    setup() {
        this.city = signal("");
        this.weather = signal({});
        this.forecast = signal({});
        this.loading = signal(false);
        this.error = signal(null);
        this.theme = signal('dark');


        onWillStart(async () => {
            await this.getWeatherByCity("London");
        });
    }

    /* =========================
       UI ACTIONS
    ========================= */

    toggleTheme() {
        document.body.classList.toggle("light-theme");
    }

    searchInput(ev) {
        this.city.set(ev.target.value);
    }

    onKeyUpSearch(ev) {
        if (ev.key === "Enter") {
            this.onSearch();
        }
    }

    onSearch() {
        const city = this.city();
        if (city) this.getWeatherByCity(city);
    }

    onLocation() {

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                this.getWeather(
                    pos.coords.latitude,
                    pos.coords.longitude
                );
            },
            () => {
                this.error.set("Location permission denied");
            }
        );
    }

    /* =========================
       API CALLS
    ========================= */

    async getWeatherByCity(city) {

        this.loading.set(true);
        this.error.set(null);

        try {

            const geo = await fetch(
                `https://geocoding-api.open-meteo.com/v1/search?name=${city}&count=1`
            );

            const geoData = await geo.json();

            if (!geoData.results) {
                throw new Error("City not found");
            }

            const place = geoData.results[0];

            await this.getWeather(
                place.latitude,
                place.longitude,
                place.name,
                place.country
            );

        } catch (e) {
            this.error.set(e.message);
        }

        this.loading.set(false);
    }

    async getWeather(lat, lon, city = "Current", country = "") {

        this.loading.set(true);
        this.error.set(null);

        try {

            const res = await fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,pressure_msl,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`
            );

            const data = await res.json();

            this.weather.set({
                city,
                country,
                current: data.current
            });

            this.forecast.set(data.daily);
        } catch (e) {
            this.error.set("Failed to load weather");
        }

        this.loading.set(false);
    }

    weatherDescription(code) {

        const map = {
            0: "Clear Sky",
            1: "Mainly Clear",
            2: "Partly Cloudy",
            3: "Cloudy",
            45: "Fog",
            48: "Fog",
            51: "Drizzle",
            61: "Rain",
            63: "Rain",
            65: "Heavy Rain",
            71: "Snow",
            80: "Rain Showers",
            95: "Thunderstorm"
        };

        return map[code] || "Weather";
    }

    weatherIcon(code) {

        if (code === 0) {
            return "https://cdn-icons-png.flaticon.com/512/869/869869.png";
        }

        if (code <= 3) {
            return "https://cdn-icons-png.flaticon.com/512/1163/1163661.png";
        }

        if (code >= 61) {
            return "https://cdn-icons-png.flaticon.com/512/3351/3351979.png";
        }

        return "https://cdn-icons-png.flaticon.com/512/414/414825.png";
    }

}
mount(QuoteGenerator, document.getElementById("app"));
