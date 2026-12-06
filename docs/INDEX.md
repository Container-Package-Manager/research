---
id: INDEX
title: "cpm Knowledge Base Master Index"
type: index
status: active
date: "2026-12-06"
tags:
  - cpm
  - index
  - moc
aliases:
  - "Master Index"
  - "Master Knowledge Base Index (MOC)"
  - "MOC"
---

# `cpm` Knowledge Base Master Index

> [!NOTE]
> This Map of Content (MOC) is synchronized by `npx tsx scripts/gen.ts sync-indexes`. Open the `docs/` directory as your Obsidian Vault root to browse the full knowledge graph.

## 1. Living Research Chapters (`docs/research/`)

| ID | Chapter | Status | Last Updated |
| :--- | :--- | :--- | :--- |
| `RES-01` | [[research/01-declarative-git-package-management\|Git-Backed Declarative Package Management and OCI Container Packages]] | `active` | 2026-12-06 |
| `RES-02` | [[research/02-multi-base-layer-composition-and-dedup\|Multi-Base Layer Composition, Content-Addressed Deduplication, and Conflict Semantics]] | `active` | 2026-12-06 |
| `RES-03` | [[research/03-runtime-detachment-and-podman-isolation\|Runtime Detachment: Podman Namespace Spam, User vs. System Scopes, and Alternatives Beyond Podman]] | `active` | 2026-12-06 |
| `RES-04` | [[research/04-host-integration-desktop-and-security\|Host Integration, Declarative Host Requirements, Portal Sandboxing, and SELinux Security]] | `active` | 2026-12-06 |
| `RES-05` | [[research/05-reproducibility-caching-and-supply-chain\|Build Reproducibility, Binary Caches, Multi-Repo Governance, and Supply-Chain Integrity]] | `active` | 2026-12-06 |
| `RES-06` | [[research/06-benchmarking-and-evaluation-methodology\|Benchmarking Methodology: Deduplication Matrices, Latency Harness, and Chaos Isolation Tests]] | `active` | 2026-12-06 |

## 2. Living Architecture Specifications (`docs/architecture/`)

| ID | Specification | Status | Last Updated |
| :--- | :--- | :--- | :--- |
| `ARCH-GIT-REPO` | [[architecture/git-repo-and-generation-model\|Git Package Repository Layout, Declarative Manifests, and Dual-Scope Generation Model]] | `active` | 2026-12-06 |
| `ARCH-MULTI-BASE` | [[architecture/multi-base-layer-graph\|Multi-Base Layer Graph, Conflict Detection, and cpm-build-v2 Specification]] | `active` | 2026-12-06 |
| `ARCH-OVERVIEW` | [[architecture/overview-and-dataflow\|cpm End-to-End Architecture and Dataflow]] | `active` | 2026-12-06 |
| `ARCH-RUNTIME-DETACH` | [[architecture/runtime-detachment-boundary\|Runtime Detachment Boundary, User/System Scopes, and App-Bound Execution]] | `active` | 2026-12-06 |

## 3. Immutable Architecture Decision Records (`docs/adr/`)

| ADR | Decision Title | Status | Date |
| :--- | :--- | :--- | :--- |
| `ADR-001` | [[adr/001-pure-core-and-swappable-runtime-adapters\|Pure Core Domain Engine and Swappable Runtime / Composition Adapters]] | `accepted` | 2026-12-06 |
| `ADR-002` | [[adr/002-git-backed-declarative-repo-and-oci-packages\|Git-Backed Declarative Package Repository and Digest-Pinned OCI Packages]] | `accepted` | 2026-12-06 |
| `ADR-003` | [[adr/003-multi-base-layer-mixing-and-cas-dedup\|Multi-Base Layer Mixing via DAG Resolution, Static Conflict Checking, and CAS Deduplication]] | `proposed` | 2026-12-06 |
| `ADR-004` | [[adr/004-flatpak-inspired-user-and-system-scopes\|Flatpak-Inspired User/System Scopes, Zero-Spam Prune Immunity, and App-Bound Instant Spin-Up]] | `proposed` | 2026-12-06 |
| `ADR-005` | [[adr/005-host-requirements-and-portal-sandboxing\|Declarative Host Requirements and Flatpak-Style Sandboxing Reusing XDG Desktop Portals]] | `proposed` | 2026-12-06 |
| `ADR-006` | [[adr/006-federated-multi-repo-governance-and-permission-diff-ci\|Federated Multi-Repo Governance, Per-Release Signed Catalogs, Upstream Incubation, and PR Permission-Diff CI]] | `proposed` | 2026-12-06 |

