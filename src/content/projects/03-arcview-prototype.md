---
title: "ArcView Prototype"
order: 3
categories: ["Systems"]
domainLabel: "Systems · 3D"
status: "Engineering Prototype"
year: "2025"
summary: "AI-assisted CAD/BIM structural error-detection tool in Rust combining local 3D geometry inspection with offline Decision Tree inference."
stack: ["Rust", "egui", "CAD/BIM", "Decision Trees", "Offline ML"]
specs:
  - label: "Binary Target"
    value: "Native Rust desktop (< 10 MB)"
  - label: "Inference"
    value: "Local Decision Tree classifier"
  - label: "Workflow"
    value: "Air-gapped structural audit"
schematic: "arcview"
github: "https://github.com/Lykablyat"
---

## Overview

**ArcView Prototype** is a native desktop inspector built to catch structural mismatches, clearance conflicts, and specification anomalies inside CAD/BIM models without uploading proprietary blueprints to external cloud APIs.

## Architecture & Geometry Pipeline

- **Lightweight Native Viewport:** Built with Rust and `egui` so engineers can load, orbit, and section dense structural meshes on standard workstations without Electron memory bloat.
- **Deterministic Feature Extraction:** Parses spatial bounding volumes, load-bearing adjacency pairs, and dimensional tolerances into structured geometric feature vectors.
- **Offline Decision Tree Inference:** Evaluates extracted structural features against trained local Decision Trees, producing explainable rule paths ("why" a joint or clearance failed) alongside instant visual callouts.

## Why Offline Matters

Construction and defense-adjacent engineering teams frequently operate under strict IP boundaries. Running deterministic geometric checks + interpretable tree models directly on the local CPU keeps latency predictable and blueprints offline.
