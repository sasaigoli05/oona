from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org, get_current_user
from app.models import (
    Instrument, InstrumentStatus, Organization, Question, QuestionType,
    Submission, SubmissionStatus, User,
)
from app.schemas import (
    InstrumentCreate, InstrumentDetail, InstrumentOut, QuestionCreate, QuestionOut,
    SubmissionCreate, SubmissionOut,
)

router = APIRouter()


@router.get("", response_model=list[InstrumentOut])
def list_instruments(
    study_id: str | None = Query(None),
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    q = db.query(Instrument).filter(Instrument.organization_id == org.id)
    if study_id:
        q = q.filter(Instrument.study_id == study_id)
    return q.order_by(Instrument.created_at.desc()).all()


@router.post("", response_model=InstrumentDetail, status_code=201)
def create_instrument(
    payload: InstrumentCreate,
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    instrument = Instrument(
        organization_id=org.id,
        code=payload.code, title=payload.title, study_id=payload.study_id,
        description=payload.description, primary_locale=payload.primary_locale,
        locales=payload.locales, sections=payload.sections, version=1,
        status=InstrumentStatus.DRAFT,
    )
    db.add(instrument)
    db.flush()
    for i, q in enumerate(payload.questions):
        db.add(Question(
            instrument_id=instrument.id, code=q.code, type=QuestionType(q.type),
            order_index=q.order_index if q.order_index is not None else i,
            section=q.section, label=q.label, hint=q.hint, options=q.options,
            required=q.required, validation=q.validation, condition=q.condition,
            calculation=q.calculation, researcher_note=q.researcher_note,
        ))
    db.commit()
    db.refresh(instrument)
    return instrument


@router.get("/{instrument_id}", response_model=InstrumentDetail)
def get_instrument(instrument_id: str, org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    inst = db.get(Instrument, instrument_id)
    if not inst or inst.organization_id != org.id:
        raise HTTPException(404, "Instrument not found")
    return inst


@router.post("/{instrument_id}/questions", response_model=QuestionOut, status_code=201)
def add_question(
    instrument_id: str,
    payload: QuestionCreate,
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    inst = db.get(Instrument, instrument_id)
    if not inst or inst.organization_id != org.id:
        raise HTTPException(404, "Instrument not found")
    order = payload.order_index
    if order is None:
        order = db.query(Question).filter(Question.instrument_id == instrument_id).count()
    question = Question(
        instrument_id=instrument_id, code=payload.code, type=QuestionType(payload.type),
        order_index=order, section=payload.section, label=payload.label, hint=payload.hint,
        options=payload.options, required=payload.required, validation=payload.validation,
        condition=payload.condition, calculation=payload.calculation,
        researcher_note=payload.researcher_note,
    )
    db.add(question)
    db.commit()
    db.refresh(question)
    return question


@router.delete("/{instrument_id}/questions/{question_id}", status_code=204)
def delete_question(
    instrument_id: str, question_id: str,
    org: Organization = Depends(get_current_org), db: Session = Depends(get_db),
):
    q = db.get(Question, question_id)
    if not q or q.instrument_id != instrument_id:
        raise HTTPException(404, "Question not found")
    db.delete(q)
    db.commit()


@router.post("/{instrument_id}/publish", response_model=InstrumentOut)
def publish(instrument_id: str, org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    """Publishing is blocked while any question is missing a translation."""
    inst = db.get(Instrument, instrument_id)
    if not inst or inst.organization_id != org.id:
        raise HTTPException(404, "Instrument not found")

    missing = [
        q.code for q in inst.questions
        for loc in inst.locales
        if not (q.label or {}).get(loc)
    ]
    if missing:
        raise HTTPException(
            400,
            f"{len(set(missing))} question(s) missing a translation: {', '.join(sorted(set(missing))[:5])}",
        )
    inst.status = InstrumentStatus.PUBLISHED
    db.commit()
    db.refresh(inst)
    return inst


@router.get("/{instrument_id}/dictionary")
def data_dictionary(instrument_id: str, org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    """Generated, never maintained by hand."""
    inst = db.get(Instrument, instrument_id)
    if not inst or inst.organization_id != org.id:
        raise HTTPException(404, "Instrument not found")
    return {
        "instrument": inst.code, "version": inst.version,
        "variables": [
            {
                "name": q.code,
                "label": (q.label or {}).get(inst.primary_locale) or next(iter((q.label or {}).values()), ""),
                "type": q.type.value,
                "required": q.required,
                "values": [{"code": o.get("value"), "label": (o.get("label") or {}).get(inst.primary_locale)}
                           for o in (q.options or [])],
                "validation": q.validation,
                "derived_from": q.calculation,
                "shown_when": q.condition,
            }
            for q in inst.questions
        ],
    }


# ── submissions ────────────────────────────────────────────────────────────
submissions_router = APIRouter()


@submissions_router.get("", response_model=list[SubmissionOut])
def list_submissions(
    study_id: str | None = Query(None),
    instrument_id: str | None = Query(None),
    participant_id: str | None = Query(None),
    limit: int = Query(200, le=1000),
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    q = db.query(Submission).filter(Submission.organization_id == org.id)
    if study_id:
        q = q.filter(Submission.study_id == study_id)
    if instrument_id:
        q = q.filter(Submission.instrument_id == instrument_id)
    if participant_id:
        q = q.filter(Submission.participant_id == participant_id)
    return q.order_by(Submission.created_at.desc()).limit(limit).all()


@submissions_router.post("", response_model=SubmissionOut, status_code=201)
def create_submission(
    payload: SubmissionCreate,
    org: Organization = Depends(get_current_org),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Accepts a submission, including one queued offline and sent later.

    `client_reference` makes the call idempotent: a device that retries after a
    dropped connection gets the original record back rather than a duplicate.
    """
    inst = db.get(Instrument, payload.instrument_id)
    if not inst or inst.organization_id != org.id:
        raise HTTPException(404, "Instrument not found")

    if payload.client_reference:
        existing = (
            db.query(Submission)
            .filter(
                Submission.organization_id == org.id,
                Submission.device_id == payload.client_reference,
            )
            .first()
        )
        if existing:
            return existing

    now = datetime.now(timezone.utc)
    flags: list[dict] = []
    for q in inst.questions:
        if q.required and payload.data.get(q.code) in (None, "", []):
            flags.append({"code": q.code, "rule": "required", "message": "Required answer missing"})
        rules = q.validation or {}
        value = payload.data.get(q.code)
        if value is not None and isinstance(value, (int, float)):
            if "min" in rules and value < rules["min"]:
                flags.append({"code": q.code, "rule": "min", "message": f"Below minimum {rules['min']}"})
            if "max" in rules and value > rules["max"]:
                flags.append({"code": q.code, "rule": "max", "message": f"Above maximum {rules['max']}"})

    submission = Submission(
        organization_id=org.id,
        study_id=payload.study_id,
        participant_id=payload.participant_id,
        visit_id=payload.visit_id,
        instrument_id=payload.instrument_id,
        instrument_version=inst.version,
        collected_by_id=user.id,
        collected_at=payload.collected_at or now,
        received_at=now,
        device_id=payload.client_reference or payload.device_id,
        duration_seconds=payload.duration_seconds,
        locale=payload.locale or inst.primary_locale,
        status=SubmissionStatus.FLAGGED if flags else SubmissionStatus.RECEIVED,
        data=payload.data,
        flags=flags,
    )
    db.add(submission)
    db.commit()
    db.refresh(submission)
    return submission
