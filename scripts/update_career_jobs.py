#!/usr/bin/env python3
"""Daily ShiftPay Career Hub sync: publish up to five active, salary-disclosed jobs."""
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

API = "https://jobicy.com/api/jobs"
STATUS_API = "https://jobicy.com/api/jobs/status"
FEED_PATH = Path("external_jobs.json")
MAX_JOBS = 5
MAX_PAGES = 5
UA = "ShiftPayCareerHub/1.0 (+https://shiftpaystudio.github.io/shiftpay/jobs.html)"

class TextOnly(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
    def handle_data(self, data):
        if data and data.strip():
            self.parts.append(data.strip())

def clean_text(value, limit=700):
    parser = TextOnly()
    parser.feed(str(value or ""))
    text = re.sub(r"\s+", " ", " ".join(parser.parts)).strip()
    return text[:limit]

def request_json(url):
    req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": UA})
    with urllib.request.urlopen(req, timeout=35) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status}: {url}")
        payload = response.read()
    data = json.loads(payload.decode("utf-8-sig"))
    if not isinstance(data, dict) or data.get("success") is False:
        raise RuntimeError(f"Unexpected API response from {url}")
    return data

def valid_job_url(value):
    try:
        u = urlparse(str(value or ""))
        return u.scheme == "https" and u.hostname in {"jobicy.com", "www.jobicy.com"} and u.path.startswith("/jobs/")
    except Exception:
        return False

def parse_date(value):
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except Exception:
        return None

def normalize(job):
    if not isinstance(job, dict):
        return None
    job_id = str(job.get("id", "")).strip()
    title = clean_text(job.get("jobTitle"), 120)
    company = clean_text(job.get("companyName"), 120)
    url = str(job.get("url") or "").strip()
    posted = parse_date(job.get("pubDate"))
    expiry = parse_date(job.get("expiryDate"))
    currency = str(job.get("salaryCurrency") or "").strip().upper()
    period = str(job.get("salaryPeriod") or "").strip().lower()
    try:
        low = float(job.get("salaryMin")) if job.get("salaryMin") not in (None, "") else None
        high = float(job.get("salaryMax")) if job.get("salaryMax") not in (None, "") else None
    except (TypeError, ValueError):
        return None
    allowed_periods = {"yearly", "annual", "monthly", "month", "weekly", "week", "daily", "day", "hourly", "hour"}
    now = datetime.now(timezone.utc)
    if not job_id.isdigit() or not title or not company or not valid_job_url(url) or not posted:
        return None
    if posted > now or (now - posted).total_seconds() > 7 * 86400:
        return None
    if expiry and expiry <= now:
        return None
    if currency != currency.upper() or not re.fullmatch(r"[A-Z]{3}", currency):
        return None
    if period not in allowed_periods:
        return None
    if (low is None or low <= 0) and (high is None or high <= 0):
        return None
    if low is not None and low <= 0:
        low = None
    if high is not None and high <= 0:
        high = None
    if low is not None and high is not None and high < low:
        return None
    types = job.get("jobType") or []
    if isinstance(types, str):
        types = [types]
    type_text = clean_text(types[0], 30) if types else ""
    industry = job.get("jobIndustry") or []
    if isinstance(industry, str):
        industry = [industry]
    category = clean_text(", ".join(str(x) for x in industry[:2]), 80) or "Other"
    geo = clean_text(job.get("jobGeo"), 100) or "Worldwide"
    geo_aliases = {"usa": "United States", "us": "United States", "united states of america": "United States", "uk": "United Kingdom", "uae": "United Arab Emirates"}
    country = geo_aliases.get(geo.lower(), geo)
    description = clean_text(job.get("jobExcerpt") or job.get("jobDescription"), 700)
    return {
        "id": "jobicy-" + job_id,
        "provider_id": job_id,
        "title": title,
        "company_name": company,
        "country": country,
        "city": "Remote",
        "category": category,
        "job_type": type_text or "Remote",
        "workplace": "Remote",
        "currency": currency,
        "salary_min": low,
        "salary_max": high,
        "salary_period": period,
        "description": description or "Remote vacancy. Open the original Jobicy listing for full requirements and application details.",
        "external_url": url,
        "source": "Jobicy",
        "created_at": posted.isoformat().replace("+00:00", "Z"),
        "expires_at": expiry.isoformat().replace("+00:00", "Z") if expiry else None
    }

