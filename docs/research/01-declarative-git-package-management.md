---
id: RES-01
title: "Git-Backed Declarative Package Management and OCI Container Packages"
type: research-chapter
status: active
date: "2026-12-06"
tags:
  - cpm
  - research
  - declarative-packaging
  - git-repo
  - oci
  - nix
aliases:
  - "01-declarative-git-package-management"
  - "RES-01"
---

# Git-Backed Declarative Package Management and OCI Container Packages

## Overview

Traditional Linux package managers (`dnf`, `apt`, `pacman`) mutate a single shared root filesystem (`/usr`, `/etc`, `/var`), coupling installed software to the host OS release and making per-package dependency isolation, atomic rollbacks, and cross-distro portability fragile—especially on immutable desktop systems such as Fedora Atomic / Silverblue and Bazzite. Functional package managers like **Nix** [@dolstra2004nix] and **GNU Guix** [@courtes2013guix] solve reproducibility and rollback through content/input-addressed stores (`/nix/store` or `/gnu/store`) backed by declarative Git repositories (`nixpkgs`), while **OSTree** [@walters2023ostree] and **Flatpak** [@larsson2018flatpak] deliver immutable filesystem trees and desktop sandboxing.

**Container Package Manager (`cpm`)** explores a different point in the design space: **treating OCI container images [@oci2023imagespec] as first-class packages resolved from a declarative Git package repository** (analogous to `nixpkgs`), paired with a declarative user manifest (`cpm.toml`), a digest-pinned lockfile (`cpm.lock`), and atomic generation switching. This chapter surveys functional and container-based packaging models, audits the prior `ctpm` prototype design, and defines the peer-alternative matrix used to evaluate `cpm`.

## Literature Survey & Paper Notes

### Functional Package Management (`Nix` & `Guix`)

* **Store Isolation & Input Addressing (`[@dolstra2004nix]`):** Dolstra et al. demonstrated that storing every build artifact under a cryptographic hash of its complete build closure (`/nix/store/<hash>-<name>-<version>`) eliminates destructive upgrades, dependency "DLL hell," and undeclared host impurities. Generations are switched atomically via symlink forests, and unused closures are reclaimed by reachability-based garbage collection.
* **Declarative Git Package Trees (`[@courtes2013guix]`):** Courtès extended Nix's store model in GNU Guix by embedding package definitions in a general-purpose host language (Guile Scheme) inside a Git-versioned package tree. However, both Nix and Guix require rebuilding or substituting a bespoke ecosystem of binaries linked against store-specific dynamic linker paths rather than reusing standard Linux distribution binaries and OCI registries.

### Immutable Filesystems & Desktop Container Workflows (`OSTree`, `Flatpak`, `Distrobox`)

* **Binary Tree Versioning (`[@walters2023ostree]`):** OSTree acts as "git for operating system binaries," managing immutable filesystem trees via content-addressed object stores and hardlinks, enabling atomic upgrades and rollbacks.
* **Application Sandboxing (`[@larsson2018flatpak; @flatpak2024installations; @flatpak2024sandbox; @xdgportal2024docs]`):** Flatpak separates applications from shared runtimes backed by OSTree deduplication and `bubblewrap` sandboxing, enforces default-deny sandbox permissions (`--share`, `--socket`, `--device`, `--filesystem`) [@flatpak2024sandbox], mediates desktop capabilities (file chooser, printing, screencast) through `xdg-desktop-portal` [@xdgportal2024docs], and supports both system-wide (`$prefix/var/lib/flatpak/`) and per-user (`$HOME/.local/share/flatpak/`, `--user`) installations [@flatpak2024installations]. Yet Flatpak is heavily GUI-centric and requires bespoke runtime SDKs rather than arbitrary `Containerfile` toolchains or CLI/service binaries.

### Convergence and Divergence with Flatpak

