import unittest
from datetime import date, datetime, timedelta

import forecast_alert as fa


def open_meteo(start: datetime, temps, feels=None, winds=None) -> dict:
    times = [(start + timedelta(hours=i)).strftime("%Y-%m-%dT%H:%M") for i in range(len(temps))]
    return {"hourly": {
        "time": times,
        "temperature_2m": temps,
        "apparent_temperature": feels if feels is not None else temps,
        "wind_speed_10m": winds if winds is not None else [5.0] * len(temps),
    }}


def day_from(day: date, temps_by_hour: dict) -> fa.Day:
    d = fa.Day(day)
    for hr in range(24):
        d.hours.append(fa.Hour(datetime(day.year, day.month, day.day, hr), temps_by_hour.get(hr, 15.0), None, None))
    return d


TODAY = date(2026, 12, 2)
NOW = datetime(2026, 12, 2, 6, 33)

# Two real periods from api.weather.gov/gridpoints/DMX/71,53/forecast/hourly (Johnston),
# captured 2026-12-05, plus one synthetic "5 to 10 mph" period.
NWS_HOURLY = {"properties": {"periods": [
    {"startTime": "2026-12-05T15:00:00-06:00", "temperature": 47, "temperatureUnit": "F", "windSpeed": "3 mph"},
    {"startTime": "2026-12-05T16:00:00-06:00", "temperature": 48, "temperatureUnit": "F", "windSpeed": "3 mph"},
    {"startTime": "2026-12-05T17:00:00-06:00", "temperature": 14, "temperatureUnit": "F", "windSpeed": "5 to 10 mph"},
]}}


class UnitTestBase(unittest.TestCase):
    def setUp(self):
        self._unit = fa.UNIT
        fa.UNIT = "C"

    def tearDown(self):
        fa.UNIT = self._unit


class SourceTest(UnitTestBase):
    def test_nws_parsed_to_celsius_local_time(self):
        s = fa.parse_nws(NWS_HOURLY)
        temp, feels, wind = s["2026-12-05T15:00"]
        self.assertAlmostEqual(temp, 8.33, places=2)   # 47°F
        self.assertEqual(wind, 3.0)
        self.assertAlmostEqual(feels, 7.94, places=2)  # 47°F at 3 mph -> wind chill 46.3°F
        self.assertEqual(s["2026-12-05T17:00"][2], 10.0)  # "5 to 10 mph" -> 10

    def test_nws_fahrenheit_passthrough(self):
        fa.UNIT = "F"
        self.assertEqual(fa.parse_nws(NWS_HOURLY)["2026-12-05T16:00"][0], 48)

    def test_nws_quantitative_value_format(self):
        data = {"properties": {"periods": [{
            "startTime": "2026-12-05T15:00:00-06:00",
            "temperature": {"unitCode": "wmoUnit:degC", "value": -3.0},
            "windSpeed": "4 mph"}]}}
        self.assertAlmostEqual(fa.parse_nws(data)["2026-12-05T15:00"][0], -3.0, places=6)

    def test_nws_utc_times_converted_to_central(self):
        data = {"properties": {"periods": [
            {"startTime": "2026-12-06T03:00:00+00:00", "temperature": 30, "temperatureUnit": "F", "windSpeed": "0 mph"}]}}
        self.assertIn("2026-12-05T21:00", fa.parse_nws(data))

    def test_wind_chill_matches_nws_chart(self):
        self.assertEqual(round(fa.wind_chill_f(0, 15)), -19)
        self.assertEqual(round(fa.wind_chill_f(20, 10)), 9)
        self.assertEqual(fa.wind_chill_f(55, 20), 55)   # not defined above 50°F
        self.assertEqual(fa.wind_chill_f(10, 2), 10)    # not defined below 3 mph


