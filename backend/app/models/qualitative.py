"""Qualitative research: in-depth interviews, focus groups and photovoice.

These are first-class research data, not attachments. One session model covers
IDI, FGD and photovoice because they share facilitation, consent, transcription
and coding; what differs is whether the evidence is a transcript turn or a
photograph, so coding can attach to either.
"""
from __future__ import annotations

import enum
from datetime import date, datetime
from typing import Any

from sqlalchemy import Boolean, Date, DateTime, Enum, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, OrgScopedMixin, TimestampMixin


class SessionKind(str, enum.Enum):
    IDI = "idi"                  # in-depth interview
    FGD = "fgd"                  # focus group discussion
    PHOTOVOICE = "photovoice"    # participant-generated photographs plus narrative
    KII = "kii"                  # key informant interview


class SessionStatus(str, enum.Enum):
    PLANNED = "planned"
    RECORDED = "recorded"
    TRANSCRIBING = "transcribing"
    TRANSLATING = "translating"
    REVIEW = "review"
    CODING = "coding"
    COMPLETE = "complete"


class TranscriptStatus(str, enum.Enum):
    MACHINE = "machine"          # produced automatically, not yet checked
    REVIEWED = "reviewed"        # a human has been through it
    FINAL = "final"


class PhotoStatus(str, enum.Enum):
    SUBMITTED = "submitted"
    CONSENT_PENDING = "consent_pending"
    REVIEW = "review"            # checked for identifiable people / places
    APPROVED = "approved"
    WITHHELD = "withheld"        # kept but never shown or exported


class QualSession(Base, OrgScopedMixin, TimestampMixin):
    __tablename__ = "qual_sessions"
    __table_args__ = (UniqueConstraint("organization_id", "code", name="uq_qual_session_code"),)

    code: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    kind: Mapped[SessionKind] = mapped_column(Enum(SessionKind), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    study_id: Mapped[str] = mapped_column(String(32), ForeignKey("studies.id", ondelete="CASCADE"), index=True)
    site_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("sites.id"))

    status: Mapped[SessionStatus] = mapped_column(
        Enum(SessionStatus), default=SessionStatus.PLANNED, nullable=False
    )
    conducted_on: Mapped[date | None] = mapped_column(Date)
    duration_seconds: Mapped[int | None] = mapped_column(Integer)
    locale: Mapped[str | None] = mapped_column(String(12))
    facilitator_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))
    note_taker_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))

    #: participant codes taking part — an FGD or photovoice group has several
    participant_ids: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    participant_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    audio_path: Mapped[str | None] = mapped_column(String(400))
    audio_retention_until: Mapped[date | None] = mapped_column(Date)
    guide_reference: Mapped[str | None] = mapped_column(String(120))   # topic guide version
    summary: Mapped[str | None] = mapped_column(Text)

    transcripts: Mapped[list["Transcript"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )
    photos: Mapped[list["Photo"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )


class Transcript(Base, TimestampMixin):
    __tablename__ = "transcripts"

    session_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("qual_sessions.id", ondelete="CASCADE"), index=True
    )
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    status: Mapped[TranscriptStatus] = mapped_column(
        Enum(TranscriptStatus), default=TranscriptStatus.MACHINE, nullable=False
    )
    source_locale: Mapped[str | None] = mapped_column(String(12))
    target_locale: Mapped[str | None] = mapped_column(String(12))
    redaction_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reviewed_by_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))

    session: Mapped[QualSession] = relationship(back_populates="transcripts")
    turns: Mapped[list["TranscriptTurn"]] = relationship(
        back_populates="transcript", cascade="all, delete-orphan", order_by="TranscriptTurn.order_index"
    )


class TranscriptTurn(Base):
    """One speaker turn. The original language is never replaced by its translation."""

    __tablename__ = "transcript_turns"

    transcript_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("transcripts.id", ondelete="CASCADE"), index=True
    )
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    speaker_label: Mapped[str] = mapped_column(String(80), nullable=False)   # Facilitator, P1, P2...
    speaker_participant_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("participants.id"))
    start_ms: Mapped[int | None] = mapped_column(Integer)
    end_ms: Mapped[int | None] = mapped_column(Integer)
    text_original: Mapped[str | None] = mapped_column(Text)
    text_translated: Mapped[str | None] = mapped_column(Text)

    transcript: Mapped[Transcript] = relationship(back_populates="turns")


