from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org
from app.models import (
    Code, Codebook, Organization, Photo, PhotoStatus, QualSession,
    SessionKind, SessionStatus, Transcript, TranscriptTurn,
)
from app.schemas import CodeOut, PhotoCreate, PhotoOut, QualSessionCreate, QualSessionOut, TurnOut

router = APIRouter()


@router.get("/sessions", response_model=list[QualSessionOut])
def list_sessions(
    kind: str | None = Query(None, description="idi, fgd, photovoice or kii"),
    study_id: str | None = Query(None),
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    q = db.query(QualSession).filter(QualSession.organization_id == org.id)
    if kind:
        q = q.filter(QualSession.kind == SessionKind(kind))
    if study_id:
        q = q.filter(QualSession.study_id == study_id)
    return q.order_by(QualSession.conducted_on.desc().nullslast()).all()


@router.post("/sessions", response_model=QualSessionOut, status_code=201)
def create_session(
    payload: QualSessionCreate,
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    kind = SessionKind(payload.kind)
    code = payload.code
    if not code:
        n = db.query(QualSession).filter(
            QualSession.organization_id == org.id, QualSession.kind == kind
        ).count()
        code = f"{kind.value.upper()}-{n + 1:03d}"

    session = QualSession(
        organization_id=org.id, code=code, kind=kind, title=payload.title,
        study_id=payload.study_id, site_id=payload.site_id,
        conducted_on=payload.conducted_on or date.today(),
        locale=payload.locale or org.default_locale,
        participant_count=payload.participant_count, summary=payload.summary,
        status=SessionStatus.PLANNED,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.get("/sessions/{session_id}", response_model=QualSessionOut)
def get_session(session_id: str, org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    s = db.get(QualSession, session_id)
    if not s or s.organization_id != org.id:
        raise HTTPException(404, "Session not found")
    return s


@router.get("/sessions/{session_id}/transcript", response_model=list[TurnOut])
def session_transcript(session_id: str, org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    s = db.get(QualSession, session_id)
    if not s or s.organization_id != org.id:
        raise HTTPException(404, "Session not found")
    if not s.transcripts:
        return []
    latest = sorted(s.transcripts, key=lambda t: t.version)[-1]
    return latest.turns


@router.get("/sessions/{session_id}/photos", response_model=list[PhotoOut])
def session_photos(session_id: str, org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    s = db.get(QualSession, session_id)
    if not s or s.organization_id != org.id:
        raise HTTPException(404, "Session not found")
    return sorted(s.photos, key=lambda p: p.sequence)


@router.post("/photos", response_model=PhotoOut, status_code=201)
def add_photo(
    payload: PhotoCreate,
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    s = db.get(QualSession, payload.session_id)
    if not s or s.organization_id != org.id:
        raise HTTPException(404, "Session not found")

    seq = db.query(Photo).filter(Photo.session_id == s.id).count() + 1
    # A photo with identifiable people cannot skip review, whatever the client sends.
    status = PhotoStatus.REVIEW if payload.contains_people else PhotoStatus.SUBMITTED
    photo = Photo(
        session_id=s.id, participant_id=payload.participant_id, sequence=seq,
        title=payload.title, caption_original=payload.caption_original,
        caption_translated=payload.caption_translated, narrative=payload.narrative,
        prompts=payload.prompts, contains_people=payload.contains_people,
        consent_for_display=payload.consent_for_display,
        consent_for_publication=payload.consent_for_publication,
        status=status,
    )
    db.add(photo)
    db.commit()
    db.refresh(photo)
    return photo


@router.post("/photos/{photo_id}/review", response_model=PhotoOut)
def review_photo(
    photo_id: str,
    decision: dict,
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    photo = db.get(Photo, photo_id)
    if not photo:
        raise HTTPException(404, "Photo not found")
    approve = bool(decision.get("approve"))
    if approve and photo.contains_people and not photo.consent_for_display:
        raise HTTPException(400, "Cannot approve: the photo shows people and display consent is absent")
    photo.status = PhotoStatus.APPROVED if approve else PhotoStatus.WITHHELD
    photo.review_notes = decision.get("notes")
    db.commit()
    db.refresh(photo)
    return photo


@router.get("/codes", response_model=list[CodeOut])
def list_codes(org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    return (
        db.query(Code)
        .join(Codebook, Code.codebook_id == Codebook.id)
        .filter(Codebook.organization_id == org.id)
        .order_by(Code.name)
        .all()
    )
