"""Manuscript-grade indicators.

The dashboard elsewhere answers "how is the project going". This answers
"what would go in the paper": the participant flow diagram, prevalence
estimates with confidence intervals, a stratified comparison, item
completeness, retention and laboratory turnaround.

Two deliberate choices:

* **Wilson score intervals, not Wald.** The normal approximation misbehaves
  badly for proportions near 0 or 1 and for small denominators — exactly the
  subgroups a community-health paper reports. Wilson stays inside [0, 1] and
  holds its nominal coverage down to small n, so a reviewer will not send the
  table back.

* **Nothing is hard-coded to one questionnaire.** Binary indicators are
  discovered from the instrument definition — any `select_one` with exactly
  two options is a proportion worth estimating. A client who builds a
  different form in the builder gets their own indicators with no code change.

Every figure carries its numerator and denominator, because a percentage with
no denominator cannot be checked and cannot be written up.
"""
from __future__ import annotations

import math
from datetime import date, datetime, timedelta, timezone
from statistics import median
from typing import Any

from sqlalchemy.orm import Session

from app.models import (
    Instrument, Participant, Question, Specimen, Study, Submission, TestResult, Visit,
)

Z = 1.959963985  # two-sided 95%

# Below this, a cell is reported as suppressed rather than estimated — the same
# floor the aggregate service uses, for the same reason.
MIN_CELL = 5


# ── interval estimation ────────────────────────────────────────────────────
def wilson(k: int, n: int, z: float = Z) -> tuple[float | None, float | None]:
    """Wilson score interval for a binomial proportion, as percentages."""
    if n <= 0:
        return None, None
    p = k / n
    d = 1 + z * z / n
    centre = (p + z * z / (2 * n)) / d
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return round(max(0.0, centre - half) * 100, 1), round(min(1.0, centre + half) * 100, 1)


def proportion(label: str, k: int, n: int, *, note: str | None = None) -> dict[str, Any]:
    lo, hi = wilson(k, n)
    return {
        "label": label,
        "numerator": k,
        "denominator": n,
        "estimate": round(k / n * 100, 1) if n else None,
        "ci_low": lo,
        "ci_high": hi,
        "suppressed": 0 < n < MIN_CELL,
        "note": note,
    }


# ── helpers ────────────────────────────────────────────────────────────────
def _answered(value: Any) -> bool:
    if value is None:
        return False
    if isinstance(value, str) and not value.strip():
        return False
    if isinstance(value, (list, dict)) and not value:
        return False
    return True


def _binary_questions(questions: list[Question]) -> list[Question]:
    """select_one questions with exactly two options — i.e. proportions."""
    out = []
    for q in questions:
        if q.type.value != "select_one":
            continue
        opts = q.options or []
        if len(opts) == 2:
            out.append(q)
    return out


def _label(obj: Any, locale: str = "en") -> str:
    """Instrument labels are per-locale dicts; fall back to any value present."""
    if isinstance(obj, dict):
        return obj.get(locale) or next((v for v in obj.values() if v), "")
    return str(obj or "")


def _affirmative(q: Question) -> dict[str, Any]:
    """The option a prevalence is reported *of* — the highest-coded one.

    Questionnaires here code the affirmative response high ("1" yes / "0" no,
    or 2/1/0 for graded agreement), so the maximum option is the one a paper
    would report as the prevalence.
    """
    opts = q.options or []
    return max(opts, key=lambda o: str(o.get("value", "")))


