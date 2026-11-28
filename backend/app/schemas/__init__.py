from __future__ import annotations

from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, EmailStr

from app.schemas.common import ORMModel, Page  # noqa: F401


# ── auth & tenancy ─────────────────────────────────────────────────────────
class LoginRequest(BaseModel):
    email: str
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class OrganizationOut(ORMModel):
    id: str
    name: str
    slug: str
    short_name: str | None = None
    country: str | None = None
    currency: str
    default_locale: str
    locales: list[str] = []
    enabled_modules: list[str] = []
    primary_color: str | None = None


class UserOut(ORMModel):
    id: str
    email: str
    full_name: str
    role: str
    job_title: str | None = None
    organization_id: str
    fte: float = 1.0


class SessionOut(BaseModel):
    user: UserOut
    organization: OrganizationOut


# ── research ───────────────────────────────────────────────────────────────
class SiteOut(ORMModel):
    id: str
    name: str
    code: str
    sub_location: str | None = None
    district: str | None = None


class SiteCreate(BaseModel):
    name: str
    code: str
    sub_location: str | None = None
    district: str | None = None


class StudyOut(ORMModel):
    id: str
    code: str
    title: str
    short_title: str | None = None
    description: str | None = None
    design: str | None = None
    status: str
    start_date: date | None = None
    end_date: date | None = None
    target_enrollment: int | None = None
    ethics_reference: str | None = None
    ethics_expires_on: date | None = None
    visit_schedule: list[dict[str, Any]] = []
    arms: list[str] = []


class StudyCreate(BaseModel):
    code: str
    title: str
    short_title: str | None = None
    description: str | None = None
    design: str | None = "Mixed-methods"
    status: str = "draft"
    start_date: date | None = None
    end_date: date | None = None
    target_enrollment: int | None = None
    ethics_reference: str | None = None
    visit_schedule: list[dict[str, Any]] = []
    arms: list[str] = []


class ParticipantOut(ORMModel):
    id: str
    participant_code: str
    study_id: str
    site_id: str | None = None
    status: str
    arm: str | None = None
    enrolled_on: date | None = None
    household_code: str | None = None
    demographics: dict[str, Any] = {}


class ParticipantCreate(BaseModel):
    participant_code: str | None = None     # generated when omitted
    study_id: str
    site_id: str | None = None
    status: str = "enrolled"
    arm: str | None = None
    enrolled_on: date | None = None
    household_code: str | None = None
    demographics: dict[str, Any] = {}
    consents: dict[str, bool] = {}


class ConsentOut(ORMModel):
    id: str
    purpose: str
    channel: str | None = None
    granted: bool
    granted_on: date | None = None
    expires_on: date | None = None


# ── instruments ────────────────────────────────────────────────────────────
class QuestionOut(ORMModel):
    id: str
    code: str
    order_index: int
    section: str | None = None
    type: str
    label: dict[str, str] = {}
    hint: dict[str, str] = {}
    options: list[dict[str, Any]] = []
    required: bool = False
    validation: dict[str, Any] = {}
    condition: str | None = None
    calculation: str | None = None
    researcher_note: str | None = None


class QuestionCreate(BaseModel):
    code: str
    type: str
    label: dict[str, str]
    section: str | None = None
    order_index: int | None = None
    hint: dict[str, str] = {}
    options: list[dict[str, Any]] = []
    required: bool = False
    validation: dict[str, Any] = {}
    condition: str | None = None
    calculation: str | None = None
    researcher_note: str | None = None


class InstrumentOut(ORMModel):
    id: str
    code: str
    title: str
    version: int
    status: str
    study_id: str | None = None
    description: str | None = None
    primary_locale: str
    locales: list[str] = []
    sections: list[dict[str, Any]] = []


class InstrumentDetail(InstrumentOut):
    questions: list[QuestionOut] = []


class InstrumentCreate(BaseModel):
    code: str
    title: str
    study_id: str | None = None
    description: str | None = None
    primary_locale: str = "en"
    locales: list[str] = ["en"]
    sections: list[dict[str, Any]] = []
    questions: list[QuestionCreate] = []


class SubmissionOut(ORMModel):
    id: str
    study_id: str
    participant_id: str | None = None
    instrument_id: str
    instrument_version: int
    collected_at: datetime | None = None
    received_at: datetime | None = None
    status: str
    locale: str | None = None
    duration_seconds: int | None = None
    data: dict[str, Any] = {}
    flags: list[dict[str, Any]] = []


class SubmissionCreate(BaseModel):
    study_id: str
    instrument_id: str
    participant_id: str | None = None
    visit_id: str | None = None
    collected_at: datetime | None = None
    device_id: str | None = None
    duration_seconds: int | None = None
    locale: str | None = None
    data: dict[str, Any] = {}
    #: client-generated id so an offline device can retry safely
    client_reference: str | None = None


