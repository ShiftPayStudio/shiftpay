#!/usr/bin/env python3
"""Daily ShiftPay Career Hub feed: four verified Malaysia jobs and one overseas job."""
import html
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

API = "https://jobicy.com/api/jobs"
STATUS_API = "https://jobicy.com/api/jobs/status"
HIREDLY_ROBOTS = "https://my.hiredly.com/robots.txt"
FEED_PATH = Path("external_jobs.json")
UA = "ShiftPayCareerHub/1.0 (+https://shiftpaystudio.github.io/shiftpay/jobs.html)"
MAX_PAGES = 5

# These are real Hiredly listing pages reviewed on 11 Dec 2026.
# The updater rechecks the public detail page before publishing each one.
MALAYSIA_SEEDS = [
    {
        "id": "hiredly-office-admin-cce-20261211",
        "title": "Office Administrator/Administrative Assistant",
        "company_name": "china construction engineering (s.e.a) malaysia sdn bhd",
        "country": "Malaysia", "city": "Terbrau, Johor",
        "category": "Administration & Office Support", "job_type": "Full-Time",
        "workplace": "On-site", "currency": "MYR", "salary_min": 3000,
        "salary_max": 4000, "salary_period": "monthly",
        "description": "Handle daily office administration, filing, correspondence, reports, meetings, office supplies and staff attendance support.",
        "external_url": "https://my.hiredly.com/jobs/jobs-malaysia-china-construction-engineering-s-e-a-malaysia-sdn-bhd-job-office-administrator-administrative-assistant",
        "source": "Hiredly"
    },
    {
        "id": "hiredly-document-controller-cce-20261211",
        "title": "Document Controller",
        "company_name": "china construction engineering (s.e.a) malaysia sdn bhd",
        "country": "Malaysia", "city": "Terbrau, Johor",
        "category": "Administration & Office Support", "job_type": "Full-Time",
        "workplace": "On-site", "currency": "MYR", "salary_min": 3000,
        "salary_max": 4000, "salary_period": "monthly",
        "description": "Manage project documents, drawings, correspondence, revision records, document submissions and project reporting.",
        "external_url": "https://my.hiredly.com/jobs/jobs-malaysia-china-construction-engineering-s-e-a-malaysia-sdn-bhd-job-document-controller-1",
        "source": "Hiredly"
    },
    {
        "id": "hiredly-technician-cce-20261211",
        "title": "Technician",
        "company_name": "china construction engineering (s.e.a) malaysia sdn bhd",
        "country": "Malaysia", "city": "Terbrau, Johor",
        "category": "Engineering & Construction", "job_type": "Full-Time",
        "workplace": "On-site", "currency": "MYR", "salary_min": 5000,
        "salary_max": 6000, "salary_period": "monthly",
        "description": "Provide site technical support, read construction drawings, inspect work progress, assist quality control and prepare site records.",
        "external_url": "https://my.hiredly.com/jobs/jobs-malaysia-china-construction-engineering-s-e-a-malaysia-sdn-bhd-job-technician",
        "source": "Hiredly"
    },
    {
        "id": "hiredly-sho-cce-20261211",
        "title": "Safety and Health Officer (SHO)",
        "company_name": "china construction engineering (s.e.a) malaysia sdn bhd",
        "country": "Malaysia", "city": "Terbrau, Johor",
        "category": "Safety & Health", "job_type": "Full-Time",
        "workplace": "On-site", "currency": "MYR", "salary_min": 5000,
        "salary_max": 6000, "salary_period": "monthly",
        "description": "Conduct site safety inspections, risk assessments, toolbox briefings, incident investigations and DOSH compliance monitoring.",
        "external_url": "https://my.hiredly.com/jobs/jobs-malaysia-china-construction-engineering-s-e-a-malaysia-sdn-bhd-job-safety-and-health-officer-sho",
        "source": "Hiredly"
    }
]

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
    return html.unescape(text)[:limit]

def request_bytes(url, accept="application/json"):
    req = urllib.request.Request(url, headers={
        "Accept": accept,
        "User-Agent": UA
    })
    with urllib.request.urlopen(req, timeout=35) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status}: {url}")
        return response.read(), response.geturl()

