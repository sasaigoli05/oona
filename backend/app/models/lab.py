"""Laboratory: specimens, custody, assay runs, results and consumables.

The link that matters is Specimen.participant_id — a result released here
writes back onto the participant's research record, which is the whole reason
the lab lives in the same platform as the study.
"""
from __future__ import annotations

import enum
from datetime import date, datetime
from typing import Any

from sqlalchemy import Boolean, Date, DateTime, Enum, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, OrgScopedMixin, TimestampMixin


class SpecimenStatus(str, enum.Enum):
    COLLECTED = "collected"
    IN_TRANSIT = "in_transit"
    RECEIVED = "received"
    PROCESSED = "processed"
    STORED = "stored"
    IN_ANALYSIS = "in_analysis"
    DEPLETED = "depleted"
    HELD = "held"            # integrity review, e.g. after a cold-chain excursion
    DISCARDED = "discarded"


class CustodyEventType(str, enum.Enum):
    COLLECTED = "collected"
    PACKED = "packed"
    SHIPPED = "shipped"
    RECEIVED = "received"
    ACCESSIONED = "accessioned"
    PROCESSED = "processed"
    ALIQUOTED = "aliquoted"
    STORED = "stored"
    RETRIEVED = "retrieved"
    ADDED_TO_RUN = "added_to_run"
    HELD = "held"
    DISCARDED = "discarded"


class RunStatus(str, enum.Enum):
    QUEUED = "queued"
    IN_PROGRESS = "in_progress"
    AWAITING_QC = "awaiting_qc"
    VERIFIED = "verified"
    RELEASED = "released"
    FAILED = "failed"


class ResultStatus(str, enum.Enum):
    PENDING = "pending"
    ENTERED = "entered"
    VERIFIED = "verified"
    RELEASED = "released"
    INVALID = "invalid"
    REPEAT = "repeat"


class Specimen(Base, OrgScopedMixin, TimestampMixin):
    __tablename__ = "specimens"
    __table_args__ = (UniqueConstraint("organization_id", "specimen_code", name="uq_specimen_code"),)

    specimen_code: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    participant_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("participants.id"), index=True)
    visit_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("visits.id"))
    study_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("studies.id"), index=True)
    site_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("sites.id"))

    specimen_type: Mapped[str] = mapped_column(String(80), nullable=False)   # whole blood, swab...
    container: Mapped[str | None] = mapped_column(String(80))
    volume_ml: Mapped[float | None] = mapped_column()
    collected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    collected_by_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))
    received_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    status: Mapped[SpecimenStatus] = mapped_column(
        Enum(SpecimenStatus), default=SpecimenStatus.COLLECTED, nullable=False
    )
    storage_location: Mapped[str | None] = mapped_column(String(160))  # FRZ-01 / B4 / 22
    freeze_thaw_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    integrity_flag: Mapped[str | None] = mapped_column(String(200))
    retention_until: Mapped[date | None] = mapped_column(Date)

    aliquots: Mapped[list["Aliquot"]] = relationship(back_populates="specimen", cascade="all, delete-orphan")
    custody_events: Mapped[list["CustodyEvent"]] = relationship(
        back_populates="specimen", cascade="all, delete-orphan", order_by="CustodyEvent.occurred_at"
    )


class Aliquot(Base, TimestampMixin):
    __tablename__ = "aliquots"

    specimen_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("specimens.id", ondelete="CASCADE"), index=True
    )
    aliquot_code: Mapped[str] = mapped_column(String(80), nullable=False)
    aliquot_type: Mapped[str] = mapped_column(String(80), nullable=False)   # serum, plasma...
    volume_ml: Mapped[float | None] = mapped_column()
    storage_location: Mapped[str | None] = mapped_column(String(160))
    status: Mapped[SpecimenStatus] = mapped_column(
        Enum(SpecimenStatus), default=SpecimenStatus.STORED, nullable=False
    )
    is_reserved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    specimen: Mapped[Specimen] = relationship(back_populates="aliquots")


