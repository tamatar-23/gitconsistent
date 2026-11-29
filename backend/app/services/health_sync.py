"""Health Connect webhook & Samsung Health / Google Takeout CSV/JSON batch importer."""

import csv
from datetime import date, datetime, timezone
import io
import json
from typing import Any


def _parse_any_date(raw: Any) -> date | None:
    if raw is None:
        return None
    if isinstance(raw, (int, float)):
        # Samsung Health day_time often stores epoch milliseconds
        ts = float(raw)
        if ts > 1e11:
            ts /= 1000.0
        if ts > 1e8:
            return datetime.fromtimestamp(ts, tz=timezone.utc).date()
        return None

    s = str(raw).strip()
    if not s:
        return None
    if s.isdigit() and len(s) >= 10:
        ts = float(s)
        if ts > 1e11:
            ts /= 1000.0
        return datetime.fromtimestamp(ts, tz=timezone.utc).date()

    for candidate in (s[:10], s.split(" ")[0], s.split("T")[0]):
        try:
            return date.fromisoformat(candidate)
        except ValueError:
            continue
    return None


def _pick_num(row: dict[str, Any], keys: tuple[str, ...]) -> float | None:
    lowered = {str(k).strip().lower(): v for k, v in row.items() if k is not None}
    for k in keys:
        if k in lowered and lowered[k] not in (None, ""):
            try:
                return float(str(lowered[k]).replace(",", "").strip())
            except ValueError:
                continue
    return None


def normalize_health_record(item: dict[str, Any], default_source: str = "health_connect") -> dict[str, Any] | None:
    d_val = (
        item.get("date")
        or item.get("metric_date")
        or item.get("day_time")
        or item.get("Date")
        or item.get("create_time")
        or item.get("start_time")
    )
    parsed_date = _parse_any_date(d_val) or date.today()

    steps = _pick_num(item, ("steps", "step_count", "count", "step count", "total_steps"))
    burned = _pick_num(
        item,
        ("calories_burned", "calorie", "calories", "calories (kcal)", "active_calories", "kcal_burned"),
    )
    consumed = _pick_num(item, ("calories_consumed", "dietary_calories", "intake_kcal"))
    active_m = _pick_num(item, ("active_minutes", "move_minutes", "active time", "exercise_minutes"))
    sleep_h = _pick_num(item, ("sleep_hours", "sleep_duration_hours"))

    if all(v is None for v in (steps, burned, consumed, active_m, sleep_h)):
        return None

    return {
        "metric_date": parsed_date,
        "steps": int(round(steps)) if steps is not None else None,
        "calories_burned": int(round(burned)) if burned is not None else None,
        "calories_consumed": int(round(consumed)) if consumed is not None else None,
        "active_minutes": int(round(active_m)) if active_m is not None else None,
        "sleep_hours": round(sleep_h, 2) if sleep_h is not None else None,
        "sync_source": str(item.get("source") or default_source)[:32],
    }


def parse_uploaded_health_file(filename: str, raw_bytes: bytes) -> list[dict[str, Any]]:
    text = raw_bytes.decode("utf-8-sig", errors="replace").strip()
    if not text:
        return []

    lower_name = (filename or "").lower()
    source_tag = "samsung_import" if "samsung" in lower_name or "shealth" in lower_name else "file_import"

    if lower_name.endswith(".json") or text.startswith("{") or text.startswith("["):
        data = json.loads(text)
        rows = data.get("records", [data]) if isinstance(data, dict) else data
        normalized = [normalize_health_record(r, default_source=source_tag) for r in rows if isinstance(r, dict)]
        return [r for r in normalized if r is not None]

    lines = [ln for ln in text.splitlines() if ln.strip()]
    # Samsung Health exports often prepend a metadata line like `com.samsung.shealth.step_daily_trend,1,1`
    if len(lines) >= 2 and lines[0].startswith("com.samsung."):
        lines = lines[1:]

    reader = csv.DictReader(io.StringIO("\n".join(lines)))
    aggregated: dict[date, dict[str, Any]] = {}
    for row in reader:
        norm = normalize_health_record(row, default_source=source_tag)
        if not norm:
            continue
        d = norm["metric_date"]
        if d not in aggregated:
            aggregated[d] = norm
        else:
            cur = aggregated[d]
            for key in ("steps", "calories_burned", "calories_consumed", "active_minutes"):
                if norm[key] is not None:
                    cur[key] = max(cur[key] or 0, norm[key])
            if norm["sleep_hours"] is not None:
                cur["sleep_hours"] = norm["sleep_hours"]

    return list(aggregated.values())
