---
id: RES-05
title: "Build Reproducibility, Binary Caches, Multi-Repo Governance, and Supply-Chain Integrity"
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
  - tuf
  - governance
  - federation
aliases:
  - "05-reproducibility-caching-and-supply-chain"
  - "RES-05"
---

# Build Reproducibility, Binary Caches, Multi-Repo Governance, and Supply-Chain Integrity

## Overview

In Nix [@dolstra2004nix], a package's cryptographic build hash acts simultaneously as its cache key, dependency identity, and substitution lookup key against remote binary caches. If two users evaluate the same Git commit with identical build arguments and inputs, they derive the exact same hash and can pull pre-built binaries directly from a binary cache without rebuilding locally.

When generalizing `ctpm`'s single-base canonical hasher (`ctpm-build-v1`) into a full multi-maintainer OCI package ecosystem (`cpm`), three tightly coupled problems arise:
1. **Canonical Multi-Base Input Hashing (`cpm-build-v2`):** The build hash must deterministically incorporate an ordered/topological set of base & mixin digests, composition mode, `Containerfile` bytes, sorted context tree, and merged build arguments—independent of filesystem traversal order or map iteration order.
2. **Bit-for-Bit Reproducibility & Supply-Chain Verification:** Because OCI image tarballs embed archive timestamps and `readdir(3)` file ordering that can vary across builds unless normalized [@lamb2022reproducible], `cpm` must distinguish **input-addressed caching** (keyed by canonical `BuildHash` + OCI registry tags) from **cryptographically verified artifacts** signed via Sigstore/Cosign [@sigstore2024docs] and `fs-verity` [@larsson2023composefs].
3. **Federated Multi-Repo Governance, Update Velocity & Permission Auditing:** Because packages are standard OCI images (e.g., on `ghcr.io`), `cpm` must decide how repositories are split across maintainers (monorepo vs. Git submodules vs. per-app repos + signed catalog index), how upstream apps incubate in their own repos and later migrate cleanly into curated catalogs, and how automated PR permission-diff tooling prevents sandbox regressions without postponing routine app updates [@tuf2024spec; @flathub2024governance].

## Literature Survey & Paper Notes

### Reproducible Builds & OCI Normalization (`[@lamb2022reproducible; @oci2023imagespec]`)

* **Sources of Non-Determinism (`[@lamb2022reproducible]`):** Lamb and Zacchiroli categorize build non-determinism into build timestamps (including `.zip`/`.tar` archive metadata and `__DATE__` macros) and filesystem `readdir(3)` traversal order. Standard container builds can inherit host timestamps in generated tar layer headers unless normalized.
* **OCI Image Determinism Controls (`[@oci2023imagespec]`):** Setting `SOURCE_DATE_EPOCH` [@lamb2022reproducible], fixing archive timestamps, sorting tar entries lexicographically, and stripping variable build caches allows OCI builders to emit reproducible layer digests.

### Input Addressing vs. Content Addressing (`[@dolstra2004nix; @sigstore2024docs; @larsson2023composefs]`)

* **Input-Addressed Binary Substitution (`[@dolstra2004nix]`):** Even if `dnf install` inside a `Containerfile` produces minor timestamp variance across independent local rebuilds, keying remote OCI binary caches by `BuildHash` (hash of *inputs*: pinned Git recipe + base/mixin digests + `Containerfile` + context + args) allows every client to substitute the exact same cached OCI artifact (`<registry>/<pkg>:<build_hash_short>`).
* **Keyless Signing & Transparency Logs (`[@sigstore2024docs]`):** Sigstore (Cosign + Fulcio certificate authority + Rekor transparency log) uses OIDC identity tokens and ephemeral signing keys to attach verifiable, publicly auditable provenance signatures to OCI artifacts without requiring end users to manage long-lived keypairs.
* **Kernel-Enforced File Integrity (`[@larsson2023composefs]`):** When using the `composefs` backend, signing the single compact EROFS superblock digest transitively protects every file in the composed multi-base tree via kernel `fs-verity`, preventing post-pull tampering in user-writable storage.

### Multi-Maintainer Delegations, Composable SBOMs, & Package Governance (`[@tuf2024spec; @flathub2024governance; @trustify2024docs; @sigstore2024docs]`)

