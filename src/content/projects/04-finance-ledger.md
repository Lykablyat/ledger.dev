---
title: "Finance Ledger"
order: 4
categories: ["Mobile"]
domainLabel: "Mobile"
status: "Private / Commercial"
year: "2025"
summary: "Offline-first personal finance and Turkish installment (taksit) tracker built in Flutter/Dart with custom GLSL shaders."
tagline: "Surviving Turkish Installments"
stack: ["Flutter", "Dart", "GLSL Shaders", "Offline-First", "Taksit Ledger"]
specs:
  - label: "Source Status"
    value: "Private / Commercial"
  - label: "Domain Model"
    value: "Multi-period taksit amortization"
  - label: "Rendering"
    value: "Flutter/Dart + custom GLSL shaders"
schematic: "finance-ledger"
screenshot: "/projects/finance-ledger.webp"
github: "https://github.com/Lykablyat/financeledger-v1-archived"
githubLabel: "View v1 Archive"
---

## Overview

**Finance Ledger** is an offline-first personal finance mobile application built in Flutter and Dart, modeled specifically around multi-month Turkish credit card installment (**taksit**) schedules and statement closing cycles.

## Key Engineering Decisions

- **Installment Schedule Projection:** Recording an installment purchase generates each monthly obligation across card statement periods so upcoming cash-flow commitments remain explicit without manual spreadsheets.
- **Offline-First Local Truth:** All accounts, cards, and ledger entries stay on the user's device with zero cloud dependency or background account sync.
- **Custom GLSL Fragment Shaders:** Uses Flutter's fragment shader pipeline with custom GLSL programs for hardware-accelerated surface rendering and visual data transitions.

## Availability

The active commercial version is private. The initial v1 codebase is available in the archived GitHub repository.
