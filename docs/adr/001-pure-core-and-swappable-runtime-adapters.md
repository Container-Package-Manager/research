---
id: ADR-001
title: "Pure Core Domain Engine and Swappable Runtime / Composition Adapters"
type: adr
status: accepted
date: "2026-12-06"
tags:
  - cpm
  - adr
  - architecture
  - pure-core
  - traits
aliases:
  - "ADR-001"
---

# ADR-001: Pure Core Domain Engine and Swappable Runtime / Composition Adapters

## Status

Accepted (2026-12-06)

## Context

`cpm` must simultaneously serve as a practical rootless Linux package manager and as a controlled Master's thesis testbed comparing competing layer-composition strategies (`OciLayerListDag`, `MountTimeMultiLowerOverlay`, `ComposefsCas`) and container runtime detachment strategies (`HostSharedPodman`, `DetachedPathPodman`, `VendoredDetachedPodman`, `PodmanInPodman`, `DirectOciEngine`). In the prior `ctpm` prototype (`AGENTS.md`, `Cargo.toml`), keeping `ctpm-core` free of subprocesses and network calls enabled deterministic unit/property testing (`proptest`), while isolating `podman` CLI details in `ctpm-runtime`.

## Decision

`cpm` preserves the strict pure-core / impure-adapter boundary across three decoupled layers ([[architecture/overview-and-dataflow]]):
1. **`cpm-core` (Pure Domain):** Owns versioned schemas (`schema_version = 1`), Git recipe parsing, multi-base DAG topological resolution, static file-tree conflict checking, `cpm-build-v2` canonical hashing, and generation planning—with zero subprocesses, zero network calls, zero `unsafe`, and deterministic `BTreeMap` serialization.
2. **`cpm-compose` (`LayerComposer` Trait):** Abstracts how resolved base/mixin/package DAGs are materialized into runnable filesystems or OCI manifests ([[architecture/multi-base-layer-graph]]).
3. **`cpm-runtime` (`ContainerRuntime` Trait):** Abstracts pull, build, inspect, ephemeral/warm execution, and systemd unit emission across detached Podman, vendored Podman, Podman-in-Podman, and direct `crun` backends ([[architecture/runtime-detachment-boundary]]).

## Consequences

### Positive

* Enables single-variable A/B benchmarking across all composition and detachment designs using identical `cpm.toml` and `cpm.lock` inputs ([[research/06-benchmarking-and-evaluation-methodology]]).
* Guarantees deterministic resolution, hashing, and conflict checking without requiring a live container daemon during planning or unit tests.
* Allows `cpm-shim` to stay minimal (`execvp` without async bloat).

### Negative / Trade-offs

* Requires explicit serializable data transfer structs (`BuildPlan`, `FileTreeIndex`, `ShimInvocation`) across crate boundaries instead of passing live Podman handles.
* Slightly higher upfront interface engineering to keep `ContainerRuntime` clean across both Podman CLI and direct `crun` implementations.

### Verification Links

* [[research/01-declarative-git-package-management]]
* [[research/03-runtime-detachment-and-podman-isolation]]
* [[architecture/runtime-detachment-boundary]]
* [[experiments/README|experiments/]]
