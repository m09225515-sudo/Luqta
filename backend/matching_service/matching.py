
from reports_client import get_reports


def calculate_similarity(lost_report: dict, found_report: dict) -> dict:
    score = 0
    reasons = []

    # Compare category
    if lost_report["category"].strip().lower() == found_report["category"].strip().lower():
        score += 40
        reasons.append("Same category")

    # Compare color
    lost_color = (lost_report.get("color") or "").strip().lower()
    found_color = (found_report.get("color") or "").strip().lower()

    if lost_color and found_color and lost_color == found_color:
        score += 25
        reasons.append("Same color")

    # Compare location
    lost_location = lost_report["location"].strip().lower()
    found_location = found_report["location"].strip().lower()

    if lost_location == found_location:
        score += 25
        reasons.append("Same location")

    # Compare title keywords
    lost_words = set(lost_report["title"].lower().split())
    found_words = set(found_report["title"].lower().split())

    common_words = lost_words.intersection(found_words)

    if common_words:
        score += 10
        reasons.append("Similar title keywords")

    return {
        "score": score,
        "reasons": reasons
    }


def find_matches():
    reports = get_reports()

    lost_reports = [
        report for report in reports
        if report["report_type"] == "lost"
        and report["status"] == "active"
    ]

    found_reports = [
        report for report in reports
        if report["report_type"] == "found"
        and report["status"] == "active"
    ]

    matches = []

    for lost in lost_reports:
        for found in found_reports:
            similarity = calculate_similarity(lost, found)

            if similarity["score"] >= 40:
                matches.append({
                    "lost_report": lost,
                    "found_report": found,
                    "similarity_score": similarity["score"],
                    "reasons": similarity["reasons"]
                })

    return matches