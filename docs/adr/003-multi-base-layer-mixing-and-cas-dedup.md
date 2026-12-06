---
id: ADR-003
title: "Multi-Base Layer Mixing via DAG Resolution, Static Conflict Checking, and CAS Deduplication"
type: adr
status: proposed
date: "2026-12-06"
tags:
  - cpm
  - adr
  - architecture
  - multi-base
  - composefs
  - overlayfs
aliases:
  - "ADR-003"
---

# ADR-003: Multi-Base Layer Mixing via DAG Resolution, Static Conflict Checking, and CAS Deduplication

## Status

Proposed (2026-12-06)

## Context

In single-base OCI packaging (including the prior `ctpm` design), each package depends on exactly one parent base image (`FROM <base>`). When packages combine orthogonal runtime stacks (e.g., `python-3.12`, `cuda-12.6`, `qt6-wayland`), single-base packaging forces either massive layer duplication across packages or an $O(2^k)$ explosion of pre-built combined base images.

## Decision

`cpm` generalizes package bases from a single parent pointer to a **multi-base layer DAG** (`core_base` + ordered `mixins[]`) governed by three architectural mechanisms ([[architecture/multi-base-layer-graph]]):
1. **Static File-Tree & Whiteout Checker in `cpm-core`:** Before composing or running an image, `cpm-core` checks `FileTreeIndex` manifests across all DAG nodes to reject unannotated regular-file path collisions and cross-mixin `.wh.*` whiteouts, and validates metadata agreement on shared directories.
2. **Deterministic Trigger Layer Synthesis:** `cpm-compose` synthesizes a lightweight top trigger layer regenerating shared runtime caches (`/etc/ld.so.cache`, `fc-cache`, GTK/MIME caches) so independent mixins resolve each other's shared libraries cleanly.
3. **Dual Evaluation Backends (`OciLayerListDag` vs. `ComposefsCas`):** `cpm` evaluates standard OCI manifest `layers[]` composition (with `zstd:chunked` partial pulls [@podman2024storage]) against `composefs` file-level CAS + EROFS superblocks [@larsson2023composefs] to determine the optimal default backend for disk deduplication, page-cache sharing, and registry compatibility.

## Consequences

### Positive

* Shared bases and mixins (`python-3.12`, `cuda-12.6`, `qt6-wayland`) are built, pulled, and stored once regardless of how many combinations packages request.
* Eliminates silent last-layer-wins corruption and accidental whiteout deletions through resolve-time static checking.
* Under `composefs`, even identical files built independently in different mixins share one physical blob and kernel page-cache entry.

### Negative / Trade-offs

* Mixin recipes must avoid leaving dirty distro package-manager database mutations (`/var/lib/rpm`, `/var/lib/dpkg`) or uncontrolled `.wh.*` whiteouts unless built in `prefix-isolated` mode (`/opt/cpm/mixins/...`).
* `ComposefsCas` requires Linux `erofs` + `composefs` / `overlayfs` mount support, whereas `OciLayerListDag` works on unmodified OCI runtimes at coarser layer granularity.

### Verification Links

* [[research/02-multi-base-layer-composition-and-dedup]]
* [[research/06-benchmarking-and-evaluation-methodology]]
* [[architecture/multi-base-layer-graph]]
* [[experiments/README|experiments/]]
