---
title: "STM32 Telemetry & Robotics Track"
order: 6
categories: ["Embedded"]
domainLabel: "Embedded · Robotics"
status: "Active Hardware Lab"
year: "2026"
summary: "Active bare-metal hardware roadmap covering STM32 register bring-up, DMA sensor acquisition, noisy IMU telemetry filtering, and physical robotics prototypes."
stack: ["STM32", "Embedded C", "Rust embedded-hal", "DMA · SPI · UART"]
specs:
  - label: "Target Silicon"
    value: "STM32F4 and STM32G4 Cortex-M"
  - label: "Bus Stack"
    value: "DMA-backed SPI, I2C & UART"
  - label: "Stage"
    value: "Benchtop bring-up & telemetry"
schematic: "stm32-lab"
github: "https://github.com/Lykablyat"
---

## Overview

The **STM32 Telemetry & Robotics Track** is the active hardware expansion of Ledger Lab—taking systems engineering discipline out of virtual memory and onto physical microcontrollers, oscilloscope probes, and actuated prototypes.

## Active Lab Milestones

1. **Bare-Metal Bring-Up & DMA Ring Buffers:** Configuring clock trees, hardware timers, and non-blocking UART/DMA circular buffers to stream high-rate diagnostic packets to a Rust host analyzer without dropping samples.
2. **Noisy Sensor Conditioning:** Sampling MEMS accelerometers and gyroscopes over SPI, applying fixed-point complementary/Kalman filters, and logging raw vs. filtered residual noise in real time.
3. **Closed-Loop Motor & Actuator Control:** Deterministic PWM generation, quadrature encoder capture, and hardware watchdog fault cutoffs for physical benchtop robotics rigs.

## Lab Philosophy

Software bugs in user space crash a window; firmware bugs burn MOSFETs or stall control loops. Every peripheral driver is verified on the logic analyzer before closing the loop.