# ── qualitative ────────────────────────────────────────────────────────────
class QualSessionOut(ORMModel):
    id: str
    code: str
    kind: str
    title: str
    study_id: str
    site_id: str | None = None
    status: str
    conducted_on: date | None = None
    duration_seconds: int | None = None
    locale: str | None = None
    participant_count: int
    summary: str | None = None


class QualSessionCreate(BaseModel):
    code: str | None = None
    kind: str
    title: str
    study_id: str
    site_id: str | None = None
    conducted_on: date | None = None
    locale: str | None = None
    participant_count: int = 1
    summary: str | None = None


class PhotoOut(ORMModel):
    id: str
    session_id: str
    participant_id: str | None = None
    sequence: int
    title: str | None = None
    caption_original: str | None = None
    caption_translated: str | None = None
    narrative: str | None = None
    prompts: dict[str, str] = {}
    status: str
    contains_people: bool
    consent_for_display: bool
    consent_for_publication: bool
    file_path: str | None = None


class PhotoCreate(BaseModel):
    session_id: str
    participant_id: str | None = None
    title: str | None = None
    caption_original: str | None = None
    caption_translated: str | None = None
    narrative: str | None = None
    prompts: dict[str, str] = {}
    contains_people: bool = False
    consent_for_display: bool = False
    consent_for_publication: bool = False


class TurnOut(ORMModel):
    id: str
    order_index: int
    speaker_label: str
    start_ms: int | None = None
    text_original: str | None = None
    text_translated: str | None = None


class CodeOut(ORMModel):
    id: str
    name: str
    definition: str | None = None
    color: str | None = None


# ── lab ────────────────────────────────────────────────────────────────────
class SpecimenOut(ORMModel):
    id: str
    specimen_code: str
    participant_id: str | None = None
    study_id: str | None = None
    specimen_type: str
    container: str | None = None
    volume_ml: float | None = None
    collected_at: datetime | None = None
    status: str
    storage_location: str | None = None
    integrity_flag: str | None = None


class SpecimenCreate(BaseModel):
    specimen_code: str | None = None
    participant_id: str | None = None
    study_id: str | None = None
    site_id: str | None = None
    specimen_type: str
    container: str | None = None
    volume_ml: float | None = None
    collected_at: datetime | None = None
    storage_location: str | None = None


class TestResultOut(ORMModel):
    id: str
    run_id: str
    specimen_id: str | None = None
    participant_id: str | None = None
    analyte: str
    value_numeric: float | None = None
    value_text: str | None = None
    unit: str | None = None
    interpretation: str | None = None
    is_critical: bool
    status: str
    well_position: str | None = None
    released_at: datetime | None = None
    verified_by_id: str | None = None


class TestResultCreate(BaseModel):
    run_id: str
    specimen_id: str | None = None
    participant_id: str | None = None
    analyte: str
    value_numeric: float | None = None
    value_text: str | None = None
    unit: str | None = None
    interpretation: str | None = None
    is_critical: bool = False
    well_position: str | None = None


class AssayRunOut(ORMModel):
    id: str
    run_code: str
    assay_name: str
    status: str
    started_at: datetime | None = None
    completed_at: datetime | None = None
    specimen_count: int
    reagent_lot: str | None = None
    qc_passed: bool | None = None


class AssayRunCreate(BaseModel):
    run_code: str | None = None
    assay_name: str
    study_id: str | None = None
    reagent_lot: str | None = None
    sop_reference: str | None = None


class InventoryItemOut(ORMModel):
    id: str
    name: str
    category: str | None = None
    lot_number: str | None = None
    unit: str
    quantity: float
    minimum_quantity: float
    unit_cost: float | None = None
    expiry_date: date | None = None
    storage_location: str | None = None
    supplier: str | None = None
    lead_time_days: int | None = None


class InventoryItemCreate(BaseModel):
    name: str
    category: str | None = None
    lot_number: str | None = None
    unit: str = "unit"
    quantity: float = 0
    minimum_quantity: float = 0
    unit_cost: float | None = None
    expiry_date: date | None = None
    storage_location: str | None = None
    supplier: str | None = None
    lead_time_days: int | None = None


class StockAdjust(BaseModel):
    delta: float
    reason: str
    reference: str | None = None


# ── operations ─────────────────────────────────────────────────────────────
class GrantOut(ORMModel):
    id: str
    code: str
    title: str
    funder_name: str
    status: str
    amount: float
    currency: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    study_ids: list[str] = []


class GrantCreate(BaseModel):
    code: str
    title: str
    funder_name: str
    status: str = "active"
    amount: float = 0
    currency: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    study_ids: list[str] = []


class PartnerOut(ORMModel):
    id: str
    name: str
    kind: str | None = None
    location: str | None = None
    role: str | None = None
    subaward_amount: float
    disbursed_amount: float
    is_active: bool


class ComplianceOut(ORMModel):
    id: str
    title: str
    kind: str
    reference: str | None = None
    issued_on: date | None = None
    expires_on: date | None = None
    status: str