* **TUF Separation of Duties & Partial Trust Delegations (`[@tuf2024spec]`):** The Update Framework (TUF) protects package repositories against key compromise, replay, freeze, and mix-and-match attacks by splitting trust across `Root`, `Targets`, `Snapshot`, and `Timestamp` roles. Crucially, the `Targets` role supports **partial trust delegation**—delegating authority for specific package paths to independent maintainer keys (or sub-repositories) with instant revocation—so compromising one delegated app maintainer cannot tamper with unrelated packages or shared core runtimes [@tuf2024spec].
* **Flathub Per-App Repos, Linter, Permission Moderation, & Upstream Verification (`[@flathub2024governance]`):** Flathub demonstrates four battle-tested governance patterns directly applicable to `cpm`:
  1. **One-Time New-App Gate, Autonomous Per-App Maintenance:** New apps go through a centralized review PR once (`flathub/flathub` `new-pr`), after which each accepted app receives its own GitHub repository so routine updates never wait in a central monorepo queue [@flathub2024governance].
  2. **Automated Permission Diff Separate from Code Review:** Every PR runs both `flatpak-builder-lint` (`manifest` and `repo` checks) and a separate `flathub/permissions` check that posts the exact **permission diff** on the PR. Crucially, **GitHub PR code-review approval does not approve permission changes**—dedicated moderators review permission expansions independently [@flathub2024governance].
  3. **Controlled Update Automation:** Verified apps can use automated update checkers and controlled automerge to prevent stale packages without overwhelming CI infrastructure [@flathub2024governance].
  4. **Cryptographic Upstream Verification:** Developers prove upstream ownership of reverse-DNS app IDs (`com.example.App`) via HTTPS `.well-known` tokens or DNS TXT records [@flathub2024governance], which in `cpm` pairs naturally with Sigstore OIDC repo-identity verification [@sigstore2024docs].
* **Composable Per-Mixin SBOMs, Vulnerability Advisories, & VEX Attribution (`[@trustify2024docs; @sigstore2024docs]`):** Open-source supply-chain platforms such as **Trustify** (the Rust-based upstream of Red Hat Trusted Profile Analyzer under `guacsec/trustify`) ingest CycloneDX JSON (versions 1.3–1.7) and SPDX SBOMs, cross-reference Package URLs (`pURL`) and CPEs against vulnerability advisories from Red Hat, GHSA, NVD, and OSV, and evaluate CSAF/VEX exploitability statements [@trustify2024docs]. In traditional monolithic OCI containers, every image duplicates shared runtimes and must be scanned and rebuilt independently when a CVE occurs. In `cpm`, each `core_base`, `mixin` (e.g., `python-3.12`, `qt6-wayland`, `cuda-12.6`), and `pkg_upper` layer carries its own Sigstore-signed CycloneDX/SPDX SBOM attestation [@sigstore2024docs; @trustify2024docs]; a package's complete SBOM is the deterministic DAG union of its pinned layer nodes in `cpm.lock`.

## Same-Level Peer Alternatives to Test Against

### Binary Caching & Verification Alternatives

| Alternative ID | Cache Key & Verification Model | Local Rebuild Determinism | Cache Hit Rate on Multi-Base Upgrades | Trust Anchor |
| :--- | :--- | :--- | :--- | :--- |
| **`Cache::UnpinnedTagPull`** (Standard Docker/Podman) | Mutable `:latest` / `:v1.2` tags | Low (tag drift + host timestamps) | Low (rebuilds entire chain on base update) | TLS registry transport only |
| **`Cache::LinearInputHash` (`ctpm-build-v1`)** | SHA-256 over single `base_digest` + recipe + sorted context + args | High input determinism; single-base only | Misses all siblings when any upper mixin changes | Digest-pinned `ctpm.lock` + optional cosign pubkey |
| **`Cache::DagInputHashSigned` (`cpm-build-v2` + Sigstore)** | Length-prefixed SHA-256 over ordered multi-base/mixin digests + composition mode + recipe + sorted context + args | High input determinism + optional `SOURCE_DATE_EPOCH` output reproducibility | **High**: base/mixin layers cached independently by content digest; package upper layer hits on `BuildHash` | `cpm.lock` + Sigstore/cosign + optional `fs-verity` (`composefs`) |

### Multi-Repo & Multi-Maintainer Governance Topologies

