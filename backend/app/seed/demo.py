"""Seed two tenants.

    base   an empty organisation — what a new client starts from
    demo   a populated public health research institute, so the platform can
           be demonstrated against realistic work: a cervical-cancer screening
           cohort, an adolescent health study, questionnaires, participants,
           IDIs, FGDs, a photovoice project, specimens, assay results,
           inventory, grants and compliance documents.

All of it is synthetic. Every proper noun is deliberately "Example …" — no
invented investigators, villages, funders or partner organisations — so that
nothing here can be mistaken for a real person, place or award. Clinical and
technical terms (hrHPV, cervical swab, haemoglobin, ASHA worker) are real,
because the indicators computed from them have to mean something.

Change DEMO_ORG below to re-brand the demo tenant for a particular client —
nothing else in the codebase names an organisation.

    python -m app.seed.demo            # create if absent
    python -m app.seed.demo --reset    # drop and rebuild
"""
from __future__ import annotations

import argparse
import random
from datetime import date, datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.database import SessionLocal, engine, init_db
from app.core.security import hash_password
from app.models import (
    Aliquot, AssayRun, Base, Code, Codebook, ComplianceDocument, ComplianceStatus,
    Consent, CustodyEvent, CustodyEventType, Deliverable, DeliverableStatus, Expense,
    Grant, GrantStatus, Instrument, InstrumentStatus, InventoryItem, Organization,
    Participant, ParticipantStatus, Partner, Photo, PhotoStatus, QualSession,
    Question, QuestionType, ResultStatus, Role, RunStatus, SessionKind, SessionStatus,
    Site, Specimen, SpecimenStatus, StockMovement, Study, StudySite, StudyStatus,
    Submission, SubmissionStatus, TestResult, Transcript, TranscriptStatus,
    TranscriptTurn, User, Visit, VisitStatus,
)

rng = random.Random(20261128)

# ── the demo tenant. Rename here to re-brand for a client. ─────────────────
DEMO_ORG = dict(
    name="Public Health Research Institute of India",
    slug="demo",
    short_name="PHRII",
    description=(
        "A public health research institute running community-based "
        "cervical-cancer screening and adolescent health studies, with its "
        "own laboratory. All studies, people and records below are examples."
    ),
    country="India",
    timezone="Asia/Kolkata",
    currency="INR",
    default_locale="en",
    locales=["en", "kn"],          # English and Kannada
    primary_color="#B8455A",
)

TEST_LOGIN = ("demo@oona.health", "oona-demo")


def _utc(d: date, hour: int = 9, minute: int = 0) -> datetime:
    return datetime(d.year, d.month, d.day, hour, minute, tzinfo=timezone.utc)


# ───────────────────────────────────────────────────────────────────────────
def seed_base(db: Session) -> Organization:
    """An empty organisation — the blank slate a new client is handed."""
    org = Organization(
        name="New Organisation", slug="base", short_name="Base",
        description="An empty tenant. Nothing has been configured yet.",
        timezone="UTC", currency="USD", default_locale="en", locales=["en"],
    )
    db.add(org)
    db.flush()
    db.add(User(
        organization_id=org.id, email="admin@oona.health", full_name="Platform Admin",
        role=Role.ADMIN, job_title="Administrator",
        hashed_password=hash_password("oona-admin"),
    ))
    return org