def fetch_feed():
    jobs = {}
    cursor = None
    for _ in range(MAX_PAGES):
        params = {"count": "100", "order": "newest"}
        if cursor:
            params["cursor"] = cursor
        url = API + "?" + urllib.parse.urlencode(params)
        data = request_json(url)
        batch = data.get("jobs")
        if not isinstance(batch, list):
            raise RuntimeError("Jobicy feed did not return a jobs array")
        for raw in batch:
            item = normalize(raw)
            if item:
                jobs[item["provider_id"]] = item
        cursor = data.get("nextCursor")
        if not cursor:
            break
    return list(jobs.values())

def load_previous():
    if not FEED_PATH.exists():
        return []
    try:
        data = json.loads(FEED_PATH.read_text(encoding="utf-8"))
        return [x for x in data.get("jobs", []) if isinstance(x, dict) and x.get("provider_id") and x.get("source") == "Jobicy"]
    except Exception as exc:
        raise RuntimeError(f"Cannot read existing feed safely: {exc}")

def get_statuses(ids):
    statuses = {}
    ids = list(dict.fromkeys(str(x) for x in ids if str(x).isdigit()))
    for start in range(0, len(ids), 100):
        batch = ids[start:start + 100]
        url = STATUS_API + "?" + urllib.parse.urlencode({"ids": ",".join(batch)})
        data = request_json(url)
        rows = data.get("jobs")
        if not isinstance(rows, list):
            raise RuntimeError("Jobicy status endpoint returned an invalid jobs array")
        for row in rows:
            if isinstance(row, dict):
                statuses[str(row.get("id"))] = str(row.get("status", "unknown")).lower()
        if start + 100 < len(ids):
            time.sleep(1.1)
    return statuses

def main():
    previous = load_previous()
    fresh = fetch_feed()
    merged = {}
    for item in previous + fresh:
        merged[item["provider_id"]] = item
    if not merged:
        payload = {"updated_at": datetime.now(timezone.utc).isoformat(), "attribution": "Job listings supplied by Jobicy. Each card links directly to the original Jobicy listing. Only vacancies with published salary details and an active Jobicy status are included.", "jobs": []}
    else:
        statuses = get_statuses(merged.keys())
        active = []
        now = datetime.now(timezone.utc)
        for provider_id, item in merged.items():
            if statuses.get(provider_id) != "active":
                continue
            expiry = parse_date(item.get("expires_at"))
            if expiry and expiry <= now:
                continue
            active.append(item)
        active.sort(key=lambda x: parse_date(x.get("created_at")) or datetime.min.replace(tzinfo=timezone.utc), reverse=True)
        selected = active[:MAX_JOBS]
        for item in selected:
            item.pop("provider_id", None)
        payload = {
            "updated_at": now.isoformat(),
            "attribution": "Jobs powered by Jobicy. Each listing links to its original Jobicy page. Only listings with a published salary range, a valid publication date and an active Jobicy status are shown. Salary is displayed in the source currency and pay period.",
            "jobs": selected
        }
    FEED_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Career Hub feed updated: {len(payload['jobs'])} verified salary-disclosed jobs published (maximum {MAX_JOBS}).")
    for job in payload["jobs"]:
        print(f"- {job['title']} | {job['company_name']} | {job['currency']} {job['salary_min'] or ''}-{job['salary_max'] or ''} / {job['salary_period']}")

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Career Hub sync failed; existing feed was not replaced: {exc}", file=sys.stderr)
        raise
