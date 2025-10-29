// Client-side weather logic: fetch /api/weather?city=...
(() => {
    const apiEndpoint = '/api/weather';
    const cityInput = document.getElementById('cityInput');
    const getBtn = document.getElementById('getWeatherBtn');
    const spinner = document.getElementById('loadingSpinner');
    const alertPlaceholder = document.getElementById('alertPlaceholder');
    const currentCard = document.getElementById('currentCard');
    const forecastArea = document.getElementById('forecastArea');
    const cityNameEl = document.getElementById('cityName');
    const tempMain = document.getElementById('tempMain');
    const desc = document.getElementById('desc');
    const humidity = document.getElementById('humidity');
    const wind = document.getElementById('wind');
    const pressure = document.getElementById('pressure');
    const weatherIcon = document.getElementById('weatherIcon');
    const unitToggle = document.getElementById('unitToggle');
    const themeToggle = document.getElementById('themeToggle');

    let unit = localStorage.getItem('unit') || 'C';
    let currentTempC = null;
    let chart = null;

    function showAlert(message, type = 'danger'){
        alertPlaceholder.innerHTML = `<div class="alert alert-${type} alert-dismissible fade show" role="alert">${message}<button type="button" class="btn-close" data-bs-dismiss="alert"></button></div>`;
    }

    function setLoading(on){
        spinner.classList.toggle('d-none', !on);
    }

    function setUnitDisplay(){
        unitToggle.textContent = unit === 'C' ? '°C' : '°F';
        if(currentTempC !== null){
            if(unit === 'C') tempMain.textContent = `${currentTempC} °C`;
            else tempMain.textContent = `${Math.round(currentTempC * 9/5 + 32)} °F`;
        }
    }

    unitToggle?.addEventListener('click', ()=>{
        unit = unit === 'C' ? 'F' : 'C';
        localStorage.setItem('unit', unit);
        setUnitDisplay();
    });

    themeToggle?.addEventListener('click', ()=>{
        const isDark = document.body.classList.toggle('dark');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
        themeToggle.textContent = isDark ? '☀️' : '🌙';
    });

    // restore theme
    (function(){
        const t = localStorage.getItem('theme') || 'light';
        if(t === 'dark'){
            document.body.classList.add('dark');
            if(themeToggle) themeToggle.textContent = '☀️';
        }
    })();

    function applyWeatherBackground(main){
        document.body.classList.remove('weather-clear','weather-clouds','weather-rain','weather-snow');
        if(!main) return;
        const key = main.toLowerCase();
        if(key.includes('clear')) document.body.classList.add('weather-clear');
        else if(key.includes('cloud')) document.body.classList.add('weather-clouds');
        else if(key.includes('rain') || key.includes('drizzle') || key.includes('thunder')) document.body.classList.add('weather-rain');
        else if(key.includes('snow')) document.body.classList.add('weather-snow');
    }

    async function fetchWeather(city){
        setLoading(true);
        currentCard.classList.add('d-none');
        forecastArea.classList.add('d-none');
        alertPlaceholder.innerHTML = '';
        try{
            const res = await fetch(`${apiEndpoint}?city=${encodeURIComponent(city)}`);
            if(!res.ok){
                const txt = await res.text();
                showAlert('City not found or API error');
                setLoading(false);
                return;
            }
            const data = await res.json();

            cityNameEl.textContent = `${data.city}, ${data.country}`;
            currentTempC = Math.round(data.tempC);
            setUnitDisplay();
            desc.textContent = data.description || data.weather || '';
            humidity.textContent = data.humidity ?? '-';
            wind.textContent = data.windSpeed ?? '-';
            pressure.textContent = data.pressure ?? '-';
            weatherIcon.src = `http://openweathermap.org/img/wn/${data.icon}@2x.png`;

            applyWeatherBackground(data.weather || data.description);

            currentCard.classList.remove('d-none');

            // forecast chart
            if(Array.isArray(data.forecast)){
                const labels = data.forecast.map(f => f.date);
                const temps = data.forecast.map(f => Math.round(f.temp));
                if(chart) chart.destroy();
                const ctx = document.getElementById('forecastChart').getContext('2d');
                chart = new Chart(ctx, {
                    type: 'line',
                    data: {
                        labels,
                        datasets: [{ label: 'Temp (°C)', data: temps, borderColor: '#0ea5e9', backgroundColor: 'rgba(14,165,233,0.15)', tension: 0.3 }]
                    },
                    options: { responsive: true, plugins: { legend: { display: false } } }
                });
                forecastArea.classList.remove('d-none');
            }

        }catch(err){
            console.error(err);
            showAlert('Unable to fetch weather.');
        }finally{
            setLoading(false);
        }
    }

    getBtn?.addEventListener('click', ()=>{
        const city = cityInput.value.trim();
        if(!city){ showAlert('Please enter a city'); return; }
        fetchWeather(city);
    });

    cityInput?.addEventListener('keypress', (e)=>{ if(e.key === 'Enter'){ getBtn.click(); } });

    // initialize unit display
    setUnitDisplay();

})();
