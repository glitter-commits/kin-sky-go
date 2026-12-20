#!/usr/bin/env python3
"""Parse the Lloyd GEDCOM into src/imported-family.js. Does not modify the GEDCOM."""
import json
import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

GED = Path("/home/box/agent-data/agents/8fe48fee-d7b0-4922-a01d-5d8caf3de99d/attachments/38b9dcb5bad462fb7a2003a85634387977f19490478feef54ec64dd54980d9f6.ged")
OUT = Path("/workspace/kin-and-sky/src/imported-family.js")

MONTHS = {
    "jan": 1, "january": 1, "janvier": 1,
    "feb": 2, "february": 2, "fevrier": 2, "février": 2, "fev": 2,
    "mar": 3, "march": 3, "mars": 3,
    "apr": 4, "april": 4, "avril": 4,
    "may": 5, "mai": 5,
    "jun": 6, "june": 6, "juin": 6,
    "jul": 7, "july": 7, "juillet": 7,
    "aug": 8, "august": 8, "aout": 8, "août": 8,
    "sep": 9, "sept": 9, "september": 9, "septembre": 9,
    "oct": 10, "october": 10, "octobre": 10,
    "nov": 11, "november": 11, "novembre": 11,
    "dec": 12, "december": 12, "decembre": 12, "décembre": 12,
}


def parse_records(text):
    records = []
    rec = None
    stack = []
    for line in text.splitlines():
        if not line.strip():
            continue
        m = re.match(r"^(\d+)\s+(?:(@[^@]+@)\s+)?([A-Za-z0-9_]+)(?:\s(.*))?$", line)
        if not m:
            continue
        level = int(m.group(1))
        xref = m.group(2)
        tag = m.group(3)
        val = m.group(4) or ""
        if tag in ("CONC", "CONT"):
            if stack:
                prev = stack[-1][1]
                prev["value"] = (prev.get("value") or "") + ("\n" if tag == "CONT" else "") + val
            continue
        node = {"tag": tag, "value": val, "xref": xref, "children": []}
        if level == 0:
            rec = node
            records.append(rec)
            stack = [(0, rec)]
        else:
            while stack and stack[-1][0] >= level:
                stack.pop()
            if stack:
                stack[-1][1]["children"].append(node)
            stack.append((level, node))
    return records


def xid(xref):
    if not xref:
        return None
    return xref.strip("@")


def valid_ymd(y, mo, d):
    try:
        dt = datetime(y, mo, d)
    except ValueError:
        return False
    return dt.year == y and dt.month == mo and dt.day == d


def month_num(token):
    t = token.strip().rstrip(".").lower()
    return MONTHS.get(t)


def apply_qual(base, qual):
    if not qual:
        return base
    if qual in ("BEF", "BEFORE", "TO"):
        return "before"
    if qual in ("AFT", "AFTER", "FROM"):
        return "after"
    return "approx"


