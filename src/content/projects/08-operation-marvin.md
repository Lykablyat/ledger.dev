---
title: "Operation Marvin"
order: 8
categories: ["Systems"]
domainLabel: "Systems · AI"
status: "Private"
year: "2026"
summary: "Multi-crate local Rust voice and VLM assistant (marvin-core, marvin-hud) integrating local GGUF/ONNX STT, TTS, and VLM pipelines."
tagline: "Depressed Local Voice Assistant"
stack: ["Rust", "GGUF", "ONNX", "STT & TTS", "VLM"]
specs:
  - label: "Source Status"
    value: "Private"
  - label: "Workspace Crates"
    value: "marvin-core & marvin-hud"
  - label: "Inference"
    value: "Local GGUF/ONNX (STT, TTS, VLM)"
schematic: "operation-marvin"
screenshot: "/projects/operation-marvin.webp"
---

## Overview

**Operation Marvin** is a multi-crate local Rust voice and vision-language assistant engineered to run speech-to-text, multimodal reasoning, and text-to-speech entirely on local hardware with no cloud inference calls.

## Workspace Architecture

- **Core Runtime (`marvin-core`):** Coordinates audio capture, GGUF and ONNX model pipelines for STT, VLM inference, and TTS synthesis, and typed state transitions across pipeline stages.
- **Desktop HUD (`marvin-hud`):** Provides a native heads-up display for microphone state, active transcription, visual context status, and assistant output.
- **Local Model Pipeline:** Keeps all voice audio, screen context, and model weights on-device by running quantized GGUF and ONNX runtimes directly from Rust.
