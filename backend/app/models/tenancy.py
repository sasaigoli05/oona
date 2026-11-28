"""Organisations, users and roles.

The organisation record is what AIMCorp configures per client: branding,
locale, currency, and which modules are switched on. Nothing about a specific
client is hard-coded anywhere else in the platform.
"""
from __future__ import annotations

import enum
from typing import Any

from sqlalchemy import Boolean, Enum, ForeignKey, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Role(str, enum.Enum):
    ADMIN = "admin"                 # AIMCorp or organisation administrator
    PI = "pi"                       # principal investigator
    RESEARCHER = "researcher"       # study team, analysis
    FIELD_STAFF = "field_staff"     # data collection
    LAB_TECH = "lab_tech"           # laboratory
    FINANCE = "finance"             # grants, budget
    PARTNER = "partner"             # external, scoped to their own site


#: Modules a tenant can switch on. AIMCorp enables these per organisation.
AVAILABLE_MODULES = [
    "studies", "participants", "instruments", "collect",
    "photovoice", "interviews", "analysis",
    "lab", "inventory",
    "grants", "finance", "compliance",
]


class Organization(Base, TimestampMixin):
    """A tenant. Every other record hangs off one of these."""

    __tablename__ = "organizations"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    short_name: Mapped[str | None] = mapped_column(String(80))
    description: Mapped[str | None] = mapped_column(Text)

    # locale and presentation — no currency or language is assumed by the platform
    country: Mapped[str | None] = mapped_column(String(80))
    timezone: Mapped[str] = mapped_column(String(64), default="UTC", nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="USD", nullable=False)
    default_locale: Mapped[str] = mapped_column(String(12), default="en", nullable=False)
    locales: Mapped[list[str]] = mapped_column(JSON, default=lambda: ["en"], nullable=False)

    # per-tenant customisation
    logo_url: Mapped[str | None] = mapped_column(String(400))
    primary_color: Mapped[str | None] = mapped_column(String(9))
    enabled_modules: Mapped[list[str]] = mapped_column(
        JSON, default=lambda: list(AVAILABLE_MODULES), nullable=False
    )
    settings: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)

    users: Mapped[list["User"]] = relationship(back_populates="organization", cascade="all, delete-orphan")

    def module_enabled(self, key: str) -> bool:
        return key in (self.enabled_modules or [])


class User(Base, TimestampMixin):
    __tablename__ = "users"

    organization_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    email: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    role: Mapped[Role] = mapped_column(Enum(Role), default=Role.RESEARCHER, nullable=False)
    job_title: Mapped[str | None] = mapped_column(String(160))
    hashed_password: Mapped[str | None] = mapped_column(String(255))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    #: Sites this user may see. Empty means every site in the organisation.
    site_scope: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    fte: Mapped[float] = mapped_column(default=1.0, nullable=False)

    organization: Mapped[Organization] = relationship(back_populates="users")