# ── the indicator set ──────────────────────────────────────────────────────
def participant_flow(db: Session, org_id: str, study_id: str | None) -> list[dict[str, Any]]:
    """STROBE-style flow: how many got from enrolment to analysable data."""
    pq = db.query(Participant).filter(Participant.organization_id == org_id)
    if study_id:
        pq = pq.filter(Participant.study_id == study_id)
    participants = pq.all()
    pids = {p.id for p in participants}
    enrolled = len(participants)

    visits = db.query(Visit).filter(Visit.participant_id.in_(pids)).all() if pids else []
    subs = (
        db.query(Submission)
        .filter(Submission.organization_id == org_id, Submission.participant_id.in_(pids))
        .all()
        if pids else []
    )

    baseline_done = len({v.participant_id for v in visits
                         if v.visit_code == "baseline" and v.status.value == "completed"})
    with_data = len({s.participant_id for s in subs if s.status.value in ("received", "submitted")})

    # "Due" means the follow-up window has actually elapsed — counting people
    # who simply have not reached month 6 yet as lost would understate retention.
    fu = [v for v in visits if v.visit_code != "baseline"]
    due = len({v.participant_id for v in fu if v.scheduled_for and v.scheduled_for <= date.today()})
    fu_done = len({v.participant_id for v in fu if v.status.value == "completed"})

    rows = [
        {"stage": "Enrolled", "n": enrolled, "pct": 100.0 if enrolled else None,
         "note": "Consented and assigned a participant code"},
        {"stage": "Baseline visit completed", "n": baseline_done,
         "pct": round(baseline_done / enrolled * 100, 1) if enrolled else None,
         "note": "Visit recorded as completed"},
        {"stage": "Baseline questionnaire received", "n": with_data,
         "pct": round(with_data / enrolled * 100, 1) if enrolled else None,
         "note": "Submission reached the server — not merely sent from a device"},
    ]
    if due:
        rows += [
            {"stage": "Due for follow-up", "n": due,
             "pct": round(due / enrolled * 100, 1) if enrolled else None,
             "note": "Follow-up window has elapsed"},
            {"stage": "Follow-up completed", "n": fu_done,
             "pct": round(fu_done / due * 100, 1),
             "note": "Of those due — this is the retention denominator"},
            {"stage": "Lost to follow-up", "n": due - fu_done,
             "pct": round((due - fu_done) / due * 100, 1),
             "note": "Due but not completed"},
        ]
    return rows


def prevalence(db: Session, org_id: str, study_id: str | None) -> dict[str, Any]:
    """Every binary question in a published instrument, as a proportion with CI."""
    iq = db.query(Instrument).filter(
        Instrument.organization_id == org_id,
        Instrument.status == "published",
    )
    if study_id:
        iq = iq.filter(Instrument.study_id == study_id)
    instruments = iq.all()
    if not instruments:
        return {"instrument": None, "indicators": []}

    inst = instruments[0]
    questions = (
        db.query(Question)
        .filter(Question.instrument_id == inst.id)
        .order_by(Question.order_index)
        .all()
    )
    subs = (
        db.query(Submission)
        .filter(
            Submission.organization_id == org_id,
            Submission.instrument_id == inst.id,
            Submission.status.in_(["received", "submitted", "flagged"]),
        )
        .all()
    )

    indicators = []
    for q in _binary_questions(questions):
        aff = _affirmative(q)
        target = str(aff.get("value"))
        n = sum(1 for s in subs if _answered((s.data or {}).get(q.code)))
        k = sum(1 for s in subs if str((s.data or {}).get(q.code)) == target)
        indicators.append({
            **proportion(_label(q.label), k, n),
            "question_code": q.code,
            "of": _label(aff.get("label")),
        })

    return {
        "instrument": {"id": inst.id, "code": inst.code, "title": inst.title,
                       "version": inst.version},
        "indicators": indicators,
    }