| Alternative ID | Repository Split & Maintainer Model | Update Velocity (Avoids Backlog?) | Superproject Git Noise & Clone Cost | Maintainer Handoff / Upstream Migration | Mixin Deduplication Across Repos |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`RepoGov::SingleMonorepo`** (`nixpkgs`-style) | One central Git repo (`releases/`, `mixins/`, `packages/`) with `CODEOWNERS` | **Medium–Low** (central review/CI queue bottlenecks frequent app updates) | Zero submodule noise; single repo grows large over time | Easy within repo; awkward for upstream self-hosting | **Highest** (atomic cross-package mixin bumps) |
| **`RepoGov::CoreWithGitSubmodules`** | Core repo pins category or maintainer Git submodules updated by bot | **Medium** (per-submodule maintainers merge locally, then bot bumps superproject) | **Very High noise** (constant bot pointer commits, merge conflicts, slow recursive submodule clones; scales as $B \times S$ across release branches) | **Painful** (moving an app across maintainer/category submodules breaks paths & Git history) | High if submodules mirror identical release branches and are strictly tool-enforced |
| **`RepoGov::UnindexedPerAppRepos`** (Ad-hoc Git URLs) | Every upstream/maintainer hosts an independent Git + `ghcr.io` repo | **Highest** (zero central bottleneck) | Zero central repo | Manual URL rewrite in `cpm.toml` | **Low** (independent repos drift onto incompatible base/mixin digests) |
| **`RepoGov::TieredFederatedIndex`** (`cpm` Target) | **Tier 1:** Quiet `cpm-core-bases` (`releases/` + shared `mixins/` per release branch); **Tier 2:** Per-app or domain repos indexed by a per-release TUF-signed machine catalog (`[@tuf2024spec; @flathub2024governance]`); **Tier 3:** Upstream self-hosted repos (`ghcr.io`) | **Highest** (zero-permission-diff updates fast-tracked by delegated maintainers / bot; only permission expansions need security moderators) | **Minimal** (`cpm-core-bases` stays clean per release branch; automated catalog pointers live in per-release signed indices, not human Git submodules) | **Seamless** (packages keyed by canonical `app_id`; maintainer change or upstream $\leftrightarrow$ catalog graduation updates one index pointer while preserving `volumes/<app_id>/`) | **High** (all 3 tiers build/publish against the same Tier-1 release-branch mixins) |

### Multi-Target Release Branches & Cache-First Channel Promotion (`staging` $\rightarrow$ `unstable` $\rightarrow$ `stable`)

Supporting both **multiple OS release targets** (`fedora-42`, `fedora-43`, `debian-13`) and **stability vs. cutting-edge channels** highlights two major advantages of `cpm`'s layer-based architecture:
* **Branch-Scoped Core Bases vs. Mirrored Submodules:** In `RepoGov::CoreWithGitSubmodules`, supporting $B$ release/channel branches across $S$ submodules requires mirroring every branch across every submodule under strict tooling, scaling maintenance churn as $B \times S$. In `RepoGov::TieredFederatedIndex`, only the slow-moving Tier-1 `cpm-core-bases` repo maintains per-release/channel branches, while app recipes run a CI build matrix and publish per-target/per-channel signed catalogs (`catalog/<release_target>-<channel>.json` via TUF `Targets`/`Snapshot`/`Timestamp` metadata [@tuf2024spec]).
* **Cache-First Channel Promotion (`staging` $\rightarrow$ `unstable` $\rightarrow$ `stable`):** Because `cpm` separates shared base/mixin OCI layers [@oci2023imagespec] from application upper layers, updates to core bases or mixins land on a `staging` branch first. CI builds the updated base/mixin layers, runs static conflict & trigger verification (`cpm-compose`), signs and pushes all layers to the OCI binary cache [@sigstore2024docs], and **only then** fast-forwards `unstable` (cutting edge) and—after soak/testing—`stable` (predictable, conservative updates). End users tracking any promoted channel therefore receive **guaranteed binary-cache hits** [@dolstra2004nix] without triggering local rebuild storms.
* **Per-Package Channel Mixing Without Host Instability:** Because packages execute in isolated multi-base container DAGs rather than mutating a shared host `/usr`, a user can track `channel = "stable"` system-wide for reliability while selectively pinning individual apps (e.g., an editor, browser, or compiler) to `channel = "unstable"`—or an incubating upstream `ghcr.io` repo—while still deduplicating shared unchanged base layers underneath.

## Architectural Implications for `cpm` (Hypotheses Under Design)

