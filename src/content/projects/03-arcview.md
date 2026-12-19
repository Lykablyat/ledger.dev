---
title: "ArcView"
order: 3
categories: ["Systems"]
domainLabel: "Systems · 3D"
status: "Private / Commercial"
year: "2025"
summary: "Pure-Rust IFC/BIM structural pre-check engine (crates/engine) and 3D Bevy/egui viewer (crates/viewer) built to catch architectural-structural conflicts early."
tagline: "Taking Engineers' Jobs"
stack: ["Rust", "Bevy", "egui", "IFC", "BIM"]
specs:
  - label: "Source Status"
    value: "Private / Commercial"
  - label: "Engine Crate"
    value: "crates/engine (IFC/BIM pre-check)"
  - label: "Viewer Crate"
    value: "crates/viewer (Bevy + egui)"
schematic: "arcview"
screenshot: "/projects/arcview.webp"
---

## Overview

**ArcView** is a native Rust desktop workspace for inspecting IFC and BIM building models locally, isolating architectural-structural conflicts before drawings reach downstream coordination or site execution.

## Architecture & Crate Layout

- **Structural Pre-Check Engine (`crates/engine`):** Parses IFC/BIM entities and runs geometric clearance, alignment, and structural rule checks directly in pure Rust without external cloud services.
- **3D Inspection Viewer (`crates/viewer`):** Combines Bevy's 3D rendering pipeline with an `egui` inspection overlay so engineers can orbit assemblies, isolate flagged elements, and review rule findings in context.
- **Local-Only Execution:** All model parsing, pre-check evaluation, and viewport rendering execute on the local workstation to preserve project intellectual property.
