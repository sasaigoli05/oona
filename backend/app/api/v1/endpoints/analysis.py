"""Dashboards, figures and safe-to-share summaries."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org
from app.models import Organization
from app.services import aggregate, dashboard, indicators

router = APIRouter()


@router.get("/overview")
def overview(org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    return dashboard.overview(db, org.id)


@router.get("/enrollment")
def enrollment(
    study_id: str | None = Query(None),
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    return dashboard.enrollment_series(db, org.id, study_id)


@router.get("/indicators")
def manuscript_indicators(
    study_id: str | None = Query(None),
    stratify_by: str = Query("residence", description="A key inside participant.demographics"),
    question_code: str | None = Query(None, description="Which binary question to stratify"),
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Participant flow, prevalence with 95% CI, stratified comparison,
    completeness, laboratory turnaround and recruitment rate — the figures a
    manuscript or a funder report is built from."""
    return indicators.manuscript_pack(db, org.id, study_id, stratify_by, question_code)


@router.get("/breakdown")
def breakdown(
    field: str = Query(..., description="A key inside participant.demographics"),
    study_id: str | None = Query(None),
    min_cell: int = Query(5, ge=1, le=50),
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Participant counts by one characteristic, with small cells suppressed."""
    return aggregate.breakdown(db, org.id, field, study_id, min_cell)


@router.get("/responses")
def responses(
    instrument_id: str = Query(...),
    question_code: str = Query(...),
    min_cell: int = Query(5, ge=1, le=50),
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    return aggregate.response_distribution(db, org.id, instrument_id, question_code, min_cell)


@router.get("/export/anonymised")
def anonymised(
    study_id: str = Query(...),
    drop: str = Query("", description="Comma-separated question codes to omit"),
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Row-level export with identifiers, long free text and codes removed."""
    fields = [f.strip() for f in drop.split(",") if f.strip()]
    rows = aggregate.anonymised_export(db, org.id, study_id, fields)
    return {
        "study_id": study_id,
        "rows": len(rows),
        "notes": [
            "Participant codes replaced with a per-export sequence number",
            "Free text longer than 60 characters removed",
            "Re-identification requires the key, which is not included",
        ],
        "data": rows,
    }