class MergeTest(UnitTestBase):
    def test_takes_colder_temp_and_windier_wind(self):
        start = datetime(2026, 12, 2, 0)
        a = fa.parse_open_meteo(open_meteo(start, [5.0, 12.0], winds=[3.0, 9.0]))
        b = fa.parse_open_meteo(open_meteo(start, [7.0, -1.0], winds=[6.0, 2.0]))
        hours = fa.merge_coldest([a, b])
        self.assertEqual([h.temp for h in hours], [5.0, -1.0])
        self.assertEqual([h.wind for h in hours], [6.0, 9.0])

    def test_offset_hour_lists_are_aligned_by_time(self):
        a = fa.parse_open_meteo(open_meteo(datetime(2026, 12, 2, 0), [1.0, 2.0]))
        b = fa.parse_open_meteo(open_meteo(datetime(2026, 12, 2, 1), [-5.0, 9.0]))
        hours = fa.merge_coldest([a, b])
        self.assertEqual([(h.time.hour, h.temp) for h in hours], [(0, 1.0), (1, -5.0), (2, 9.0)])

    def test_past_hours_are_dropped(self):
        hours = fa.merge_coldest([fa.parse_open_meteo(open_meteo(datetime(2026, 12, 2, 0), [1.0] * 48))])
        days = fa.group_days(hours, NOW)
        self.assertEqual(days[0].hours[0].time.hour, 6)
        self.assertEqual(len(days), 2)


class RuleTest(UnitTestBase):
    def test_zero_is_not_below_zero(self):
        self.assertFalse(day_from(TODAY, {3: 0.0}).below_zero)
        self.assertTrue(day_from(TODAY, {3: -0.1}).below_zero)

    def test_tiny_negative_is_not_displayed_as_zero(self):
        self.assertEqual(fa.deg(-0.3), "-0.3°")
        self.assertEqual(fa.deg(0.0), "0°")
        self.assertEqual(fa.deg(-7.6), "-8°")

    def test_ten_counts_as_double_digits_nine_point_nine_does_not(self):
        cold = {hr: 9.9 for hr in range(24)}
        self.assertEqual(day_from(TODAY, cold).errand_windows(), [])
        cold[12] = 10.0
        self.assertEqual(day_from(TODAY, cold).errand_windows(), [(12, 12)])

    def test_only_errand_hours_count(self):
        temps = {hr: 5.0 for hr in range(24)}
        temps[3] = 20.0   # 3 AM: warm but nobody shops then
        temps[22] = 20.0  # 10 PM
        self.assertEqual(day_from(TODAY, temps).errand_windows(), [])

    def test_window_text(self):
        self.assertEqual(fa.window_text(day_from(TODAY, {})), "all day")
        temps = {hr: 5.0 for hr in range(24)}
        temps.update({10: 11.0, 11: 12.0, 12: 13.0, 15: 10.5})
        self.assertEqual(fa.window_text(day_from(TODAY, temps)), "10a-1p, 3p-4p")
        self.assertEqual(fa.window_text(day_from(TODAY, {hr: 2.0 for hr in range(24)})), "none")


class HeadlineTest(UnitTestBase):
    def week(self, special: dict) -> list:
        """special: day offset -> temps_by_hour override."""
        return [day_from(TODAY + timedelta(days=i), special.get(i, {})) for i in range(7)]

    def test_mild_week(self):
        self.assertEqual(fa.headline(self.week({}), TODAY), "No below-0°C in 7 days. 10°C+ every day.")

    def test_cold_snap_says_when_to_shop(self):
        frigid = {hr: -8.0 for hr in range(24)}
        cold_daytime = {hr: 4.0 for hr in range(24)}
        days = self.week({3: frigid, 4: frigid, 2: cold_daytime})
        text = fa.headline(days, TODAY)
        self.assertTrue(text.startswith("Below 0°C: Sat -8°, Sun -8°."), text)
        self.assertIn("Get heater/groceries by Thu.", text)  # Fri (offset 2) never reaches 10
        self.assertLessEqual(len(text), fa.MAX_PUSH_CHARS)

    def test_below_zero_today(self):
        days = self.week({0: {6: -3.0}})
        self.assertIn("Stay in, run heater.", fa.headline(days, TODAY))

    def test_always_fits_a_notification(self):
        messy = {hr: (12.0 if hr % 2 else -2.0) for hr in range(24)}
        days = self.week({i: messy for i in range(7)})
        self.assertLessEqual(len(fa.headline(days, TODAY)), fa.MAX_PUSH_CHARS)

    def test_report_has_a_line_per_day_and_names_sources(self):
        report = fa.build_report(self.week({}), NOW, "Johnston NWS, Waukee NWS")
        lines = report.splitlines()
        self.assertEqual(lines[1], "")
        self.assertTrue(lines[2].startswith("Today: 15° to 15°C"), lines[2])
        self.assertEqual(sum(1 for l in lines if "errands:" in l), 7)
        self.assertTrue(lines[-1].endswith("Source: Johnston NWS, Waukee NWS."))


if __name__ == "__main__":
    unittest.main()
