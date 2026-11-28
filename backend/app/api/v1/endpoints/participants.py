from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org, get_current_user
from app.models import Consent, Organization, Participant, ParticipantStatus, Study, User
from app.schemas import ConsentOut, ParticipantCreate, ParticipantOut

router = APIRouter()


def _next_code(db: Session, org_id: str, study: Study) -> str:
    """Generate the next participant code for a study, e.g. ABC-0042."""
    n = db.query(Participant).filter(Participant.study_id == study.id).count()
    return f"{study.code}-{n + 1:04d}"


@router.get("", response_model=list[ParticipantOut])
def list_participants(
    study_id: str | None = Query(None),
    status: str | None = Query(None),
    search: str | None = Query(None),
    limit: int = Query(200, le=1000),
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    q = db.query(Participant).filter(Participant.organization_id == org.id)
    if study_id:
        q = q.filter(Participant.study_id == study_id)
    if status:
        q = q.filter(Participant.status == ParticipantStatus(status))
    if search:
        q = q.filter(Participant.participant_code.ilike(f"%{search}%"))
    return q.order_by(Participant.created_at.desc()).limit(limit).all()


@router.post("", response_model=ParticipantOut, status_code=201)
def create_participant(
    payload: ParticipantCreate,
    org: Organization = Depends(get_current_org),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    study = db.get(Study, payload.study_id)
    if not study or study.organization_id != org.id:
        raise HTTPException(404, "Study not found")

    code = payload.participant_code or _next_code(db, org.id, study)
    if db.query(Participant).filter(
        Participant.organization_id == org.id, Participant.participant_code == code
    ).first():
        raise HTTPException(409, f"Participant code '{code}' is already in use")

    participant = Participant(
        organization_id=org.id,
        participant_code=code,
        study_id=payload.study_id,
        site_id=payload.site_id,
        status=ParticipantStatus(payload.status),
        arm=payload.arm,
        enrolled_on=payload.enrolled_on or date.today(),
        household_code=payload.household_code,
        demographics=payload.demographics,
    )
    db.add(participant)
    db.flush()

    for purpose, granted in (payload.consents or {}).items():
        db.add(Consent(
            participant_id=participant.id, purpose=purpose, granted=bool(granted),
            granted_on=date.today() if granted else None, recorded_by_id=user.id,
        ))

    db.commit()
    db.refresh(participant)
    return participant


@router.get("/{participant_id}", response_model=ParticipantOut)
def get_participant(participant_id: str, org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    p = db.get(Participant, participant_id)
    if not p or p.organization_id != org.id:
        raise HTTPException(404, "Participant not found")
    return p


@router.get("/{participant_id}/consents", response_model=list[ConsentOut])
def participant_consents(participant_id: str, org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    p = db.get(Participant, participant_id)
    if not p or p.organization_id != org.id:
        raise HTTPException(404, "Participant not found")
    return p.consents


@router.get("/{participant_id}/timeline")
def participant_timeline(participant_id: str, org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    """Everything that happened to one person, across every module."""
    from app.models import Specimen, Submission, TestResult, Visit

    p = db.get(Participant, participant_id)
    if not p or p.organization_id != org.id:
        raise HTTPException(404, "Participant not found")

    events: list[dict] = []
    if p.enrolled_on:
        events.append({"at": p.enrolled_on.isoformat(), "kind": "enrolment",
                       "title": "Enrolled", "detail": f"Code {p.participant_code}"})
    for v in p.visits:
        events.append({"at": (v.completed_at or v.scheduled_for or p.enrolled_on).isoformat()
                       if (v.completed_at or v.scheduled_for or p.enrolled_on) else None,
                       "kind": "visit", "title": v.visit_code, "detail": v.status.value})
    for s in db.query(Submission).filter(Submission.participant_id == participant_id).all():
        events.append({"at": s.collected_at.isoformat() if s.collected_at else None,
                       "kind": "submission", "title": "Questionnaire completed",
                       "detail": f"{len(s.data or {})} responses"})
    for sp in db.query(Specimen).filter(Specimen.participant_id == participant_id).all():
        events.append({"at": sp.collected_at.isoformat() if sp.collected_at else None,
                       "kind": "specimen", "title": f"Specimen {sp.specimen_code}",
                       "detail": f"{sp.specimen_type} · {sp.status.value}"})
    for r in db.query(TestResult).filter(TestResult.participant_id == participant_id).all():
        events.append({"at": r.released_at.isoformat() if r.released_at else None,
                       "kind": "result", "title": r.analyte,
                       "detail": r.value_text or (f"{r.value_numeric} {r.unit or ''}".strip())})

    events = [e for e in events if e["at"]]
    events.sort(key=lambda e: e["at"])
    return {"participant": {"id": p.id, "code": p.participant_code, "status": p.status.value},
            "events": events}