1. **`cpm-build-v2` Canonical Length-Prefixed Hasher (`[A-RES-05-1]`):** Extending `ctpm-build-v1` (which hashes `0x01` domain separator, `0x02` platform, `0x03` single `base_digest`, `0x04` containerfile, `0x05`–`0x09` sorted `ContextTree`, `0x0A`–`0x0C` `BTreeMap` args), `cpm-build-v2` hashes an ordered sequence of `(role, layer_digest)` records representing the resolved base and mixin DAG plus the `CompositionMode` tag ([[architecture/multi-base-layer-graph]]).
2. **OCI Registry as Nix-Style Binary Cache (`[A-RES-05-2]`):** Each built package or mixin layer is tagged deterministically by its `BuildHash` (`<cache_registry>/<name>:<build_hash_32>`), allowing `cpm` to probe remote registries before falling back to local `Containerfile` builds—and to fetch shared mixin layers only once across all packages.
3. **Sigstore / `fs-verity` Verification Pipeline (`[A-RES-05-3]`):** Before admitting a cached remote image or mixin into `cpm`'s detached store, `cpm-runtime` verifies its OCI digest signature against configured Sigstore/cosign trust roots (and enables `fs-verity` digests under `composefs` mode).
4. **Tiered Federated Multi-Repo Model Over Git Submodules (`[A-RES-05-4]`):** Instead of a noisy Git-submodule superproject, `cpm` separates **slow-moving shared bases/mixins** (`cpm-core-bases`), **delegated curated package repos indexed via a TUF-signed catalog** [@tuf2024spec], and **upstream-hosted app repos** (e.g., `github:<org>/<app>` + `ghcr.io/<org>/<app>`). New apps can incubate and ship directly from upstream repos while still referencing shared Tier-1 mixins for deduplication, and users can migrate cleanly (`cpm migrate <app_id> --to official`) once accepted upstream without losing data in `volumes/<app_id>/` ([[adr/006-federated-multi-repo-governance-and-permission-diff-ci|ADR-006]]).
5. **Automated PR Permission-Diff Analyzer & Tiered Review Rules (`[A-RES-05-5]`):** Modeled on Flathub's `flathub/permissions` split [@flathub2024governance], a deterministic `cpm-diff-bot` evaluates every PR into three security-impact tiers:
   * **`LOW` (Fast-Track / Auto-Merge Eligible):** Version or OCI digest bump with **zero** `[sandbox]` or `[host_requirements]` expansion, unchanged upstream Sigstore OIDC identity, and passing `cpm-lint` + conflict checks—preventing update starvation.
   * **`MEDIUM` (Delegated Maintainer Review):** New app graduating from upstream repo under strict default-deny `portal`/`scoped-cli` sandbox, or adding a scoped portal entitlement / `network` / `dri`.
   * **`HIGH` (Security-Moderator Gate):** Weakening sandbox isolation (broad host/home filesystem mounts, raw `x11`, unrestricted D-Bus, privileged devices) or transferring source repo/registry ownership—blocked from routine code-review merge and surfaced prominently in `cpm audit` / `cpm diff`.
6. **Per-Mixin SBOM Composition & Single-Mixin CVE Remediation (`[A-RES-05-6]`):** By indexing per-layer CycloneDX/SPDX SBOMs (`pURL`s) and CSAF/VEX advisories via a Trustify-compatible model [@trustify2024docs], `cpm audit` can immediately identify the exact blast radius of a vulnerable mixin across all installed generations—and promoting a single patched mixin layer through `staging` $\rightarrow$ `stable` remediates the CVE across every dependent package without rebuilding untouched application upper layers.

## Assumptions

