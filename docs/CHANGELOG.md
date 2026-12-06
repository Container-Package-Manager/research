---
id: CHANGELOG
title: "cpm Research & Architecture Milestone Changelog"
type: changelog
status: active
date: "2026-12-06"
tags:
  - cpm
  - changelog
  - milestones
aliases:
  - "Milestone Changelog"
  - "CHANGELOG"
---

# `cpm` Research & Architecture Milestone Changelog

High-level narrative timeline of major research questions, verified/refuted assumptions, and architectural decisions across the `cpm` Master's thesis project. Fine-grained text diffs are tracked by Git (`git log -p`), while chapter-specific milestones are summarized in the `## Revision Log` table at the bottom of each [[INDEX|research chapter]].

## Milestone Timeline

| Date | Milestone / Pivot | Trigger & Evidence |
| :--- | :--- | :--- |
| 2026-12-06 | Initialized `cpm-research` Obsidian knowledge base under `docs/`, root `citations/` (16 primary HTML reference snapshots + BibTeX database), Devcontainer configuration, and TypeScript (`tsx`) consistency/index/Preact+DaisyUI static site automation | Repository initialization |
| 2026-12-06 | Audited `/home/lux/Projects/ctpm` Milestone 1 design (`AGENTS.md`, `Cargo.toml`, `docs/design/m1.md`) as prior prototype baseline: retained pure-core Rust separation, `pkg.toml`+`Containerfile`, SELinux `:Z` protections, and conditional TTY shims, while identifying single-base linearity and shared host Podman coupling as primary thesis research gaps | [[research/01-declarative-git-package-management]], [[adr/001-pure-core-and-swappable-runtime-adapters\|ADR-001]], [[adr/002-git-backed-declarative-repo-and-oci-packages\|ADR-002]] |
| 2026-12-06 | Formulated the **Multi-Base Layer Mixing & CAS Deduplication** research agenda comparing `OciLayerListDag`, `MountTimeMultiLowerOverlay`, `ComposefsCas`, and `zstd:chunked`, along with static file/whiteout conflict checking and deterministic `ldconfig`/`fc-cache` trigger synthesis | [[research/02-multi-base-layer-composition-and-dedup]], [[architecture/multi-base-layer-graph]], [[adr/003-multi-base-layer-mixing-and-cas-dedup\|ADR-003]] |
| 2026-12-06 | Formulated the **Runtime Detachment Matrix** comparing `HostSharedPodman`, `DetachedPathPodman`, `VendoredDetachedPodman`, `PodmanInPodman`, and `DirectOciEngine` (`crun`) across isolation, cold-start latency, SELinux `graphroot` labeling, and Quadlet integration | [[research/03-runtime-detachment-and-podman-isolation]], [[architecture/runtime-detachment-boundary]] |
| 2026-12-06 | Extended architecture with **Flatpak-Inspired `--system`/`--user` Scopes**, **Zero Podman Spam & Prune Immunity** (`CONTAINERS_CONF` `static_dir`/`volume_path` + `graphroot`), and **App-Bound Instant Cold Spin-Up** (`bubblewrap` / `crun` / `libcrun` over `composefs` bundles) backed by 4 additional archived primary sources (`20` total) | [[research/03-runtime-detachment-and-podman-isolation]], [[research/04-host-integration-desktop-and-security]], [[adr/004-flatpak-inspired-user-and-system-scopes\|ADR-004]] |
| 2026-12-06 | Added **Declarative `[host_requirements]`** (resolve-time `HostCapabilities` matching) and **Flatpak-Style Container Sandboxing Reusing Host XDG Desktop Portals** (`xdg-desktop-portal`, `xdg-document-portal` FUSE, `xdg-dbus-proxy --fd`, `/.flatpak-info`), plus an explicit Flatpak convergence/divergence analysis backed by 3 additional archived primary sources (`23` total) | [[research/01-declarative-git-package-management]], [[research/04-host-integration-desktop-and-security]], [[research/06-benchmarking-and-evaluation-methodology]], [[adr/005-host-requirements-and-portal-sandboxing\|ADR-005]] |
| 2026-12-06 | Added **Federated Multi-Repo Governance (`RepoGov::TieredFederatedIndex`)**, **Multi-Target Release Branches & Cache-First Channel Promotion (`staging` $\rightarrow$ `unstable` $\rightarrow$ `stable`)**, **Upstream-First Incubation & Lossless `app_id` Migration**, and **Automated PR Permission-Diff CI (`LOW`/`MEDIUM`/`HIGH`)** backed by 2 additional primary sources (`25` total: TUF & Flathub governance docs) | [[research/05-reproducibility-caching-and-supply-chain]], [[architecture/git-repo-and-generation-model]], [[adr/006-federated-multi-repo-governance-and-permission-diff-ci\|ADR-006]] |
| 2026-12-06 | Added **Layer Granularity Spectrum**, **Zero-Payload Transient Group Mixins**, **Install-Time Flattening (`HardlinkCasTree` & `ComposefsCas`)** eliminating runtime `OverlayFS` stacking, and **Native-Feel Cold-Start Hygiene** (pre-baked `ldconfig`/`fc-cache` + persistent per-app GPU shader caches) | [[research/02-multi-base-layer-composition-and-dedup]], [[research/04-host-integration-desktop-and-security]], [[architecture/multi-base-layer-graph]], [[research/06-benchmarking-and-evaluation-methodology]] |
| 2026-12-06 | Added **Composable Per-Mixin SBOMs & CSAF/VEX CVE Blast-Radius Attribution** backed by **Trustify** (`guacsec/trustify`, Red Hat Trusted Profile Analyzer upstream; `26` total archived primary sources) enabling single-mixin CVE remediation across dependent packages | [[research/05-reproducibility-caching-and-supply-chain]], [[research/06-benchmarking-and-evaluation-methodology]], [[architecture/git-repo-and-generation-model]], [[adr/006-federated-multi-repo-governance-and-permission-diff-ci\|ADR-006]] |
