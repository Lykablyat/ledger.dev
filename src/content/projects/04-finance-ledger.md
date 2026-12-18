---
title: "Finance Ledger"
order: 4
categories: ["Mobile"]
domainLabel: "Mobile"
status: "Production Personal Tool"
year: "2025"
summary: "Offline-first personal finance engine engineered specifically around multi-month Turkish credit card installment (taksit) schedules and local SQLite truth."
stack: ["Mobile", "SQLite", "Offline-First", "Deterministic Ledger"]
specs:
  - label: "Storage"
    value: "Local-first relational ledger"
  - label: "Domain Model"
    value: "Multi-period taksit amortization"
  - label: "Network Dependency"
    value: "Zero (100% offline capable)"
schematic: "finance-ledger"
github: "https://github.com/Lykablyat"
---

## Overview

Standard budgeting apps break down when everyday purchases split across 3, 6, 9, or 12 overlapping monthly **taksit** (installment) cycles across multiple cards. **Finance Ledger** models forward cash-flow commitments directly as immutable ledger entries.

## Key Engineering Decisions

- **Double-Entry Installment Projection:** Creating an installment purchase generates exact future statement obligations tied to each card's closing day, exposing real disposable cash flow months ahead without manual spreadsheets.
- **Offline-First & Zero Telemetry:** Every transaction stays on-device inside an ACID-backed local database—instant startup, zero cloud sync conflicts, and complete financial privacy.
- **Fast Entry Ergonomics:** Engineered around minimal tap paths for recurring expense capture, category splits, and rapid monthly reconciliation.
