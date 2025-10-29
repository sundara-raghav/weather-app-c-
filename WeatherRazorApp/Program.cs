using System.Globalization;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using System.Linq;
using Newtonsoft.Json.Linq;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddRazorPages();
builder.Services.AddHttpClient("owm", client =>
{
    client.BaseAddress = new Uri("https://api.openweathermap.org/");
});

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles();

app.UseRouting();

app.MapRazorPages();

// API endpoint used by client-side JS to fetch weather data (current + 5-day forecast)
app.MapGet("/api/weather", async (string city, IHttpClientFactory httpFactory, IConfiguration config) =>
{
    if (string.IsNullOrWhiteSpace(city))
        return Results.BadRequest(new { error = "City is required" });

    var apiKey = config.GetValue<string>("OpenWeather:ApiKey");
    if (string.IsNullOrEmpty(apiKey))
        return Results.Problem("OpenWeather API key not configured");

    var client = httpFactory.CreateClient("owm");

    try
    {
        // Current weather
        var currentResp = await client.GetAsync($"data/2.5/weather?q={Uri.EscapeDataString(city)}&units=metric&appid={apiKey}");
        if (!currentResp.IsSuccessStatusCode)
        {
            var txt = await currentResp.Content.ReadAsStringAsync();
            return Results.NotFound(new { error = "City not found", details = txt });
        }

        var currentJson = JObject.Parse(await currentResp.Content.ReadAsStringAsync());

        // 5 day forecast (3-hour intervals)
        var forecastResp = await client.GetAsync($"data/2.5/forecast?q={Uri.EscapeDataString(city)}&units=metric&appid={apiKey}");
        if (!forecastResp.IsSuccessStatusCode)
        {
            var txt = await forecastResp.Content.ReadAsStringAsync();
            return Results.Problem(txt);
        }

        var forecastJson = JObject.Parse(await forecastResp.Content.ReadAsStringAsync());

        // Build simplified forecast: choose one value per day (midday if possible) for next 5 days
        var list = forecastJson["list"] as JArray ?? new JArray();

        // Safely parse dt_txt and build transient items
        var parsed = list
            .Select(item =>
            {
                var dtTxt = item["dt_txt"]?.Value<string>();
                if (string.IsNullOrWhiteSpace(dtTxt)) return null;
                if (!DateTime.TryParse(dtTxt, CultureInfo.InvariantCulture, DateTimeStyles.None, out var dt)) return null;
                return new { Dt = dt, Item = item };
            })
            .Where(x => x != null)
            .Cast<dynamic>()
            .ToList();

        var grouped = parsed
            .GroupBy(x => ((DateTime)x.Dt).Date)
            .Take(5)
            .Select(g =>
            {
                // pick closest to 12:00
                var chosen = g.OrderBy(i => Math.Abs(((DateTime)i.Dt).Hour - 12)).First();
                var chosenItem = (JToken)chosen.Item;
                var chosenDt = ((DateTime)chosen.Dt).ToString("yyyy-MM-dd");
                return new
                {
                    date = chosenDt,
                    temp = chosenItem["main"]?.Value<double?>("temp"),
                    icon = chosenItem["weather"]?.First?.Value<string>("icon"),
                    description = chosenItem["weather"]?.First?.Value<string>("description")
                };
            }).ToArray();

        var result = new
        {
            city = currentJson["name"]?.ToString(),
            country = currentJson["sys"]?.Value<string>("country"),
            coord = new
            {
                lat = currentJson["coord"]?.Value<double>("lat"),
                lon = currentJson["coord"]?.Value<double>("lon")
            },
            tempC = currentJson["main"]?.Value<double?>("temp"),
            tempF = currentJson["main"]?.Value<double?>("temp") is double tC ? Math.Round(tC * 9 / 5 + 32, 2) : (double?)null,
            humidity = currentJson["main"]?.Value<int>("humidity"),
            pressure = currentJson["main"]?.Value<int>("pressure"),
            windSpeed = currentJson["wind"]?.Value<double>("speed"),
            weather = currentJson["weather"]?.First?.Value<string>("main"),
            description = currentJson["weather"]?.First?.Value<string>("description"),
            icon = currentJson["weather"]?.First?.Value<string>("icon"),
            forecast = grouped
        };

        return Results.Ok(result);
    }
    catch (Exception ex)
    {
        return Results.Problem(ex.Message);
    }
});

app.Run();
