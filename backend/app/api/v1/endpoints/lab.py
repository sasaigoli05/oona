from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org, get_current_user
from app.models import (
    Aliquot, AssayRun, CustodyEvent, CustodyEventType, InventoryItem, Organization,
    ResultStatus, RunStatus, Specimen, SpecimenStatus, StockMovement, TestResult, User,
)
from app.schemas import (
    AssayRunCreate, AssayRunOut, InventoryItemCreate, InventoryItemOut,
    SpecimenCreate, SpecimenOut, StockAdjust, TestResultCreate, TestResultOut,
)

router = APIRouter()


# ── specimens ──────────────────────────────────────────────────────────────
@router.get("/specimens", response_model=list[SpecimenOut])
def list_specimens(
    study_id: str | None = Query(None),
    participant_id: str | None = Query(None),
    status: str | None = Query(None),
    limit: int = Query(200, le=1000),
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    q = db.query(Specimen).filter(Specimen.organization_id == org.id)
    if study_id:
        q = q.filter(Specimen.study_id == study_id)
    if participant_id:
        q = q.filter(Specimen.participant_id == participant_id)
    if status:
        q = q.filter(Specimen.status == SpecimenStatus(status))
    return q.order_by(Specimen.collected_at.desc().nullslast()).limit(limit).all()


@router.post("/specimens", response_model=SpecimenOut, status_code=201)
def create_specimen(
    payload: SpecimenCreate,
    org: Organization = Depends(get_current_org),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    code = payload.specimen_code
    if not code:
        n = db.query(Specimen).filter(Specimen.organization_id == org.id).count()
        code = f"SPC-{datetime.now().year % 100}-{n + 1:05d}"

    now = payload.collected_at or datetime.now(timezone.utc)
    specimen = Specimen(
        organization_id=org.id, specimen_code=code,
        participant_id=payload.participant_id, study_id=payload.study_id,
        site_id=payload.site_id, specimen_type=payload.specimen_type,
        container=payload.container, volume_ml=payload.volume_ml,
        collected_at=now, collected_by_id=user.id,
        storage_location=payload.storage_location,
        status=SpecimenStatus.COLLECTED,
    )
    db.add(specimen)
    db.flush()
    db.add(CustodyEvent(
        specimen_id=specimen.id, event_type=CustodyEventType.COLLECTED,
        occurred_at=now, actor_id=user.id, location=payload.storage_location,
    ))
    db.commit()
    db.refresh(specimen)
    return specimen


@router.get("/specimens/{specimen_id}/custody")
def specimen_custody(specimen_id: str, org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    s = db.get(Specimen, specimen_id)
    if not s or s.organization_id != org.id:
        raise HTTPException(404, "Specimen not found")
    return [
        {
            "id": e.id, "event_type": e.event_type.value,
            "occurred_at": e.occurred_at.isoformat() if e.occurred_at else None,
            "location": e.location, "temperature_c": e.temperature_c,
            "shipment_code": e.shipment_code, "notes": e.notes,
        }
        for e in s.custody_events
    ]


@router.post("/specimens/{specimen_id}/custody", status_code=201)
def add_custody_event(
    specimen_id: str, payload: dict,
    org: Organization = Depends(get_current_org),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Append-only: a correction is a new event with a reason, never an edit."""
    s = db.get(Specimen, specimen_id)
    if not s or s.organization_id != org.id:
        raise HTTPException(404, "Specimen not found")
    event = CustodyEvent(
        specimen_id=s.id,
        event_type=CustodyEventType(payload["event_type"]),
        occurred_at=datetime.now(timezone.utc),
        actor_id=user.id,
        location=payload.get("location"),
        temperature_c=payload.get("temperature_c"),
        shipment_code=payload.get("shipment_code"),
        notes=payload.get("notes"),
    )
    db.add(event)
    mapping = {
        "received": SpecimenStatus.RECEIVED, "accessioned": SpecimenStatus.RECEIVED,
        "processed": SpecimenStatus.PROCESSED, "stored": SpecimenStatus.STORED,
        "added_to_run": SpecimenStatus.IN_ANALYSIS, "held": SpecimenStatus.HELD,
        "discarded": SpecimenStatus.DISCARDED, "shipped": SpecimenStatus.IN_TRANSIT,
    }
    if event.event_type.value in mapping:
        s.status = mapping[event.event_type.value]
    if payload.get("location"):
        s.storage_location = payload["location"]
    db.commit()
    return {"ok": True, "status": s.status.value}


# ── runs and results ───────────────────────────────────────────────────────
@router.get("/runs", response_model=list[AssayRunOut])
def list_runs(org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    return (
        db.query(AssayRun).filter(AssayRun.organization_id == org.id)
        .order_by(AssayRun.started_at.desc().nullslast()).all()
    )


@router.post("/runs", response_model=AssayRunOut, status_code=201)
def create_run(
    payload: AssayRunCreate,
    org: Organization = Depends(get_current_org),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    code = payload.run_code
    if not code:
        n = db.query(AssayRun).filter(AssayRun.organization_id == org.id).count()
        code = f"RUN-{datetime.now():%y%m}-{n + 1:03d}"
    run = AssayRun(
        organization_id=org.id, run_code=code, assay_name=payload.assay_name,
        study_id=payload.study_id, reagent_lot=payload.reagent_lot,
        sop_reference=payload.sop_reference, operator_id=user.id,
        started_at=datetime.now(timezone.utc), status=RunStatus.IN_PROGRESS,
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    return run


@router.get("/runs/{run_id}/results", response_model=list[TestResultOut])
def run_results(run_id: str, org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    run = db.get(AssayRun, run_id)
    if not run or run.organization_id != org.id:
        raise HTTPException(404, "Run not found")
    return run.results


@router.post("/results", response_model=TestResultOut, status_code=201)
def enter_result(
    payload: TestResultCreate,
    org: Organization = Depends(get_current_org),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    run = db.get(AssayRun, payload.run_id)
    if not run or run.organization_id != org.id:
        raise HTTPException(404, "Run not found")

    participant_id = payload.participant_id
    if not participant_id and payload.specimen_id:
        sp = db.get(Specimen, payload.specimen_id)
        participant_id = sp.participant_id if sp else None

    result = TestResult(
        run_id=run.id, specimen_id=payload.specimen_id, participant_id=participant_id,
        analyte=payload.analyte, value_numeric=payload.value_numeric,
        value_text=payload.value_text, unit=payload.unit,
        interpretation=payload.interpretation, is_critical=payload.is_critical,
        well_position=payload.well_position, entered_by_id=user.id,
        status=ResultStatus.ENTERED,
    )
    db.add(result)
    run.specimen_count = db.query(TestResult).filter(TestResult.run_id == run.id).count() + 1
    db.commit()
    db.refresh(result)
    return result


@router.post("/results/{result_id}/release", response_model=TestResultOut)
def release_result(
    result_id: str,
    org: Organization = Depends(get_current_org),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Release writes the result onto the participant record.

    A second person must do this: the entering user cannot also release.
    """
    result = db.get(TestResult, result_id)
    if not result:
        raise HTTPException(404, "Result not found")
    if result.entered_by_id == user.id:
        raise HTTPException(400, "A second person must verify and release a result")
    result.status = ResultStatus.RELEASED
    result.verified_by_id = user.id
    result.released_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(result)
    return result


# ── inventory ──────────────────────────────────────────────────────────────
@router.get("/inventory", response_model=list[InventoryItemOut])
def list_inventory(org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    return (
        db.query(InventoryItem).filter(InventoryItem.organization_id == org.id)
        .order_by(InventoryItem.name).all()
    )


@router.post("/inventory", response_model=InventoryItemOut, status_code=201)
def create_item(
    payload: InventoryItemCreate,
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    item = InventoryItem(organization_id=org.id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.post("/inventory/{item_id}/adjust", response_model=InventoryItemOut)
def adjust_stock(
    item_id: str, payload: StockAdjust,
    org: Organization = Depends(get_current_org),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.get(InventoryItem, item_id)
    if not item or item.organization_id != org.id:
        raise HTTPException(404, "Item not found")
    if item.quantity + payload.delta < 0:
        raise HTTPException(400, "That would take stock below zero")
    item.quantity += payload.delta
    db.add(StockMovement(
        item_id=item.id, delta=payload.delta, reason=payload.reason,
        reference=payload.reference, occurred_at=datetime.now(timezone.utc), actor_id=user.id,
    ))
    db.commit()
    db.refresh(item)
    return item


@router.get("/inventory/alerts")
def inventory_alerts(org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    """Days of cover from real consumption, compared with supplier lead time."""
    from datetime import timedelta

    items = db.query(InventoryItem).filter(InventoryItem.organization_id == org.id).all()
    cutoff = datetime.now(timezone.utc) - timedelta(days=60)
    alerts = []
    for item in items:
        used = sum(
            -m.delta for m in item.movements
            if m.delta < 0 and m.occurred_at and m.occurred_at.replace(tzinfo=timezone.utc) >= cutoff
        )
        per_day = used / 60 if used else 0
        days_cover = round(item.quantity / per_day) if per_day else None
        lead = item.lead_time_days or 0
        if days_cover is not None and days_cover <= lead:
            level = "critical"
        elif item.quantity <= item.minimum_quantity:
            level = "low"
        elif item.expiry_date and (item.expiry_date - datetime.now().date()).days <= 90:
            level = "expiring"
        else:
            continue
        alerts.append({
            "item_id": item.id, "name": item.name, "level": level,
            "quantity": item.quantity, "unit": item.unit,
            "days_cover": days_cover, "lead_time_days": item.lead_time_days,
            "expiry_date": item.expiry_date.isoformat() if item.expiry_date else None,
        })
    return alerts
