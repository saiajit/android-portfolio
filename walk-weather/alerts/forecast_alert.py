#!/usr/bin/env python3
"""7-day cold / double-digit alert for Johnston and Waukee, Iowa.

Same places as the Walk Weather Android app. Standard library only (Python 3.9+).

Output: line 1 is a one-line alert (under 200 characters, sized for a phone
notification); the remaining lines are a day-by-day breakdown.

Rules (colder of the two cities each hour; °C by default, same numbers in °F
with --fahrenheit):
  - BELOW ZERO: any hour below 0              -> prepare (heater, stock up)
  - DOUBLE DIGITS: hours at or above 10,
    between 7 AM and 9 PM                     -> window for groceries / errands

Sources: US National Weather Service (api.weather.gov) first; Open-Meteo as a
backup. Open-Meteo's free tier is capped at 10,000 requests/day per IP, and
shared cloud IPs routinely exhaust it, so it can't be the only source.
"""
from __future__ import annotations

import json
import re
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from datetime import date, datetime
from zoneinfo import ZoneInfo

PLACES = {
    "Johnston": (41.6730, -93.6977),
    "Waukee": (41.6117, -93.8852),
}
ZONE = ZoneInfo("America/Chicago")
UNIT = "C"  # "C" or "F"; --fahrenheit switches to F
BELOW_ZERO = 0.0       # 0°C = freezing
DOUBLE_DIGITS = 10.0   # 10°C = 50°F
ERRAND_START_HOUR = 7   # 7 AM
ERRAND_END_HOUR = 21    # 9 PM (exclusive)
FORECAST_DAYS = 7
MAX_PUSH_CHARS = 200
USER_AGENT = "walk-weather-alert/1.0"  # NWS rejects requests without one

NWS_POINTS = "https://api.weather.gov/points/{lat:.4f},{lon:.4f}"
OPEN_METEO = (
    "https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
    "&hourly=temperature_2m,apparent_temperature,wind_speed_10m"
    "&temperature_unit={unit}&wind_speed_unit=mph"
    "&timezone=America%2FChicago&forecast_days={days}"
)


@dataclass(frozen=True)
class Hour:
    time: datetime          # local Central time, naive
    temp: float             # in UNIT, colder of the two cities
    feels: float | None     # in UNIT, wind chill / apparent, colder of the two
    wind: float | None      # mph, windier of the two


@dataclass
class Day:
    day: date
    hours: list[Hour] = field(default_factory=list)

    @property
    def low(self) -> float:
        return min(h.temp for h in self.hours)

    @property
    def high(self) -> float:
        return max(h.temp for h in self.hours)

    @property
    def feels_low(self) -> float | None:
        values = [h.feels for h in self.hours if h.feels is not None]
        return min(values) if values else None

    @property
    def max_wind(self) -> float | None:
        values = [h.wind for h in self.hours if h.wind is not None]
        return max(values) if values else None

    @property
    def below_zero(self) -> bool:
        return any(h.temp < BELOW_ZERO for h in self.hours)

    def errand_windows(self) -> list[tuple[int, int]]:
        """Contiguous (first_hour, last_hour) runs at >= DOUBLE_DIGITS within errand hours."""
        windows: list[tuple[int, int]] = []
        start = prev = None
        for h in self.hours:
            hr = h.time.hour
            ok = ERRAND_START_HOUR <= hr < ERRAND_END_HOUR and h.temp >= DOUBLE_DIGITS
            if ok and start is not None and hr == prev + 1:
                prev = hr
            elif ok:
                if start is not None:
                    windows.append((start, prev))
                start = prev = hr
            elif start is not None:
                windows.append((start, prev))
                start = prev = None
        if start is not None:
            windows.append((start, prev))
        return windows

    def errand_hours_available(self) -> list[int]:
        return [h.time.hour for h in self.hours if ERRAND_START_HOUR <= h.time.hour < ERRAND_END_HOUR]


# ---------------------------------------------------------------- fetching

def get_json(url: str, attempts: int = 4) -> dict:
    """GET with backoff (10s, 20s, 40s). Gives up at once on a long rate-limit wait."""
    headers = {"Accept": "application/geo+json, application/json", "User-Agent": USER_AGENT}
    last_error: Exception | None = None
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as resp:
                return json.load(resp)
        except urllib.error.HTTPError as e:
            last_error = e
            if e.code == 429 and int(e.headers.get("Retry-After") or 0) > 120:
                break  # daily quota used up: waiting minutes won't help
            if e.code < 500 and e.code != 429:
                break  # client error: retrying won't help
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
            last_error = e
        if attempt < attempts - 1:
            time.sleep(10 * 2 ** attempt)
    raise RuntimeError(f"{url.split('/')[2]}: {last_error}")