- [ ] **Active:** `[A-RES-05-1]` The length-prefixed `cpm-build-v2` canonical hashing scheme produces byte-identical `BuildHash` outputs across distinct host Linux distributions, CPU architectures (for a fixed `target_platform`), and filesystem iteration orders, while changing deterministically on any input, mixin order, or base digest mutation. #assumption
- [ ] **Active:** `[A-RES-05-2]` Keying OCI binary cache tags by `cpm-build-v2` `BuildHash` and independently caching mixin layers enables >90% cache reuse across multi-package developer profiles when adding a new package that shares existing mixins. #assumption
- [ ] **Active:** `[A-RES-05-3]` Enforcing `SOURCE_DATE_EPOCH` and sorted tar metadata (`buildah --timestamp`) produces reproducible OCI layer `diff_id` digests across independent rebuilds of deterministic package recipes. #assumption
- [ ] **Active:** `[A-RES-05-4]` Separating `cpm-core-bases` (shared `releases/` and `mixins/`) from a TUF-signed machine-generated catalog over per-app/upstream Git+OCI repos achieves cross-repo mixin deduplication, zero superproject Git-submodule noise, and lossless `app_id`-preserving source migration (`cpm migrate`). #assumption
- [ ] **Active:** `[A-RES-05-5]` Running an automated deterministic permission-diff analyzer (`LOW`/`MEDIUM`/`HIGH`) that decouples zero-permission-diff updates from human security-moderator gates eliminates routine update backlogs while blocking 100% of unreviewed sandbox weakenings. #assumption
- [ ] **Active:** `[A-RES-05-6]` Attaching per-layer CycloneDX/SPDX SBOMs (`pURL`s) to independent base and mixin nodes allows `cpm` and supply-chain analyzers (such as Trustify / RHTPA) to derive full-package SBOMs via DAG composition and remediate shared-runtime CVEs across all dependent packages by promoting a single patched mixin layer without rebuilding untouched application upper layers. #assumption

## What Was Tried

* **Audit of `ctpm-build-v1` Specification (`docs/design/m1.md`):** Reviewed the exact 8-record length-prefixed SHA-256 layout (`DOMAIN_SEPARATOR = b"ctpm-build-v1"`, `0x01..0x0C` tagged length-prefixed chunks) and `ContextTree` normalization rules (`posix` relative paths, rejecting `..`, backslashes, trailing `/`, and duplicate paths). Identified that `0x03` (`base_digest`) only encodes a single string and must be generalized to a counted sequence of base/mixin nodes for `cpm-build-v2`.
* **Analysis of Git Submodules for Multi-Maintainer Repos:** Evaluated splitting a central `cpm` superproject into per-maintainer or per-category Git submodules with automated pointer updates. Identified three structural liabilities: (1) high bot-commit noise and merge conflicts in the superproject history, (2) slow recursive clones/fetches as package counts scale, and (3) path/history churn whenever an app changes maintainers or graduates from an incubating repo—motivating `RepoGov::TieredFederatedIndex` instead.

## Conclusions

* **From Literature (`[@dolstra2004nix; @lamb2022reproducible; @sigstore2024docs; @tuf2024spec; @flathub2024governance; @trustify2024docs; @larsson2023composefs]`):** Combining Nix-style input-addressed cache keys with `SOURCE_DATE_EPOCH` normalization, Sigstore keyless verification, `composefs`/`fs-verity` integrity, TUF partial-trust delegations, Flathub's separated build vs. permission-moderation pipeline, and Trustify-style CycloneDX/SPDX SBOM + CSAF/VEX advisory matching addresses both technical reproducibility and multi-maintainer ecosystem supply-chain governance.
* **For `cpm`:** Generalizing `ctpm-build-v1` into `cpm-build-v2` and adopting `RepoGov::TieredFederatedIndex` + automated PR permission-diff classification + composable per-mixin SBOM/VEX tracking (`[A-RES-05-1]`–`[A-RES-05-6]`) scales multi-repo OCI packaging without Git-submodule churn or update bottlenecks ([[adr/006-federated-multi-repo-governance-and-permission-diff-ci|ADR-006]]).

## Revision Log

| Date | Change | Trigger |
| :--- | :--- | :--- |
| 2026-12-06 | Initialized reproducibility, canonical DAG hashing, binary caching, and Sigstore chapter | Repo initialization |
| 2026-12-06 | Added multi-repo governance topology comparison (including Git submodule noise analysis), TUF delegations, Flathub-inspired PR permission-diff CI, upstream incubation, and `app_id`-preserving source migration | [[adr/006-federated-multi-repo-governance-and-permission-diff-ci\|ADR-006]] |
| 2026-12-06 | Added layer-aware cache-first channel promotion (`staging` $\rightarrow$ `unstable` $\rightarrow$ `stable`) and per-package stability vs. cutting-edge channel mixing | [[adr/006-federated-multi-repo-governance-and-permission-diff-ci\|ADR-006]] |
| 2026-12-06 | Added composable per-mixin CycloneDX/SPDX SBOMs, CSAF/VEX attribution, and Trustify (RHTPA) CVE blast-radius tracking (`[A-RES-05-6]`) | [[adr/006-federated-multi-repo-governance-and-permission-diff-ci\|ADR-006]] |