Because `cpm` adopts Flatpak's dual `--system`/`--user` installation scopes, unprivileged `bubblewrap`/`crun` execution, and host XDG Desktop Portal reuse [@larsson2018flatpak; @flatpak2024installations; @flatpak2024sandbox; @xdgportal2024docs], a container package in `cpm` is intentionally similar to a Flatpak at the **execution boundary**—but diverges sharply in **packaging, composition, and workload scope**:

| Dimension | Flatpak (`[@larsson2018flatpak; @flatpak2024sandbox]`) | `cpm` (Container Package Manager) |
| :--- | :--- | :--- |
| **Shared Convergence** | Unprivileged `bubblewrap` userns, `--system`/`--user` stores, app-bound exit, host `xdg-desktop-portal` reuse | **Same execution & portal primitives**—avoids reinventing desktop sandboxing or portal backends |
| **Declarative State & Rollback** | Imperative `flatpak install`/`update` per app | **Git-backed `nixpkgs`-style repo (`cpm.toml` + `cpm.lock`)** with whole-profile atomic generations and rollbacks |
| **Image Format & Composition** | OSTree repo with rigid two-tier `(App + single Runtime)` + `Sdk.Extension`s | **Standard OCI images & `Containerfile`s** supporting **arbitrary multi-base DAG mixins** (`core_base` + `mixins[]`) over standard OCI registries |
| **Workload Scope** | Primarily desktop GUI apps (`/app` prefix, portal-first) | **Uniform CLI, GUI, and systemd service packages** (native POSIX pipes/`$PWD`/TTY for CLI; Flatpak-level sandbox + portals for GUI) |
| **Host Capability Constraints** | Coarse arch/runtime matching + static `finish-args` | **Explicit `[host_requirements]`** (kernel, GPU/Vulkan/CUDA, CPU ISA, Wayland/portal availability) validated at resolve time before pull |
| **Multi-Repo Federation** | Central Flathub org (`flathub/<app>`) + optional third-party OSTree remotes (`[@flathub2024governance]`) | **Federated Git + OCI (`ghcr.io`) sources** sharing Tier-1 core mixins via TUF-style delegations (`[@tuf2024spec]`): apps incubate in upstream repos and migrate cleanly by `app_id` ([[research/05-reproducibility-caching-and-supply-chain]]) |
* **Mutable Pet Containers (`[@distrobox2024docs]`):** Distrobox wraps Podman/Docker to integrate distro containers with the host `$HOME`, `$PWD`, and `.desktop` launchers. While ergonomic on immutable desktops, Distrobox containers are imperative and mutable (`apt`/`dnf` inside a long-lived container), lacking Git-pinned recipes, lockfiles, deterministic build hashes, or multi-base layer deduplication.

### Audit of the Prior `ctpm` Prototype Design

Inspection of the prior local prototype repository (`/home/lux/Projects/ctpm`, specifically `AGENTS.md`, `Cargo.toml`, and `docs/design/m1.md`) reveals a clean four-crate Rust 2024 workspace (`ctpm-core`, `ctpm-runtime`, `ctpm-cli`, `ctpm-shim`) establishing several strong invariants worth retaining:
1. **Pure Core vs. Impure Runtime Separation:** `ctpm-core` holds schemas, canonical hashing, host OS detection, and planners with zero subprocess or network side effects, while `ctpm-runtime` encapsulates `podman`, GitHub codeload fetching, and systemd unit generation.
2. **Release-Aware Tier Mapping:** `releases/<distro>.toml` maps host OS selectors (e.g., `fedora-43`, alias `bazzite-43`) to digest-pinned base images across coarse tiers (`cli`, `gui`, `compute`).
3. **Deterministic Build Hashing (`ctpm-build-v1`):** A length-prefixed SHA-256 record stream over platform, single `base_digest`, `Containerfile` bytes, sorted `ContextTree`, and `BTreeMap` build arguments.
4. **Key Architectural Limitation Motivating `cpm`:** `ctpm` binds every package to a **single linear base image** (`Tier -> PinnedOciRef`) and assumes **host Podman** (`podman` in `$PATH`) for execution. Combining orthogonal capabilities (e.g., Python + CUDA + Qt6 + CLI tools) forces either duplicating shared toolchains across fat base images or maintaining a combinatorial explosion of bespoke base images, while relying on host Podman exposes package state to host `podman system prune` and configuration drift.

