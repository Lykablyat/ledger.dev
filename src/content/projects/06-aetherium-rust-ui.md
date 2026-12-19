---
title: "Aetherium Rust UI"
order: 6
categories: ["Systems"]
domainLabel: "Systems · Graphics"
status: "Public · Open Source"
year: "2025"
summary: "Pure-Rust GPU shader and real-time physics UI specimen suite built on Iced 0.13 and wgpu WGSL."
tagline: "Pushing The Limits of the Rust UI Ecosystem"
stack: ["Rust", "Iced 0.13", "wgpu", "WGSL", "Real-Time Physics"]
specs:
  - label: "UI Framework"
    value: "Iced 0.13 (pure Rust)"
  - label: "Shader Pipeline"
    value: "wgpu + custom WGSL"
  - label: "Focus"
    value: "GPU shaders & physics specimens"
schematic: "aetherium-rust-ui"
screenshot: "/projects/aetherium-rust-ui.webp"
github: "https://github.com/Lykablyat/aetherium-rust-ui"
---

## Overview

**Aetherium Rust UI** is a pure-Rust graphics and interaction specimen suite built on Iced 0.13 and `wgpu`, exploring custom WGSL fragment shaders and real-time physics-driven UI primitives inside native desktop windows.

## Architecture & Graphics Pipeline

- **Custom `wgpu` Shader Passes:** Integrates WGSL render pipelines directly into Iced's custom widget and shader primitive traits for direct GPU execution without WebGL or Electron layers.
- **Time-Stepped Spring & Field Simulation:** Pairs damped physical motion state with uniform buffers updated per frame so pointer interactions drive shader geometry directly.
- **Modular Specimen Isolation:** Each visual and physical behavior is structured as a self-contained specimen module for inspecting rendering math and frame pacing cleanly.
