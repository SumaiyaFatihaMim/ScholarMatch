#!/usr/bin/env python3
"""ScholarMatch 4-step Google Scholar discovery and dual-layer email finder."""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
import io
import json
import os
import random
import re
import sys
import time
import xml.etree.ElementTree as ET
from typing import Any
from urllib.parse import parse_qs, quote_plus, urlencode, urljoin, urlparse

import requests
from bs4 import BeautifulSoup
from ddgs import DDGS
from pypdf import PdfReader

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/126.0.0.0 Safari/537.36"
)
HEADERS = {
    "User-Agent": USER_AGENT,
    "Accept-Language": "en-US,en;q=0.9",
}

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
IGNORED_EMAIL_DOMAINS = {
    "example.com",
    "domain.com",
    "email.com",
    "sentry.io",
    "w3.org",
    "schema.org",
    "arxiv.org",
    "springer.com",
    "ieee.org",
    "acm.org",
}
IGNORED_EMAIL_EXTENSIONS = (".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".css", ".js")

SYNONYM_GROUPS: list[set[str]] = [
    {"ml", "machine learning", "statistical learning", "pattern recognition"},
    {"dl", "deep learning", "neural networks", "representation learning"},
    {"nlp", "natural language processing", "computational linguistics", "language models", "llm", "large language models", "text mining"},
    {"ai", "artificial intelligence", "intelligent systems", "trustworthy ai", "responsible ai"},
    {"cv", "computer vision", "image processing", "visual recognition", "video understanding"},
    {"rl", "reinforcement learning", "multi-agent systems", "decision making"},
    {"data science", "data mining", "big data", "analytics"},
    {"bioinformatics", "computational biology", "genomics", "biomedical informatics"},
    {"robotics", "autonomous systems", "control systems"},
    {"cybersecurity", "security", "network security", "privacy", "applied cryptography"},
    {"hci", "human computer interaction", "human-centered ai", "human centered ai"},
    {"software engineering", "program analysis", "formal methods"},
]

COUNTRY_TO_CODE: dict[str, str] = {
    "us": "US", "usa": "US", "united states": "US", "united states of america": "US",
    "gb": "GB", "uk": "GB", "united kingdom": "GB", "england": "GB", "britain": "GB",
    "ca": "CA", "canada": "CA",
    "de": "DE", "germany": "DE",
    "nl": "NL", "netherlands": "NL", "the netherlands": "NL", "holland": "NL",
    "ch": "CH", "switzerland": "CH",
    "se": "SE", "sweden": "SE",
    "fi": "FI", "finland": "FI",
    "dk": "DK", "denmark": "DK",
    "no": "NO", "norway": "NO",
    "fr": "FR", "france": "FR",
    "be": "BE", "belgium": "BE",
    "at": "AT", "austria": "AT",
    "it": "IT", "italy": "IT",
    "es": "ES", "spain": "ES",
    "ie": "IE", "ireland": "IE",
    "au": "AU", "australia": "AU",
    "nz": "NZ", "new zealand": "NZ",
    "jp": "JP", "japan": "JP",
    "kr": "KR", "south korea": "KR",
    "sg": "SG", "singapore": "SG",
    "cn": "CN", "china": "CN",
    "in": "IN", "india": "IN",
    "bd": "BD", "bangladesh": "BD",
}


def _normalize_country_code(country: str) -> str:
    raw = (country or "").strip()
    if not raw or raw.lower() == "all countries":
        return ""
    if raw.lower() in COUNTRY_TO_CODE:
        return COUNTRY_TO_CODE[raw.lower()]
    if re.fullmatch(r"[A-Za-z]{2}", raw):
        return raw.upper()
    return ""


def _parse_country_list(country: str) -> list[str]:
    items = [part.strip() for part in (country or "").split(",") if part.strip()]
    return [item for item in items if item.lower() != "all countries"]


def _candidate_matches_country(cand: dict[str, Any], target_country: str) -> bool:
    targets = _parse_country_list(target_country)
    if not targets:
        return True
    cand_country = str(cand.get("country") or "").strip()
    cand_code = _normalize_country_code(cand_country)
    for target in targets:
        target_code = _normalize_country_code(target)
        if target_code and cand_code:
            if target_code == cand_code:
                return True
            continue
        target_lower = target.lower()
        if cand_country and cand_country.lower() != "unknown":
            if target_lower in cand_country.lower() or cand_country.lower() in target_lower:
                return True
        elif target_lower in str(cand.get("institution") or "").lower():
            return True
    return False


class ScholarBlockedError(RuntimeError):
    """Raised when Google Scholar requires sign-in or CAPTCHA verification."""


def extract_scholar_user_id(scholar_url: str) -> str:
    raw = scholar_url.strip()
    if re.fullmatch(r"[A-Za-z0-9_-]{8,30}", raw):
        return raw
    parsed = urlparse(raw)
    if "scholar.google." not in parsed.netloc:
        raise ValueError("Please enter a valid Google Scholar profile URL (scholar.google.com/citations?user=...).")
    qs = parse_qs(parsed.query)
    uid = (qs.get("user") or [""])[0].strip()
    if not re.fullmatch(r"[A-Za-z0-9_-]{8,30}", uid):
        raise ValueError("Could not find a valid ?user= ID in that Google Scholar URL.")
    return uid


def _check_scholar_gate(response: requests.Response) -> None:
    final_url = response.url.lower()
    if "accounts.google.com" in final_url:
        raise ScholarBlockedError("Google Scholar redirected to Google Sign-In.")
    if "sorry/index" in final_url or response.status_code in (403, 429):
        raise ScholarBlockedError(f"Google Scholar rate-limited or gated the request (HTTP {response.status_code}).")
    soup = BeautifulSoup(response.text, "lxml")
    if soup.select_one("#gs_captcha_ccl") or "please show you're not a robot" in response.text.lower():
        raise ScholarBlockedError("Google Scholar presented a CAPTCHA verification check.")


def _clean_emails(candidates: list[str], preferred_domain: str = "", preferred_name: str = "") -> list[str]:
    seen: set[str] = set()
    cleaned: list[str] = []
    for raw in candidates:
        email = raw.strip().rstrip(".,;:)>]").lower()
        if any(email.endswith(ext) for ext in IGNORED_EMAIL_EXTENSIONS):
            continue
        local, _, domain = email.partition("@")
        if len(local) < 2 or not domain or domain in IGNORED_EMAIL_DOMAINS:
            continue
        if local.startswith(("noreply", "no-reply", "donotreply", "mailer-daemon", "webmaster")):
            continue
        if email not in seen:
            seen.add(email)
            cleaned.append(email)
    name_parts = [p.lower() for p in re.findall(r"[A-Za-z]+", preferred_name) if len(p) >= 3]
    pref = preferred_domain.lower().lstrip("@")
    cleaned.sort(
        key=lambda e: (
            0 if (name_parts and any(part in e.partition("@")[0] for part in name_parts)) else 1,
            0 if (pref and e.endswith(pref)) else 1,
            len(e),
        )
    )
    return cleaned


def parse_scholar_profile(scholar_url: str, session: requests.Session) -> dict[str, Any]:
    """Step 1: Parse Name, Affiliation, h-index, Interest Tags, Verified Domain, Homepage, and Recent Paper."""
    uid = extract_scholar_user_id(scholar_url)
    url = f"https://scholar.google.com/citations?user={uid}&hl=en"
    resp = session.get(url, headers=HEADERS, timeout=12)
    _check_scholar_gate(resp)
    soup = BeautifulSoup(resp.text, "lxml")

    name_el = soup.select_one("#gsc_prf_in")
    if not name_el:
        raise ValueError("Could not parse researcher name from the Google Scholar profile.")
    name = name_el.get_text(strip=True)

    aff_el = soup.select_one("#gsc_prf_i .gsc_prf_il")
    affiliation = aff_el.get_text(" ", strip=True) if aff_el else ""

    stats = [td.get_text(strip=True) for td in soup.select("#gsc_rsb_st td.gsc_rsb_std")]
    h_index = 0
    if len(stats) >= 3 and stats[2].isdigit():
        h_index = int(stats[2])

    interests = [a.get_text(strip=True) for a in soup.select("#gsc_prf_int a") if a.get_text(strip=True)][:5]

    ivh_el = soup.select_one("#gsc_prf_ivh")
    ivh_text = ivh_el.get_text(" ", strip=True) if ivh_el else ""
    domain_match = re.search(r"Verified email at\s+([A-Za-z0-9.-]+\.[A-Za-z]{2,})", ivh_text, re.I)
    verified_domain = domain_match.group(1).lower() if domain_match else ""

    homepage_el = soup.select_one("#gsc_prf_ivh a[href]")
    homepage = str(homepage_el["href"]).strip() if homepage_el else ""
    if homepage and not homepage.startswith(("http://", "https://")):
        homepage = ""

    papers: list[dict[str, str]] = []
    for row in soup.select("#gsc_a_b .gsc_a_tr")[:10]:
        title_el = row.select_one(".gsc_a_at")
        year_el = row.select_one(".gsc_a_y span")
        if title_el:
            papers.append(
                {
                    "title": title_el.get_text(strip=True),
                    "year": year_el.get_text(strip=True) if year_el else "",
                }
            )
    papers.sort(key=lambda item: int(item["year"]) if item["year"].isdigit() else 0, reverse=True)

    return {
        "id": uid,
        "name": name,
        "affiliation": affiliation,
        "h_index": h_index,
        "interests": interests,
        "verified_domain": verified_domain,
        "homepage": homepage,
        "scholar_url": url,
        "recent_paper": papers[0]["title"] if papers else "",
        "recent_year": papers[0]["year"] if papers else "",
    }


def _domain_from_url(url: str) -> str:
    if not url:
        return ""
    host = urlparse(url).netloc.lower()
    if host.startswith("www."):
        host = host[4:]
    return host if "." in host else ""


def _discover_via_scholar_labels(
    tags: list[str],
    per_tag: int,
    sleep_min: float,
    sleep_max: float,
    session: requests.Session,
    exclude_id: str,
) -> list[dict[str, Any]]:
    candidates: dict[str, dict[str, Any]] = {}
    for idx, tag in enumerate(tags):
        if idx > 0 or sleep_min > 0:
            time.sleep(random.uniform(sleep_min, sleep_max))
        slug = re.sub(r"[^a-z0-9]+", "_", tag.lower()).strip("_")
        if not slug:
            continue
        url = f"https://scholar.google.com/citations?view_op=search_authors&hl=en&mauthors=label:{quote_plus(slug)}"
        resp = session.get(url, headers=HEADERS, timeout=12)
        _check_scholar_gate(resp)
        soup = BeautifulSoup(resp.text, "lxml")
        for card in soup.select(".gsc_1usr")[:per_tag]:
            link_el = card.select_one(".gs_ai_name a[href]")
            if not link_el:
                continue
            href = urljoin("https://scholar.google.com", str(link_el["href"]))
            cid = parse_qs(urlparse(href).query).get("user", [""])[0]
            if not cid or cid == exclude_id:
                continue
            eml_text = card.select_one(".gs_ai_eml").get_text(" ", strip=True) if card.select_one(".gs_ai_eml") else ""
            dom_match = re.search(r"Verified email at\s+([A-Za-z0-9.-]+\.[A-Za-z]{2,})", eml_text, re.I)
            verified_domain = dom_match.group(1).lower() if dom_match else ""
            aff = card.select_one(".gs_ai_aff").get_text(" ", strip=True) if card.select_one(".gs_ai_aff") else ""
            card_tags = [a.get_text(strip=True) for a in card.select(".gs_ai_one_int") if a.get_text(strip=True)]
            if cid not in candidates:
                candidates[cid] = {
                    "id": cid,
                    "name": link_el.get_text(strip=True),
                    "institution": aff or "Affiliation not listed",
                    "country": "Unknown",
                    "topics": card_tags,
                    "verified_domain": verified_domain,
                    "h_index": 0,
                    "homepage": "",
                    "url": href,
                    "paper": "",
                    "source": "scholar",
                }
            else:
                candidates[cid]["topics"] = list(dict.fromkeys(candidates[cid]["topics"] + card_tags))
    return list(candidates.values())


def _looks_like_person_name(name: str) -> bool:
    if not name or len(name) > 60:
        return False
    lowered = name.lower()
    if any(word in lowered for word in ("committee", "consortium", "council", "department", "university", "institute", "algorithms", "group", "team")):
        return False
    parts = [p for p in name.split() if p]
    return 2 <= len(parts) <= 5


def _openalex_get(
    url: str,
    session: requests.Session,
    timeout: int = 10,
) -> requests.Response:
    """Calls OpenAlex with OPENALEX_API_KEY first, falling back to the free public endpoint."""
    api_key = os.environ.get("OPENALEX_API_KEY", "").strip()
    if api_key:
        sep = "&" if "?" in url else "?"
        keyed_url = f"{url}{sep}{urlencode({'api_key': api_key})}"
        try:
            res = session.get(keyed_url, timeout=timeout)
            if res.ok:
                return res
        except Exception:
            pass
    return session.get(url, timeout=timeout)


def _batch_fetch_institution_domains(inst_ids: set[str], session: requests.Session) -> dict[str, str]:
    domains: dict[str, str] = {}
    short_ids = [i.rstrip("/").split("/")[-1] for i in inst_ids if i]
    for start in range(0, len(short_ids), 45):
        batch = short_ids[start : start + 45]
        try:
            res = _openalex_get(
                f"https://api.openalex.org/institutions?filter=openalex_id:{'|'.join(batch)}&per_page=50",
                session,
                timeout=10,
            )
            if res.ok:
                for inst in res.json().get("results") or []:
                    iid = str(inst.get("id") or "")
                    dom = _domain_from_url(str(inst.get("homepage_url") or ""))
                    if iid and dom:
                        domains[iid] = dom
        except Exception:
            continue
    return domains


def _discover_via_openalex(
    tags: list[str],
    per_tag: int,
    session: requests.Session,
    exclude_name: str,
    target_country: str = "",
) -> list[dict[str, Any]]:
    """Real-data fallback using OpenAlex /works -> batch /authors + /institutions."""
    author_seeds: dict[str, dict[str, Any]] = {}
    inst_ids: set[str] = set()
    country_codes = [c for c in (_normalize_country_code(t) for t in _parse_country_list(target_country)) if c]
    code_set = set(country_codes)
    base_filter = "from_publication_date:2022-01-01"
    if country_codes:
        base_filter = f"{base_filter},authorships.institutions.country_code:{'|'.join(country_codes)}"

    for tag in tags:
        params: dict[str, str] = {
            "search": tag,
            "filter": base_filter,
            "sort": "cited_by_count:desc",
            "per_page": str(min(per_tag, 25)),
        }
        res = _openalex_get(f"https://api.openalex.org/works?{urlencode(params)}", session, timeout=10)
        if not res.ok:
            continue
        for work in res.json().get("results", []):
            title = str(work.get("title") or "").strip()
            oa_pdf = str(((work.get("open_access") or {}).get("oa_url")) or "").strip()
            work_topics = [
                str(t.get("display_name")).strip()
                for t in (work.get("topics") or [])[:4]
                if t.get("display_name")
            ]
            for authorship in (work.get("authorships") or [])[:4]:
                author = authorship.get("author") or {}
                aid = str(author.get("id") or "")
                name = str(author.get("display_name") or "").strip()
                if not aid or not _looks_like_person_name(name) or name.lower() == exclude_name.lower():
                    continue
                insts = authorship.get("institutions") or []
                if code_set:
                    inst = next((i for i in insts if str(i.get("country_code") or "").upper() in code_set), None)
                    if not inst:
                        continue
                else:
                    inst = insts[0] if insts else {}
                inst_id = str(inst.get("id") or "")
                if inst_id:
                    inst_ids.add(inst_id)
                if aid not in author_seeds:
                    author_seeds[aid] = {
                        "id": aid,
                        "name": name,
                        "institution": str(inst.get("display_name") or "Institution not listed"),
                        "inst_id": inst_id,
                        "country": str(inst.get("country_code") or "Unknown"),
                        "topics": work_topics[:6],
                        "verified_domain": "",
                        "h_index": 0,
                        "homepage": "",
                        "url": aid,
                        "paper": title,
                        "pdf_url": oa_pdf if oa_pdf.lower().endswith(".pdf") or "arxiv.org/pdf" in oa_pdf.lower() else "",
                        "source": "openalex",
                    }
                else:
                    author_seeds[aid]["topics"] = list(dict.fromkeys(author_seeds[aid]["topics"] + work_topics))[:6]
                    if not author_seeds[aid].get("pdf_url") and (oa_pdf.lower().endswith(".pdf") or "arxiv.org/pdf" in oa_pdf.lower()):
                        author_seeds[aid]["pdf_url"] = oa_pdf

    # Batch-fetch h-index & richer topics from OpenAlex /authors
    short_author_ids = [aid.rstrip("/").split("/")[-1] for aid in list(author_seeds.keys())[:90]]
    for start in range(0, len(short_author_ids), 45):
        batch = short_author_ids[start : start + 45]
        try:
            res = _openalex_get(
                f"https://api.openalex.org/authors?filter=openalex_id:{'|'.join(batch)}&per_page=50",
                session,
                timeout=10,
            )
            if res.ok:
                for author in res.json().get("results") or []:
                    aid = str(author.get("id") or "")
                    if aid not in author_seeds:
                        continue
                    author_seeds[aid]["h_index"] = int((author.get("summary_stats") or {}).get("h_index") or 0)
                    a_topics = [
                        str(t.get("display_name")).strip()
                        for t in (author.get("topics") or [])[:5]
                        if t.get("display_name")
                    ]
                    if a_topics:
                        author_seeds[aid]["topics"] = list(dict.fromkeys(a_topics + author_seeds[aid]["topics"]))[:6]
        except Exception:
            continue

    domain_map = _batch_fetch_institution_domains(inst_ids, session)
    for cand in author_seeds.values():
        inst_id = cand.pop("inst_id", "")
        if inst_id and inst_id in domain_map:
            cand["verified_domain"] = domain_map[inst_id]
    return list(author_seeds.values())


def _enrich_candidate_recent_paper(candidate: dict[str, Any], session: requests.Session) -> None:
    if candidate.get("paper"):
        return
    if candidate.get("source") == "scholar" and candidate.get("url"):
        try:
            profile = parse_scholar_profile(candidate["url"], session)
            candidate["h_index"] = profile["h_index"]
            candidate["homepage"] = profile["homepage"] or candidate.get("homepage", "")
            candidate["paper"] = profile["recent_paper"] or candidate.get("paper", "")
            if profile["verified_domain"]:
                candidate["verified_domain"] = profile["verified_domain"]
            return
        except Exception:
            pass
    if candidate.get("source") == "openalex" and candidate.get("id"):
        short_id = candidate["id"].rstrip("/").split("/")[-1]
        try:
            res = _openalex_get(
                f"https://api.openalex.org/works?filter=author.id:{short_id}&sort=publication_date:desc&per_page=1",
                session,
                timeout=6,
            )
            if res.ok:
                works = res.json().get("results") or []
                if works:
                    candidate["paper"] = str(works[0].get("title") or "").strip()
        except Exception:
            pass


def _normalize_tag(tag: str) -> str:
    return re.sub(r"[^a-z0-9\s-]", " ", tag.lower()).strip()


def _synonym_group_index(tag: str) -> int | None:
    norm = _normalize_tag(tag)
    for idx, group in enumerate(SYNONYM_GROUPS):
        if norm in group or any(term in norm for term in group if len(term) > 3):
            return idx
    return None


def _tag_similarity(user_tag: str, cand_tag: str) -> tuple[bool, float]:
    u_norm = _normalize_tag(user_tag)
    c_norm = _normalize_tag(cand_tag)
    if not u_norm or not c_norm:
        return False, 0.0
    if u_norm == c_norm or u_norm in c_norm or c_norm in u_norm:
        return True, 1.0
    u_grp = _synonym_group_index(u_norm)
    c_grp = _synonym_group_index(c_norm)
    if u_grp is not None and u_grp == c_grp:
        return True, 0.85
    u_tokens = {w for w in u_norm.split() if len(w) >= 3}
    c_tokens = {w for w in c_norm.split() if len(w) >= 3}
    if u_tokens and c_tokens:
        overlap = len(u_tokens & c_tokens) / max(len(u_tokens), len(c_tokens))
        if overlap >= 0.45:
            return True, overlap
    return False, 0.0


def filter_and_rank_candidates(
    user_profile: dict[str, Any],
    candidates: list[dict[str, Any]],
    sort_mode: str = "highest",
    limit: int = 12,
    target_country: str = "",
) -> list[dict[str, Any]]:
    """Step 3: Hard-filter verified domain (and optional target country), score overlap, sort by h-index."""
    user_tags: list[str] = user_profile.get("interests") or []
    user_h = int(user_profile.get("h_index") or 0)
    shortlisted: list[dict[str, Any]] = []

    for cand in candidates:
        if not cand.get("verified_domain"):
            continue
        if target_country and not _candidate_matches_country(cand, target_country):
            continue
        matched_tags: list[str] = []
        total_weight = 0.0
        for u_tag in user_tags:
            best_for_u = 0.0
            best_cand_tag = ""
            for c_tag in cand.get("topics") or []:
                is_match, weight = _tag_similarity(u_tag, c_tag)
                if is_match and weight > best_for_u:
                    best_for_u = weight
                    best_cand_tag = c_tag
            if best_for_u > 0 and best_cand_tag:
                total_weight += best_for_u
                if best_cand_tag not in matched_tags:
                    matched_tags.append(best_cand_tag)

        if not matched_tags:
            continue

        denom = max(len(user_tags), 1)
        country_pts = 30 if (target_country and _candidate_matches_country(cand, target_country)) else 0
        field_ratio = min(1.0, (total_weight / denom) * 0.75 + min(1.0, len(matched_tags) / 2.0) * 0.25)
        field_pts = round(field_ratio * 45)
        h_val = int(cand.get("h_index") or 0)
        scholar_pts = 2 + (3 if h_val >= 25 else 2 if h_val >= 10 else 1 if h_val >= 3 else 0)
        match_score = min(100, country_pts + field_pts + scholar_pts)
        priority = "High" if len(matched_tags) >= 2 else "Medium"

        enriched = dict(cand)
        enriched["matched_tags"] = matched_tags
        enriched["match_score"] = match_score
        enriched["priority"] = priority
        shortlisted.append(enriched)

    if sort_mode == "peer":
        shortlisted.sort(
            key=lambda c: (
                -len(c["matched_tags"]),
                -c["match_score"],
                abs(int(c.get("h_index") or 0) - user_h),
                -int(c.get("h_index") or 0),
            )
        )
    else:
        shortlisted.sort(
            key=lambda c: (
                -len(c["matched_tags"]),
                -c["match_score"],
                -int(c.get("h_index") or 0),
            )
        )
    return shortlisted[:limit]


def _scrape_homepage_email(url: str, preferred_domain: str, session: requests.Session) -> str | None:
    if not url or not url.startswith(("http://", "https://")):
        return None
    try:
        res = session.get(url, headers=HEADERS, timeout=6)
        if not res.ok or "text/html" not in res.headers.get("content-type", "").lower():
            return None
        soup = BeautifulSoup(res.text, "lxml")
        mailto_emails = [
            a["href"].replace("mailto:", "").split("?")[0]
            for a in soup.select("a[href^='mailto:']")
        ]
        text_emails = EMAIL_RE.findall(soup.get_text(" ", strip=True))
        found = _clean_emails(mailto_emails + text_emails, preferred_domain)
        return found[0] if found else None
    except Exception:
        return None


def _find_pdf_url(paper_title: str, session: requests.Session) -> str | None:
    if not paper_title:
        return None
    try:
        q = quote_plus(f'ti:"{paper_title}"')
        res = session.get(f"http://export.arxiv.org/api/query?search_query={q}&max_results=2", timeout=7)
        if res.ok:
            root = ET.fromstring(res.text)
            ns = {"atom": "http://www.w3.org/2005/Atom"}
            for entry in root.findall("atom:entry", ns):
                for link in entry.findall("atom:link", ns):
                    if link.attrib.get("title") == "pdf" or link.attrib.get("type") == "application/pdf":
                        href = link.attrib.get("href")
                        if href:
                            return href.replace("http://", "https://")
    except Exception:
        pass
    try:
        res = session.get(
            f"https://api.semanticscholar.org/graph/v1/paper/search?{urlencode({'query': paper_title, 'limit': 1, 'fields': 'title,openAccessPdf'})}",
            timeout=6,
        )
        if res.ok:
            papers = res.json().get("data") or []
            if papers and isinstance(papers[0].get("openAccessPdf"), dict):
                pdf_url = papers[0]["openAccessPdf"].get("url")
                if pdf_url:
                    return str(pdf_url)
    except Exception:
        pass
    return None


def _scan_pdf_first_page_email(
    paper_title: str,
    preferred_domain: str,
    session: requests.Session,
    direct_pdf_url: str = "",
    researcher_name: str = "",
) -> str | None:
    pdf_url = direct_pdf_url or _find_pdf_url(paper_title, session)
    if not pdf_url:
        return None
    if "arxiv.org/abs/" in pdf_url:
        pdf_url = pdf_url.replace("/abs/", "/pdf/")
    try:
        res = session.get(pdf_url, headers=HEADERS, timeout=10)
        if not res.ok or len(res.content) > 10_000_000:
            return None
        if "pdf" not in res.headers.get("content-type", "").lower() and not res.content[:5].startswith(b"%PDF"):
            return None
        reader = PdfReader(io.BytesIO(res.content))
        if not reader.pages:
            return None
        first_page_text = reader.pages[0].extract_text() or ""
        found = _clean_emails(EMAIL_RE.findall(first_page_text), preferred_domain, researcher_name)
        return found[0] if found else None
    except Exception:
        return None


def _dork_search_email(name: str, verified_domain: str, session: requests.Session) -> str | None:
    name_parts = [p.lower() for p in re.findall(r"[A-Za-z]+", name) if len(p) >= 2]
    last_name = name_parts[-1] if name_parts else ""
    queries = [
        f'"{name}" "@{verified_domain}" email',
        f'"{name}" {verified_domain} email',
    ]
    for query in queries:
        try:
            with DDGS() as ddgs:
                results = list(ddgs.text(query, max_results=5))
            blob = " ".join(f"{r.get('title', '')} {r.get('body', '')}" for r in results)
            found = _clean_emails(EMAIL_RE.findall(blob), verified_domain)
            # Prefer emails matching the researcher's name or verified institutional domain
            name_matched = [e for e in found if any(part in e.split("@")[0] for part in name_parts)]
            domain_and_name = [e for e in name_matched if e.endswith(verified_domain.lower())]
            if domain_and_name:
                return domain_and_name[0]
            if name_matched:
                return name_matched[0]
            for r in results[:2]:
                href = str(r.get("href") or "")
                if verified_domain.lower() in href.lower():
                    page_email = _scrape_homepage_email(href, verified_domain, session)
                    if page_email:
                        return page_email
        except Exception:
            continue
    return None


def extract_email_dual_layer(candidate: dict[str, Any], session: requests.Session) -> tuple[str | None, str | None]:
    """Step 4: Default (Homepage regex -> Recent paper PDF first-page scan), Fallback (Search dorking)."""
    domain = str(candidate.get("verified_domain") or "")
    email = _scrape_homepage_email(str(candidate.get("homepage") or ""), domain, session)
    if email:
        return email, "homepage"

    email = _scan_pdf_first_page_email(
        str(candidate.get("paper") or ""),
        domain,
        session,
        str(candidate.get("pdf_url") or ""),
        str(candidate.get("name") or ""),
    )
    if email:
        return email, "paper_pdf"

    if domain:
        email = _dork_search_email(str(candidate.get("name") or ""), domain, session)
        if email:
            return email, "search_dork"

    return None, None


def _process_shortlisted_candidate(candidate: dict[str, Any]) -> dict[str, Any]:
    session = requests.Session()
    _enrich_candidate_recent_paper(candidate, session)
    email, email_source = extract_email_dual_layer(candidate, session)
    candidate["email"] = email
    candidate["email_source"] = email_source
    candidate["accepting"] = "Unknown"
    if not candidate.get("paper"):
        candidate["paper"] = f"Research focus: {', '.join((candidate.get('topics') or [])[:3])}"
    return candidate


def run_pipeline(
    scholar_url: str,
    mode: str = "match",
    sort_mode: str = "highest",
    limit: int = 12,
    per_tag: int = 25,
    sleep_min: float = 5.0,
    sleep_max: float = 10.0,
    country: str = "",
) -> dict[str, Any]:
    session = requests.Session()
    warnings: list[str] = []

    user_profile = parse_scholar_profile(scholar_url, session)
    if mode == "profile":
        return {
            "userProfile": user_profile,
            "candidates": [],
            "discoveryMode": "profile_only",
            "warnings": warnings,
        }

    tags = user_profile.get("interests") or []
    if not tags:
        raise ValueError("This Google Scholar profile has no listed Research Interest tags to match against.")

    discovery_mode = "google_scholar_label"
    try:
        raw_candidates = _discover_via_scholar_labels(
            tags=tags,
            per_tag=per_tag,
            sleep_min=sleep_min,
            sleep_max=sleep_max,
            session=session,
            exclude_id=user_profile["id"],
        )
        if not raw_candidates:
            raise ScholarBlockedError("Google Scholar returned zero author cards for those labels.")
    except ScholarBlockedError as exc:
        discovery_mode = "openalex_fallback"
        warnings.append(f"{exc} Used live OpenAlex author discovery as fallback.")
        raw_candidates = _discover_via_openalex(
            tags=tags,
            per_tag=per_tag,
            session=session,
            exclude_name=user_profile["name"],
            target_country=country,
        )

    ranked = filter_and_rank_candidates(
        user_profile,
        raw_candidates,
        sort_mode=sort_mode,
        limit=limit,
        target_country=country,
    )

    if discovery_mode == "google_scholar_label":
        for idx, cand in enumerate(ranked):
            if idx > 0 and sleep_min > 0:
                time.sleep(random.uniform(sleep_min, sleep_max))
            _process_shortlisted_candidate(cand)
    else:
        with ThreadPoolExecutor(max_workers=4) as pool:
            ranked = list(pool.map(_process_shortlisted_candidate, ranked))

    return {
        "userProfile": user_profile,
        "candidates": ranked,
        "discoveryMode": discovery_mode,
        "warnings": warnings,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="ScholarMatch 4-step Google Scholar pipeline")
    parser.add_argument("scholar_url", help="User's Google Scholar profile URL or user ID")
    parser.add_argument("--mode", choices=["profile", "match"], default="match")
    parser.add_argument("--sort", choices=["highest", "peer"], default="highest")
    parser.add_argument("--limit", type=int, default=12)
    parser.add_argument("--per-tag", type=int, default=25)
    parser.add_argument("--sleep-min", type=float, default=5.0)
    parser.add_argument("--sleep-max", type=float, default=10.0)
    parser.add_argument("--country", default="", help="Optional target country name or ISO-2 code")
    parser.add_argument("--json", action="store_true", dest="as_json")
    args = parser.parse_args()

    try:
        result = run_pipeline(
            scholar_url=args.scholar_url,
            mode=args.mode,
            sort_mode=args.sort,
            limit=max(1, min(args.limit, 15)),
            per_tag=max(5, min(args.per_tag, 30)),
            sleep_min=max(0.0, args.sleep_min),
            sleep_max=max(args.sleep_min, args.sleep_max),
            country=args.country,
        )
    except Exception as exc:
        if args.as_json:
            print(json.dumps({"error": str(exc)}))
        else:
            print(f"Error: {exc}", file=sys.stderr)
        return 1

    if args.as_json:
        print(json.dumps(result, ensure_ascii=False))
    else:
        print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
