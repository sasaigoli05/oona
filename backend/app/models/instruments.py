"""Instruments, questions and submissions.

An instrument is data, not code: the same definition renders the web form, the
offline device form, the branching graph and the generated data dictionary.
Every submission records the instrument version it was collected with, so
responses from different versions stay distinguishable for ever.
"""
from __future__ import annotations

import enum
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, OrgScopedMixin, TimestampMixin


class QuestionType(str, enum.Enum):
    SELECT_ONE = "select_one"
    SELECT_MANY = "select_many"
    INTEGER = "integer"
    DECIMAL = "decimal"
    TEXT = "text"
    NOTE = "note"
    DATE = "date"
    SCALE = "scale"
    CALCULATE = "calculate"
    GEOPOINT = "geopoint"
    IMAGE = "image"
    AUDIO = "audio"
    SIGNATURE = "signature"
    BARCODE = "barcode"


class InstrumentStatus(str, enum.Enum):
    DRAFT = "draft"
    PUBLISHED = "published"
    RETIRED = "retired"


class SubmissionStatus(str, enum.Enum):
    DRAFT = "draft"              # open on a device
    SUBMITTED = "submitted"      # sent
    RECEIVED = "received"        # server confirmed — distinct from "sent" on purpose
    FLAGGED = "flagged"          # a rule raised something
    VOID = "void"


class Instrument(Base, OrgScopedMixin, TimestampMixin):
    __tablename__ = "instruments"
    __table_args__ = (UniqueConstraint("organization_id", "code", "version", name="uq_instrument_version"),)

    code: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    status: Mapped[InstrumentStatus] = mapped_column(
        Enum(InstrumentStatus), default=InstrumentStatus.DRAFT, nullable=False
    )
    study_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("studies.id", ondelete="CASCADE"), index=True)
    description: Mapped[str | None] = mapped_column(Text)

    primary_locale: Mapped[str] = mapped_column(String(12), default="en", nullable=False)
    locales: Mapped[list[str]] = mapped_column(JSON, default=lambda: ["en"], nullable=False)
    sections: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)

    questions: Mapped[list["Question"]] = relationship(
        back_populates="instrument", cascade="all, delete-orphan",
        order_by="Question.order_index",
    )


class Question(Base, TimestampMixin):
    __tablename__ = "questions"

    instrument_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("instruments.id", ondelete="CASCADE"), index=True
    )
    code: Mapped[str] = mapped_column(String(60), nullable=False)       # variable name
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    section: Mapped[str | None] = mapped_column(String(120))
    type: Mapped[QuestionType] = mapped_column(Enum(QuestionType), nullable=False)

    #: {"en": "...", "kn": "..."} — the platform never assumes one language
    label: Mapped[dict[str, str]] = mapped_column(JSON, default=dict, nullable=False)
    hint: Mapped[dict[str, str]] = mapped_column(JSON, default=dict, nullable=False)
    #: [{"value":"1","label":{"en":"Yes","kn":"..."}}, ...]
    options: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)

    required: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    #: {"min":0,"max":60,"unit":"km"}
    validation: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    #: shown only when this expression is true, e.g. "prov_rec in [1,2]"
    condition: Mapped[str | None] = mapped_column(String(400))
    #: for CALCULATE questions
    calculation: Mapped[str | None] = mapped_column(String(600))
    researcher_note: Mapped[str | None] = mapped_column(Text)

    instrument: Mapped[Instrument] = relationship(back_populates="questions")


class Submission(Base, OrgScopedMixin, TimestampMixin):
    """One completed instrument response.

    `data` holds answers keyed by question code. Kept as JSON on purpose: the
    instrument is user-defined, so a fixed column per question is impossible.
    """

    __tablename__ = "submissions"

    study_id: Mapped[str] = mapped_column(String(32), ForeignKey("studies.id", ondelete="CASCADE"), index=True)
    participant_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("participants.id"), index=True)
    visit_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("visits.id"))
    instrument_id: Mapped[str] = mapped_column(String(32), ForeignKey("instruments.id"), index=True)
    instrument_version: Mapped[int] = mapped_column(Integer, nullable=False)

    collected_by_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))
    collected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    received_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    device_id: Mapped[str | None] = mapped_column(String(80))
    duration_seconds: Mapped[int | None] = mapped_column(Integer)
    locale: Mapped[str | None] = mapped_column(String(12))

    status: Mapped[SubmissionStatus] = mapped_column(
        Enum(SubmissionStatus), default=SubmissionStatus.DRAFT, nullable=False
    )
    data: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    flags: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