def to_unit(fahrenheit: float) -> float:
    return fahrenheit if UNIT == "F" else (fahrenheit - 32) * 5 / 9


def wind_chill_f(temp_f: float, wind_mph: float) -> float:
    """NWS wind chill; defined only at or below 50°F with wind of 3 mph or more."""
    if temp_f > 50 or wind_mph < 3:
        return temp_f
    v = wind_mph ** 0.16
    return 35.74 + 0.6215 * temp_f - 35.75 * v + 0.4275 * temp_f * v


def parse_nws(hourly: dict) -> dict:
    """NWS hourly forecast -> {local naive ISO hour: (temp, feels, wind_mph)} in UNIT."""
    out = {}
    for p in hourly["properties"]["periods"]:
        local = datetime.fromisoformat(p["startTime"]).astimezone(ZONE).replace(tzinfo=None)
        temp = p["temperature"]
        if isinstance(temp, dict):  # newer "quantitative value" format
            value = temp.get("value")
            if value is None:
                continue
            temp_f = value * 9 / 5 + 32 if "degC" in (temp.get("unitCode") or "") else value
        elif temp is None:
            continue
        else:
            temp_f = temp if p.get("temperatureUnit", "F") == "F" else temp * 9 / 5 + 32
        numbers = [float(n) for n in re.findall(r"\d+(?:\.\d+)?", p.get("windSpeed") or "")]
        wind = max(numbers) if numbers else 0.0  # "5 to 10 mph" -> 10
        out[local.isoformat(timespec="minutes")] = (to_unit(temp_f), to_unit(wind_chill_f(temp_f, wind)), wind)
    return out


def parse_open_meteo(data: dict) -> dict:
    """Open-Meteo hourly -> {local naive ISO hour: (temp, feels, wind_mph)} in UNIT."""
    h = data["hourly"]
    out = {}
    for i, t in enumerate(h["time"]):
        temp = h["temperature_2m"][i]
        if temp is None:
            continue
        feels = (h.get("apparent_temperature") or [None] * len(h["time"]))[i]
        wind = (h.get("wind_speed_10m") or [None] * len(h["time"]))[i]
        out[t] = (temp, feels, wind)
    return out


def fetch_nws(lat: float, lon: float) -> dict:
    points = get_json(NWS_POINTS.format(lat=lat, lon=lon))
    return parse_nws(get_json(points["properties"]["forecastHourly"]))


def fetch_open_meteo(lat: float, lon: float) -> dict:
    unit = "celsius" if UNIT == "C" else "fahrenheit"
    return parse_open_meteo(get_json(OPEN_METEO.format(lat=lat, lon=lon, unit=unit, days=FORECAST_DAYS)))


def fetch_place(lat: float, lon: float) -> tuple[dict, str]:
    """Returns (hourly series, source name). Raises if every source fails."""
    errors = []
    for name, fetch in (("NWS", fetch_nws), ("Open-Meteo", fetch_open_meteo)):
        try:
            series = fetch(lat, lon)
            if series:
                return series, name
            errors.append(f"{name}: empty forecast")
        except (RuntimeError, KeyError, ValueError, TypeError) as e:
            errors.append(f"{name}: {e}")
    raise RuntimeError("; ".join(errors))


def merge_coldest(series_list: list[dict]) -> list[Hour]:
    """Combine places hour by hour, matched by timestamp: coldest temp/feels, windiest wind.
    Hours that only some places have are still used (different grids update at different times)."""
    hours = []
    for t in sorted(set().union(*series_list)):
        rows = [s[t] for s in series_list if t in s]
        feels = [r[1] for r in rows if r[1] is not None]
        winds = [r[2] for r in rows if r[2] is not None]
        hours.append(Hour(
            time=datetime.fromisoformat(t),
            temp=min(r[0] for r in rows),
            feels=min(feels) if feels else None,
            wind=max(winds) if winds else None,
        ))
    return hours


