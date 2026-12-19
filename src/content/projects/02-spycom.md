---
title: "Spycom"
order: 2
categories: ["Security", "Systems"]
domainLabel: "Security · Systems"
status: "Private / Commercial"
year: "2025"
summary: "Serverless, zero-knowledge encrypted P2P messenger rebuilt in Rust and Android NDK using redb storage and local-only cryptographic keys."
tagline: "WW2-Inspired Encryption"
stack: ["Rust", "Android NDK", "redb", "Zero-Knowledge P2P", "Local Keys"]
specs:
  - label: "Source Status"
    value: "Private / Commercial"
  - label: "Storage"
    value: "redb embedded key-value store"
  - label: "Key Custody"
    value: "Local-only peer keys"
schematic: "spycom"
screenshot: "/projects/spycom.webp"
github: "https://github.com/Lykablyat/spycom-v1-archived"
githubLabel: "View v1 Archive"
---

## Overview

**Spycom** is a serverless, zero-knowledge encrypted peer-to-peer messenger rebuilt in Rust with Android NDK bindings. It removes central servers, cloud relays, and external account registries from local and direct peer communication.

## Architecture & Security Model

- **Rust Core & Android NDK:** Cryptographic handshakes, session framing, and peer transport live in a shared Rust library compiled into native Android libraries via the NDK.
- **Embedded Persistence (`redb`):** Local message logs, peer states, and session metadata are stored in an ACID-backed `redb` database with no external database daemon.
- **Local-Only Key Custody:** Identity and session keys are generated and retained strictly on the user's device, keeping key material out of third-party servers.

## Availability

The current commercial Rust and Android NDK codebase is private. The earlier prototype release remains publicly accessible in the archived v1 repository.