## Same-Level Peer Alternatives to Test Against

To evaluate `cpm`'s Git-backed OCI package model rigorously, competing alternatives are compared at the same abstraction level (declarative or container-wrapped package installation on Linux):

| Alternative ID | Repository & Package Artifact | Isolation & Rollback Model | Multi-Base Composition | Primary Cost / Limitation |
| :--- | :--- | :--- | :--- | :--- |
| **`PkgModel::NixStore`** | Git (`nixpkgs`) $\rightarrow$ store derivations (`/nix/store`) | Symlink generation profiles; path-isolated store | Arbitrary native DAG composition via Nix expressions | Rebuilds/substitutes non-standard FHS paths; steep learning curve for OCI-native teams |
| **`PkgModel::FlatpakOstree`** | Flatpak manifests $\rightarrow$ OSTree repo (`app` + single `runtime`) | Bubblewrap sandbox + OSTree commits | Single base `runtime` + limited `Sdk.Extension`s | Poor fit for arbitrary CLI tools, host-dir workflows, or systemd-like background services |
| **`PkgModel::DistroboxImperative`** | Imperative `distrobox.ini` $\rightarrow$ mutable pet containers | Shared `$HOME`, mutable rootfs | None (single distro image per box) | No lockfile, no content-addressed build hash, no atomic generations |
| **`PkgModel::LinearOciBaseline` (`ctpm`)** | Git (`pkg.toml` + `Containerfile`) $\rightarrow$ OCI image on single tier base | Digest-pinned `ctpm.lock` + ephemeral shims / Quadlets | None (single `CTPM_BASE` per package) | Layer duplication across orthogonal stacks; coupled to host Podman state |
| **`PkgModel::DagOciCpm` (`cpm` Target)** | Git (`releases/`, `mixins/`, `packages/`) $\rightarrow$ composable OCI DAG / `composefs` | Digest-pinned `cpm.lock` + atomic generations + detached runtime | Explicit multi-base DAG mixing (`bases = [...]`) | Must solve cross-layer file collisions, whiteouts, and shared cache triggers |

## Architectural Implications for `cpm` (Hypotheses Under Design)

1. **Git as the Package Metadata & Recipe Registry (`[A-RES-01-1]`):** Storing package recipes (`pkg.toml` + `Containerfile` + build context), composable mixins (`mixins/`), and distro release manifests (`releases/`) in a Git repository provides Nix-like atomic pinning (`rev = <40-hex commit SHA>`), branch/PR workflows, and forkability without hosting a custom package index server ([[architecture/git-repo-and-generation-model]], [[adr/002-git-backed-declarative-repo-and-oci-packages|ADR-002]]).
2. **OCI Images & Composable Layers as Binary Packages (`[A-RES-01-2]`):** Using standard OCI artifacts [@oci2023imagespec] as the binary distribution unit enables standard registries (`ghcr.io`, `quay.io`, private mirrors) to act directly as Nix-style binary caches while preserving compatibility with existing Linux distro toolchains (`dnf`, `apt`, `apk`) inside build recipes.
3. **Pure-Core Rust Architecture with Swappable Backends (`[A-RES-01-3]`):** Preserving `ctpm`'s pure-core / impure-runtime split ([[adr/001-pure-core-and-swappable-runtime-adapters|ADR-001]]) allows `cpm` to test multiple layer-composition engines ([[research/02-multi-base-layer-composition-and-dedup]]) and runtime detachment modes ([[research/03-runtime-detachment-and-podman-isolation]]) under identical declarative manifests and lockfiles.

## Assumptions

> [!IMPORTANT]
> Per repository consistency rules (`scripts/check_consistency.ts`), all `cpm` architectural claims remain `- [ ] **Active:**` assumptions until empirically evaluated and linked to an executed experiment log in `docs/experiments/`.

