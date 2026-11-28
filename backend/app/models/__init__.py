"""
Oona data model.

Every table carries `organization_id`. Oona is the base platform; AIMCorp
deploys it per organisation and enables modules per tenant, so tenancy is a
column on everything rather than a deployment boundary.

Domains
    tenancy       Organization, User, Membership — who, and what they may see
    research      Study, Site, Participant, Consent, Visit
    instruments   Instrument, Question, Submission
    qualitative   QualSession (IDI / FGD / Photovoice), Transcript, Photo,
                  Codebook, Code, CodeApplication, Theme
    lab           Specimen, Aliquot, CustodyEvent, AssayRun, TestResult,
                  InventoryItem, StockMovement
    operations    Grant, Deliverable, BudgetLine, Expense, EffortAllocation,
                  Partner, ComplianceDocument
"""
from app.models.base import Base, TimestampMixin, OrgScopedMixin  # noqa: F401
from app.models.tenancy import Organization, User, Role  # noqa: F401
from app.models.research import (  # noqa: F401
    Study, Site, StudySite, Participant, Consent, Visit,
    StudyStatus, ParticipantStatus, VisitStatus,
)
from app.models.instruments import (  # noqa: F401
    Instrument, Question, Submission, QuestionType, InstrumentStatus, SubmissionStatus,
)
from app.models.qualitative import (  # noqa: F401
    QualSession, Transcript, TranscriptTurn, Photo,
    Codebook, Code, CodeApplication, Theme, ThemeCode,
    SessionKind, SessionStatus, TranscriptStatus, PhotoStatus,
)
from app.models.lab import (  # noqa: F401
    Specimen, Aliquot, CustodyEvent, AssayRun, TestResult,
    InventoryItem, StockMovement,
    SpecimenStatus, RunStatus, ResultStatus, CustodyEventType,
)
from app.models.operations import (  # noqa: F401
    Grant, Deliverable, BudgetLine, Expense, EffortAllocation,
    Partner, ComplianceDocument,
    GrantStatus, DeliverableStatus, ComplianceStatus,
)

__all__ = ["Base"]
