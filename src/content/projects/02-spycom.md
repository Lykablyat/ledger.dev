---
title: "Spycom"
order: 2
categories: ["Security", "Systems"]
domainLabel: "Security · Systems"
status: "Prototype · Active R&D"
year: "2025"
summary: "Serverless zero-knowledge encrypted peer-to-peer messaging built in Rust for infrastructure-free local Wi-Fi discovery and authenticated transport."
stack: ["Rust", "tokio", "Zero-Knowledge", "LAN Discovery", "AEAD"]
specs:
  - label: "Architecture"
    value: "Serverless P2P, zero central relay"
  - label: "Transport"
    value: "Encrypted TCP and UDP over local Wi-Fi"
  - label: "Identity"
    value: "Ephemeral cryptographic peer keys"
schematic: "spycom"
github: "https://github.com/Lykablyat"
---

## Overview

**Spycom** eliminates central servers, cloud accounts, and metadata brokers from local communication. Devices on the same local wireless segment discover peers autonomously, verify ephemeral cryptographic fingerprints, and exchange authenticated encrypted payloads directly.

## Architecture & Security Model

- **Zero-Knowledge Discovery:** Peers announce presence using blind ephemeral tokens over local UDP broadcast/multicast without leaking static usernames, phone numbers, or hardware identifiers in cleartext.
- **Authenticated Session Framing:** Once a peer handshake completes over `tokio` async sockets, every frame is sealed with authenticated encryption (AEAD) and monotonic sequence nonces to prevent replay or injection attacks.
- **Memory Hygiene:** Sensitive key material is scoped tightly in Rust ownership lifetimes and zeroized on session teardown, keeping the resident binary footprint minimal and self-contained.

## Engineering Focus

Built as a white-hat study in resilient local-first networking—specifically targeting scenarios where external internet backhaul is unavailable, untrusted, or intentionally air-gapped.