def parse_date(raw):
    """Return (canonical, precision, skipped_bool).
    precision: day|month|year|approx|before|after|unknown
    Charts are only for precision == day.
    """
    if raw is None:
        return "", "unknown", False
    original = " ".join(raw.replace("\n", " ").split())
    if not original or original in ("?", "UNKNOWN", "Unknown"):
        return "", "unknown", False
    s = original
    qual = None
    m = re.match(r"^(ABT|ABOUT|BEF|BEFORE|AFT|AFTER|EST|CAL|FROM|TO|CIRCA|CA|C)\.?\s+", s, re.I)
    if m:
        qual = m.group(1).upper().rstrip(".")
        s = s[m.end():].strip()
    elif re.match(r"^(circa|abt|about|ca|c)\.?\s*\d{4}$", s, re.I):
        m2 = re.match(r"^(circa|abt|about|ca|c)\.?\s*(\d{4})$", s, re.I)
        return m2.group(2), "approx", False

    if re.match(r"^BET\b", original, re.I):
        years = re.findall(r"\d{4}", original)
        if years:
            canon = years[0] + ("/" + years[1] if len(years) > 1 else "")
            return canon, "approx", False
        return "", "unknown", True

    m = re.fullmatch(r"-/-/(\d{4})", s) or re.fullmatch(r"0{1,2}/0{1,2}/(\d{4})", s)
    if m:
        return m.group(1), apply_qual("year", qual), False

    m = re.fullmatch(r"(\d{1,2})[./](\d{1,2})[./](\d{4})", s)
    if m:
        a, b, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        # Ancestry export for this tree is day/month/year.
        d, mo = a, b
        if not (1 <= mo <= 12) and 1 <= d <= 12:
            d, mo = b, a
        if 1 <= mo <= 12 and valid_ymd(y, mo, d):
            return f"{y:04d}-{mo:02d}-{d:02d}", apply_qual("day", qual), False
        if 1 <= mo <= 12:
            return f"{y:04d}-{mo:02d}", apply_qual("month", qual), False
        return f"{y:04d}", apply_qual("year", qual), False

    m = re.fullmatch(r"(\d{1,2})(?:st|nd|rd|th)?\s*[,\-]?\s*([A-Za-zÀ-ÿ]{3,12})\.?\s*[,\-]?\s*(\d{4})", s, re.I)
    if m:
        d = int(m.group(1))
        mo = month_num(m.group(2))
        y = int(m.group(3))
        if mo and valid_ymd(y, mo, d):
            return f"{y:04d}-{mo:02d}-{d:02d}", apply_qual("day", qual), False
        if mo:
            return f"{y:04d}-{mo:02d}", apply_qual("month", qual), False

    m = re.fullmatch(r"([A-Za-zÀ-ÿ]{3,12})\.?\s+Q(?:tr|uarter)?\s+(\d{4})", s, re.I)
    if m:
        mo = month_num(m.group(1))
        y = int(m.group(2))
        if mo:
            return f"{y:04d}-{mo:02d}", "approx", False
        return f"{y:04d}", "approx", False

    m = re.fullmatch(r"(\d{1,2})(?:st|nd|rd|th)?\s+Qtr\s+(\d{4})", s, re.I)
    if m:
        return m.group(2), "approx", False

    m = re.fullmatch(r"([A-Za-zÀ-ÿ]{3,12})\.?\s+(\d{1,2}),?\s+(\d{4})", s)
    if m:
        mo = month_num(m.group(1))
        d = int(m.group(2))
        y = int(m.group(3))
        if mo and valid_ymd(y, mo, d):
            return f"{y:04d}-{mo:02d}-{d:02d}", apply_qual("day", qual), False
        if mo:
            return f"{y:04d}-{mo:02d}", apply_qual("month", qual), False

    m = re.fullmatch(r"([A-Za-zÀ-ÿ]{3,12})\.?,?\s+(\d{4})", s)
    if m:
        mo = month_num(m.group(1))
        y = int(m.group(2))
        if mo:
            return f"{y:04d}-{mo:02d}", apply_qual("month", qual), False

    m = re.fullmatch(r"(\d{4})", s)
    if m:
        return m.group(1), apply_qual("year", qual), False

    years = re.findall(r"\d{4}", s)
    if years and qual:
        return years[0], apply_qual("year", qual), False
    return "", "unknown", True


def display_name(raw):
    raw = " ".join((raw or "").replace("\n", " ").split())
    m = re.match(r"^(.*)/(.*)/(.*)$", raw)
    if m:
        parts = [p.strip() for p in (m.group(1), m.group(2), m.group(3))]
        name = " ".join(p for p in parts if p)
    else:
        name = raw.strip(" /")
    name = re.sub(r"\s+", " ", name).strip()
    return name or "Unnamed"


def scrub_contact(s):
    if not s:
        return ""
    return re.sub(r"[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}", "", s, flags=re.I).strip()


def first_event_date_place_time(indi, event_tag):
    for ch in indi["children"]:
        if ch["tag"] != event_tag:
            continue
        date = place = time = None
        for sub in ch["children"]:
            if sub["tag"] == "DATE" and date is None:
                date = sub["value"]
            elif sub["tag"] == "PLAC" and place is None:
                place = sub["value"]
            elif sub["tag"] == "TIME" and time is None:
                time = sub["value"]
        if date or place or time:
            return date, place, time
    return None, None, None


