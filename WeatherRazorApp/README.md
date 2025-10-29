# WeatherRazorApp

Simple ASP.NET Core Razor Pages weather site that uses OpenWeatherMap API and Chart.js for a 5-day forecast.

Requirements
- .NET 8 SDK

Run

```powershell
dotnet restore
dotnet run
```

Open https://localhost:5001

Notes
- The OpenWeatherMap API key is stored in `appsettings.json` under `OpenWeather:ApiKey`.
- Client-side fetch calls `/api/weather?city=...` which is implemented in `Program.cs`.
