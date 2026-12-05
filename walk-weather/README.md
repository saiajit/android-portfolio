# Walk Weather

An Android app that checks the weather in **Johnston** and **Waukee, Iowa** about every
30 minutes and sends a notification when it's a good time to walk.

## The rule

A reminder fires when, in either city:

| Condition   | Default            | Editable in app |
|-------------|--------------------|-----------------|
| Temperature | **above 8°F** (8.0 itself doesn't count) | yes, °F or °C |
| Wind        | **7 mph or less** (sustained, not gusts) | yes |
| Time of day | 7:00 to 20:00 Central | yes |

7 mph is the top of the Beaufort "light breeze" band. It's a stand-in for "very low wind",
so change it if it doesn't match what you mean.

### How it avoids spamming you

Without these checks the phone would buzz every 30 minutes for as long as the weather stays nice:

- **One reminder per good stretch per day.** If it turns nice at 9:00 and stays nice, you get
  one reminder at 9:00, not one every 30 minutes.
- **3-hour cooldown.** If the temperature hovers around the threshold (8.9 → 7.8 → 8.6),
  the "new" good stretch doesn't trigger another buzz until 3 hours after the last one.
- **Quiet hours.** If it turns nice at 3 AM, the reminder waits until 7:00. If it's still nice
  then, you get it.

## Install on your phone

1. Install [Android Studio](https://developer.android.com/studio) and open the `walk-weather/` folder.
2. On the phone, turn on **Developer options → USB debugging** and plug it in.
3. Press **Run**. When the app opens, allow notifications.
4. Tap **Send test notification** to confirm reminders will reach you.

Or build an APK with `./gradlew assembleDebug` and install
`app/build/outputs/apk/debug/app-debug.apk` on the phone.

**Battery optimization:** Android can delay background checks when the phone is idle, and some
phone makers (Samsung, Xiaomi, OnePlus) delay them hard. If reminders arrive late, set the app's
battery usage to **Unrestricted** in Settings → Apps → Walk Weather → Battery.

## How it works

- Weather comes from [Open-Meteo](https://open-meteo.com) (free, no API key). Its "current"
  values update every 15 minutes, so checking more often than 30 minutes wouldn't add much.
- `WorkManager` runs the check in the background and starts it again after a reboot.
- If the weather service is down (it returned `503 "The service is overloaded"` while this
  was being built), the check retries with backoff and then waits for the next run. If one city
  fails, the other city's result still counts.

```
app/src/main/java/com/saiajit/walkweather/
├── domain/                  pure Kotlin, no Android, fully unit-tested
│   ├── Weather.kt           Place (Johnston/Waukee coordinates), CurrentWeather, units
│   ├── WalkRule.kt          temp > min AND wind <= max, with reasons when it fails
│   ├── ReminderPolicy.kt    once per stretch per day, cooldown, quiet hours
│   └── WalkChecker.kt       checks every city and tolerates one city failing
├── data/
│   ├── OpenMeteoClient.kt   HTTP + JSON parsing
│   └── SettingsRepository.kt
├── work/WeatherCheckWorker.kt   the 30-minute background job
├── notify/Notifier.kt
└── ui/WalkWeatherScreen.kt      Compose screen: live conditions + settings
```

## Tests

```
./gradlew testDebugUnitTest
```

There are 28 JVM unit tests. They cover the 8°/7 mph boundaries, mixing up °F and °C (an error,
not a silent wrong answer), the no-spam rules, one city failing, and parsing a real captured
Open-Meteo response plus its error responses.

## Daily phone alert (no app needed)

`alerts/forecast_alert.py` sends a morning push notification through a Claude scheduled
task, so it reaches any phone with the Claude app, including an iPhone. It looks at the
next 7 days for Johnston and Waukee, using the colder of the two cities each hour:

- **Below 0°C** on any day: prepare (heater, groceries) before it arrives.
- **10°C or warmer** between 7 AM and 9 PM: windows for groceries and errands.

```
$ python3 alerts/forecast_alert.py            # °C (default)
$ python3 alerts/forecast_alert.py --fahrenheit
Below 0°C: Mon -3°, Tue -2°, Wed -2°, Fri -1°. Get heater now. 10°C+: Fri 1p-4p

Today: 8° to 9°C (feels 7°), wind to 5 mph | 10°C+ errands: none
Mon Dec 7: -3° to 7°C (feels -7°), wind to 13 mph | BELOW 0; 10°C+ errands: none
...
```

The first line is the notification (always under 200 characters). Forecasts come from the
US National Weather Service, with Open-Meteo as a backup. Open-Meteo alone isn't reliable
from cloud servers: its free tier allows 10,000 requests per day per IP address, and shared
cloud IPs use that up, which returned HTTP 429 during testing.

The scheduled task embeds a copy of this script. If you change the script, update the task too.

Tests: `cd alerts && python3 -m unittest test_forecast_alert` (18 tests, standard library only).
