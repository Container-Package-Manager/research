---
id: RES-05
title: "Build Reproducibility, Canonical DAG Hashing, Binary Caches, and Supply-Chain Integrity"
type: research-chapter
status: active
date: "2026-12-06"
tags:
  - cpm
  - research
  - reproducibility
  - hashing
  - sigstore
  - binary-cache
aliases:
  - "05-reproducibility-caching-and-supply-chain"
  - "RES-05"
---

# Build Reproducibility, Canonical DAG Hashing, Binary Caches, and Supply-Chain Integrity

## Overview

In Nix [@dolstra2004nix], a package's cryptographic build hash acts simultaneously as its cache key, dependency identity, and substitution lookup key against remote binary caches. If two users evaluate the same Git commit with identical build arguments and inputs, they derive the exact same hash and can pull pre-built binaries directly from a binary cache without rebuilding locally.

When generalizing `ctpm`'s single-base canonical hasher (`ctpm-build-v1`) to `cpm`'s multi-base DAG package model, two requirements arise:
1. **Canonical Multi-Base Input Hashing (`cpm-build-v2`):** The build hash must deterministically incorporate an ordered/topological set of base & mixin digests, composition mode, `Containerfile` bytes, sorted context tree, and merged build arguments—independent of filesystem traversal order or map iteration order.
2. **Bit-for-Bit Reproducibility & Supply-Chain Verification:** Because OCI image tarballs embed timestamps, file ordering, and user/group IDs that vary across builds unless normalized [@lamb2022reproducible], `cpm` must distinguish **input-addressed caching** (keyed by canonical `BuildHash` + OCI registry tags) from **cryptographically verified artifacts** signed via Sigstore/cosign [@newman2022sigstore] and `fs-verity` [@larsson2023composefs].

## Literature Survey & Paper Notes

### Reproducible Builds & OCI Normalization (`[@lamb2022reproducible; @oci2023imagespec]`)

* **Sources of Non-Determinism (`[@lamb2022reproducible]`):** Lamb and Zacchiroli categorize build non-determinism into timestamps (`mtime` in archives, `__DATE__`), filesystem `readdir()` traversal order, locale/TZ environment leakage, and embedded build paths. Standard `podman build` invocations inherit host clock timestamps in generated tar layer headers, causing identical `Containerfile` builds to yield different OCI layer `diff_id` digests across runs.
* **OCI Image Determinism Controls (`[@oci2023imagespec]`):** Setting `SOURCE_DATE_EPOCH`, pinning `--timestamp`, sorting tar entries lexicographically, and stripping variable build caches allows OCI builders (`buildah --timestamp`) or `composefs` metadata generators to emit reproducible layer digests.

### Input Addressing vs. Content Addressing (`[@dolstra2004nix; @newman2022sigstore; @larsson2023composefs]`)

* **Input-Addressed Binary Substitution (`[@dolstra2004nix]`):** Even if `dnf install` inside a `Containerfile` produces minor timestamp variance across independent local rebuilds, keying remote OCI binary caches by `BuildHash` (hash of *inputs*: pinned Git recipe + base/mixin digests + `Containerfile` + context + args) allows every client to substitute the exact same cached OCI artifact (`<registry>/<pkg>:<build_hash_short>`).
* **Keyless Signing & Transparency Logs (`[@newman2022sigstore]`):** Sigstore (cosign + Fulcio OIDC + Rekor transparency log) attaches verifiable provenance signatures to OCI image digests in standard registries without requiring end users to manage long-lived PGP keyrings.
* **Kernel-Enforced File Integrity (`[@larsson2023composefs]`):** When using the `composefs` backend, signing the single compact EROFS superblock digest transitively protects every file in the composed multi-base tree via kernel `fs-verity`, preventing post-pull tampering in user-writable storage.

## Same-Level Peer Alternatives to Test Against

