"""Dashboard aggregates.

One query set the whole platform's front page is built from, so the numbers a
director sees and the numbers in a funder report come from the same place.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models import (
    AssayRun, ComplianceDocument, Expense, Grant, Instrument, InventoryItem,
    Participant, Photo, QualSession, Specimen, Study, Submission, User,
)


def _count(db: Session, model, org_id: str, *filters) -> int:
    q = db.query(func.count(model.id)).filter(model.organization_id == org_id)
    for f in filters:
        q = q.filter(f)
    return q.scalar() or 0


def overview(db: Session, org_id: str) -> dict[str, Any]:
    today = date.today()
    now = datetime.now(timezone.utc)
    since = now - timedelta(days=30)

    studies = db.query(Study).filter(Study.organization_id == org_id).all()
    active_studies = [s for s in studies if s.status.value == "active"]

    enrolled = _count(db, Participant, org_id)
    target = sum(s.target_enrollment or 0 for s in active_studies)

    grants = db.query(Grant).filter(Grant.organization_id == org_id).all()
    awarded = sum(g.amount for g in grants if g.status.value in ("active", "closing"))
    spent = (
        db.query(func.coalesce(func.sum(Expense.amount), 0.0))
        .filter(Expense.organization_id == org_id, Expense.is_committed.is_(False))
        .scalar()
        or 0.0
    )

    low_stock = (
        db.query(func.count(InventoryItem.id))
        .filter(
            InventoryItem.organization_id == org_id,
            InventoryItem.quantity <= InventoryItem.minimum_quantity,
        )
        .scalar()
        or 0
    )

    expiring = (
        db.query(func.count(ComplianceDocument.id))
        .filter(
            ComplianceDocument.organization_id == org_id,
            ComplianceDocument.expires_on.isnot(None),
            ComplianceDocument.expires_on <= today + timedelta(days=90),
        )
        .scalar()
        or 0
    )

    return {
        "generated_at": now.isoformat(),
        "studies": {
            "total": len(studies),
            "active": len(active_studies),
        },
        "participants": {
            "enrolled": enrolled,
            "target": target,
            "percent": round(enrolled / target * 100, 1) if target else None,
            "new_30d": _count(db, Participant, org_id, Participant.created_at >= since),
        },
        "data_collection": {
            "submissions": _count(db, Submission, org_id),
            "submissions_30d": _count(db, Submission, org_id, Submission.created_at >= since),
            "instruments": _count(db, Instrument, org_id),
        },
        "qualitative": {
            "sessions": _count(db, QualSession, org_id),
            "idi": _count(db, QualSession, org_id, QualSession.kind == "idi"),
            "fgd": _count(db, QualSession, org_id, QualSession.kind == "fgd"),
            "photovoice": _count(db, QualSession, org_id, QualSession.kind == "photovoice"),
            "photos": db.query(func.count(Photo.id)).join(QualSession)
                        .filter(QualSession.organization_id == org_id).scalar() or 0,
        },
        "lab": {
            "specimens": _count(db, Specimen, org_id),
            "in_analysis": _count(db, Specimen, org_id, Specimen.status == "in_analysis"),
            "runs": _count(db, AssayRun, org_id),
            "low_stock": low_stock,
        },
        "operations": {
            "grants": len(grants),
            "awarded": awarded,
            "spent": spent,
            "percent_spent": round(spent / awarded * 100, 1) if awarded else None,
            "staff": _count(db, User, org_id),
            "compliance_expiring_90d": expiring,
        },
    }


def enrollment_series(db: Session, org_id: str, study_id: str | None = None) -> list[dict[str, Any]]:
    """Cumulative enrolment by month — the chart the dashboard leads with."""
    q = db.query(Participant).filter(
        Participant.organization_id == org_id, Participant.enrolled_on.isnot(None)
    )
    if study_id:
        q = q.filter(Participant.study_id == study_id)

    buckets: dict[str, int] = {}
    for p in q.all():
        key = p.enrolled_on.strftime("%Y-%m")
        buckets[key] = buckets.get(key, 0) + 1

    running = 0
    out = []
    for month in sorted(buckets):
        running += buckets[month]
        out.append({"month": month, "new": buckets[month], "cumulative": running})
    return out
