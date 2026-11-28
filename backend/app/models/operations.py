"""Organisational operations: grants, budget, effort, partners and compliance.

Kept deliberately generic. Nothing here assumes a country, a currency or a
funder — the organisation record supplies those, so the same code serves any
client AIMCorp deploys for.
"""
from __future__ import annotations

import enum
from datetime import date
from typing import Any

from sqlalchemy import Date, Enum, ForeignKey, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, OrgScopedMixin, TimestampMixin


class GrantStatus(str, enum.Enum):
    PIPELINE = "pipeline"
    SUBMITTED = "submitted"
    ACTIVE = "active"
    CLOSING = "closing"
    CLOSED = "closed"
    DECLINED = "declined"


class DeliverableStatus(str, enum.Enum):
    NOT_STARTED = "not_started"
    IN_PROGRESS = "in_progress"
    SUBMITTED = "submitted"
    ACCEPTED = "accepted"
    OVERDUE = "overdue"


class ComplianceStatus(str, enum.Enum):
    CURRENT = "current"
    DUE = "due"
    EXPIRED = "expired"
    MISSING = "missing"


class Grant(Base, OrgScopedMixin, TimestampMixin):
    __tablename__ = "grants"
    __table_args__ = (UniqueConstraint("organization_id", "code", name="uq_grant_code"),)

    code: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    funder_name: Mapped[str] = mapped_column(String(200), nullable=False)
    status: Mapped[GrantStatus] = mapped_column(Enum(GrantStatus), default=GrantStatus.PIPELINE, nullable=False)

    amount: Mapped[float] = mapped_column(default=0, nullable=False)
    currency: Mapped[str | None] = mapped_column(String(3))     # falls back to the organisation's
    start_date: Mapped[date | None] = mapped_column(Date)
    end_date: Mapped[date | None] = mapped_column(Date)
    study_ids: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    restrictions: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)

    deliverables: Mapped[list["Deliverable"]] = relationship(
        back_populates="grant", cascade="all, delete-orphan"
    )


class Deliverable(Base, TimestampMixin):
    __tablename__ = "deliverables"

    grant_id: Mapped[str] = mapped_column(String(32), ForeignKey("grants.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    kind: Mapped[str | None] = mapped_column(String(80))          # narrative, financial, dataset
    due_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[DeliverableStatus] = mapped_column(
        Enum(DeliverableStatus), default=DeliverableStatus.NOT_STARTED, nullable=False
    )
    owner_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))
    notes: Mapped[str | None] = mapped_column(Text)

    grant: Mapped[Grant] = relationship(back_populates="deliverables")


class BudgetLine(Base, OrgScopedMixin, TimestampMixin):
    __tablename__ = "budget_lines"

    grant_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("grants.id", ondelete="CASCADE"), index=True)
    cost_center: Mapped[str] = mapped_column(String(80), nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)   # personnel, field, lab...
    period: Mapped[str | None] = mapped_column(String(20))              # FY2026 / FY2026-P11
    budgeted_amount: Mapped[float] = mapped_column(default=0, nullable=False)


class Expense(Base, OrgScopedMixin, TimestampMixin):
    __tablename__ = "expenses"

    grant_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("grants.id"), index=True)
    budget_line_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("budget_lines.id"))
    cost_center: Mapped[str | None] = mapped_column(String(80))
    category: Mapped[str | None] = mapped_column(String(80))
    amount: Mapped[float] = mapped_column(default=0, nullable=False)
    incurred_on: Mapped[date | None] = mapped_column(Date)
    description: Mapped[str | None] = mapped_column(String(400))
    reference: Mapped[str | None] = mapped_column(String(120))
    is_committed: Mapped[bool] = mapped_column(default=False, nullable=False)


class EffortAllocation(Base, OrgScopedMixin, TimestampMixin):
    """What share of a person's time is charged to which grant, per period.

    The figure funder audits test, which is why it is recorded rather than
    inferred from an intention at the start of the award.
    """

    __tablename__ = "effort_allocations"

    user_id: Mapped[str] = mapped_column(String(32), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    grant_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("grants.id"), index=True)
    period: Mapped[str] = mapped_column(String(20), nullable=False)
    percent: Mapped[float] = mapped_column(default=0, nullable=False)
    confirmed: Mapped[bool] = mapped_column(default=False, nullable=False)


class Partner(Base, OrgScopedMixin, TimestampMixin):
    __tablename__ = "partners"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    kind: Mapped[str | None] = mapped_column(String(80))       # cbo, university, government
    location: Mapped[str | None] = mapped_column(String(200))
    role: Mapped[str | None] = mapped_column(String(300))
    subaward_amount: Mapped[float] = mapped_column(default=0, nullable=False)
    disbursed_amount: Mapped[float] = mapped_column(default=0, nullable=False)
    grant_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("grants.id"))
    contact_name: Mapped[str | None] = mapped_column(String(160))
    is_active: Mapped[bool] = mapped_column(default=True, nullable=False)


class ComplianceDocument(Base, OrgScopedMixin, TimestampMixin):
    __tablename__ = "compliance_documents"

    title: Mapped[str] = mapped_column(String(300), nullable=False)
    kind: Mapped[str] = mapped_column(String(80), nullable=False)   # ethics, policy, registration
    reference: Mapped[str | None] = mapped_column(String(120))
    study_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("studies.id"))
    issued_on: Mapped[date | None] = mapped_column(Date)
    expires_on: Mapped[date | None] = mapped_column(Date)
    renewal_lead_days: Mapped[int | None] = mapped_column()
    owner_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("users.id"))
    status: Mapped[ComplianceStatus] = mapped_column(
        Enum(ComplianceStatus), default=ComplianceStatus.CURRENT, nullable=False
    )
    file_path: Mapped[str | None] = mapped_column(String(400))