| Alternative ID | Cache Key & Verification Model | Local Rebuild Determinism | Cache Hit Rate on Multi-Base Upgrades | Trust Anchor |
| :--- | :--- | :--- | :--- | :--- |
| **`Cache::UnpinnedTagPull`** (Standard Docker/Podman) | Mutable `:latest` / `:v1.2` tags | Low (tag drift + host timestamps) | Low (rebuilds entire chain on base update) | TLS registry transport only |
| **`Cache::LinearInputHash` (`ctpm-build-v1`)** | SHA-256 over single `base_digest` + recipe + sorted context + args | High input determinism; single-base only | Misses all siblings when any upper mixin changes | Digest-pinned `ctpm.lock` + optional cosign pubkey |
| **`Cache::DagInputHashSigned` (`cpm-build-v2` + Sigstore)** | Length-prefixed SHA-256 over ordered multi-base/mixin digests + composition mode + recipe + sorted context + args | High input determinism + optional `SOURCE_DATE_EPOCH` output reproducibility | **High**: base/mixin layers cached independently by content digest; package upper layer hits on `BuildHash` | `cpm.lock` + Sigstore/cosign + optional `fs-verity` (`composefs`) |

## Architectural Implications for `cpm` (Hypotheses Under Design)

1. **`cpm-build-v2` Canonical Length-Prefixed Hasher (`[A-RES-05-1]`):** Extending `ctpm-build-v1` (which hashes `0x01` domain separator, `0x02` platform, `0x03` single `base_digest`, `0x04` containerfile, `0x05`–`0x09` sorted `ContextTree`, `0x0A`–`0x0C` `BTreeMap` args), `cpm-build-v2` hashes an ordered sequence of `(role, layer_digest)` records representing the resolved base and mixin DAG plus the `CompositionMode` tag ([[architecture/multi-base-layer-graph]]).
2. **OCI Registry as Nix-Style Binary Cache (`[A-RES-05-2]`):** Each built package or mixin layer is tagged deterministically by its `BuildHash` (`<cache_registry>/<name>:<build_hash_32>`), allowing `cpm` to probe remote registries before falling back to local `Containerfile` builds—and to fetch shared mixin layers only once across all packages.
3. **Sigstore / `fs-verity` Verification Pipeline (`[A-RES-05-3]`):** Before admitting a cached remote image or mixin into `cpm`'s detached store, `cpm-runtime` verifies its OCI digest signature against configured Sigstore/cosign trust roots (and enables `fs-verity` digests under `composefs` mode).

## Assumptions

- [ ] **Active:** `[A-RES-05-1]` The length-prefixed `cpm-build-v2` canonical hashing scheme produces byte-identical `BuildHash` outputs across distinct host Linux distributions, CPU architectures (for a fixed `target_platform`), and filesystem iteration orders, while changing deterministically on any input, mixin order, or base digest mutation. #assumption
- [ ] **Active:** `[A-RES-05-2]` Keying OCI binary cache tags by `cpm-build-v2` `BuildHash` and independently caching mixin layers enables >90% cache reuse across multi-package developer profiles when adding a new package that shares existing mixins. #assumption
- [ ] **Active:** `[A-RES-05-3]` Enforcing `SOURCE_DATE_EPOCH` and sorted tar metadata (`buildah --timestamp`) produces reproducible OCI layer `diff_id` digests across independent rebuilds of deterministic package recipes. #assumption

## What Was Tried

* **Audit of `ctpm-build-v1` Specification (`docs/design/m1.md`):** Reviewed the exact 8-record length-prefixed SHA-256 layout (`DOMAIN_SEPARATOR = b"ctpm-build-v1"`, `0x01..0x0C` tagged length-prefixed chunks) and `ContextTree` normalization rules (`posix` relative paths, rejecting `..`, backslashes, trailing `/`, and duplicate paths). Identified that `0x03` (`base_digest`) only encodes a single string and must be generalized to a counted sequence of base/mixin nodes for `cpm-build-v2`.

## Conclusions

* **From Literature (`[@dolstra2004nix; @lamb2022reproducible; @newman2022sigstore; @larsson2023composefs]`):** Combining Nix-style input-addressed cache keys with OCI timestamp normalization, Sigstore signature verification, and `composefs`/`fs-verity` integrity bridges reproducible build theory and cloud-native container distribution.
* **For `cpm`:** Generalizing `ctpm-build-v1` into `cpm-build-v2` provides the cryptographic backbone for multi-base DAG caching (`[A-RES-05-1]`–`[A-RES-05-3]`).

## Revision Log

| Date | Change | Trigger |
| :--- | :--- | :--- |
| 2026-12-06 | Initialized reproducibility, canonical DAG hashing, binary caching, and Sigstore chapter | Repo initialization |