class CustodyEvent(Base):
    """Append-only. A correction is a new event with a reason, never an edit."""

    __tablename__ = "custody_events"

    specimen_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("specimens.id", ondelete="CASCADE"), index=True
    )
    event_type: Mapped[CustodyEventType] = mapped_column(Enum(CustodyEventType), nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    actor_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))
    location: Mapped[str | None] = mapped_column(String(200))
    temperature_c: Mapped[float | None] = mapped_column()
    shipment_code: Mapped[str | None] = mapped_column(String(60), index=True)
    notes: Mapped[str | None] = mapped_column(Text)

    specimen: Mapped[Specimen] = relationship(back_populates="custody_events")


class AssayRun(Base, OrgScopedMixin, TimestampMixin):
    __tablename__ = "assay_runs"
    __table_args__ = (UniqueConstraint("organization_id", "run_code", name="uq_run_code"),)

    run_code: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    assay_name: Mapped[str] = mapped_column(String(160), nullable=False)
    study_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("studies.id"))
    status: Mapped[RunStatus] = mapped_column(Enum(RunStatus), default=RunStatus.QUEUED, nullable=False)

    operator_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))
    verified_by_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    instrument_asset: Mapped[str | None] = mapped_column(String(80))   # thermocycler id etc.
    reagent_lot: Mapped[str | None] = mapped_column(String(80))
    sop_reference: Mapped[str | None] = mapped_column(String(80))
    specimen_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    control_results: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    qc_passed: Mapped[bool | None] = mapped_column(Boolean)

    results: Mapped[list["TestResult"]] = relationship(back_populates="run", cascade="all, delete-orphan")


class TestResult(Base, TimestampMixin):
    """A released result writes back onto the participant's record."""

    __tablename__ = "test_results"

    run_id: Mapped[str] = mapped_column(String(32), ForeignKey("assay_runs.id", ondelete="CASCADE"), index=True)
    specimen_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("specimens.id"), index=True)
    aliquot_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("aliquots.id"))
    participant_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("participants.id"), index=True)

    analyte: Mapped[str] = mapped_column(String(120), nullable=False)
    value_numeric: Mapped[float | None] = mapped_column()
    value_text: Mapped[str | None] = mapped_column(String(200))
    unit: Mapped[str | None] = mapped_column(String(40))
    reference_range: Mapped[str | None] = mapped_column(String(80))
    interpretation: Mapped[str | None] = mapped_column(String(120))
    is_critical: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    status: Mapped[ResultStatus] = mapped_column(Enum(ResultStatus), default=ResultStatus.PENDING, nullable=False)
    well_position: Mapped[str | None] = mapped_column(String(12))
    entered_by_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))
    verified_by_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))
    released_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    run: Mapped[AssayRun] = relationship(back_populates="results")


class InventoryItem(Base, OrgScopedMixin, TimestampMixin):
    __tablename__ = "inventory_items"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str | None] = mapped_column(String(80))
    sku: Mapped[str | None] = mapped_column(String(80))
    lot_number: Mapped[str | None] = mapped_column(String(80))
    unit: Mapped[str] = mapped_column(String(40), default="unit", nullable=False)

    quantity: Mapped[float] = mapped_column(default=0, nullable=False)
    minimum_quantity: Mapped[float] = mapped_column(default=0, nullable=False)
    unit_cost: Mapped[float | None] = mapped_column()
    expiry_date: Mapped[date | None] = mapped_column(Date)
    storage_location: Mapped[str | None] = mapped_column(String(160))
    supplier: Mapped[str | None] = mapped_column(String(200))
    lead_time_days: Mapped[int | None] = mapped_column(Integer)
    #: grant_id -> share of cost, so consumables land on the right award
    cost_allocation: Mapped[dict[str, float]] = mapped_column(JSON, default=dict, nullable=False)

    movements: Mapped[list["StockMovement"]] = relationship(
        back_populates="item", cascade="all, delete-orphan"
    )


class StockMovement(Base):
    __tablename__ = "stock_movements"

    item_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("inventory_items.id", ondelete="CASCADE"), index=True
    )
    delta: Mapped[float] = mapped_column(nullable=False)       # negative is an issue
    reason: Mapped[str] = mapped_column(String(120), nullable=False)
    reference: Mapped[str | None] = mapped_column(String(120))  # run code, PO number
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    actor_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))

    item: Mapped[InventoryItem] = relationship(back_populates="movements")
