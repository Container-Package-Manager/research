---
id: ADR-002
title: "Git-Backed Declarative Package Repository and Digest-Pinned OCI Packages"
type: adr
status: accepted
date: "2026-12-06"
tags:
  - cpm
  - adr
  - architecture
  - git-repo
  - oci
aliases:
  - "ADR-002"
---

# ADR-002: Git-Backed Declarative Package Repository and Digest-Pinned OCI Packages

## Status

Accepted (2026-12-06)

## Context

Distributing packages for immutable Linux desktops (Fedora Atomic / Bazzite) and standard distributions requires atomic rollbacks, declarative system state, reproducible provenance, and the ability for third parties or forks to host custom package repositories without deploying bespoke package-index databases. Functional managers like Nix [@dolstra2004nix] and Guix [@courtes2013guix] demonstrate the power of Git-backed recipe repositories and lockfiles, while OCI registries provide ubiquitous content-addressed artifact distribution [@oci2023imagespec].

## Decision

`cpm` adopts a Nix-inspired Git package repository model coupled with digest-pinned OCI container images as the binary package format ([[architecture/git-repo-and-generation-model]]):
1. **Git Package Repository (`releases/`, `mixins/`, `packages/`):** Recipes (`pkg.toml` + `Containerfile` + context) are stored in Git repositories referenced by URL/path and branch/tag in `cpm.toml`.
2. **Digest-Pinned Lockfile (`cpm.lock`):** Every resolved dependency pins its exact 40-hex Git commit SHA (`rev`), resolved `PinnedOciRef` (`repo@sha256:...`) for bases and mixins, and canonical `cpm-build-v2` `BuildHash`.
3. **OCI Registries as Binary Caches:** Built package and mixin layers are pushed/pulled from standard OCI registries keyed by `BuildHash` and optionally verified with Sigstore/cosign [@newman2022sigstore].
4. **Atomic Generations:** `cpm sync` materializes `~/.local/share/cpm/generations/<N>` and atomically switches `~/.local/share/cpm/current` without touching host `/usr`.

## Consequences

### Positive

* Anyone can fork or self-host a `cpm` package repository on GitHub/GitLab/local disk with zero custom server infrastructure.
* Existing Linux distribution packages (`dnf`, `apt`, `apk`) and upstream toolchains work unmodified inside `Containerfile` recipes.
* Rollbacks and reachability-based garbage collection work identically to Nix generations.

### Negative / Trade-offs

* Unlike Nix source builds, arbitrary `Containerfile` instructions (`dnf update`) can introduce timestamp or upstream mirror drift unless pinned to snapshots and built with `SOURCE_DATE_EPOCH` [@lamb2022reproducible] or consumed from signed binary caches.

### Verification Links

* [[research/01-declarative-git-package-management]]
* [[research/05-reproducibility-caching-and-supply-chain]]
* [[architecture/git-repo-and-generation-model]]
* [[citations/sources]]