def stratified(db: Session, org_id: str, study_id: str | None,
               question_code: str | None, by: str = "residence") -> dict[str, Any] | None:
    """One binary indicator split by a participant characteristic.

    Reports each stratum with its own interval, plus the two comparisons a
    paper actually states: the absolute difference in percentage points and
    the prevalence ratio.
    """
    iq = db.query(Instrument).filter(
        Instrument.organization_id == org_id, Instrument.status == "published")
    if study_id:
        iq = iq.filter(Instrument.study_id == study_id)
    inst = iq.first()
    if not inst:
        return None

    questions = db.query(Question).filter(Question.instrument_id == inst.id).order_by(
        Question.order_index).all()
    binaries = _binary_questions(questions)
    if not binaries:
        return None
    q = next((x for x in binaries if x.code == question_code), binaries[-1])
    target = str(_affirmative(q).get("value"))

    rows = (
        db.query(Submission, Participant)
        .join(Participant, Submission.participant_id == Participant.id)
        .filter(Submission.organization_id == org_id, Submission.instrument_id == inst.id)
        .all()
    )

    buckets: dict[str, list[bool]] = {}
    for sub, p in rows:
        val = (p.demographics or {}).get(by)
        if val is None:
            continue
        ans = (sub.data or {}).get(q.code)
        if not _answered(ans):
            continue
        buckets.setdefault(str(val), []).append(str(ans) == target)

    strata = []
    for name in sorted(buckets):
        hits = buckets[name]
        n, k = len(hits), sum(hits)
        strata.append({**proportion(name, k, n), "stratum": name})

    comparison = None
    usable = [s for s in strata if s["denominator"] >= MIN_CELL and s["estimate"] is not None]
    if len(usable) == 2:
        a, b = usable
        diff = round(a["estimate"] - b["estimate"], 1)
        ratio = round(a["estimate"] / b["estimate"], 2) if b["estimate"] else None
        comparison = {
            "reference": b["stratum"],
            "comparator": a["stratum"],
            "difference_pp": diff,
            "ratio": ratio,
            "note": (
                f"{a['stratum']} minus {b['stratum']}, in percentage points. "
                "Crude — no adjustment for confounding."
            ),
        }

    return {
        "question_code": q.code,
        "label": _label(q.label),
        "of": _label(_affirmative(q).get("label")),
        "by": by,
        "strata": strata,
        "comparison": comparison,
        "options": [{"code": x.code, "label": _label(x.label)} for x in binaries],
    }


def completeness(db: Session, org_id: str, study_id: str | None) -> dict[str, Any]:
    """Item completeness, per question and overall.

    A question is only counted where it should have been asked: skip logic
    means an unanswered conditional question is correct behaviour, not
    missing data, and counting it as missing would libel the field team.
    """
    iq = db.query(Instrument).filter(
        Instrument.organization_id == org_id, Instrument.status == "published")
    if study_id:
        iq = iq.filter(Instrument.study_id == study_id)
    inst = iq.first()
    if not inst:
        return {"overall": None, "items": [], "submissions": 0}

    questions = db.query(Question).filter(Question.instrument_id == inst.id).order_by(
        Question.order_index).all()
    subs = db.query(Submission).filter(
        Submission.organization_id == org_id, Submission.instrument_id == inst.id).all()

    items, tot_ans, tot_exp = [], 0, 0
    for q in questions:
        if q.type.value in ("note", "calculate"):
            continue
        # Unconditional questions are expected of everyone; conditional ones
        # only of submissions that actually carry an answer path to them.
        expected = len(subs) if not q.condition else sum(
            1 for s in subs if _answered((s.data or {}).get(q.code))
            or _condition_met(q.condition, s.data or {}))
        answered = sum(1 for s in subs if _answered((s.data or {}).get(q.code)))
        if expected == 0:
            continue
        items.append({
            "code": q.code,
            "label": _label(q.label),
            "answered": answered,
            "expected": expected,
            "percent": round(answered / expected * 100, 1),
            "conditional": bool(q.condition),
            "required": bool(q.required),
        })
        tot_ans += answered
        tot_exp += expected

    return {
        "instrument": inst.title,
        "submissions": len(subs),
        "overall": round(tot_ans / tot_exp * 100, 1) if tot_exp else None,
        "items": sorted(items, key=lambda i: i["percent"]),
    }


def _condition_met(condition: str, data: dict[str, Any]) -> bool:
    """Evaluate the same `code == 'value'` form the client's skip logic uses.

    Deliberately not eval(): a questionnaire definition is user input, and the
    one place it could become code execution is here.
    """
    try:
        left, right = condition.split("==", 1)
    except ValueError:
        return True
    key = left.strip()
    want = right.strip().strip("'\"")
    return str(data.get(key)) == want


