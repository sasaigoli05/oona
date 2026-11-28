from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org, get_current_user
from app.models import ComplianceDocument, Grant, Organization, Partner, Study, User
from app.models.tenancy import AVAILABLE_MODULES
from app.schemas import ComplianceOut, GrantCreate, GrantOut, OrganizationOut, PartnerOut, UserOut

router = APIRouter()


@router.get("/me", response_model=OrganizationOut)
def my_organization(org: Organization = Depends(get_current_org)) -> Organization:
    return org


@router.get("/modules")
def modules(org: Organization = Depends(get_current_org)) -> dict:
    """Which modules exist, and which this tenant has switched on."""
    return {"available": AVAILABLE_MODULES, "enabled": org.enabled_modules}


@router.get("/people", response_model=list[UserOut])
def people(org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    return db.query(User).filter(User.organization_id == org.id).order_by(User.full_name).all()


@router.get("/grants", response_model=list[GrantOut])
def grants(org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    return db.query(Grant).filter(Grant.organization_id == org.id).order_by(Grant.end_date).all()


@router.post("/grants", response_model=GrantOut, status_code=201)
def create_grant(
    payload: GrantCreate,
    org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    grant = Grant(organization_id=org.id, **payload.model_dump())
    db.add(grant)
    db.commit()
    db.refresh(grant)
    return grant


@router.get("/partners", response_model=list[PartnerOut])
def partners(org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    return db.query(Partner).filter(Partner.organization_id == org.id).all()


@router.get("/compliance", response_model=list[ComplianceOut])
def compliance(org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    return (
        db.query(ComplianceDocument)
        .filter(ComplianceDocument.organization_id == org.id)
        .order_by(ComplianceDocument.expires_on)
        .all()
    )