def group_days(hours: list[Hour], now: datetime) -> list[Day]:
    """Group by date, dropping hours already in the past."""
    cutoff = now.replace(minute=0, second=0, microsecond=0, tzinfo=None)
    days: dict[date, Day] = {}
    for h in hours:
        if h.time < cutoff:
            continue
        days.setdefault(h.time.date(), Day(h.time.date())).hours.append(h)
    return [d for d in days.values() if d.hours][:FORECAST_DAYS]


# ---------------------------------------------------------------- formatting

def hour_label(hr: int) -> str:
    suffix = "a" if hr < 12 else "p"
    return f"{hr % 12 or 12}{suffix}"


def deg(value: float) -> str:
    # -0.3 must not print as "0°" next to a "below 0" warning.
    if value != 0 and round(value) == 0:
        return f"{value:.1f}°"
    return f"{round(value)}°"


def day_label(d: date, today: date) -> str:
    return "Today" if d == today else d.strftime("%a")


def window_text(day: Day) -> str:
    windows = day.errand_windows()
    if not windows:
        return "none"
    available = day.errand_hours_available()
    if len(windows) == 1 and windows[0] == (available[0], available[-1]):
        return "all day"
    return ", ".join(f"{hour_label(a)}-{hour_label(b + 1)}" for a, b in windows)


def headline(days: list[Day], today: date) -> str:
    cold = [d for d in days if d.below_zero]
    errand = [d for d in days if d.errand_windows()]

    if cold:
        cold_part = f"Below 0°{UNIT}: " + ", ".join(f"{day_label(d.day, today)} {deg(d.low)}" for d in cold)
        first_cold = cold[0]
        before = [d for d in errand if d.day < first_cold.day]
        if first_cold.day == today:
            action = "Stay in, run heater."
        elif before:
            action = f"Get heater/groceries by {day_label(before[-1].day, today)}."
        else:
            action = "Get heater now."
        parts = [cold_part + ".", action]
    else:
        parts = [f"No below-0°{UNIT} in 7 days."]

    if errand:
        detailed = f"10°{UNIT}+: " + ", ".join(f"{day_label(d.day, today)} {window_text(d)}" for d in errand)
        short = f"10°{UNIT}+: " + ", ".join(day_label(d.day, today) for d in errand)
        if len(errand) == len(days):
            parts.append(f"10°{UNIT}+ every day.")
        elif len(" ".join(parts + [detailed])) <= MAX_PUSH_CHARS:
            parts.append(detailed)
        else:
            parts.append(short)
    else:
        parts.append(f"No 10°{UNIT}+ daytime hours.")

    text = " ".join(parts)
    return text if len(text) <= MAX_PUSH_CHARS else text[: MAX_PUSH_CHARS - 1] + "…"


def detail_line(day: Day, today: date) -> str:
    label = "Today" if day.day == today else day.day.strftime("%a %b %-d")
    line = f"{label}: {deg(day.low)} to {deg(day.high)}{UNIT}"
    if day.feels_low is not None:
        line += f" (feels {deg(day.feels_low)})"
    if day.max_wind is not None:
        line += f", wind to {round(day.max_wind)} mph"
    flags = []
    if day.below_zero:
        flags.append("BELOW 0")
    flags.append(f"10°{UNIT}+ errands: {window_text(day)}")
    return line + " | " + "; ".join(flags)


def build_report(days: list[Day], now: datetime, sources: str = "") -> str:
    today = now.date()
    lines = [headline(days, today), ""]
    lines += [detail_line(d, today) for d in days]
    footer = "Johnston + Waukee, colder city each hour. Days 6-7 are less certain."
    lines += ["", footer + (f" Source: {sources}." if sources else "")]
    return "\n".join(lines)


def main() -> int:
    global UNIT
    if "--fahrenheit" in sys.argv[1:]:
        UNIT = "F"
    now = datetime.now(ZONE)
    series, sources, failures = [], [], []
    for name, (lat, lon) in PLACES.items():
        try:
            data, source = fetch_place(lat, lon)
            series.append(data)
            sources.append(f"{name} {source}")
        except RuntimeError as e:
            failures.append(f"{name} ({e})")
    if not series:
        print("Weather alert failed: " + "; ".join(failures), file=sys.stderr)
        return 1
    if failures:
        sources.append("unavailable: " + ", ".join(f.split(" (")[0] for f in failures))
    days = group_days(merge_coldest(series), now)
    print(build_report(days, now, ", ".join(sources)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