def request_json(url):
    payload, _ = request_bytes(url)
    data = json.loads(payload.decode("utf-8-sig"))
    if not isinstance(data, dict) or data.get("success") is False:
        raise RuntimeError(f"Unexpected API response from {url}")
    return data

def valid_job_url(value, hosts):
    try:
        u = urlparse(str(value or ""))
        return u.scheme == "https" and u.hostname in hosts and u.path.startswith("/jobs/")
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

def ensure_hiredly_robots_allows(url):
    req = urllib.request.Request(HIREDLY_ROBOTS, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=20) as response:
            rules = response.read().decode("utf-8", "replace").splitlines()
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            return
        raise RuntimeError(f"Cannot verify Hiredly robots.txt (HTTP {exc.code}); keeping existing feed.")
    except Exception as exc:
        raise RuntimeError(f"Cannot verify Hiredly robots.txt: {exc}; keeping existing feed.")
    parser = RobotFileParser()
    parser.parse(rules)
    if not parser.can_fetch(UA, url):
        raise RuntimeError("Hiredly robots.txt does not allow automated checks for its job pages; keeping existing feed.")

def check_hiredly_listing(seed, now):
    url = seed["external_url"]
    if not valid_job_url(url, {"my.hiredly.com"}):
        raise RuntimeError(f"Unexpected Hiredly listing URL: {url}")
    ensure_hiredly_robots_allows(url)
    try:
        payload, final_url = request_bytes(url, "text/html,application/xhtml+xml")
    except urllib.error.HTTPError as exc:
        if exc.code in (404, 410):
            print(f"Removed unavailable Hiredly listing: {seed['title']} (HTTP {exc.code})")
            return None
        raise RuntimeError(f"Hiredly status check failed (HTTP {exc.code}); keeping existing feed.")
    except Exception as exc:
        raise RuntimeError(f"Hiredly status check failed: {exc}; keeping existing feed.")
    if not valid_job_url(final_url, {"my.hiredly.com"}):
        raise RuntimeError(f"Hiredly redirected outside its job pages: {final_url}")
    source = payload.decode("utf-8", "replace")
    parser = TextOnly()
    parser.feed(source)
    text = html.unescape(re.sub(r"\s+", " ", " ".join(parser.parts))).casefold()
    title = seed["title"].casefold()
    low = str(int(seed["salary_min"]))
    high = str(int(seed["salary_max"]))
    has_title = title in text
    has_salary_low = re.search(r"rm\s*" + re.escape(low), text) is not None
    has_salary_high = re.search(r"rm\s*" + re.escape(high), text) is not None
    valid_through = re.search(r'"validThrough"\s*:\s*"([^"]+)"', source, re.I)
    if valid_through:
        valid_until = parse_date(valid_through.group(1))
        if valid_until and valid_until <= now:
            print(f"Removed expired Hiredly listing: {seed['title']}")
            return None
    closed_markers = (
        "this job is no longer available",
        "this job has expired",
        "position has been filled",
        "no longer accepting applications",
        "job is closed",
        "listing has expired"
    )
    if any(marker in text for marker in closed_markers):
        print(f"Removed closed Hiredly listing: {seed['title']}")
        return None
    if not (has_title and has_salary_low and has_salary_high):
        raise RuntimeError(
            f"Could not verify title and published salary for '{seed['title']}'. "
            "Existing feed was not replaced."
        )
    item = dict(seed)
    posted_match = re.search(r'"dateposted"\s*:\s*"([^"]+)"', source, re.I)
    posted = parse_date(posted_match.group(1)) if posted_match else None
    item["created_at"] = posted.isoformat().replace("+00:00", "Z") if posted else None
    item["last_verified_at"] = now.isoformat().replace("+00:00", "Z")
    item["status"] = "active"
    return item

