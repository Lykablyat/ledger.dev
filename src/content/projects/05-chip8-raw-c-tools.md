---
title: "CHIP-8 Emulator & Raw C Tools"
order: 5
categories: ["Systems"]
domainLabel: "Systems"
status: "Completed Lab Suite"
year: "2024"
summary: "Hand-coded CHIP-8 virtual machine, binary hex inspector, and stream XOR utility written in raw C with zero external dependencies."
stack: ["ANSI C", "Fetch-Decode-Execute", "Bitwise Ops", "CLI Tooling"]
specs:
  - label: "Language"
    value: "Raw C (standard library only)"
  - label: "VM Spec"
    value: "35 opcodes · 4 KB RAM · 64×32 display"
  - label: "Tooling"
    value: "Hex reader + bitwise XOR utility"
schematic: "chip8"
github: "https://github.com/Lykablyat"
---

## Overview

A foundational low-level systems suite built to strip away abstractions and work directly with memory layout, instruction decoding, byte-level file I/O, and bitwise state transitions in raw C.

## Modules Included

- **CHIP-8 Virtual Machine:** Implements the full 4 KB address space, 16 general-purpose `V0–VF` registers, stack pointer, delay/sound timers at 60 Hz, and a clean fetch-decode-execute opcode table covering all 35 instructions.
- **Binary Hex Reader:** Streams arbitrary files in fixed-width aligned pages, emitting offset addresses, hexadecimal byte matrices, and printable ASCII columns with safe bounds checking.
- **Stream XOR Utility:** High-throughput bitwise buffer transformer supporting repeating multi-byte keys for binary obfuscation drills and checksum experimentation.

## Why Build It

Before reaching for async runtimes and high-level crates, every bit, pointer, and off-by-one boundary needs to be muscle memory.