def normalize_time(raw):
    if not raw:
        return ""
    m = re.match(r"(\d{1,2}):(\d{2})", raw.strip())
    if not m:
        return ""
    hh = int(m.group(1))
    mm = int(m.group(2))
    if hh > 23 or mm > 59:
        return ""
    return f"{hh:02d}:{mm:02d}"


def main():
    text = GED.read_text(encoding="utf-8", errors="replace")
    records = parse_records(text)
    indis = {}
    fams = {}
    for rec in records:
        if rec["tag"] == "INDI" and rec.get("xref"):
            indis[rec["xref"]] = rec
        elif rec["tag"] == "FAM" and rec.get("xref"):
            fams[rec["xref"]] = rec

    fam_parsed = {}
    for xref, rec in fams.items():
        husb = wife = None
        chil = []
        for ch in rec["children"]:
            if ch["tag"] == "HUSB" and husb is None:
                husb = ch["value"].strip()
            elif ch["tag"] == "WIFE" and wife is None:
                wife = ch["value"].strip()
            elif ch["tag"] == "CHIL" and ch["value"].strip():
                chil.append(ch["value"].strip())
        fam_parsed[xref] = {"husb": husb, "wife": wife, "chil": chil}

    skipped = []
    partial = 0
    chartable = 0
    undated = 0
    death_count = 0
    people_raw = {}

    for xref, rec in indis.items():
        names = [c["value"] for c in rec["children"] if c["tag"] == "NAME"]
        sex = ""
        famc = []
        fams_ids = []
        for c in rec["children"]:
            if c["tag"] == "SEX" and not sex:
                sex = (c["value"] or "").strip().upper()[:1]
                if sex not in ("M", "F"):
                    sex = ""
            elif c["tag"] == "FAMC" and c["value"].strip():
                famc.append(c["value"].strip())
            elif c["tag"] == "FAMS" and c["value"].strip():
                fams_ids.append(c["value"].strip())
        braw, plac, tim = first_event_date_place_time(rec, "BIRT")
        draw, _, _ = first_event_date_place_time(rec, "DEAT")
        bdate, bprec, bskip = parse_date(braw)
        if bskip:
            skipped.append(braw.strip() if braw else "")
            bdate, bprec = "", "unknown"
        ddate, dprec, dskip = parse_date(draw)
        if dskip:
            skipped.append("DEAT " + (draw.strip() if draw else ""))
            ddate, dprec = "", "unknown"
        if bprec == "day":
            chartable += 1
        elif bprec == "unknown":
            undated += 1
        else:
            partial += 1
        if ddate:
            death_count += 1
        primary = display_name(names[0]) if names else "Unnamed"
        akas = []
        for n in names[1:]:
            alt = display_name(n)
            if alt and alt != primary and alt not in akas:
                akas.append(alt)
        people_raw[xref] = {
            "id": xid(xref),
            "name": scrub_contact(primary) or "Unnamed",
            "sex": sex,
            "birthDate": bdate,
            "birthPrecision": bprec,
            "birthTime": normalize_time(tim),
            "birthPlace": scrub_contact(" ".join((plac or "").replace("\n", " ").split())),
            "deathDate": ddate,
            "deathPrecision": dprec if ddate else "unknown",
            "notes": "",
            "parentIds": [],
            "partnerId": None,
            "akas": akas,
            "famc": famc,
            "fams": fams_ids,
        }

    def parents_of_fam(fx):
        fam = fam_parsed.get(fx)
        if not fam:
            return []
        out = []
        for x in (fam["husb"], fam["wife"]):
            if x and x in people_raw and x not in out:
                out.append(x)
        return out

    other_parent_notes = {}
    for xref, p in people_raw.items():
        sets = []
        for fc in p["famc"]:
            pars = parents_of_fam(fc)
            if pars:
                nchild = len(fam_parsed.get(fc, {}).get("chil") or [])
                sets.append((pars, nchild))
        if not sets:
            continue
        all_ids = []
        for pars, _ in sets:
            for i in pars:
                if i not in all_ids:
                    all_ids.append(i)
        if len(all_ids) <= 2:
            p["parentIds"] = [xid(i) for i in all_ids]
        else:
            sets.sort(key=lambda t: (len(t[0]), t[1]), reverse=True)
            chosen = sets[0][0]
            p["parentIds"] = [xid(i) for i in chosen]
            extra = []
            for pars, _ in sets[1:]:
                if pars == chosen:
                    continue
                label = " & ".join(people_raw[i]["name"] for i in pars)
                if label and label not in extra:
                    extra.append(label)
            if extra:
                other_parent_notes[xref] = extra

    # Primary partner: spouse in the family with the most children; later family breaks ties.
    for xref, p in people_raw.items():
        best = None
        best_score = -1
        best_idx = -1
        for idx, fid in enumerate(p["fams"]):
            fam = fam_parsed.get(fid)
            if not fam:
                continue
            sps = [x for x in (fam["husb"], fam["wife"]) if x and x != xref and x in people_raw]
            if len(sps) != 1:
                continue
            score = len(fam["chil"])
            if score > best_score or (score == best_score and idx >= best_idx):
                best = sps[0]
                best_score = score
                best_idx = idx
        p["_best_partner"] = best

    for xref, p in people_raw.items():
        best = p["_best_partner"]
        if not best:
            continue
        # Keep the link even if the other person prefers a different spouse.
        # The tree only draws a pair when the preference is mutual.
        p["partnerId"] = xid(best)

    for xref, p in people_raw.items():
        notes = []
        if p["akas"]:
            notes.append("Also known as: " + "; ".join(p["akas"]))
        if xref in other_parent_notes:
            notes.append("Also recorded with parents: " + "; ".join(other_parent_notes[xref]))
        # Other spouses not chosen as partnerId
        others = []
        seen = set()
        for fid in p["fams"]:
            fam = fam_parsed.get(fid)
            if not fam:
                continue
            for x in (fam["husb"], fam["wife"]):
                if x and x != xref and x in people_raw and x != p["_best_partner"] and x not in seen:
                    seen.add(x)
                    others.append(people_raw[x]["name"])
        if others:
            notes.append("Also partnered with: " + "; ".join(others))
        p["notes"] = scrub_contact(" ".join(notes))

    people = []
    for xref, p in people_raw.items():
        # drop self-parent
        pid = p["id"]
        parents = [i for i in p["parentIds"] if i and i != pid]
        # stable unique
        seen = []
        for i in parents:
            if i not in seen:
                seen.append(i)
        partner = p["partnerId"] if p["partnerId"] != pid else None
        people.append({
            "id": pid,
            "name": p["name"],
            "sex": p["sex"],
            "birthDate": p["birthDate"],
            "birthPrecision": p["birthPrecision"],
            "birthTime": p["birthTime"],
            "birthPlace": p["birthPlace"],
            "deathDate": p["deathDate"],
            "deathPrecision": p["deathPrecision"],
            "notes": p["notes"],
            "parentIds": seen[:2],
            "partnerId": partner,
        })

    # stable order: GEDCOM order already
    meta = {
        "people": len(people),
        "families": len(fam_parsed),
        "chartable": chartable,
        "partialDates": partial,
        "undated": undated,
        "withDeath": death_count,
        "dateSkips": len(skipped),
        "skipSamples": skipped[:12],
    }
    payload = json.dumps(people, ensure_ascii=False, indent=2)
    meta_json = json.dumps(meta, ensure_ascii=False, indent=2)
    OUT.write_text(
        "/**\n"
        " * Built-in family parsed from the user's GEDCOM (Ancestry Lloyd tree).\n"
        " * Generated by scripts/build_imported_family.py — do not hand-edit.\n"
        " * Contact fields are not included.\n"
        " */\n"
        f"export const importedPeople = {payload};\n\n"
        f"export const importedMeta = {meta_json};\n",
        encoding="utf-8",
    )
    print(json.dumps(meta, indent=2))
    # sanity: no @ emails
    blob = OUT.read_text(encoding="utf-8")
    emails = re.findall(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}", blob)
    print("emails_in_output", emails[:5], "count", len(emails))


if __name__ == "__main__":
    main()