def seed_demo(db: Session) -> Organization:
    org = Organization(**DEMO_ORG)
    db.add(org)
    db.flush()

    # ── people ─────────────────────────────────────────────────────────────
    people = {}
    for key, email, name, role, title, fte in [
        ("pi", TEST_LOGIN[0], "Example Investigator", Role.PI, "Principal Investigator", 1.0),
        ("coord", "coordinator@oona.health", "Example Coordinator", Role.RESEARCHER, "Study Coordinator", 1.0),
        ("field1", "field@oona.health", "Example Field Researcher 1", Role.FIELD_STAFF, "Field Researcher", 1.0),
        ("field2", "field2@oona.health", "Example Field Researcher 2", Role.FIELD_STAFF, "Field Researcher", 1.0),
        ("qual", "qual@oona.health", "Example Qualitative Lead", Role.RESEARCHER, "Qualitative Lead", 0.8),
        ("lab", "lab@oona.health", "Example Laboratory Manager", Role.LAB_TECH, "Laboratory Manager", 1.0),
        ("lab2", "lab2@oona.health", "Example Laboratory Technologist", Role.LAB_TECH, "Laboratory Technologist", 1.0),
        ("fin", "finance@oona.health", "Example Finance Manager", Role.FINANCE, "Finance Manager", 1.0),
    ]:
        u = User(
            organization_id=org.id, email=email, full_name=name, role=role,
            job_title=title, fte=fte, hashed_password=hash_password(TEST_LOGIN[1]),
        )
        db.add(u)
        people[key] = u
    db.flush()

    # ── sites ──────────────────────────────────────────────────────────────
    sites = {}
    for code, name, sub, district in [
        ("SITE-01", "Example Site 1", "Urban field area", "Example District"),
        ("SITE-02", "Example Site 2", "Rural field area", "Example District"),
        ("SITE-03", "Example Site 3", "Rural field area", "Example District"),
        ("SITE-04", "Example Site 4", "Rural field area", "Example District"),
    ]:
        s = Site(organization_id=org.id, code=code, name=name, sub_location=sub, district=district)
        db.add(s)
        sites[code] = s
    db.flush()

    # ── studies ────────────────────────────────────────────────────────────
    cxca = Study(
        organization_id=org.id, code="STUDY-01",
        title="Example Study 1 — Cervical Cancer Screening Uptake and Barriers",
        short_title="Example Study 1", design="Mixed-methods prospective cohort",
        status=StudyStatus.ACTIVE, start_date=date(2026, 2, 1), end_date=date(2028, 1, 31),
        target_enrollment=1200, principal_investigator_id=people["pi"].id,
        ethics_reference="IEC/EXAMPLE/001", ethics_expires_on=date(2027, 1, 31),
        arms=["standard outreach", "CHW-supported"],
        visit_schedule=[
            {"code": "baseline", "label": "Baseline", "offset_days": 0, "window_days": 14},
            {"code": "month_6", "label": "Month 6", "offset_days": 182, "window_days": 30},
            {"code": "month_12", "label": "Month 12", "offset_days": 365, "window_days": 30},
        ],
        description=(
            "Example mixed-methods study. Why eligible women do or do not take "
            "up cervical cancer screening, combining a household survey, in-depth "
            "interviews, focus groups and a participatory photovoice component."
        ),
    )
    adol = Study(
        organization_id=org.id, code="STUDY-02",
        title="Example Study 2 — Adolescent Menstrual Health and School Attendance",
        short_title="Example Study 2", design="Cross-sectional with qualitative component",
        status=StudyStatus.ACTIVE, start_date=date(2026, 6, 1), end_date=date(2027, 5, 31),
        target_enrollment=400, principal_investigator_id=people["pi"].id,
        ethics_reference="IEC/EXAMPLE/002", ethics_expires_on=date(2027, 5, 31),
        arms=[],
        visit_schedule=[{"code": "baseline", "label": "Baseline", "offset_days": 0, "window_days": 21}],
        description="Example cross-sectional study. Menstrual health knowledge, practice and school attendance.",
    )
    anc = Study(
        organization_id=org.id, code="STUDY-03",
        title="Example Study 3 — Antenatal Anaemia Follow-up",
        short_title="Example Study 3", design="Longitudinal cohort", status=StudyStatus.DRAFT,
        start_date=date(2027, 1, 1), target_enrollment=300,
        principal_investigator_id=people["pi"].id, arms=[],
        visit_schedule=[], description="Example study in design. Haemoglobin trajectories through pregnancy.",
    )
    db.add_all([cxca, adol, anc])
    db.flush()
    for st in (cxca, adol):
        for s in sites.values():
            db.add(StudySite(study_id=st.id, site_id=s.id))

    # ── questionnaire: the screening survey ────────────────────────────────
    screening = Instrument(
        organization_id=org.id, code="EX-Q1",
        title="Example Questionnaire 1 — Cervical Screening Household Survey",
        study_id=cxca.id, version=1, status=InstrumentStatus.PUBLISHED,
        primary_locale="en", locales=["en", "kn"],
        sections=[{"code": "bg", "label": "Background"}, {"code": "aware", "label": "Awareness"},
                  {"code": "access", "label": "Access and barriers"}],
        description="Administered at the household by a field researcher, offline.",
    )
    db.add(screening)
    db.flush()

    questions = [
        ("age_band", QuestionType.SELECT_ONE, "bg", {"en": "What is your age group?", "kn": "ನಿಮ್ಮ ವಯಸ್ಸಿನ ಗುಂಪು ಯಾವುದು?"},
         [("1", "30–34", "೩೦–೩೪"), ("2", "35–39", "೩೫–೩೯"), ("3", "40–44", "೪೦–೪೪"),
          ("4", "45–49", "೪೫–೪೯"), ("5", "50 and over", "೫೦ ಮತ್ತು ಮೇಲ್ಪಟ್ಟು")], True, {}, None, None),
        ("education", QuestionType.SELECT_ONE, "bg", {"en": "Highest level of schooling completed", "kn": "ಪೂರ್ಣಗೊಳಿಸಿದ ಅತ್ಯುನ್ನತ ಶಿಕ್ಷಣ"},
         [("0", "None", "ಇಲ್ಲ"), ("1", "Primary", "ಪ್ರಾಥಮಿಕ"), ("2", "Secondary", "ಮಾಧ್ಯಮಿಕ"),
          ("3", "Higher secondary or above", "ಹೆಚ್ಚಿನ ಶಿಕ್ಷಣ")], True, {}, None, None),
        ("parity", QuestionType.INTEGER, "bg", {"en": "How many children have you given birth to?", "kn": "ನೀವು ಎಷ್ಟು ಮಕ್ಕಳಿಗೆ ಜನ್ಮ ನೀಡಿದ್ದೀರಿ?"},
         [], True, {"min": 0, "max": 15}, None, None),
        ("heard_screening", QuestionType.SELECT_ONE, "aware", {"en": "Have you heard of cervical cancer screening?", "kn": "ಗರ್ಭಕಂಠದ ಕ್ಯಾನ್ಸರ್ ತಪಾಸಣೆಯ ಬಗ್ಗೆ ಕೇಳಿದ್ದೀರಾ?"},
         [("1", "Yes", "ಹೌದು"), ("0", "No", "ಇಲ್ಲ")], True, {}, None, None),
        ("heard_from", QuestionType.SELECT_MANY, "aware", {"en": "Where did you hear about it?", "kn": "ಎಲ್ಲಿಂದ ಕೇಳಿದಿರಿ?"},
         [("1", "ASHA worker", "ಆಶಾ ಕಾರ್ಯಕರ್ತೆ"), ("2", "Health facility", "ಆರೋಗ್ಯ ಕೇಂದ್ರ"),
          ("3", "Family or neighbour", "ಕುಟುಂಬ ಅಥವಾ ನೆರೆಹೊರೆ"), ("4", "Radio or television", "ರೇಡಿಯೋ ಅಥವಾ ದೂರದರ್ಶನ")],
         False, {}, "heard_screening == '1'", None),
        ("ever_screened", QuestionType.SELECT_ONE, "aware", {"en": "Have you ever been screened?", "kn": "ನೀವು ಎಂದಾದರೂ ತಪಾಸಣೆ ಮಾಡಿಸಿಕೊಂಡಿದ್ದೀರಾ?"},
         [("1", "Yes", "ಹೌದು"), ("0", "No", "ಇಲ್ಲ")], True, {}, None, None),
        ("provider_rec", QuestionType.SELECT_ONE, "access", {"en": "Has a health worker ever recommended screening to you?", "kn": "ಆರೋಗ್ಯ ಕಾರ್ಯಕರ್ತರು ಎಂದಾದರೂ ತಪಾಸಣೆಯನ್ನು ಶಿಫಾರಸು ಮಾಡಿದ್ದಾರೆಯೇ?"},
         [("2", "Yes, and they explained it", "ಹೌದು, ವಿವರಿಸಿದರು"), ("1", "Yes, briefly", "ಹೌದು, ಸಂಕ್ಷಿಪ್ತವಾಗಿ"),
          ("0", "No", "ಇಲ್ಲ")], True, {}, None, None),
        ("distance_km", QuestionType.DECIMAL, "access", {"en": "How far is the nearest screening facility (km)?", "kn": "ಹತ್ತಿರದ ತಪಾಸಣಾ ಕೇಂದ್ರ ಎಷ್ಟು ದೂರ (ಕಿಮೀ)?"},
         [], True, {"min": 0, "max": 80, "unit": "km"}, None, None),
        ("main_barrier", QuestionType.SELECT_ONE, "access", {"en": "What is the main thing preventing you from being screened?", "kn": "ತಪಾಸಣೆಗೆ ಮುಖ್ಯ ಅಡ್ಡಿ ಏನು?"},
         [("1", "Travel time or cost", "ಪ್ರಯಾಣದ ಸಮಯ ಅಥವಾ ವೆಚ್ಚ"), ("2", "Cannot leave work or home", "ಕೆಲಸ ಬಿಡಲಾಗದು"),
          ("3", "Fear or embarrassment", "ಭಯ ಅಥವಾ ಮುಜುಗರ"), ("4", "Did not know it was needed", "ಅಗತ್ಯ ಎಂದು ತಿಳಿದಿರಲಿಲ್ಲ"),
          ("5", "Nothing", "ಏನೂ ಇಲ್ಲ")], False, {}, "ever_screened == '0'", None),
        ("awareness_score", QuestionType.CALCULATE, "aware", {"en": "Awareness score (calculated)", "kn": ""},
         [], False, {}, None, "int(heard_screening) + int(provider_rec)"),
    ]
    for i, (code, qtype, section, label, opts, required, validation, condition, calc) in enumerate(questions):
        db.add(Question(
            instrument_id=screening.id, code=code, type=qtype, order_index=i, section=section,
            label=label, required=required, validation=validation, condition=condition,
            calculation=calc,
            options=[{"value": v, "label": {"en": en, "kn": kn}} for v, en, kn in opts],
        ))

    adol_form = Instrument(
        organization_id=org.id, code="EX-Q2",
        title="Example Questionnaire 2 — Adolescent Menstrual Health Survey",
        study_id=adol.id, version=1, status=InstrumentStatus.DRAFT,
        primary_locale="en", locales=["en", "kn"],
        sections=[{"code": "bg", "label": "Background"}, {"code": "mh", "label": "Menstrual health"}],
        description="Школ-based survey. Draft — not yet translated into Kannada.".replace("Школ", "School"),
    )
    db.add(adol_form)
    db.flush()
    for i, (code, qtype, label_en, label_kn, opts, required) in enumerate([
        ("age", QuestionType.INTEGER, "How old are you?", "ನಿಮಗೆ ಎಷ್ಟು ವಯಸ್ಸು?", [], True),
        ("school_grade", QuestionType.SELECT_ONE, "Which class are you in?", "ಯಾವ ತರಗತಿ?",
         [("8", "8th", "೮"), ("9", "9th", "೯"), ("10", "10th", "೧೦")], True),
        ("missed_school", QuestionType.SELECT_ONE, "Have you missed school because of your period?", "",
         [("1", "Yes", ""), ("0", "No", "")], True),
        ("product_access", QuestionType.SELECT_ONE, "Can you get sanitary products when you need them?", "",
         [("2", "Always", ""), ("1", "Sometimes", ""), ("0", "Rarely or never", "")], True),
    ]):
        db.add(Question(
            instrument_id=adol_form.id, code=code, type=qtype, order_index=i, section="mh",
            label={"en": label_en, **({"kn": label_kn} if label_kn else {})},
            required=required,
            options=[{"value": v, "label": {"en": en, **({"kn": kn} if kn else {})}} for v, en, kn in opts],
            validation={"min": 10, "max": 19} if code == "age" else {},
        ))

    # ── participants, visits, consent, submissions ─────────────────────────
    participants: list[Participant] = []
    site_keys = list(sites)
    start = date(2026, 2, 10)
    for i in range(1, 181):
        enrolled = start + timedelta(days=int(i * 1.5))
        if enrolled > date(2026, 11, 20):
            enrolled = date(2026, 11, 20) - timedelta(days=rng.randint(0, 30))
        site = sites[site_keys[i % len(site_keys)]]
        p = Participant(
            organization_id=org.id, participant_code=f"EX-{i:04d}", study_id=cxca.id,
            site_id=site.id, status=ParticipantStatus.ACTIVE if i % 11 else ParticipantStatus.COMPLETED,
            arm=cxca.arms[i % 2], enrolled_on=enrolled,
            household_code=f"HH-{1000 + i // 3}",
            demographics={
                "age_band": rng.choice(["30-34", "35-39", "40-44", "45-49", "50+"]),
                "education": rng.choice(["none", "primary", "secondary", "higher"]),
                "residence": "urban" if site.code == "SITE-01" else "rural",
                "parity": rng.randint(0, 5),
            },
        )
        db.add(p)
        participants.append(p)
    db.flush()

    for p in participants:
        for purpose, channel in [("participation", "in_person"), ("followup", "in_person"),
                                 ("specimen_storage", None), ("phone_contact", "phone")]:
            granted = not (purpose == "phone_contact" and rng.random() < 0.22)
            db.add(Consent(participant_id=p.id, purpose=purpose, channel=channel,
                           granted=granted, granted_on=p.enrolled_on if granted else None,
                           recorded_by_id=people["field1"].id))
        db.add(Visit(participant_id=p.id, study_id=cxca.id, visit_code="baseline",
                     scheduled_for=p.enrolled_on, completed_at=_utc(p.enrolled_on, 10),
                     status=VisitStatus.COMPLETED, conducted_by_id=people["field1"].id))
        m6 = p.enrolled_on + timedelta(days=182)
        if m6 <= date.today():
            done = rng.random() < 0.86
            db.add(Visit(participant_id=p.id, study_id=cxca.id, visit_code="month_6",
                         scheduled_for=m6, completed_at=_utc(m6, 11) if done else None,
                         status=VisitStatus.COMPLETED if done else VisitStatus.MISSED,
                         conducted_by_id=people["field2"].id))

    for p in participants:
        heard = "1" if rng.random() < 0.71 else "0"
        screened = "1" if (heard == "1" and rng.random() < 0.46) else "0"
        prov = rng.choice(["0", "1", "2"]) if heard == "1" else "0"
        dist = round(rng.uniform(0.5, 6) if p.demographics["residence"] == "urban"
                     else rng.uniform(4, 24), 1)
        data = {
            "age_band": str(["30-34", "35-39", "40-44", "45-49", "50+"].index(p.demographics["age_band"]) + 1),
            "education": str(["none", "primary", "secondary", "higher"].index(p.demographics["education"])),
            "parity": p.demographics["parity"],
            "heard_screening": heard,
            "ever_screened": screened,
            "provider_rec": prov,
            "distance_km": dist,
            "awareness_score": int(heard) + int(prov),
        }
        if heard == "1":
            data["heard_from"] = rng.sample(["1", "2", "3", "4"], k=rng.randint(1, 2))
        if screened == "0":
            data["main_barrier"] = rng.choice(["1", "1", "2", "3", "4", "5"])
        # Real fieldwork has missing items — refusals, interruptions, a question
        # the respondent could not answer. A seed with 100% completeness would
        # make the completeness indicator look decorative rather than live.
        for field, p_missing in (("parity", 0.04), ("distance_km", 0.08), ("education", 0.02)):
            if rng.random() < p_missing:
                data.pop(field, None)
        db.add(Submission(
            organization_id=org.id, study_id=cxca.id, participant_id=p.id,
            instrument_id=screening.id, instrument_version=1,
            collected_by_id=people["field1"].id, collected_at=_utc(p.enrolled_on, 10),
            received_at=_utc(p.enrolled_on, 18), device_id=f"tab-{(hash(p.id) % 6) + 1:02d}",
            duration_seconds=rng.randint(900, 2400), locale="kn",
            status=SubmissionStatus.RECEIVED, data=data,
        ))

    # ── qualitative: IDI, FGD and photovoice ───────────────────────────────
    codebook = Codebook(organization_id=org.id, name="Example codebook — screening barriers",
                        study_id=cxca.id, version=2,
                        description="Illustrative codebook, developed inductively from example interviews.")
    db.add(codebook)
    db.flush()
    codes = {}
    for name, definition, color in [
        ("PROVIDER-SILENCE", "Clinical contact where screening was never raised", "#DE5F30"),
        ("TRAVEL-BURDEN", "Distance, cost or time away from work or home", "#C9821A"),
        ("FEAR-PAIN", "Fear of the procedure, of pain, or of the result", "#C24C86"),
        ("EMBARRASSMENT", "Modesty, shame, or not wanting a male provider", "#6C6FD8"),
        ("FAMILY-PERMISSION", "Needing a husband's or mother-in-law's agreement", "#5C9128"),
        ("ASHA-TRUST", "Trust in the community health worker as a source", "#0F8F80"),
    ]:
        c = Code(codebook_id=codebook.id, name=name, definition=definition, color=color)
        db.add(c)
        codes[name] = c
    db.flush()

    idi = QualSession(
        organization_id=org.id, code="IDI-001", kind=SessionKind.IDI,
        title="Example interview — never-screened participant", study_id=cxca.id,
        site_id=sites["SITE-03"].id, status=SessionStatus.CODING,
        conducted_on=date(2026, 10, 14), duration_seconds=2184, locale="kn",
        facilitator_id=people["qual"].id, participant_count=1,
        audio_retention_until=date(2028, 10, 14),
        guide_reference="Example IDI guide v1",
        summary="Example summary. Illustrates how an interview record, its transcript and its codes hang together — not a real interview.",
    )
    fgd = QualSession(
        organization_id=org.id, code="FGD-001", kind=SessionKind.FGD,
        title="Example focus group — participants aged 40–49", study_id=cxca.id,
        site_id=sites["SITE-04"].id, status=SessionStatus.REVIEW,
        conducted_on=date(2026, 11, 3), duration_seconds=4620, locale="kn",
        facilitator_id=people["qual"].id, note_taker_id=people["coord"].id, participant_count=9,
        guide_reference="Example FGD guide v1",
        summary="Example summary. Shows how a group session is recorded alongside its participant count and facilitator — not a real discussion.",
    )
    pv = QualSession(
        organization_id=org.id, code="PV-001", kind=SessionKind.PHOTOVOICE,
        title="Example photovoice project — barriers to screening", study_id=cxca.id,
        site_id=sites["SITE-02"].id, status=SessionStatus.CODING,
        conducted_on=date(2026, 10, 28), locale="kn",
        facilitator_id=people["qual"].id, participant_count=8,
        guide_reference="SHOWeD prompts v1",
        summary="Example project. Shows per-image consent driving what may be displayed or published — the images themselves are placeholders.",
    )
    db.add_all([idi, fgd, pv])
    db.flush()

    tr = Transcript(session_id=idi.id, version=2, status=TranscriptStatus.REVIEWED,
                    source_locale="kn", target_locale="en", redaction_count=4,
                    reviewed_by_id=people["qual"].id)
    db.add(tr)
    db.flush()
    for i, (speaker, ms, kn, en) in enumerate([
        ("Facilitator", 838000, "ಉದಾಹರಣೆ ಪ್ರಶ್ನೆ ೧.", "Example question 1 — opening prompt from the interview guide."),
        ("Participant", 862000, "ಉದಾಹರಣೆ ಉತ್ತರ ೧.",
         "Example response 1 — illustrating a turn coded to PROVIDER-SILENCE."),
        ("Facilitator", 906000, "ಉದಾಹರಣೆ ಪ್ರಶ್ನೆ ೨.", "Example question 2 — follow-up probe."),
        ("Participant", 915000, "ಉದಾಹರಣೆ ಉತ್ತರ ೨.",
         "Example response 2 — illustrating a turn coded to ASHA-TRUST."),
        ("Participant", 1042000, "ಉದಾಹರಣೆ ಉತ್ತರ ೩.",
         "Example response 3 — illustrating a turn coded to TRAVEL-BURDEN."),
    ]):
        db.add(TranscriptTurn(transcript_id=tr.id, order_index=i, speaker_label=speaker,
                              start_ms=ms, text_original=kn, text_translated=en))

    # The last two contain people: one has no display consent and is therefore
    # held in review, which is the rule this example exists to demonstrate.
    photo_specs = [
        ("Example photograph 1", "ಉದಾಹರಣೆ ಚಿತ್ರ ೧",
         "Example narrative 1 — no people in frame, cleared for display and publication.",
         False, True, True, PhotoStatus.APPROVED),
        ("Example photograph 2", "ಉದಾಹರಣೆ ಚಿತ್ರ ೨",
         "Example narrative 2 — no people in frame, cleared for display and publication.",
         False, True, True, PhotoStatus.APPROVED),
        ("Example photograph 3", "ಉದಾಹರಣೆ ಚಿತ್ರ ೩",
         "Example narrative 3 — no people in frame, cleared for display and publication.",
         False, True, True, PhotoStatus.APPROVED),
        ("Example photograph 4", "ಉದಾಹರಣೆ ಚಿತ್ರ ೪",
         "Example narrative 4 — identifiable people, no display consent recorded, so it is held in review.",
         True, False, False, PhotoStatus.REVIEW),
        ("Example photograph 5", "ಉದಾಹರಣೆ ಚಿತ್ರ ೫",
         "Example narrative 5 — identifiable people, display consent recorded but publication withheld.",
         True, True, False, PhotoStatus.APPROVED),
    ]
    for i, (title, kn_caption, narrative, people_in, display, publish, status) in enumerate(photo_specs, start=1):
        db.add(Photo(
            session_id=pv.id, participant_id=participants[i].id, sequence=i, title=title,
            caption_original=kn_caption, caption_translated=title, narrative=narrative,
            prompts={
                "What do you See here?": narrative.split(".")[0] + ".",
                "What is really Happening?": "A practical barrier, not a lack of willingness.",
                "How does this relate to Our lives?": "Most women here face the same thing.",
            },
            contains_people=people_in, consent_for_display=display,
            consent_for_publication=publish, status=status,
            reviewed_by_id=people["qual"].id if status != PhotoStatus.REVIEW else None,
        ))

    # ── laboratory ─────────────────────────────────────────────────────────
    run = AssayRun(
        organization_id=org.id, run_code="RUN-EX-001", assay_name="HPV DNA (hrHPV)",
        study_id=cxca.id, status=RunStatus.IN_PROGRESS, operator_id=people["lab"].id,
        started_at=datetime.now(timezone.utc) - timedelta(hours=4),
        instrument_asset="TC-01", reagent_lot="LOT-EX-01", sop_reference="Example SOP-LAB-01 v1",
        control_results=[{"control": "positive", "expected": "Ct 24-28", "observed": "Ct 25.9", "pass": True},
                         {"control": "negative", "expected": "none", "observed": "none", "pass": True}],
        qc_passed=True,
    )
    db.add(run)
    db.flush()

    for i, p in enumerate(participants[:48]):
        collected = _utc(p.enrolled_on, 10, 20)
        sp = Specimen(
            organization_id=org.id, specimen_code=f"SAMPLE-{i + 1:04d}",
            participant_id=p.id, study_id=cxca.id, site_id=p.site_id,
            specimen_type="Cervical swab", container="Transport medium 2 mL",
            volume_ml=2.0, collected_at=collected, collected_by_id=people["field1"].id,
            received_at=collected + timedelta(hours=5),
            status=SpecimenStatus.IN_ANALYSIS if i < 24 else SpecimenStatus.STORED,
            storage_location=f"FRZ-01 / {chr(65 + i // 9)}{i % 9 + 1}",
            retention_until=date(2029, 12, 31),
        )
        db.add(sp)
        db.flush()
        for etype, offset, loc in [
            (CustodyEventType.COLLECTED, 0, "Household"),
            (CustodyEventType.SHIPPED, 3, "Field vehicle"),
            (CustodyEventType.RECEIVED, 5, "Laboratory reception"),
            (CustodyEventType.ACCESSIONED, 5.4, "Laboratory"),
            (CustodyEventType.STORED, 6, sp.storage_location),
        ]:
            db.add(CustodyEvent(specimen_id=sp.id, event_type=etype,
                                occurred_at=collected + timedelta(hours=offset),
                                actor_id=people["lab"].id, location=loc,
                                temperature_c=4.2 if etype == CustodyEventType.SHIPPED else None))
        db.add(Aliquot(specimen_id=sp.id, aliquot_code=f"{sp.specimen_code}-A",
                       aliquot_type="Primary", volume_ml=1.2,
                       storage_location=sp.storage_location, is_reserved=False))
        db.add(Aliquot(specimen_id=sp.id, aliquot_code=f"{sp.specimen_code}-B",
                       aliquot_type="Reserve", volume_ml=0.8,
                       storage_location=sp.storage_location, is_reserved=True))

        if i < 24:
            positive = rng.random() < 0.09
            db.add(TestResult(
                run_id=run.id, specimen_id=sp.id, participant_id=p.id,
                analyte="hrHPV", value_text="Detected" if positive else "Not detected",
                interpretation="HPV16" if positive and rng.random() < 0.5 else ("Other hrHPV" if positive else "Negative"),
                is_critical=positive, well_position=f"{chr(65 + i // 12)}{i % 12 + 1}",
                entered_by_id=people["lab2"].id,
                status=ResultStatus.RELEASED if i < 16 else ResultStatus.ENTERED,
                verified_by_id=people["lab"].id if i < 16 else None,
                # Turnaround is reported as an indicator, so it has to be measured
                # from collection — not from today, which would make every result
                # look months old regardless of how fast the lab actually worked.
                released_at=collected + timedelta(days=rng.randint(4, 11),
                                                  hours=rng.randint(0, 9)) if i < 16 else None,
            ))
    run.specimen_count = 24

    inventory = [
        ("HPV DNA extraction kit", "Reagent", "LOT-EX-01", "kit", 4, 3, 41000, date(2027, 8, 31), "Cold room A", "Example Supplier A", 21),
        ("Cervical swab collection kit", "Consumable", "LOT-EX-02", "kit", 620, 200, 85, date(2027, 11, 30), "Dry store", "Example Supplier B", 10),
        ("Transport medium 2 mL", "Consumable", "LOT-EX-03", "vial", 480, 150, 62, date(2027, 4, 30), "Cold room A", "Example Supplier A", 14),
        ("Cryovials 2 mL", "Consumable", "LOT-EX-04", "box of 100", 18, 6, 1850, date(2027, 1, 14), "Dry store", "Example Supplier C", 12),
        ("Pipette tips 200 µL", "Consumable", "LOT-EX-05", "rack", 9, 12, 740, None, "Dry store", "Example Supplier C", 7),
        ("Haemoglobin cuvettes", "Consumable", "LOT-EX-06", "box of 200", 14, 5, 2400, date(2027, 9, 30), "Dry store", "Example Supplier B", 10),
        ("Nitrile gloves (M)", "Consumable", "LOT-EX-07", "box of 100", 42, 15, 410, None, "Dry store", "Example Supplier B", 5),
    ]
    for name, cat, lot, unit, qty, minq, cost, expiry, loc, supplier, lead in inventory:
        item = InventoryItem(
            organization_id=org.id, name=name, category=cat, lot_number=lot, unit=unit,
            quantity=qty, minimum_quantity=minq, unit_cost=cost, expiry_date=expiry,
            storage_location=loc, supplier=supplier, lead_time_days=lead,
        )
        db.add(item)
        db.flush()
        for d in range(8):
            when = datetime.now(timezone.utc) - timedelta(days=d * 7 + 2)
            used = -rng.randint(1, 3) if qty < 50 else -rng.randint(8, 30)
            db.add(StockMovement(item_id=item.id, delta=used, reason="Issued to run",
                                 reference=f"RUN-EX-{(d % 4) + 1:03d}", occurred_at=when,
                                 actor_id=people["lab"].id))

    # ── operations ─────────────────────────────────────────────────────────
    grants_spec = [
        ("GRANT-01", "Example Grant 1 — cervical screening uptake", "Example Funder A",
         GrantStatus.ACTIVE, 18_500_000, date(2026, 1, 1), date(2028, 1, 31), [cxca.id]),
        ("GRANT-02", "Example Grant 2 — adolescent health pilot", "Example Funder B",
         GrantStatus.ACTIVE, 4_200_000, date(2026, 5, 1), date(2027, 5, 31), [adol.id]),
        ("GRANT-03", "Example Grant 3 — core institutional support", "Example Funder C",
         GrantStatus.ACTIVE, 6_000_000, date(2025, 4, 1), date(2027, 3, 31), []),
        ("GRANT-04", "Example Grant 4 — antenatal anaemia cohort", "Example Funder D",
         GrantStatus.SUBMITTED, 9_800_000, date(2027, 4, 1), date(2030, 3, 31), [anc.id]),
    ]
    grant_objs = {}
    for code, title, funder, status, amount, sd, ed, study_ids in grants_spec:
        g = Grant(organization_id=org.id, code=code, title=title, funder_name=funder,
                  status=status, amount=amount, currency="INR", start_date=sd, end_date=ed,
                  study_ids=study_ids)
        db.add(g)
        grant_objs[code] = g
    db.flush()

    for code, title, kind, due, status in [
        ("GRANT-01", "Annual narrative and financial report", "narrative", date(2026, 12, 31), DeliverableStatus.IN_PROGRESS),
        ("GRANT-01", "De-identified baseline dataset", "dataset", date(2027, 2, 28), DeliverableStatus.NOT_STARTED),
        ("GRANT-01", "Mid-term community dissemination", "event", date(2027, 6, 30), DeliverableStatus.NOT_STARTED),
        ("GRANT-02", "Pilot findings summary", "narrative", date(2027, 6, 30), DeliverableStatus.NOT_STARTED),
        ("GRANT-03", "Audited statement", "financial", date(2026, 9, 30), DeliverableStatus.SUBMITTED),
    ]:
        db.add(Deliverable(grant_id=grant_objs[code].id, title=title, kind=kind,
                           due_date=due, status=status, owner_id=people["fin"].id))

    for month in range(1, 12):
        for cost_center, category, base in [
            ("PROG-01", "personnel", 420_000), ("PROG-01", "field", 260_000),
            ("LAB-01", "laboratory", 180_000), ("CORE", "overhead", 95_000),
        ]:
            db.add(Expense(
                organization_id=org.id, grant_id=grant_objs["GRANT-01"].id,
                cost_center=cost_center, category=category,
                amount=base + rng.randint(-25_000, 25_000),
                incurred_on=date(2026, month, 28), description=f"{category.title()} — period {month}",
            ))

    for name, kind, location, role, amount, disbursed in [
        ("Example Partner 1", "cbo", "Example Site 3", "Community mobilisation and ASHA liaison", 1_200_000, 760_000),
        ("Example Partner 2", "university", "Example District", "Colposcopy referral and training", 900_000, 540_000),
        ("Example Partner 3", "government", "Example Site 4", "Facility access and referral pathway", 400_000, 400_000),
    ]:
        db.add(Partner(organization_id=org.id, name=name, kind=kind, location=location,
                       role=role, subaward_amount=amount, disbursed_amount=disbursed,
                       grant_id=grant_objs["GRANT-01"].id))

    for title, kind, ref, issued, expires, lead, status in [
        ("Ethics approval — Example Study 1", "ethics", "IEC/EXAMPLE/001",
         date(2026, 1, 20), date(2027, 1, 31), 70, ComplianceStatus.CURRENT),
        ("Ethics approval — Example Study 2", "ethics", "IEC/EXAMPLE/002",
         date(2026, 5, 12), date(2027, 5, 31), 70, ComplianceStatus.CURRENT),
        ("Data protection policy", "policy", "POL-EXAMPLE-01", date(2025, 9, 1), date(2026, 12, 31), 30, ComplianceStatus.DUE),
        ("Society registration certificate", "registration", "REG/EXAMPLE/001",
         date(2024, 4, 1), date(2027, 3, 31), 60, ComplianceStatus.CURRENT),
        ("Laboratory biosafety certificate", "registration", "BSL/EXAMPLE/001",
         date(2026, 2, 1), date(2027, 1, 31), 45, ComplianceStatus.CURRENT),
    ]:
        db.add(ComplianceDocument(
            organization_id=org.id, title=title, kind=kind, reference=ref,
            issued_on=issued, expires_on=expires, renewal_lead_days=lead,
            owner_id=people["coord"].id, status=status,
        ))

    return org


def run(reset: bool = False) -> None:
    if reset:
        Base.metadata.drop_all(bind=engine)
    init_db()
    db = SessionLocal()
    try:
        if db.query(Organization).count():
            print("Organisations already exist — pass --reset to rebuild.")
            return
        base = seed_base(db)
        demo = seed_demo(db)
        db.commit()
        print(f"Seeded '{base.slug}' (empty) and '{demo.slug}' ({demo.name}).")
        print(f"\n  Test login:  {TEST_LOGIN[0]}  /  {TEST_LOGIN[1]}")
        print(f"  Admin login: admin@oona.health  /  oona-admin   (empty tenant)\n")
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed Oona demo data")
    parser.add_argument("--reset", action="store_true", help="drop all tables first")
    run(**vars(parser.parse_args()))
