# Health Connect, Samsung Health & Google Fit Sync Guide

## Platform Background (2026 Ecosystem)

- **Google Fit REST API**: Deprecated with full shutdown at the end of 2026 in favor of Android's on-device **Health Connect** broker.
- **Samsung Health**: Stores step and active burn metrics locally on Galaxy phones/watches and syncs natively into **Android Health Connect** rather than exposing an open public web REST API.
- **Calories Consumed**: Dietary intake requires meal logging (rarely captured passively by wrist sensors).

`gitConsistent` bridges all three realities cleanly without locking your data into third-party subscription aggregators.

---

## Path 1: Automated Android Health Connect Webhook (Samsung Health + Google Fit + Pixel Watch)

1. Open `gitConsistent` -> **Physical** -> **Connect health data** to copy your personal `X-Sync-Key` token and webhook URL:
   `POST <YOUR_API_ORIGIN>/api/v1/physical/webhook`
2. On your Android phone, ensure **Samsung Health** or **Google Fit / Fitbit** has permission to write Steps, Active Calories, and Sleep to **Android Health Connect**.
3. In any Health Connect automation app (such as *Health Auto Export*, *Tasker + Health Connect*, or *MacroDroid*), configure a daily HTTP POST webhook:

```bash
curl -X POST "http://localhost:8088/api/v1/physical/webhook" \
  -H "Content-Type: application/json" \
  -H "X-Sync-Key: YOUR_PERSONAL_SYNC_KEY" \
  -d '{
    "date": "2026-11-29",
    "steps": 9840,
    "calories_burned": 640,
    "active_minutes": 52,
    "sleep_hours": 7.6,
    "source": "health_connect"
  }'
```

The endpoint also accepts batch arrays under `{"records": [...]}` for multi-day catch-up syncs.

---

## Path 2: Samsung Health & Google Takeout CSV / JSON File Import

1. **Samsung Health**: Open Samsung Health -> *Settings* -> *Download personal data*, locate `com.samsung.shealth.step_daily_trend.*.csv` (or exercise/daily summary CSV), and drop it into **Physical -> Import file**.
2. **Google Fit / Takeout**: Export *Google Fit -> Daily activity metrics* CSV or JSON from Google Takeout and upload it directly in **Physical -> Import file**.

The backend normalizes column headers (`day_time`, `Create time`, `Date`, `Step count`, `count`, `Calories (kcal)`, `calorie`) automatically and upserts daily totals idempotently.

---

## Path 3: 1-Line AI Meal Parser (Calories Consumed)

In **Physical** (or via `Cmd/Ctrl+K` -> `Log meal`), describe what you ate in plain language:

```text
2 poached eggs, two slices of sourdough toast with butter, black coffee
```

`POST /api/v1/physical/meals/parse` extracts itemized `calories`, `protein_g`, `carbs_g`, and `fat_g`, logs the meal, and updates your daily `calories_consumed` total immediately.
