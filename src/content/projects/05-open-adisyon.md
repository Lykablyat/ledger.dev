---
title: "Open Adisyon"
order: 5
categories: ["Mobile"]
domainLabel: "Mobile · Desktop"
status: "Public · Open Source"
year: "2025"
summary: "Local-network restaurant POS and tab management system built in Kotlin Multiplatform (Compose) for Android and Desktop JVM."
tagline: "Built for My Favorite Coffee Shop"
stack: ["Kotlin Multiplatform", "Compose", "Android", "Desktop JVM", "LAN POS"]
specs:
  - label: "Architecture"
    value: "Kotlin Multiplatform + Compose"
  - label: "Targets"
    value: "Android & Desktop JVM"
  - label: "Sync Model"
    value: "Local-network POS & tab state"
schematic: "open-adisyon"
screenshot: "/projects/open-adisyon.webp"
github: "https://github.com/Lykablyat/openadisyon"
---

## Overview

**Open Adisyon** is an open-source local-network restaurant point-of-sale and table tab management system built in Kotlin Multiplatform with Compose UI across Android handhelds and Desktop JVM terminals.

## Architecture & Multiplatform Design

- **Shared Domain & UI Code:** Table state, menu item modifiers, split checks, and order lifecycle logic are shared in Kotlin Multiplatform and rendered natively via Compose on both counter desktops and waiter devices.
- **Local-Network Operation:** Terminals communicate directly over the venue's local network so order taking, table transfers, and tab settlement continue operating without external internet connectivity.
- **Dual Form-Factor Layout:** Adapts the same Compose component tree between counter-scale Desktop JVM screens and compact Android handheld viewports.