def normalize_jobicy(job):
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
    if not job_id.isdigit() or not title or not company or not valid_job_url(url, {"jobicy.com", "www.jobicy.com"}) or not posted:
        return None
    if posted > now or (now - posted).total_seconds() > 7 * 86400:
        return None
    if expiry and expiry <= now:
        return None
    if not re.fullmatch(r"[A-Z]{3}", currency) or period not in allowed_periods:
        return None
    if low is not None and low <= 0:
        low = None
    if high is not None and high <= 0:
        high = None
    if low is None and high is None:
        return None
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
    geo = clean_text(job.get("jobGeo"), 100) or "International"
    aliases = {"usa":"United States","us":"United States","united states of america":"United States","uk":"United Kingdom","uae":"United Arab Emirates"}
    country = aliases.get(geo.lower(), geo)
    if country.casefold() == "malaysia":
        return None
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
        "expires_at": expiry.isoformat().replace("+00:00", "Z") if expiry else None,
        "status": "active"
    }

def fetch_jobicy():
    jobs = {}
    cursor = None
    for _ in range(MAX_PAGES):
        params = {"count": "100", "order": "newest"}
        if cursor:
            params["cursor"] = cursor
        data = request_json(API + "?" + urllib.parse.urlencode(params))
        batch = data.get("jobs")
        if not isinstance(batch, list):
            raise RuntimeError("Jobicy feed did not return a jobs array")
        for raw in batch:
            item = normalize_jobicy(raw)
            if item:
                jobs[item["provider_id"]] = item
        cursor = data.get("nextCursor")
        if not cursor:
            break
    return list(jobs.values())

def load_previous_jobicy():
    if not FEED_PATH.exists():
        return []
    try:
        data = json.loads(FEED_PATH.read_text(encoding="utf-8"))
        return [
            item for item in data.get("jobs", [])
            if isinstance(item, dict) and item.get("provider_id") and item.get("source") == "Jobicy"
        ]
    except Exception as exc:
        raise RuntimeError(f"Cannot read existing feed safely: {exc}")

def get_jobicy_statuses(ids):
    statuses = {}
    ids = list(dict.fromkeys(str(x) for x in ids if str(x).isdigit()))
    for start in range(0, len(ids), 100):
        batch = ids[start:start + 100]
        data = request_json(STATUS_API + "?" + urllib.parse.urlencode({"ids": ",".join(batch)}))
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
    now = datetime.now(timezone.utc)
    malaysia = []
    for seed in MALAYSIA_SEEDS:
        item = check_hiredly_listing(seed, now)
        if item:
            malaysia.append(item)
    if len(malaysia) < 4:
        print(f"Only {len(malaysia)} of 4 Malaysia listings could be verified. No replacement or invented vacancy will be added.")

    previous = load_previous_jobicy()
    fresh = fetch_jobicy()
    merged = {}
    for item in previous + fresh:
        merged[item["provider_id"]] = item
    if not merged:
        raise RuntimeError("No overseas Jobicy listings were available; existing feed was not replaced.")
    statuses = get_jobicy_statuses(merged.keys())
    active_foreign = []
    for provider_id, item in merged.items():
        if statuses.get(provider_id) != "active":
            continue
        expiry = parse_date(item.get("expires_at"))
        if expiry and expiry <= now:
            continue
        if item.get("country", "").casefold() == "malaysia":
            continue
        active_foreign.append(item)
    active_foreign.sort(
        key=lambda item: (
            item.get("salary_min") is not None or item.get("salary_max") is not None,
            parse_date(item.get("created_at")) or datetime.min.replace(tzinfo=timezone.utc)
        ),
        reverse=True
    )
    if not active_foreign:
        raise RuntimeError("No active overseas listing with a disclosed salary was verified; existing feed was not replaced.")
    overseas = active_foreign[0]
    payload_jobs = malaysia[:4] + [overseas]
    payload = {
        "updated_at": now.isoformat(),
        "attribution": "Four Malaysia vacancies are sourced from Hiredly and rechecked against their public listing pages before publishing. One overseas remote vacancy is sourced from Jobicy and checked against its active-status endpoint. Salaries are displayed in the source currency and pay period. External listings link to their original source.",
        "jobs": payload_jobs
    }
    FEED_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Career Hub feed updated: {len(malaysia[:4])} Malaysia + 1 overseas verified salary-disclosed listing.")
    for item in payload_jobs:
        print(f"- {item['country']} | {item['title']} | {item['company_name']} | {item['currency']} {item['salary_min']}-{item['salary_max']} / {item['salary_period']}")

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Career Hub sync failed; existing feed was not replaced: {exc}", file=sys.stderr)
        raise
