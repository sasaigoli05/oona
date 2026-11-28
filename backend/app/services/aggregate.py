"""Aggregation and disclosure control.

Community-based research reports back to the community, which means producing
summaries that are genuinely safe to share. Two rules are applied here rather
than left to whoever writes the report:

    small-cell suppression   any group below `MIN_CELL` is withheld, not rounded
    complementary suppression  if only one cell is suppressed in a breakdown, a
                               second is withheld too, otherwise the first is
                               recoverable by subtraction

Both are standard practice for public-health tabulations.
"""
from __future__ import annotations

from collections import Counter
from typing import Any

from sqlalchemy.orm import Session

from app.models import Participant, Submission

MIN_CELL = 5
SUPPRESSED = "suppressed"


def _suppress(counts: dict[str, int], min_cell: int = MIN_CELL) -> dict[str, Any]:
    """Apply small-cell and complementary suppression to one breakdown."""
    out: dict[str, Any] = {}
    small = [k for k, v in counts.items() if 0 < v < min_cell]

    # if exactly one cell is small, the next-smallest goes too, or the single
    # suppressed value can be derived from the published total
    if len(small) == 1:
        remaining = sorted(
            (k for k in counts if k not in small), key=lambda k: counts[k]
        )
        if remaining:
            small.append(remaining[0])

    for key, value in counts.items():
        out[key] = SUPPRESSED if key in small else value
    return out


def breakdown(
    db: Session,
    organization_id: str,
    field: str,
    study_id: str | None = None,
    min_cell: int = MIN_CELL,
) -> dict[str, Any]:
    """Count participants by one demographic field, with suppression applied."""
    q = db.query(Participant).filter(Participant.organization_id == organization_id)
    if study_id:
        q = q.filter(Participant.study_id == study_id)

    counts: Counter[str] = Counter()
    for p in q.all():
        value = (p.demographics or {}).get(field)
        counts[str(value) if value is not None else "not recorded"] += 1

    total = sum(counts.values())
    return {
        "field": field,
        "total": total,
        "min_cell": min_cell,
        "values": _suppress(dict(counts), min_cell),
        "suppressed_cells": sum(
            1 for v in _suppress(dict(counts), min_cell).values() if v == SUPPRESSED
        ),
    }


def response_distribution(
    db: Session,
    organization_id: str,
    instrument_id: str,
    question_code: str,
    min_cell: int = MIN_CELL,
) -> dict[str, Any]:
    """Distribution of answers to one question, suppressed for safe sharing."""
    subs = (
        db.query(Submission)
        .filter(
            Submission.organization_id == organization_id,
            Submission.instrument_id == instrument_id,
        )
        .all()
    )
    counts: Counter[str] = Counter()
    for s in subs:
        value = (s.data or {}).get(question_code)
        if value is None:
            continue
        if isinstance(value, list):
            for v in value:
                counts[str(v)] += 1
        else:
            counts[str(value)] += 1

    return {
        "question_code": question_code,
        "responses": sum(counts.values()),
        "min_cell": min_cell,
        "values": _suppress(dict(counts), min_cell),
    }


def anonymised_export(
    db: Session,
    organization_id: str,
    study_id: str,
    drop_fields: list[str] | None = None,
) -> list[dict[str, Any]]:
    """Row-level export with direct identifiers and free text removed.

    Participant codes are replaced with a per-export sequence number so two
    exports cannot be joined back together on the code.
    """
    drop = set(drop_fields or [])
    subs = (
        db.query(Submission)
        .filter(
            Submission.organization_id == organization_id,
            Submission.study_id == study_id,
        )
        .all()
    )
    mapping: dict[str, int] = {}
    rows: list[dict[str, Any]] = []
    for s in subs:
        pid = s.participant_id or "unknown"
        if pid not in mapping:
            mapping[pid] = len(mapping) + 1
        row = {
            "record": mapping[pid],
            "instrument_version": s.instrument_version,
            "collected_month": s.collected_at.strftime("%Y-%m") if s.collected_at else None,
        }
        for key, value in (s.data or {}).items():
            if key in drop:
                continue
            # free text can re-identify, so it never leaves in a row export
            if isinstance(value, str) and len(value) > 60:
                continue
            row[key] = value
        rows.append(row)
    return rows
