---
id: ADR-006
title: "Federated Multi-Repo Governance, Per-Release Signed Catalogs, Upstream Incubation, and PR Permission-Diff CI"
type: adr
status: proposed
date: "2026-12-06"
tags:
  - cpm
  - adr
  - architecture
  - governance
  - federation
  - tuf
  - flathub
  - ci
  - security
aliases:
  - "ADR-006"
---

# ADR-006: Federated Multi-Repo Governance, Per-Release Signed Catalogs, Upstream Incubation, and PR Permission-Diff CI

## Status

Proposed (2026-12-06)

## Context

Because `cpm` distributes packages as standard OCI images (e.g., on `ghcr.io`) built from declarative Git recipes, scaling beyond a single author raises five operational and security questions ([[research/05-reproducibility-caching-and-supply-chain]]):
1. **Supporting External / Upstream Repos First:** Upstream authors should be able to publish and test `cpm` packages directly from their own Git + OCI (`ghcr.io`) repositories rather than waiting on a central catalog—while letting users audit provenance and seamlessly migrate once the app lands upstream/officially.
2. **Repository Split & Avoiding Git Submodule Noise:** A single monorepo bottlenecks routine app updates under central review queues. Conversely, splitting a core repository into per-maintainer or per-category **Git submodules** with automated pointer bumps generates noisy bot commits, complicates migrating apps when maintainers change, and multiplies branch-parity overhead ($B \times S$) when supporting multiple release targets (`fedora-42`, `fedora-43`, `debian-13`) on branches.
3. **Preventing Update Starvation Without Weakening Sandboxes:** Routine version/digest updates must land promptly so apps do not go stale, yet any PR that weakens sandbox permissions (e.g., adding `$HOME`, raw `x11`, or broad D-Bus access) must be caught automatically and reviewed separately from routine code review [@flathub2024governance].

## Decision

`cpm` adopts **`RepoGov::TieredFederatedIndex`** paired with an automated PR permission-diff pipeline ([[architecture/git-repo-and-generation-model]], [[research/05-reproducibility-caching-and-supply-chain]]):
1. **Three-Tier Federated Topology (No Human-Edited Submodule Superproject):**
   * **Tier 1 (`cpm-core-bases`, Core Team):** Owns `releases/` and shared `mixins/` (`python`, `cuda`, `qt6`) on clean per-release branches (`release/fedora-43`, `release/debian-13`), maximizing cross-repo layer deduplication without app-update noise.
   * **Tier 2 (Curated Delegated Repos + Per-Release TUF-Signed Catalog):** Maintained by delegated per-app/domain maintainers under TUF partial-trust delegations [@tuf2024spec]. Automated CI publishes per-release signed catalog indices (`catalog/<release_target>.json` / OCI index artifact) rather than churning Git submodule pointers in a superproject.
   * **Tier 3 (Upstream Self-Hosted Repos on `ghcr.io` / Git):** New apps incubate in their own upstream Git + OCI repositories first, referencing Tier-1 shared mixins so they still deduplicate with official packages, with optional upstream verification via Sigstore OIDC / domain verification [@sigstore2024docs; @flathub2024governance].
2. **Canonical `app_id` Keying for Lossless Migration & Auditability:**
   * Persistent data volumes live at `~/.local/share/cpm/volumes/<app_id>/`, decoupled from source repo or maintainer name.
   * `cpm audit` / `cpm diff` reports exact Git commit SHA, OCI digest, Sigstore OIDC identity, and `[sandbox]`/`[host_requirements]` diffs before activation, and resolves DAG-composed CycloneDX/SPDX SBOMs (`pURL`s) and CSAF/VEX advisories (compatible with Trustify / RHTPA [@trustify2024docs]) so shared-runtime CVEs can be attributed and remediated by promoting a single patched mixin layer through `staging` $\rightarrow$ `stable`; `cpm migrate <app_id> --to official` switches an incubating upstream app to a curated catalog in one command with zero data loss.
3. **Cache-First Channel Promotion (`staging` $\rightarrow$ `unstable` $\rightarrow$ `stable`) & Per-Package Channel Mixing:**
   * Base and mixin updates land on `staging` first; CI builds, conflict-checks, signs, and publishes all updated OCI layers to the binary cache before advancing `unstable` (cutting edge) and, after soak verification, `stable` via atomic TUF `Snapshot`/`Timestamp` metadata [@tuf2024spec; @sigstore2024docs].
   * Because multi-base OCI layers isolate package dependencies cleanly, users tracking `stable` globally can selectively override individual packages onto `unstable` without destabilizing the rest of their profile.
4. **Automated PR Permission-Diff Gate (`cpm-diff-bot`):**
   * Modeled on Flathub's `flathub/permissions` and `flatpak-builder-lint` separation [@flathub2024governance], every PR is automatically classified into:
     * **`LOW`:** Zero `[sandbox]` or `[host_requirements]` expansion, unchanged verified upstream identity, passing `cpm-lint` + conflict checks $\rightarrow$ fast-track delegated maintainer merge or controlled automerge.
     * **`MEDIUM`:** New app graduation under strict default-deny sandbox, or scoped portal/device addition $\rightarrow$ delegated maintainer review + lint pass.
     * **`HIGH`:** Sandbox weakening (`host`/`home` filesystem, raw `x11`, unrestricted D-Bus, privileged devices) or source ownership change $\rightarrow$ blocked from code-review-only merge; requires separate security-moderator approval and surfaces a visible warning to end users.

## Consequences

### Positive

* Eliminates superproject Git-submodule commit noise and $B \times S$ release-branch submodule mirroring overhead while keeping multi-maintainer autonomy.
* Keeps routine app updates fast (preventing security-update stagnation) while enforcing 100% review coverage on sandbox escalations.
* Preserves multi-base OCI layer deduplication even for third-party / incubating upstream repos by anchoring shared mixins in Tier-1 `cpm-core-bases`.
* Makes maintainer transfers and upstream $\rightarrow$ official graduations completely transparent to end users (`app_id`-keyed volumes).
* Enables O(1) shared-runtime CVE blast-radius identification and single-mixin remediation across all dependent packages via per-layer CycloneDX/SPDX SBOM + CSAF/VEX attribution [@trustify2024docs], without rescanning or rebuilding untouched application layers.

### Negative / Trade-offs

* Requires building and operating the `cpm-diff-bot` linter and TUF-signed catalog publisher CI pipeline (evaluated in Suite G of [[research/06-benchmarking-and-evaluation-methodology]]).
* Tool-enforced branch-mirrored Git submodules (`RepoGov::CoreWithGitSubmodules`) remain a documented alternative in [[research/05-reproducibility-caching-and-supply-chain]] should a smaller self-hosted organization prefer pure-Git discovery without an index artifact.

### Verification Links

* [[research/01-declarative-git-package-management]]
* [[research/04-host-integration-desktop-and-security]]
* [[research/05-reproducibility-caching-and-supply-chain]]
* [[research/06-benchmarking-and-evaluation-methodology]]
* [[architecture/git-repo-and-generation-model]]
* [[experiments/README|experiments/]]
