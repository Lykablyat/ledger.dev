---
title: "Aegis-Bio"
order: 1
categories: ["Systems", "Embedded"]
domainLabel: "Systems · Embedded"
status: "Public · 1st Place & Global Nominee"
year: "2024"
summary: "Pure-Rust astronaut biometric telemetry suite built with egui, tokio, and rusqlite, compiling to both desktop and mobile targets."
tagline: "NASA Space Apps 1st Place & Global Nominee"
highlight: "NASA Space Apps 1st Place & Global Nominee"
stack: ["Rust", "egui", "tokio", "rusqlite", "Desktop & Mobile"]
specs:
  - label: "Recognition"
    value: "NASA Space Apps 1st & Global Nominee"
  - label: "Core Stack"
    value: "Pure Rust (egui, tokio, rusqlite)"
  - label: "Targets"
    value: "Desktop & Mobile"
schematic: "aegis-bio"
github: "https://github.com/Lykablyat/aegis-bio"
---

## Overview

**Aegis-Bio** is a pure-Rust astronaut biometric telemetry suite designed to ingest, persist, and inspect physiological sensor streams during mission simulations. The shared Rust core compiles directly to both desktop and mobile targets without a separate web or bridge runtime.

## Architecture & Systems Decisions

- **Async Telemetry Ingestion (`tokio`):** Sensor streams, threshold checks, and alert states run asynchronously over typed channels so incoming telemetry never blocks frame rendering.
- **Local Telemetry Persistence (`rusqlite`):** Biometric readings and anomaly events are written to an embedded SQLite database on-device for deterministic replay and offline post-mission review.
- **Cross-Target Immediate UI (`egui`):** The operator console renders high-contrast vital readouts, margin thresholds, and fault markers through a single Rust UI codebase shared across desktop and mobile builds.

## Outcome

Awarded **1st Place** regionally and selected as a **Global Nominee** at the NASA International Space Apps Challenge.