- [ ] **Active:** `[A-RES-01-1]` Resolving package recipes directly from pinned Git repository revisions (`cpm.lock` commit SHAs) combined with digest-pinned OCI base/mixin references provides deterministic build/install plans across machines without requiring a custom central package metadata server. #assumption
- [ ] **Active:** `[A-RES-01-2]` Expressing packages as OCI container images with declarative host-integration descriptors (`bins`, `service`, `mounts`, `devices`) supports CLI tools, Wayland GUI applications, and background systemd Quadlet services under a single uniform packaging abstraction on Fedora Atomic / Bazzite and traditional Linux. #assumption
- [ ] **Active:** `[A-RES-01-3]` Preserving a pure `cpm-core` crate decoupled from runtime execution and composition backends enables controlled A/B benchmarking across linear OCI (`ctpm` baseline), multi-base DAG composition, and detached Podman modes without changing user manifests. #assumption

## What Was Tried

* **Static Design & Workspace Audit of `/home/lux/Projects/ctpm`:** Inspected `AGENTS.md`, `Cargo.toml`, `docs/design/m1.md`, and the Milestone 1 crate layout (`crates/ctpm-core`, `crates/ctpm-runtime`, `crates/ctpm-cli`, `crates/ctpm-shim`). Verified that `ctpm` establishes the `unsafe_code = "forbid"` pure-core pattern, release-tier manifest schema, and `ctpm-build-v1` canonical hashing contract, while leaving `hasher.rs` at stub stage and lacking multi-base layer mixing or Podman runtime detachment.
* **Comparative Literature Survey:** Evaluated Nix [@dolstra2004nix], Guix [@courtes2013guix], OSTree [@walters2023ostree], Flatpak [@larsson2018flatpak], and Distrobox [@distrobox2024docs] to position `cpm`'s Git + OCI hybrid model against existing Linux deployment paradigms.

## Conclusions

* **From Literature (`[@dolstra2004nix; @courtes2013guix; @walters2023ostree; @larsson2018flatpak; @flatpak2024sandbox; @xdgportal2024docs]`):** Functional package managers achieve reproducibility and atomic rollback via immutable content/input-addressed stores and Git-backed recipes, whereas Flatpak and OSTree/OCI systems achieve binary deduplication, dual-scope installation, and portal-mediated desktop sandboxing. Combining Git-pinned declarative manifests and multi-base OCI artifacts with Flatpak-style execution and portal reuse bridges both worlds.
* **For `cpm`:** Extending `ctpm`'s pure-core Git+OCI design to support multi-base layer DAGs, detached runtime isolation, and declarative `[host_requirements]` + portal sandboxing is formalized in active assumptions `[A-RES-01-1]`–`[A-RES-01-3]` and developed in [[research/02-multi-base-layer-composition-and-dedup]], [[research/03-runtime-detachment-and-podman-isolation]], and [[research/04-host-integration-desktop-and-security]].

## Revision Log

| Date | Change | Trigger |
| :--- | :--- | :--- |
| 2026-12-06 | Initialized chapter surveying Nix/Guix/OSTree/Flatpak/Distrobox and auditing `ctpm` baseline | Repo initialization & [[adr/002-git-backed-declarative-repo-and-oci-packages\|ADR-002]] |
| 2026-12-06 | Added Flatpak system-wide vs. per-user installation scope context | [[adr/004-flatpak-inspired-user-and-system-scopes\|ADR-004]] |
| 2026-12-06 | Added explicit Flatpak convergence vs. divergence table and declarative `[host_requirements]` positioning | [[adr/005-host-requirements-and-portal-sandboxing\|ADR-005]] |
| 2026-12-06 | Added multi-repo Git+OCI federation & TUF delegation positioning in Flatpak comparison | [[adr/006-federated-multi-repo-governance-and-permission-diff-ci\|ADR-006]] |
