---
id: README
title: "cpm: Container-Based Declarative Package Manager (Research & Architecture)"
type: readme
status: active
date: "2026-12-06"
tags:
  - cpm
  - readme
  - containers
  - declarative-packaging
  - multi-base
  - podman
aliases:
  - "Project Overview"
  - "README"
---

# `cpm` — Container-Based Declarative Package Manager (Research & Architecture Repo)

Welcome to the documentation, literature research, and architectural specification repository for **`cpm`** (**Container Package Manager**, hosted under [`Container-Package-Manager`](https://github.com/orgs/Container-Package-Manager/repositories)), a Master's thesis project investigating a **Nix-inspired, Git-backed declarative package manager where every package is a composable OCI container image** [@dolstra2004nix; @oci2023imagespec].

> [!IMPORTANT]
> **Core Research Questions & Relationship to Prior `ctpm` Prototype:**
> * **Git-Backed Declarative Repository & OCI Packages:** Package recipes (`pkg.toml` + `Containerfile`), reusable runtime mixins, and host release manifests live in a Git repository pinned in `cpm.lock`, yielding atomic generation rollbacks on immutable and traditional Linux desktops (Fedora Atomic / Bazzite, SELinux enforcing).
> * **Multi-Base Layer Mixing & Content-Addressed Deduplication:** Extending beyond the prior single-base prototype (`ctpm`), `cpm` investigates composing orthogonal runtime layers (`cli + python3.12 + cuda12.6 + qt6`) as a DAG via OCI layer lists, mount-time `overlayfs`, `composefs` file-level CAS [@larsson2023composefs], and `zstd:chunked` partial pulls [@podman2024storage]—paired with static file/whiteout conflict checking and deterministic cache trigger synthesis (`ldconfig`, `fc-cache`).
> * **Runtime Detachment, Zero Podman Spam & Prune Immunity:** Evaluates **Podman-in-Podman** [@walsh2021podmaninpodman] vs. **Detached Podman Paths (`CONTAINERS_CONF` `static_dir`/`volume_path` + `CONTAINERS_STORAGE_CONF` `graphroot`/`runroot`)** [@podman2024containersconf; @podman2024storage] vs. **Vendored Podman** vs. **Direct `bubblewrap` / `crun` (`libcrun`)** [@bubblewrap2024docs; @crun2024docs; @oci2023runtimespec] so `cpm` never pollutes `podman ps`/`images`/`volume ls` and survives `podman system prune -a --volumes`.
> * **Flatpak-Inspired User vs. System Scopes & App-Bound Instant Spin-Up:** Decouples `--system` (`/var/lib/cpm`) and `--user` (`~/.local/share/cpm`) scopes from runtime privilege [@flatpak2024installations] and targets direct `bubblewrap`/`crun` launch over pre-materialized `composefs` bundles so apps **shut down immediately on exit** (zero idle containers) while **spinning up near-instantly from off**.
> * **Declarative Host Requirements & Portal-Mediated Sandboxing:** Validates `[host_requirements]` (kernel, GPU/Vulkan/CUDA, CPU ISA, Wayland, portals) in pure `cpm-core` before pulling layers, and sandboxes GUI containers like Flatpak—reusing host `xdg-desktop-portal`, `xdg-document-portal`, and app-bound `xdg-dbus-proxy --fd` [@flatpak2024sandbox; @xdgportal2024docs; @xdgdbusproxy2024docs] ([[adr/005-host-requirements-and-portal-sandboxing|ADR-005]]).
> * **Federated Multi-Repo Governance, Per-Mixin SBOM/VEX & Permission-Diff CI:** Separates slow-moving shared bases/mixins (`cpm-core-bases` per release branch) from TUF-delegated curated repos [@tuf2024spec] and upstream self-hosted `ghcr.io` repos—with lossless `app_id`-keyed source migration (`cpm migrate`), Flathub-inspired PR permission-diff classification (`LOW`/`MEDIUM`/`HIGH`) [@flathub2024governance], and composable per-layer CycloneDX/SPDX SBOM + CSAF/VEX attribution modeled on Trustify / RHTPA [@trustify2024docs] ([[adr/006-federated-multi-repo-governance-and-permission-diff-ci|ADR-006]]).
>
> * Start exploring from [[INDEX|docs/INDEX.md (Master Knowledge Base Index)]] or the [[GLOSSARY|docs/GLOSSARY.md (Plain-English Terminology Glossary)]].

---

## 1. Core Architectural Rules (Non-Negotiable)

1. **Pure Core, Swappable Impure Adapters ([[adr/001-pure-core-and-swappable-runtime-adapters|ADR-001]]):** `cpm-core` handles schemas (`schema_version = 1`), DAG resolution, static file/whiteout conflict verification, `cpm-build-v2` canonical hashing, and generation planning with zero subprocesses, network I/O, or `unsafe` code. Composition (`LayerComposer`) and execution (`ContainerRuntime`) live behind orthogonal traits so competing backends can be benchmarked fairly.
2. **Git-Backed Recipes & Digest-Pinned Lockfiles ([[adr/002-git-backed-declarative-repo-and-oci-packages|ADR-002]]):** Every installed package pins an exact 40-hex Git commit SHA, digest-pinned OCI base/mixin references (`repo@sha256:...`), and canonical `BuildHash` in `cpm.lock`, enabling Nix-style binary cache substitution in standard OCI registries with Sigstore verification [@sigstore2024docs].
3. **Explicit Multi-Base Conflict & Trigger Governance ([[adr/003-multi-base-layer-mixing-and-cas-dedup|ADR-003]]):** Sibling mixins may not silently overwrite regular files or issue cross-mixin `.wh.*` whiteouts; shared runtime caches (`/etc/ld.so.cache`, `fc-cache`) are synthesized deterministically by `cpm-compose`.
4. **SELinux Enforcing & TTY Fidelity Invariants ([[research/04-host-integration-desktop-and-security]]):** Never apply `:Z` or `:z` to `$HOME` or `$PWD` (`:Z` is strictly reserved for `cpm`-owned private service volumes); pass `-t` in `cpm-shim` only when both `stdin` and `stdout` are TTYs.

---

## 2. Open Research Matrix

| Research Dimension | Prior `ctpm` / Ambient Baseline | `cpm` Candidate Axes Under Evaluation | Primary Research Chapter & Spec |
| :--- | :--- | :--- | :--- |
| **Package Repo & Format** | Linear single-tier `pkg.toml` + `ctpm.lock` (`ctpm`) | Git-backed `releases/` + `mixins/` + `packages/` DAG with atomic `~/.local/share/cpm/generations/` | [[research/01-declarative-git-package-management]], [[architecture/git-repo-and-generation-model]] |
| **Multi-Base Mixing & Dedup** | Single `FROM` parent (`Tier::Cli \| Gui \| Compute`) | `OciLayerListDag` vs. `MountTimeMultiLowerOverlay` vs. `ComposefsCas` + `zstd:chunked` + static conflict checker | [[research/02-multi-base-layer-composition-and-dedup]], [[architecture/multi-base-layer-graph]] |
| **Runtime Detachment & Scopes** | Host `podman` + shared `~/.local/share/containers/storage` | `DetachedPathPodman` (`static_dir`/`volume_path`/`graphroot`) vs. `VendoredDetachedPodman` vs. `PodmanInPodman` vs. `DirectOciEngine` (`crun`) vs. `FlatpakStyleBwrapCrun` (`--system`/`--user`) | [[research/03-runtime-detachment-and-podman-isolation]], [[architecture/runtime-detachment-boundary]], [[adr/004-flatpak-inspired-user-and-system-scopes\|ADR-004]] |
| **Desktop, Portals & Host Reqs** | Ephemeral Podman shim (`ctpm-shim`) + default Quadlet | `DirectStatelessBwrapCrun` + `FlatpakPortalSandbox` (`xdg-dbus-proxy --fd` + host `xdg-desktop-portal`) + pure-core `[host_requirements]` validation; `--user` > `--system` `$PATH`; SELinux | [[research/04-host-integration-desktop-and-security]], [[adr/005-host-requirements-and-portal-sandboxing\|ADR-005]] |
| **Reproducibility & Governance** | `ctpm-build-v1` single-base SHA-256 hash | `cpm-build-v2` multi-base DAG hash + Sigstore/TUF + `RepoGov::TieredFederatedIndex` (vs. Git submodules) + PR permission-diff bot (`LOW`/`MEDIUM`/`HIGH`) + per-mixin CycloneDX/SPDX SBOM & VEX (`[@trustify2024docs]`) + `cpm migrate` | [[research/05-reproducibility-caching-and-supply-chain]], [[adr/006-federated-multi-repo-governance-and-permission-diff-ci\|ADR-006]] |
| **Verification & Benchmarks** | Unit/proptest + basic CLI e2e | Suites A–G: $\text{DR}_{\text{multi}}$, $B_{\text{pull}}$, $T_{\text{off}\rightarrow\text{exec}}$ + 0 idle procs, 0 Podman spam + prune chaos, multi-user `--system`/`--user`, portals/host-reqs, PR permission-diff, SBOM/VEX blast-radius & migration | [[research/06-benchmarking-and-evaluation-methodology]], [[experiments/README]] |

---

## 3. Repository & Epistemic Architecture (Mutability Split)

### Living Documents vs. Immutable Snapshots

* **Living Documents (Mutable, Chapter-Based under `docs/`):**
  * `docs/research/01-*.md` through `06-*.md`, `docs/architecture/*.md`, and [[GLOSSARY|docs/GLOSSARY.md]] are updated in place as understanding evolves and map 1:1 to future Master's thesis chapters.
* **Immutable Snapshots (Append-Only, Date/Numbered under `docs/`):**
  * `docs/adr/NNN-*.md` — Sequential Architecture Decision Records preserving *why* a design choice was made.
  * `docs/experiments/YYYY-MM-DD-<slug>.md` — Append-only benchmark and prototype logs ([[experiments/README]]).

### Epistemic Discipline in `docs/research/` and `docs/experiments/`

1. **Assumption Lifecycle (`## Assumptions`):** Assumptions are never deleted when falsified. Every assumption uses a lifecycle checkbox and `#assumption` tag (`- [ ] **Active:**`, `- [x] **Verified:**`, `- [-] **Refuted:**`). Per `scripts/check_consistency.ts`, no assumption may be marked `Verified` or `Refuted` without linking a dated experiment log (`[[experiments/YYYY-MM-DD-...]]`).
2. **Dead-End Record (`## What Was Tried`):** Permanently records rejected approaches, prototype audits, and dead ends alongside *why* they were abandoned, while `## Conclusions` separates verified literature facts from active `cpm` hypotheses.
3. **Downloaded-Source Citation Discipline:** Only cite claims verified directly against downloaded local sources archived in `citations/html/` and `citations/pdfs/` ([[citations/sources]]).
4. **Milestone Tracking (`## Revision Log` & [[CHANGELOG]]):** Git tracks fine-grained line diffs (`git log -p`), while a compact 3-column `## Revision Log` at the bottom of each research chapter and [[CHANGELOG|docs/CHANGELOG.md]] track major pivots.

---

## 4. Repository Index (Auto-Synchronized)

<!-- AUTO-INDEX:START -->
### Research Chapters (`docs/research/`)

| ID | Chapter | Status |
| :--- | :--- | :--- |
| `RES-01` | [[research/01-declarative-git-package-management\|Git-Backed Declarative Package Management and OCI Container Packages]] | `active` |
| `RES-02` | [[research/02-multi-base-layer-composition-and-dedup\|Multi-Base Layer Composition, Content-Addressed Deduplication, and Conflict Semantics]] | `active` |
| `RES-03` | [[research/03-runtime-detachment-and-podman-isolation\|Runtime Detachment: Podman Namespace Spam, User vs. System Scopes, and Alternatives Beyond Podman]] | `active` |
| `RES-04` | [[research/04-host-integration-desktop-and-security\|Host Integration, Declarative Host Requirements, Portal Sandboxing, and SELinux Security]] | `active` |
| `RES-05` | [[research/05-reproducibility-caching-and-supply-chain\|Build Reproducibility, Binary Caches, Multi-Repo Governance, and Supply-Chain Integrity]] | `active` |
| `RES-06` | [[research/06-benchmarking-and-evaluation-methodology\|Benchmarking Methodology: Deduplication Matrices, Latency Harness, and Chaos Isolation Tests]] | `active` |

### Architecture Specifications (`docs/architecture/`)

| ID | Specification | Status |
| :--- | :--- | :--- |
| `ARCH-GIT-REPO` | [[architecture/git-repo-and-generation-model\|Git Package Repository Layout, Declarative Manifests, and Dual-Scope Generation Model]] | `active` |
| `ARCH-MULTI-BASE` | [[architecture/multi-base-layer-graph\|Multi-Base Layer Graph, Conflict Detection, and cpm-build-v2 Specification]] | `active` |
| `ARCH-OVERVIEW` | [[architecture/overview-and-dataflow\|cpm End-to-End Architecture and Dataflow]] | `active` |
| `ARCH-RUNTIME-DETACH` | [[architecture/runtime-detachment-boundary\|Runtime Detachment Boundary, User/System Scopes, and App-Bound Execution]] | `active` |

### Architecture Decision Records (`docs/adr/`)

| ADR | Decision | Status | Date |
| :--- | :--- | :--- | :--- |
| `ADR-001` | [[adr/001-pure-core-and-swappable-runtime-adapters\|Pure Core Domain Engine and Swappable Runtime / Composition Adapters]] | `accepted` | 2026-12-06 |
| `ADR-002` | [[adr/002-git-backed-declarative-repo-and-oci-packages\|Git-Backed Declarative Package Repository and Digest-Pinned OCI Packages]] | `accepted` | 2026-12-06 |
| `ADR-003` | [[adr/003-multi-base-layer-mixing-and-cas-dedup\|Multi-Base Layer Mixing via DAG Resolution, Static Conflict Checking, and CAS Deduplication]] | `proposed` | 2026-12-06 |
| `ADR-004` | [[adr/004-flatpak-inspired-user-and-system-scopes\|Flatpak-Inspired User/System Scopes, Zero-Spam Prune Immunity, and App-Bound Instant Spin-Up]] | `proposed` | 2026-12-06 |
| `ADR-005` | [[adr/005-host-requirements-and-portal-sandboxing\|Declarative Host Requirements and Flatpak-Style Sandboxing Reusing XDG Desktop Portals]] | `proposed` | 2026-12-06 |
| `ADR-006` | [[adr/006-federated-multi-repo-governance-and-permission-diff-ci\|Federated Multi-Repo Governance, Per-Release Signed Catalogs, Upstream Incubation, and PR Permission-Diff CI]] | `proposed` | 2026-12-06 |

### Recent Experiments (`docs/experiments/`)

| Date | Experiment | Status |
| :--- | :--- | :--- |
| — | *No experiment runs logged yet (see [[experiments/README]])* | — |
<!-- AUTO-INDEX:END -->

---

## 5. Devcontainer, Static Site Builder & TypeScript (`tsx`) Automation

All repository hygiene and static-site generator scripts live in `scripts/` (`scripts/check_consistency.ts`, `scripts/gen.ts`, `scripts/build_site.ts`, and `scripts/site/*`), executed via `tsx`. Dependencies are managed deterministically via `.devcontainer/devcontainer.json` and `package.json`.

```bash
# 1. Run all consistency checks (wikilinks, citations, HTML snapshots, frontmatter, assumption lifecycle guard)
make check

# 2. Build the Preact + DaisyUI + Tailwind static site into dist/ (for GitHub Pages)
make build

# 3. Scaffold the next sequential ADR or dated experiment log
make new-adr SLUG=composefs-cas-evaluation
make new-exp SLUG=multi-base-dedup-matrix

# 4. Regenerate docs/INDEX.md and the auto-index section in README.md
make sync-indexes
```
