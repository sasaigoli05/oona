"""Export the demo tenant to JSON for the static (no-backend) build.

GitHub Pages serves files, not Python. The published demo therefore runs the
whole data layer in the browser against this snapshot, so the same React code
can be used with a real API or without one.

    python -m app.seed.export_static
    -> frontend/src/demo/seed.json
"""
from __future__ import annotations

import json
from datetime import date, datetime
from pathlib import Path

from app.core.database import SessionLocal
from app.models import (
    Aliquot, AssayRun, Code, Codebook, ComplianceDocument, Consent, CustodyEvent,
    Deliverable, Expense, Grant, Instrument, InventoryItem, Organization, Participant,
    Partner, Photo, QualSession, Question, Site, Specimen, StockMovement, Study,
    Submission, TestResult, Transcript, TranscriptTurn, User, Visit,
)

OUT = Path(__file__).resolve().parents[3] / "frontend" / "src" / "demo" / "seed.json"


def jsonable(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if hasattr(value, "value"):          # Enum
        return value.value
    return value


def dump(obj, fields: list[str]) -> dict:
    return {f: jsonable(getattr(obj, f)) for f in fields}


def rows(db, model, fields, **filters):
    q = db.query(model)
    for k, v in filters.items():
        q = q.filter(getattr(model, k) == v)
    return [dump(o, fields) for o in q.all()]


def main() -> None:
    db = SessionLocal()
    try:
        org = db.query(Organization).filter(Organization.slug == "demo").one()
        oid = org.id

        data: dict[str, object] = {
            "organizations": [dump(o, [
                "id", "name", "slug", "short_name", "description", "country", "timezone",
                "currency", "default_locale", "locales", "enabled_modules", "primary_color",
            ]) for o in db.query(Organization).all()],

            # passwords are intentionally not exported; the static demo matches on email
            "users": [dump(u, [
                "id", "organization_id", "email", "full_name", "role", "job_title", "fte",
            ]) for u in db.query(User).all()],

            "sites": rows(db, Site, ["id", "organization_id", "name", "code", "sub_location", "district"], organization_id=oid),
            "studies": rows(db, Study, [
                "id", "organization_id", "code", "title", "short_title", "description", "design",
                "status", "start_date", "end_date", "target_enrollment", "ethics_reference",
                "ethics_expires_on", "visit_schedule", "arms",
            ], organization_id=oid),
            "participants": rows(db, Participant, [
                "id", "organization_id", "participant_code", "study_id", "site_id", "status",
                "arm", "enrolled_on", "household_code", "demographics", "created_at",
            ], organization_id=oid),
            "consents": [dump(c, ["id", "participant_id", "purpose", "channel", "granted", "granted_on", "expires_on"])
                         for c in db.query(Consent).join(Participant).filter(Participant.organization_id == oid).all()],
            "visits": [dump(v, ["id", "participant_id", "study_id", "visit_code", "scheduled_for", "completed_at", "status"])
                       for v in db.query(Visit).join(Participant).filter(Participant.organization_id == oid).all()],

            "instruments": rows(db, Instrument, [
                "id", "organization_id", "code", "title", "version", "status", "study_id",
                "description", "primary_locale", "locales", "sections",
            ], organization_id=oid),
            "questions": [dump(q, [
                "id", "instrument_id", "code", "order_index", "section", "type", "label", "hint",
                "options", "required", "validation", "condition", "calculation", "researcher_note",
            ]) for q in db.query(Question).join(Instrument).filter(Instrument.organization_id == oid)
                 .order_by(Question.order_index).all()],
            "submissions": rows(db, Submission, [
                "id", "organization_id", "study_id", "participant_id", "visit_id", "instrument_id",
                "instrument_version", "collected_at", "received_at", "status", "locale",
                "duration_seconds", "data", "flags", "created_at",
            ], organization_id=oid),

            "qual_sessions": rows(db, QualSession, [
                "id", "organization_id", "code", "kind", "title", "study_id", "site_id", "status",
                "conducted_on", "duration_seconds", "locale", "participant_count", "summary",
            ], organization_id=oid),
            "transcripts": [dump(t, ["id", "session_id", "version", "status", "source_locale", "target_locale"])
                            for t in db.query(Transcript).join(QualSession).filter(QualSession.organization_id == oid).all()],
            "transcript_turns": [dump(t, ["id", "transcript_id", "order_index", "speaker_label",
                                          "start_ms", "end_ms", "text_original", "text_translated"])
                                 for t in db.query(TranscriptTurn).join(Transcript).join(QualSession)
                                 .filter(QualSession.organization_id == oid).order_by(TranscriptTurn.order_index).all()],
            "photos": [dump(p, [
                "id", "session_id", "participant_id", "sequence", "title", "caption_original",
                "caption_translated", "narrative", "prompts", "status", "contains_people",
                "consent_for_display", "consent_for_publication", "file_path",
            ]) for p in db.query(Photo).join(QualSession).filter(QualSession.organization_id == oid)
                 .order_by(Photo.sequence).all()],
            "codes": [dump(c, ["id", "codebook_id", "name", "definition", "color"])
                      for c in db.query(Code).join(Codebook).filter(Codebook.organization_id == oid).all()],

            "specimens": rows(db, Specimen, [
                "id", "organization_id", "specimen_code", "participant_id", "study_id",
                "specimen_type", "container", "volume_ml", "collected_at", "status",
                "storage_location", "integrity_flag",
            ], organization_id=oid),
            "custody_events": [dump(e, ["id", "specimen_id", "event_type", "occurred_at",
                                        "location", "temperature_c", "shipment_code", "notes"])
                               for e in db.query(CustodyEvent).join(Specimen)
                               .filter(Specimen.organization_id == oid).all()],
            "assay_runs": rows(db, AssayRun, [
                "id", "organization_id", "run_code", "assay_name", "status", "started_at",
                "completed_at", "specimen_count", "reagent_lot", "qc_passed",
            ], organization_id=oid),
            "test_results": [dump(r, [
                "id", "run_id", "specimen_id", "participant_id", "analyte", "value_numeric",
                "value_text", "unit", "interpretation", "is_critical", "status", "well_position",
                "released_at", "verified_by_id", "entered_by_id",
            ]) for r in db.query(TestResult).join(AssayRun).filter(AssayRun.organization_id == oid).all()],
            "inventory_items": rows(db, InventoryItem, [
                "id", "organization_id", "name", "category", "lot_number", "unit", "quantity",
                "minimum_quantity", "unit_cost", "expiry_date", "storage_location", "supplier",
                "lead_time_days",
            ], organization_id=oid),
            "stock_movements": [dump(m, ["id", "item_id", "delta", "reason", "reference", "occurred_at"])
                                for m in db.query(StockMovement).join(InventoryItem)
                                .filter(InventoryItem.organization_id == oid).all()],

            "grants": rows(db, Grant, [
                "id", "organization_id", "code", "title", "funder_name", "status", "amount",
                "currency", "start_date", "end_date", "study_ids",
            ], organization_id=oid),
            "deliverables": [dump(d, ["id", "grant_id", "title", "kind", "due_date", "status"])
                             for d in db.query(Deliverable).join(Grant).filter(Grant.organization_id == oid).all()],
            "expenses": rows(db, Expense, ["id", "organization_id", "grant_id", "cost_center",
                                           "category", "amount", "incurred_on", "is_committed"],
                             organization_id=oid),
            "partners": rows(db, Partner, [
                "id", "organization_id", "name", "kind", "location", "role",
                "subaward_amount", "disbursed_amount", "is_active",
            ], organization_id=oid),
            "compliance_documents": rows(db, ComplianceDocument, [
                "id", "organization_id", "title", "kind", "reference", "issued_on",
                "expires_on", "status",
            ], organization_id=oid),
        }

        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(json.dumps(data, separators=(",", ":")))
        counts = {k: len(v) for k, v in data.items() if isinstance(v, list)}
        total = sum(counts.values())
        print(f"wrote {OUT.relative_to(OUT.parents[3])}  —  {total} records, {OUT.stat().st_size // 1024} KB")
        for k, v in sorted(counts.items(), key=lambda x: -x[1])[:8]:
            print(f"    {k:<22} {v:>5}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
