---
id: "{{id}}"
title: "{{title}}"
type: adr
status: proposed
date: "{{date}}"
tags:
  - cpm
  - adr
  - architecture
aliases:
  - "{{id}}"
---

# {{id}}: {{title}}

## Status

Proposed ({{date}})

## Context

Describe the container runtime, storage, SELinux, or package-resolution constraints and trade-offs motivating this decision. Link to relevant research chapters such as [[research/01-declarative-git-package-management]] or [[research/03-runtime-detachment-and-podman-isolation]].

## Decision

State the architectural decision clearly, including the trait boundary, storage layout, or schema contract affected in [[architecture/overview-and-dataflow]].

## Consequences

### Positive

* List benefits for storage deduplication, host detachment, reproducibility, or desktop ergonomics.

### Negative / Trade-offs

* List constraints, operational complexity, or runtime trade-offs introduced by this decision.

### Verification Links

* Link to experiment logs in [[experiments/README|experiments/]] or citations in [[citations/sources]].