## 4. Immutable Experiment Logs (`docs/experiments/`)

See [[experiments/README|Experiment Workflow Guide]] for instructions on recording new runs.

| Date | Experiment | Status |
| :--- | :--- | :--- |
| — | *No experiment runs logged yet (see [[experiments/README]])* | — |

## 5. Glossary, Changelog & Citations (`citations/`)

* **Plain-English Terminology Glossary:** [[GLOSSARY|Plain-English Glossary of Container & Package Management Terms]]
* **Milestone Changelog:** [[CHANGELOG|Research & Architecture Milestone Changelog]]
* **Citation Index & License Registry:** [[citations/sources|Master Citation Sources Table]]
* **Private PDF Submodule Guide:** [[citations/sources#Optional Private PDF Submodule (citations/pdfs/)|Reference PDFs Submodule Guide (citations/pdfs/)]]

## 6. Assumptions Lifecycle Registry (`#assumption`)

- [ ] **Active** ([[research/01-declarative-git-package-management|RES-01]]): `[A-RES-01-1]` Resolving package recipes directly from pinned Git repository revisions (`cpm.lock` commit SHAs) combined with digest-pinned OCI base/mixin references provides deterministic build/install plans across machines without requiring a custom central package metadata server.
- [ ] **Active** ([[research/01-declarative-git-package-management|RES-01]]): `[A-RES-01-2]` Expressing packages as OCI container images with declarative host-integration descriptors (`bins`, `service`, `mounts`, `devices`) supports CLI tools, Wayland GUI applications, and background systemd Quadlet services under a single uniform packaging abstraction on Fedora Atomic / Bazzite and traditional Linux.
- [ ] **Active** ([[research/01-declarative-git-package-management|RES-01]]): `[A-RES-01-3]` Preserving a pure `cpm-core` crate decoupled from runtime execution and composition backends enables controlled A/B benchmarking across linear OCI (`ctpm` baseline), multi-base DAG composition, and detached Podman modes without changing user manifests.
- [ ] **Active** ([[research/02-multi-base-layer-composition-and-dedup|RES-02]]): `[A-RES-02-1]` Composing package environments from a DAG of independent base and mixin layers reduces total local storage footprint ($\text{DR}_{\text{multi}}$) and network pull bytes ($B_{\text{pull}}$) substantially compared to linear single-base OCI images (`ctpm` baseline) across multi-stack package matrices (`python`, `cuda`, `qt6`, `cli`).
- [ ] **Active** ([[research/02-multi-base-layer-composition-and-dedup|RES-02]]): `[A-RES-02-2]` Static file-tree conflict detection (checking path collisions and cross-mixin `.wh.*` whiteouts) combined with deterministic post-merge cache trigger synthesis (`ldconfig`, `fc-cache`, `glib-compile-schemas`) is sufficient to compose FHS-layout distro mixins reliably without broken shared library resolution.
- [ ] **Active** ([[research/02-multi-base-layer-composition-and-dedup|RES-02]]): `[A-RES-02-3]` File-level content-addressed storage via `composefs` (EROFS + `objects/<sha256>`) achieves measurably higher storage deduplication and lower multi-container RSS memory overhead (via shared page cache) than layer-granularity OCI `overlayfs` when independent packages include overlapping libraries.
- [ ] **Active** ([[research/02-multi-base-layer-composition-and-dedup|RES-02]]): `[A-RES-02-4]` Encoding base and mixin layers with `zstd:chunked` reduces incremental network pull bytes during mixin/package upgrades compared to standard gzip or unchunked zstd OCI tarballs.
- [ ] **Active** ([[research/02-multi-base-layer-composition-and-dedup|RES-02]]): `[A-RES-02-5]` Flattening resolved multi-base DAGs (including zero-payload transient group mixins) once at `cpm sync` time into a single CAS-backed rootfs (`HardlinkCasTree` or `ComposefsCas`) eliminates runtime `OverlayFS` stacking overhead while reducing exposed sandbox file count compared to monolithic utility layers.
- [ ] **Active** ([[research/03-runtime-detachment-and-podman-isolation|RES-03]]): `[A-RES-03-1]` Isolating `cpm`'s Podman state via private `CONTAINERS_CONF` (`static_dir`, `volume_path`) and `CONTAINERS_STORAGE_CONF` (`graphroot`, `runroot`) prevents host `podman system prune -a --volumes` and arbitrary host `containers.conf` edits from disrupting `cpm` packages, volumes, or shims.
- [ ] **Active** ([[research/03-runtime-detachment-and-podman-isolation|RES-03]]): `[A-RES-03-2]` Aligning SELinux file contexts on `cpm`'s custom `graphroot` with standard container storage labeling allows `DetachedPathPodman` and `VendoredDetachedPodman` to run cleanly under `SELinux=enforcing` with zero unintended AVC denials.
- [ ] **Active** ([[research/03-runtime-detachment-and-podman-isolation|RES-03]]): `[A-RES-03-3]` Direct OCI execution (`DirectOciEngine` / `FlatpakStyleBwrapCrun` via `crun`/`libcrun` or `bubblewrap`) reduces cold CLI shim latency by >3× compared to `DetachedPathPodman` and >5× compared to `PodmanInPodman` while maintaining equivalent namespace isolation.
- [ ] **Active** ([[research/03-runtime-detachment-and-podman-isolation|RES-03]]): `[A-RES-03-4]` Rootless `PodmanInPodman` incurs unacceptable cold-start latency and double-namespace passthrough complexity for interactive desktop/CLI shims compared to `DetachedPathPodman`, while still exposing an outer container/volume to host `podman ps` and `podman system prune`.
- [ ] **Active** ([[research/03-runtime-detachment-and-podman-isolation|RES-03]]): `[A-RES-03-5]` Adopting Flatpak-inspired `--system` (`/var/lib/cpm`, shared read-only across users) and `--user` (`~/.local/share/cpm`) stores executed unprivileged via `bubblewrap` or `crun` eliminates multi-user package duplication without requiring rootful container execution or Podman `ignore_chown_errors` UID squashing.
- [ ] **Active** ([[research/03-runtime-detachment-and-podman-isolation|RES-03]]): `[A-RES-03-6]` Under `DetachedPathPodman`, `DirectOciEngine`, and `FlatpakStyleBwrapCrun`, installing and running 12 `cpm` packages produces **zero** new entries in host `podman ps -a`, `podman images`, and `podman volume ls`, and retains 100% of installed packages and persistent volumes after `podman system prune -a --volumes` and `podman volume prune -f`.
- [ ] **Active** ([[research/04-host-integration-desktop-and-security|RES-04]]): `[A-RES-04-1]` A minimal Rust `cpm-shim` binary executing via `execvp` with conditional TTY allocation (`isatty(stdin) && isatty(stdout)`) preserves Unix pipeline semantics, exit codes, and interactive terminal behavior identically to native host binaries.
- [ ] **Active** ([[research/04-host-integration-desktop-and-security|RES-04]]): `[A-RES-04-2]` Using a read-only warm sidecar container (`--read-only` rootfs + ephemeral `tmpfs`) reduces `podman` repeat-exec latency below 20 ms, at the cost of violating app-bound shutdown unless an idle timeout reaper is added.
- [ ] **Active** ([[research/04-host-integration-desktop-and-security|RES-04]]): `[A-RES-04-3]` Restricting `:Z` relabeling strictly to `cpm`-owned private volumes while pairing `--userns=keep-id` and scoped mount policies for `$PWD`, Wayland, PipeWire, and `/dev/dri` avoids host file label corruption and yields zero unintended SELinux AVC denials under `SELinux=enforcing`.
- [ ] **Active** ([[research/04-host-integration-desktop-and-security|RES-04]]): `[A-RES-04-4]` Placing `--user` generation binaries ahead of `--system` generation binaries in `$PATH` while launching both unprivileged via `bubblewrap`/`crun` and storing persistent data in `cpm`-owned volume directories enables Flatpak-like per-user overrides without breaking system-wide package sharing or exposing volumes to `podman volume prune`.
- [ ] **Active** ([[research/04-host-integration-desktop-and-security|RES-04]]): `[A-RES-04-5]` Launching pre-materialized generation bundles directly with `bubblewrap` or `crun`/`libcrun` over a `composefs` backing store achieves cold-from-off spin-up in <15 ms while guaranteeing **zero** lingering container, `conmon`, or sidecar processes once the application exits.
- [ ] **Active** ([[research/04-host-integration-desktop-and-security|RES-04]]): `[A-RES-04-6]` Combining `bubblewrap`/`crun` with a per-launch `xdg-dbus-proxy --filter --fd=N`, per-app `xdg-document-portal` FUSE mounts, and synthesized read-only `/.flatpak-info` metadata allows sandboxed `cpm` GUI packages to reuse host XDG Desktop Portals (`FileChooser`, `ScreenCast`, `Print`, notifications) with strict per-app isolation and zero lingering `xdg-dbus-proxy` processes after app exit.
- [ ] **Active** ([[research/04-host-integration-desktop-and-security|RES-04]]): `[A-RES-04-7]` Validating declarative `[host_requirements]` (kernel, arch/CPU ISA, GPU devices, Wayland, and portal services) inside pure `cpm-core` against a `HostCapabilities` snapshot deterministically rejects incompatible hosts before registry pulls and enables declarative fallback mixin selection.
- [ ] **Active** ([[research/05-reproducibility-caching-and-supply-chain|RES-05]]): `[A-RES-05-1]` The length-prefixed `cpm-build-v2` canonical hashing scheme produces byte-identical `BuildHash` outputs across distinct host Linux distributions, CPU architectures (for a fixed `target_platform`), and filesystem iteration orders, while changing deterministically on any input, mixin order, or base digest mutation.
- [ ] **Active** ([[research/05-reproducibility-caching-and-supply-chain|RES-05]]): `[A-RES-05-2]` Keying OCI binary cache tags by `cpm-build-v2` `BuildHash` and independently caching mixin layers enables >90% cache reuse across multi-package developer profiles when adding a new package that shares existing mixins.
- [ ] **Active** ([[research/05-reproducibility-caching-and-supply-chain|RES-05]]): `[A-RES-05-3]` Enforcing `SOURCE_DATE_EPOCH` and sorted tar metadata (`buildah --timestamp`) produces reproducible OCI layer `diff_id` digests across independent rebuilds of deterministic package recipes.
- [ ] **Active** ([[research/05-reproducibility-caching-and-supply-chain|RES-05]]): `[A-RES-05-4]` Separating `cpm-core-bases` (shared `releases/` and `mixins/`) from a TUF-signed machine-generated catalog over per-app/upstream Git+OCI repos achieves cross-repo mixin deduplication, zero superproject Git-submodule noise, and lossless `app_id`-preserving source migration (`cpm migrate`).
- [ ] **Active** ([[research/05-reproducibility-caching-and-supply-chain|RES-05]]): `[A-RES-05-5]` Running an automated deterministic permission-diff analyzer (`LOW`/`MEDIUM`/`HIGH`) that decouples zero-permission-diff updates from human security-moderator gates eliminates routine update backlogs while blocking 100% of unreviewed sandbox weakenings.
- [ ] **Active** ([[research/05-reproducibility-caching-and-supply-chain|RES-05]]): `[A-RES-05-6]` Attaching per-layer CycloneDX/SPDX SBOMs (`pURL`s) to independent base and mixin nodes allows `cpm` and supply-chain analyzers (such as Trustify / RHTPA) to derive full-package SBOMs via DAG composition and remediate shared-runtime CVEs across all dependent packages by promoting a single patched mixin layer without rebuilding untouched application upper layers.
- [ ] **Active** ([[research/06-benchmarking-and-evaluation-methodology|RES-06]]): `[A-RES-06-1]` Measuring a 12-package combinatorial matrix (`{cli, gui}` $\times$ `{python, nodejs, rust}` $\times$ `{cuda, vulkan}`) with controlled layer payloads cleanly isolates the storage and network deduplication delta between linear single-base OCI, OCI Layer-List DAG, and `composefs` CAS.
- [ ] **Active** ([[research/06-benchmarking-and-evaluation-methodology|RES-06]]): `[A-RES-06-2]` Automated `hyperfine` + `ausearch -m AVC` + `podman system prune -a` chaos scripts can deterministically verify both latency distributions (<5% run-to-run variance) and runtime detachment guarantees on Fedora/Bazzite.
- [ ] **Active** ([[research/06-benchmarking-and-evaluation-methodology|RES-06]]): `[A-RES-06-3]` The Layer-Mixing Conflict Torture Suite catches 100% of injected file-collision, whiteout-shadowing, and missing-`ldconfig`-trigger failure modes before container execution.
