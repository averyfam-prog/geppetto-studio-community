"""abrain: read-only snapshot access for trusted hosts (stage 01).

Public API: ``Record``, ``Snapshot`` (``status``/``read``/``search``/
``context``/``close``), ``Citation``, ``SearchHit``, ``CitedRecord``,
``ContextPacket``, ``Status`` and the error hierarchy rooted at
``SnapshotError``. Limits are documented in :mod:`abrain.core`.
"""

import logging

from .core import (
    CitedRecord,
    Citation,
    ContextPacket,
    ContextBudget,
    BudgetedPacket,
    ContextUsage,
    DuplicateRecordError,
    InvalidQueryError,
    InvalidRecordError,
    MissingRecordError,
    Record,
    SearchHit,
    Snapshot,
    SnapshotClosedError,
    SnapshotError,
    Status,
    WrongRevisionError,
)

# Library logging hygiene: stay silent unless the host configures logging,
# so importing abrain (or the optional Hermes adapter) never writes to
# stderr on its own.
logging.getLogger(__name__).addHandler(logging.NullHandler())

__all__ = [
    "CitedRecord",
    "Citation",
    "ContextPacket",
    "ContextBudget",
    "BudgetedPacket",
    "ContextUsage",
    "DuplicateRecordError",
    "InvalidQueryError",
    "InvalidRecordError",
    "MissingRecordError",
    "Record",
    "SearchHit",
    "Snapshot",
    "SnapshotClosedError",
    "SnapshotError",
    "Status",
    "WrongRevisionError",
]