class Photo(Base, TimestampMixin):
    """A photovoice image: taken by a participant, captioned in their own words.

    Photovoice carries consent questions ordinary research data does not —
    people and places can be identifiable — so consent and review state sit on
    the photo itself rather than only on the participant.
    """

    __tablename__ = "photos"

    session_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("qual_sessions.id", ondelete="CASCADE"), index=True
    )
    participant_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("participants.id"), index=True)
    sequence: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    file_path: Mapped[str | None] = mapped_column(String(400))
    thumbnail_path: Mapped[str | None] = mapped_column(String(400))
    taken_on: Mapped[date | None] = mapped_column(Date)

    title: Mapped[str | None] = mapped_column(String(300))
    caption_original: Mapped[str | None] = mapped_column(Text)
    caption_translated: Mapped[str | None] = mapped_column(Text)
    #: the participant's own account, usually captured in the group discussion
    narrative: Mapped[str | None] = mapped_column(Text)
    #: SHOWeD or similar prompt responses, keyed by prompt
    prompts: Mapped[dict[str, str]] = mapped_column(JSON, default=dict, nullable=False)

    status: Mapped[PhotoStatus] = mapped_column(Enum(PhotoStatus), default=PhotoStatus.SUBMITTED, nullable=False)
    contains_people: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    consent_for_display: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    consent_for_publication: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    review_notes: Mapped[str | None] = mapped_column(Text)
    reviewed_by_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))

    session: Mapped[QualSession] = relationship(back_populates="photos")


class Codebook(Base, OrgScopedMixin, TimestampMixin):
    __tablename__ = "codebooks"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    study_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("studies.id", ondelete="CASCADE"))
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)

    codes: Mapped[list["Code"]] = relationship(back_populates="codebook", cascade="all, delete-orphan")
    themes: Mapped[list["Theme"]] = relationship(back_populates="codebook", cascade="all, delete-orphan")


class Code(Base, TimestampMixin):
    __tablename__ = "codes"

    codebook_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("codebooks.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    parent_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("codes.id"))
    definition: Mapped[str | None] = mapped_column(Text)
    color: Mapped[str | None] = mapped_column(String(9))

    codebook: Mapped[Codebook] = relationship(back_populates="codes")


class CodeApplication(Base, TimestampMixin):
    """A code applied to evidence — a stretch of transcript, or a photograph.

    AI-proposed applications are stored with `is_ai_suggested` true and
    `accepted` false, so nothing machine-generated silently becomes data.
    """

    __tablename__ = "code_applications"

    code_id: Mapped[str] = mapped_column(String(32), ForeignKey("codes.id", ondelete="CASCADE"), index=True)
    session_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("qual_sessions.id", ondelete="CASCADE"), index=True
    )
    transcript_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("transcripts.id"))
    turn_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("transcript_turns.id"))
    photo_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("photos.id"))

    start_char: Mapped[int | None] = mapped_column(Integer)
    end_char: Mapped[int | None] = mapped_column(Integer)
    excerpt: Mapped[str | None] = mapped_column(Text)

    is_ai_suggested: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    confidence: Mapped[float | None] = mapped_column()
    accepted: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    applied_by_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))


class Theme(Base, TimestampMixin):
    __tablename__ = "themes"

    codebook_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("codebooks.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    is_ai_suggested: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    accepted: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    codebook: Mapped[Codebook] = relationship(back_populates="themes")


class ThemeCode(Base):
    __tablename__ = "theme_codes"
    __table_args__ = (UniqueConstraint("theme_id", "code_id", name="uq_theme_code"),)

    theme_id: Mapped[str] = mapped_column(String(32), ForeignKey("themes.id", ondelete="CASCADE"), index=True)
    code_id: Mapped[str] = mapped_column(String(32), ForeignKey("codes.id", ondelete="CASCADE"), index=True)
