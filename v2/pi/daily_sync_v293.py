#!/usr/bin/env python3
"""Daily historical synchronization. Install alongside existing Pi scripts."""
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
import time
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo
from supabase_upload import login, post, URL, KEY

BASE = Path(__file__).resolve().parent
TZ = ZoneInfo("Africa/Johannesburg")
START = date(2026, 11, 29)
SENSORS = ("pv_w", "load_w", "grid_w", "battery_w", "soc_pct", "grid_v", "mppt1_w", "mppt2_w")
os.umask(0o077)

def completed_days():
    found = set()
    offset = 0
    token = login()
    while True:
        query = urlencode({"select": "day,pv_covered_seconds,load_covered_seconds,grid_covered_seconds,battery_covered_seconds",
                           "day": "gte." + str(START), "order": "day.asc", "limit": 500, "offset": offset})
        req = Request(URL + "/rest/v1/solar_daily?" + query,
                      headers={"apikey": KEY, "Authorization": "Bearer " + token})
        with urlopen(req, timeout=120) as response:
            batch = json.load(response)
        if not isinstance(batch, list):
            raise ValueError("Unexpected daily history response")
        if not batch:
            return found
        for row in batch:
            day = row["day"]
            if day in found:
                raise ValueError("Duplicate day during pagination")
            found.add(day)
            if any(row.get(k) != 86400 for k in ("pv_covered_seconds", "load_covered_seconds",
                                                   "grid_covered_seconds", "battery_covered_seconds")):
                print("Partial source coverage:", day, flush=True)
        offset += len(batch)

def validate(path, day):
    rows = json.loads(path.read_text())
    if not isinstance(rows, list) or not 1 <= len(rows) <= 1440:
        raise ValueError("Invalid record count")
    seen = set()
    for row in rows:
        if not isinstance(row, dict) or not set(row) <= {"recorded_at", *SENSORS}:
            raise ValueError("Unexpected telemetry fields")
        t = datetime.fromisoformat(row["recorded_at"].replace("Z", "+00:00"))
        if t.tzinfo is None or t.astimezone(TZ).date() != day or t.second or t.microsecond or t in seen:
            raise ValueError("Invalid or duplicate minute timestamp")
        seen.add(t)
        values = [row[k] for k in SENSORS if row.get(k) is not None]
        if not values or any(isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) for v in values):
            raise ValueError("Invalid sensor values")
    return len(rows)

def retrieve(day, cache):
    if cache.exists():
        try:
            return validate(cache, day)
        except (ValueError, KeyError, TypeError, OSError):
            backup = cache.with_name(cache.name + ".invalid." + str(time.time_ns()))
            cache.rename(backup)
            print("Preserved invalid cache:", backup.name, flush=True)
    with tempfile.TemporaryDirectory(prefix=".solar-stage-", dir=BASE) as directory:
        stage = Path(directory)
        for filename in ("solar_sync.py", "solar_local.py"):
            shutil.copy2(BASE / filename, stage / filename)
        for filename in ("config.json", ".sa_token", ".sa_local_password"):
            if (BASE / filename).exists():
                (stage / filename).symlink_to(BASE / filename)
        subprocess.run([sys.executable, str(stage / "solar_local.py"), "--date", str(day)], cwd=stage, check=True, timeout=1500)
        downloaded = stage / cache.name
        count = validate(downloaded, day)
        os.replace(downloaded, cache)
        return count

def sync_day(day):
    cache = BASE / f"solar_{day}.json"
    n = retrieve(day, cache)
    if n < 1440:
        print(f"{day}: source has {n}/1440 timestamps; no fabricated data", flush=True)
    subprocess.run([sys.executable, str(BASE / "supabase_upload.py"), "--date", str(day), "--upload"],
                   cwd=BASE, check=True, timeout=1500)
    result = post("/rest/v1/rpc/solar_finalize_minute_day_checked",
                  {"p_day": str(day), "p_expected_rows": n}, login())
    if not isinstance(result, dict) or result.get("status") not in ("created", "existing"):
        raise RuntimeError("Daily finalization not confirmed")
    print(result, flush=True)

def write_status(report):
    """Atomic local status file, with no secrets or response bodies."""
    destination = BASE / "sync_status.json"
    with tempfile.NamedTemporaryFile(mode="w", dir=BASE, prefix=".sync-status-", delete=False) as handle:
        temp = Path(handle.name)
        try:
            json.dump(report, handle, indent=2)
            handle.flush()
            os.fsync(handle.fileno())
        except BaseException:
            temp.unlink(missing_ok=True)
            raise
    try:
        os.replace(temp, destination)
    finally:
        temp.unlink(missing_ok=True)

def main():
    end = datetime.now(TZ).date() - timedelta(days=1)
    report = {"started_at": datetime.now(TZ).isoformat(), "through": str(end),
              "finished_at": None, "completed": [], "failed": [], "status": "running",
              "source": "not_reported_by_existing_retrieval_wrapper"}
    write_status(report)
    try:
        completed = completed_days()
        day = START
        while day <= end:
            if str(day) not in completed:
                print("Synchronizing", day, flush=True)
                for attempt in range(2):
                    try:
                        sync_day(day)
                        report["completed"].append(str(day))
                        break
                    except Exception as exc:
                        print(f"{day}: attempt {attempt+1} failed: {type(exc).__name__}", flush=True)
                        if attempt:
                            report["failed"].append({"day": str(day), "error_type": type(exc).__name__})
                        else:
                            time.sleep(15)
                write_status(report)
            day += timedelta(days=1)
        report["status"] = "failed" if report["failed"] else "success"
        if report["failed"]:
            raise RuntimeError("One or more daily imports failed; see sync_status.json")
        print("Sync complete through", end, flush=True)
    except BaseException as exc:
        report["status"] = "failed"
        report["error_type"] = type(exc).__name__
        raise
    finally:
        report["finished_at"] = datetime.now(TZ).isoformat()
        write_status(report)

if __name__ == "__main__":
    main()
