from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org, get_current_user
from app.models import Organization, Participant, Site, Study, StudyStatus, User
from app.schemas import SiteCreate, SiteOut, StudyCreate, StudyOut

router = APIRouter()


@router.get("", response_model=list[StudyOut])
def list_studies(org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    return db.query(Study).filter(Study.organization_id == org.id).order_by(Study.created_at.desc()).all()


@router.post("", response_model=StudyOut, status_code=201)
def create_study(
    payload: StudyCreate,
    org: Organization = Depends(get_current_org),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    exists = (
        db.query(Study)
        .filter(Study.organization_id == org.id, Study.code == payload.code)
        .first()
    )
    if exists:
        raise HTTPException(409, f"A study with code '{payload.code}' already exists")

    data = payload.model_dump()
    data["status"] = StudyStatus(data["status"])
    study = Study(organization_id=org.id, principal_investigator_id=user.id, **data)
    db.add(study)
    db.commit()
    db.refresh(study)
    return study


@router.get("/{study_id}", response_model=StudyOut)
def get_study(study_id: str, org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    study = db.get(Study, study_id)
    if not study or study.organization_id != org.id:
        raise HTTPException(404, "Study not found")
    return study


@router.patch("/{study_id}", response_model=StudyOut)
def update_study(
    study_id: str,
    payload: dict,
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    study = db.get(Study, study_id)
    if not study or study.organization_id != org.id:
        raise HTTPException(404, "Study not found")
    for key, value in payload.items():
        if key == "status":
            value = StudyStatus(value)
        if hasattr(study, key) and key not in {"id", "organization_id"}:
            setattr(study, key, value)
    db.commit()
    db.refresh(study)
    return study


@router.get("/{study_id}/summary")
def study_summary(study_id: str, org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    study = db.get(Study, study_id)
    if not study or study.organization_id != org.id:
        raise HTTPException(404, "Study not found")
    participants = db.query(Participant).filter(Participant.study_id == study_id).all()
    by_status: dict[str, int] = {}
    for p in participants:
        by_status[p.status.value] = by_status.get(p.status.value, 0) + 1
    return {
        "study_id": study_id,
        "enrolled": len(participants),
        "target": study.target_enrollment,
        "by_status": by_status,
    }


# ── sites ──────────────────────────────────────────────────────────────────
sites_router = APIRouter()


@sites_router.get("", response_model=list[SiteOut])
def list_sites(org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    return db.query(Site).filter(Site.organization_id == org.id).order_by(Site.name).all()


@sites_router.post("", response_model=SiteOut, status_code=201)
def create_site(
    payload: SiteCreate,
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    site = Site(organization_id=org.id, **payload.model_dump())
    db.add(site)
    db.commit()
    db.refresh(site)
    return site
