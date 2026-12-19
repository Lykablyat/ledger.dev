---
title: "The Scribe's Ledger"
order: 7
categories: ["Systems"]
domainLabel: "Systems · Desktop"
status: "Public · Open Source"
year: "2025"
summary: "Native Rust desktop novel-writing application with chapter/scene organization, rich text spans, and manuscript compilation."
tagline: "Scrivener, But Better (Because Rust)"
stack: ["Rust", "Native Desktop", "Rich Text Spans", "Manuscript Compiler"]
specs:
  - label: "Platform"
    value: "Native Rust desktop"
  - label: "Document Model"
    value: "Chapter/scene tree + rich text spans"
  - label: "Output"
    value: "Full manuscript compilation"
schematic: "scribes-ledger"
screenshot: "/projects/the-scribes-ledger.webp"
github: "https://github.com/Lykablyat/thescribesledger"
---

## Overview

**The Scribe's Ledger** is a native Rust desktop novel-writing application structured for long-form fiction, combining hierarchical chapter and scene organization with span-based rich text editing and deterministic manuscript compilation.

## Architecture & Document Pipeline

- **Chapter & Scene Hierarchy:** Organizes drafts into reorderable chapters and scenes so writers can isolate, navigate, and restructure sections of large manuscripts without splitting files manually.
- **Rich Text Span Engine:** Models inline formatting attributes as explicit text spans over the underlying buffer, keeping editing operations predictable across long documents.
- **Manuscript Compilation:** Merges ordered chapters and scenes through a single compilation pass into a unified exportable manuscript.
