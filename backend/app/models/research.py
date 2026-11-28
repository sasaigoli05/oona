"""Studies, sites, participants, consent and visits.

A participant is a person moving through a study over time, not a row in a
response table: the timeline, consent state and visit schedule live here and
everything else (submissions, specimens, interviews) points at it.
"""
from __future__ import annotations

import enum
from datetime import date, datetime
from typing import Any

from sqlalchemy import Boolean, Date, DateTime, Enum, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, OrgScopedMixin, TimestampMixin


class StudyStatus(str, enum.Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    PAUSED = "paused"
    CLOSED = "closed"


class ParticipantStatus(str, enum.Enum):
    SCREENED = "screened"
    ENROLLED = "enrolled"
    ACTIVE = "active"
    COMPLETED = "completed"
    WITHDRAWN = "withdrawn"
    LOST = "lost_to_followup"


class VisitStatus(str, enum.Enum):
    SCHEDULED = "scheduled"
    COMPLETED = "completed"
    MISSED = "missed"
    OUT_OF_WINDOW = "out_of_window"


class Site(Base, OrgScopedMixin, TimestampMixin):
    """A place where research happens. Also the unit permissions scope to."""

    __tablename__ = "sites"
    __table_args__ = (UniqueConstraint("organization_id", "code", name="uq_site_code"),)

    name: Mapped[str] = mapped_column(String(160), nullable=False)
    code: Mapped[str] = mapped_column(String(40), nullable=False)
    sub_location: Mapped[str | None] = mapped_column(String(160))
    district: Mapped[str | None] = mapped_column(String(160))
    latitude: Mapped[float | None] = mapped_column()
    longitude: Mapped[float | None] = mapped_column()
    notes: Mapped[str | None] = mapped_column(Text)


class Study(Base, OrgScopedMixin, TimestampMixin):
    __tablename__ = "studies"
    __table_args__ = (UniqueConstraint("organization_id", "code", name="uq_study_code"),)

    code: Mapped[str] = mapped_column(String(40), nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    short_title: Mapped[str | None] = mapped_column(String(160))
    description: Mapped[str | None] = mapped_column(Text)
    design: Mapped[str | None] = mapped_column(String(120))        # e.g. mixed-methods cohort
    status: Mapped[StudyStatus] = mapped_column(Enum(StudyStatus), default=StudyStatus.DRAFT, nullable=False)

    start_date: Mapped[date | None] = mapped_column(Date)
    end_date: Mapped[date | None] = mapped_column(Date)
    target_enrollment: Mapped[int | None] = mapped_column(Integer)

    principal_investigator_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))
    ethics_reference: Mapped[str | None] = mapped_column(String(120))
    ethics_expires_on: Mapped[date | None] = mapped_column(Date)

    #: Visit schedule template, e.g. [{"code":"baseline","offset_days":0,"window_days":14}, ...]
    visit_schedule: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    arms: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)

    participants: Mapped[list["Participant"]] = relationship(
        back_populates="study", cascade="all, delete-orphan"
    )


class StudySite(Base, TimestampMixin):
    __tablename__ = "study_sites"
    __table_args__ = (UniqueConstraint("study_id", "site_id", name="uq_study_site"),)

    study_id: Mapped[str] = mapped_column(String(32), ForeignKey("studies.id", ondelete="CASCADE"), index=True)
    site_id: Mapped[str] = mapped_column(String(32), ForeignKey("sites.id", ondelete="CASCADE"), index=True)
    target_enrollment: Mapped[int | None] = mapped_column(Integer)


class Participant(Base, OrgScopedMixin, TimestampMixin):
    """Identified only by a research code.

    Direct identifiers are deliberately absent from this table — a production
    deployment keeps them in a separate, separately-permissioned store.
    """

    __tablename__ = "participants"
    __table_args__ = (UniqueConstraint("organization_id", "participant_code", name="uq_participant_code"),)

    participant_code: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    study_id: Mapped[str] = mapped_column(String(32), ForeignKey("studies.id", ondelete="CASCADE"), index=True)
    site_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("sites.id"))

    status: Mapped[ParticipantStatus] = mapped_column(
        Enum(ParticipantStatus), default=ParticipantStatus.SCREENED, nullable=False
    )
    arm: Mapped[str | None] = mapped_column(String(80))
    enrolled_on: Mapped[date | None] = mapped_column(Date)
    exited_on: Mapped[date | None] = mapped_column(Date)
    exit_reason: Mapped[str | None] = mapped_column(String(200))

    #: Non-identifying characteristics only (age band, parity, education band...)
    demographics: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    household_code: Mapped[str | None] = mapped_column(String(60), index=True)

    study: Mapped[Study] = relationship(back_populates="participants")
    consents: Mapped[list["Consent"]] = relationship(back_populates="participant", cascade="all, delete-orphan")
    visits: Mapped[list["Visit"]] = relationship(back_populates="participant", cascade="all, delete-orphan")


class Consent(Base, TimestampMixin):
    """Consent is per purpose and per channel, with a validity window.

    It is checked at point of use, so a rule or an export cannot act on a
    participant who never agreed to that specific thing.
    """

    __tablename__ = "consents"

    participant_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("participants.id", ondelete="CASCADE"), index=True
    )
    purpose: Mapped[str] = mapped_column(String(80), nullable=False)   # storage, followup, photo_use...
    channel: Mapped[str | None] = mapped_column(String(40))            # in_person, whatsapp, sms
    granted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    granted_on: Mapped[date | None] = mapped_column(Date)
    expires_on: Mapped[date | None] = mapped_column(Date)
    recorded_by_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))
    notes: Mapped[str | None] = mapped_column(Text)

    participant: Mapped[Participant] = relationship(back_populates="consents")


class Visit(Base, TimestampMixin):
    __tablename__ = "visits"

    participant_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("participants.id", ondelete="CASCADE"), index=True
    )
    study_id: Mapped[str] = mapped_column(String(32), ForeignKey("studies.id", ondelete="CASCADE"), index=True)
    visit_code: Mapped[str] = mapped_column(String(60), nullable=False)   # baseline, month_3 ...
    scheduled_for: Mapped[date | None] = mapped_column(Date)
    window_start: Mapped[date | None] = mapped_column(Date)
    window_end: Mapped[date | None] = mapped_column(Date)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[VisitStatus] = mapped_column(Enum(VisitStatus), default=VisitStatus.SCHEDULED, nullable=False)
    conducted_by_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))

    participant: Mapped[Participant] = relationship(back_populates="visits")
