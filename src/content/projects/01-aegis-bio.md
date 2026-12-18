---
title: "Aegis-Bio"
order: 1
categories: ["Systems", "Embedded"]
domainLabel: "Systems · Embedded"
status: "1st Place & Global Nominee"
year: "2024"
summary: "Biological mission telemetry & radiation-resilience simulation core built for deep-space life-support validation. Awarded 1st Place & Global Nominee at NASA Space Apps."
highlight: "NASA Space Apps 1st Place & Global Nominee"
stack: ["Rust", "Embedded Telemetry", "Deterministic Sim", "egui"]
specs:
  - label: "Recognition"
    value: "NASA Space Apps 1st & Global Nominee"
  - label: "Runtime"
    value: "Deterministic Rust state machine"
  - label: "Telemetry"
    value: "Real-time bio-sensor fault injection"
schematic: "aegis-bio"
github: "https://github.com/Lykablyat"
---

## Overview

**Aegis-Bio** was engineered to model, monitor, and stress-test closed-loop biological payloads under simulated orbital radiation and thermal drift. Rather than treating telemetry as passive charts, the system runs a deterministic fault-injection engine coupled to live threshold invariants.

## Architecture & Systems Decisions

- **Deterministic State Loop:** Sensor ingestion, dose integration, and actuator response run inside a fixed-timestep Rust pipeline so every mission anomaly can be replayed bit-for-bit from a recorded telemetry log.
- **Fault-Isolation Boundary:** Subsystems communicate over typed message channels with strict timeout budgets; degraded sensor streams transition cleanly into fallback estimation instead of stalling the operator console.
- **Operator-First Telemetry UI:** Designed with high-contrast field-instrument legibility—prioritizing immediate fault vectors, margin-to-threshold readouts, and recovery checklists over decorative dashboards.

## Outcome

Selected **1st Place** regionally and advanced as a **Global Nominee** at the NASA International Space Apps Challenge.