def laboratory(db: Session, org_id: str, study_id: str | None) -> dict[str, Any]:
    """Positivity, turnaround and specimen integrity — the lab methods paragraph."""
    sq = db.query(Specimen).filter(Specimen.organization_id == org_id)
    if study_id:
        sq = sq.filter(Specimen.study_id == study_id)
    specimens = sq.all()
    by_id = {s.id: s for s in specimens}

    results = (
        db.query(TestResult).filter(TestResult.specimen_id.in_(by_id)).all()
        if by_id else []
    )

    analytes: dict[str, list[TestResult]] = {}
    for r in results:
        analytes.setdefault(r.analyte, []).append(r)

    positivity = []
    for analyte, rs in sorted(analytes.items()):
        resulted = [r for r in rs if r.value_text or r.value_numeric is not None]
        pos = [r for r in resulted if (r.value_text or "").lower().startswith("detected")]
        positivity.append({
            **proportion(f"{analyte} positivity", len(pos), len(resulted)),
            "analyte": analyte,
        })

    # Turnaround: collection to release, for results actually released.
    tats = []
    for r in results:
        sp = by_id.get(r.specimen_id)
        if not sp or not r.released_at or not sp.collected_at:
            continue
        rel, col = r.released_at, sp.collected_at
        if rel.tzinfo is None:
            rel = rel.replace(tzinfo=timezone.utc)
        if col.tzinfo is None:
            col = col.replace(tzinfo=timezone.utc)
        tats.append((rel - col).total_seconds() / 86400)

    held = sum(1 for s in specimens if s.status.value == "held" or s.integrity_flag)

    return {
        "specimens": len(specimens),
        "resulted": len(results),
        "positivity": positivity,
        "turnaround_days": {
            "n": len(tats),
            "median": round(median(tats), 1) if tats else None,
            "min": round(min(tats), 1) if tats else None,
            "max": round(max(tats), 1) if tats else None,
        },
        "integrity": proportion("Specimens held or flagged", held, len(specimens)),
    }


def recruitment(db: Session, org_id: str, study_id: str | None) -> dict[str, Any]:
    """Rate per month and what that implies for the target."""
    pq = db.query(Participant).filter(
        Participant.organization_id == org_id, Participant.enrolled_on.isnot(None))
    if study_id:
        pq = pq.filter(Participant.study_id == study_id)
    ps = pq.all()
    if not ps:
        return {"enrolled": 0, "per_month": None, "target": None,
                "months_to_target": None, "first": None, "last": None}

    first = min(p.enrolled_on for p in ps)
    last = max(p.enrolled_on for p in ps)
    months = max(1.0, (last - first).days / 30.44)
    rate = len(ps) / months

    stq = db.query(Study).filter(Study.organization_id == org_id)
    if study_id:
        stq = stq.filter(Study.id == study_id)
    target = sum(s.target_enrollment or 0 for s in stq.all()
                 if study_id or s.status.value == "active")

    remaining = max(0, target - len(ps))
    return {
        "enrolled": len(ps),
        "per_month": round(rate, 1),
        "target": target or None,
        "remaining": remaining if target else None,
        "months_to_target": round(remaining / rate, 1) if target and rate else None,
        "first": first.isoformat(),
        "last": last.isoformat(),
    }


def manuscript_pack(db: Session, org_id: str, study_id: str | None = None,
                    stratify_by: str = "residence",
                    question_code: str | None = None) -> dict[str, Any]:
    """Everything above, in one call — what the dashboard's indicator tab renders."""
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "study_id": study_id,
        "method_note": (
            "Proportions are point estimates with 95% Wilson score intervals. "
            "Wilson is used rather than the normal approximation because it "
            "holds its coverage at small denominators and near 0% or 100%. "
            f"Cells below n={MIN_CELL} are flagged rather than reported."
        ),
        "flow": participant_flow(db, org_id, study_id),
        "prevalence": prevalence(db, org_id, study_id),
        "stratified": stratified(db, org_id, study_id, question_code, stratify_by),
        "completeness": completeness(db, org_id, study_id),
        "laboratory": laboratory(db, org_id, study_id),
        "recruitment": recruitment(db, org_id, study_id),
    }
