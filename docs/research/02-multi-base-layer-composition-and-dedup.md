---
id: RES-02
title: "Multi-Base Layer Composition, Content-Addressed Deduplication, and Conflict Semantics"
type: research-chapter
status: active
date: "2026-12-06"
tags:
  - cpm
  - research
  - multi-base
  - layer-mixing
  - overlayfs
  - composefs
  - deduplication
aliases:
  - "02-multi-base-layer-composition-and-dedup"
  - "RES-02"
---

# Multi-Base Layer Composition, Content-Addressed Deduplication, and Conflict Semantics

## Overview

In standard OCI container builds [@oci2023imagespec]—and in the prior `ctpm` prototype—every image has a **single linear parent chain** (`FROM <base>`). If package $A$ requires `{cli-base, python3.12, cuda}`, package $B$ requires `{cli-base, python3.12, qt6}`, and package $C$ requires `{cli-base, qt6, cuda}`, a linear base hierarchy forces one of two undesirable outcomes:
1. **Layer Duplication:** Each package installs `python3.12`, `cuda`, or `qt6` inside its own upper layer, duplicating hundreds of megabytes to gigabytes of identical ELF binaries and shared libraries across packages with different layer `diff_id` chains.
2. **Combinatorial Base Explosion:** Maintaining pre-built linear base images for every subset of $k$ orthogonal runtimes requires $O(2^k)$ base images, defeating cache sharing across packages.

This chapter investigates **multi-base layer mixing** for `cpm`—allowing a package image to depend on multiple independent base/mixin layers simultaneously—while analyzing the storage mechanisms (`OCI Layer-List DAG`, `Mount-Time OverlayFS`, `composefs` CAS, `zstd:chunked` partial pulls) and the hard semantic problems of mixing independent filesystem trees (file collisions, `.wh.*` whiteout ordering, package-manager database divergence, and shared cache triggers such as `/etc/ld.so.cache`).

## Literature Survey & Paper Notes

### OCI Image Layers, `OverlayFS`, and Storage Deduplication

* **OCI Image Layer Model (`[@oci2023imagespec]`):** An OCI Image Manifest specifies a `config` descriptor and an ordered `layers` array applied sequentially from index `0` (bottom) to `n-1` (top). Crucially, each layer's content-addressed identity in a registry is its compressed blob digest (`sha256`), while `config.rootfs.diff_ids` tracks the uncompressed tar SHA-256 digests in matching order. Because a layer tar archive encodes *only* the files added/modified/deleted relative to its build-time parent, reusing an existing delta layer on top of a *different* stack of lower layers is structurally valid in the OCI manifest format whenever the composed layers target disjoint or compatibly ordered paths.
* **Linux Kernel `OverlayFS` Multi-Lower Stacking (`[@overlayfs2024kernel]`):** Linux `overlayfs` natively supports stacking multiple read-only lower directories at mount time via colon-delimited `lowerdir=/lower1:/lower2:/lower3`, where **leftmost entries take precedence over rightmost entries** (`lower1` sits directly beneath `upper`, and `lower3` is the bottom-most base). Unlike linear `FROM` chains baked at build time, mount-time multi-`lowerdir` stacking allows the exact same unpacked layer directory to participate as a lower layer in arbitrary combinations of running containers without copying bytes.
* **`composefs` Content-Addressed File Deduplication (`[@larsson2023composefs]`):** Larsson and Scrivano's `composefs` decouples filesystem metadata from file payload storage. Each image or composed layer set is compiled into a compact, read-only **EROFS** metadata superblock containing directory trees, permissions, xattrs, and `fs-verity` digests, while regular file payloads live once in a flat content-addressed object store (`objects/<sha256>`). Beyond saving disk space when two independently built layers happen to contain identical files (which layer-level tar deduplication misses), `composefs` shares the **Linux kernel page cache** across containers referencing the same backing file inode—a property unavailable to separate `overlayfs` lower directories unless files are hardlinked or reflinked.

### Transport & Lazy-Pulling Optimizations

* **`zstd:chunked` & Partial Image Pulls (`[@podman2024storage]`):** `containers/storage` supports `zstd:chunked` partial pulls via `[storage.options.pull_options]` (`enable_partial_images = "true"`, `use_hard_links = "true"`, and optional `convert_images = "true"`), allowing container pulls to reuse matching content that already exists on the local system via hard links rather than re-creating duplicate files.
* **Lazy Container Provisioning (`[@harter2016slacker; @chen2022starlight]`):** Slacker (FAST '16) observed that container pulls dominate startup latency even though containers read only ~6.4% of image data on startup; Starlight (NSDI '22) demonstrated file-level delta synchronization over WANs. Similarly, OSTree [@walters2023ostree] achieves file-granularity deduplication across OS trees via hardlinked content-addressed objects.

## Same-Level Peer Alternatives to Test Against

| Alternative ID | Mixing & Deduplication Mechanism | Granularity | Page-Cache Sharing | Key Strength | Primary Failure Mode / Cost |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`Mix::LinearSingleBase` (`ctpm`)** | Single `FROM` parent (`CTPM_BASE`) + package upper layer | Layer tar | Only on shared linear prefix | Zero cross-base merge conflicts; native `podman build` | $O(2^k)$ base explosion or massive duplication across orthogonal stacks |
| **`Mix::OciLayerListDag`** | Synthesize OCI manifest `layers[]` by topologically sorting `[core_base, mixin_1..m, pkg_layer]` | Layer tar | Across identical layer digests | 100% standard OCI registry push/pull; works with stock Podman/crun | Fails if two mixins mutate the same stateful file (e.g. `/var/lib/rpm`, `ld.so.cache`) |
| **`Mix::MountTimeMultiLowerOverlay`** | Unpack each base/mixin once; assemble `lowerdir=pkg:m2:m1:base` at container start | Layer dir | Per-layer only (unless hardlinked) | Zero image re-tar/re-push cost; dynamic per-invocation mixing | Kernel `overlayfs` `lowerdir` depth limits; multi-layer VFS lookup cost at runtime |
| **`Mix::HardlinkCasTree`** (OSTree/Flatpak-style `[@walters2023ostree]`) | Flatten DAG once at `cpm sync` into 1 read-only directory of hardlinks/reflinks pointing to flat `objects/<sha256>` | **File** (`sha256`) | **Yes** (shared backing inodes across all apps) | **Zero runtime `OverlayFS` stacking**; works 100% unprivileged (`bwrap --ro-bind`); minimal exposed files | Requires read-only checkout dir per installed package; lacks `fs-verity` superblock verification |
| **`Mix::ComposefsCasDeduplication`** | Flatten DAG once at `cpm sync` into 1 read-only EROFS image pointing at a flat SHA-256 object store (`[@larsson2023composefs]`) | **File** (`sha256`) | **Yes** (shared backing inodes across any build) | **Zero runtime `OverlayFS` stacking**; file-level dedup + `fs-verity` cryptographic integrity | Requires `composefs` / EROFS mounting support and custom image/metadata builder |
| **`Mix::ChunkedPullOverlay` (Orthogonal)** | Keep linear or DAG OCI layers encoded with `zstd:chunked` (`enable_partial_images = "true"`, `use_hard_links = "true"`) | File chunk | Partial (via local hard links) | Drops network transfer and local duplication across cached content using standard OCI registries | Does not solve build-time `FROM` composition semantics on its own |

## Layer Granularity, Transient Group Mixins, and Install-Time Flattening

A central design question in multi-base container packaging is **how small layers should be**:
* **Extreme Microlayers (1 OCI Layer per Binary / 1,000+ Layers):** Fails under classic OCI/`OverlayFS` because stacking hundreds of `lowerdir` entries hits kernel mount-option limits, forces multi-layer path lookups, fragments `zstd` compression dictionaries across tiny tarballs, and multiplies HTTP registry requests.
* **Coarse "Utils-All" Mega-Layers:** Avoids mount limits at the cost of **bloated sandbox attack surface** (shipping unused shells, compilers, or network utilities into apps that never requested them) and **coarse cache invalidation** (updating one utility invalidates the entire layer for every dependent app).

`cpm` resolves this trade-off by **decoupling logical dependency granularity, network transport granularity, and runtime rootfs materialization**:
1. **Focused Capability Mixins + Zero-Payload Transient Group Mixins (Logical Layer):** Payload mixins stay cohesive and minimal (typically ~5–20 physical OCI layers per app, anchored on a stripped `core-libc` base without unneeded shells/tools). Ergonomic bundles are expressed as **transient / virtual group mixins**—zero-payload manifests declaring only `mixins = [...]` (e.g., `meta/qt6-wayland-desktop` $\rightarrow$ `[core-libc, wayland-client, mesa-egl, qt6-core]`). Security-sensitive apps bypass groups to select the minimal subset of mixins, while `cpm-core` flattens and deduplicates the transitive DAG before composition.
2. **Coarse-Enough OCI Transport (`zstd:chunked`):** Over the network, medium capability mixins preserve strong compression ratios and low HTTP overhead, while `zstd:chunked` (`enable_partial_images = "true"`, `use_hard_links = "true"`) [@podman2024storage] avoids transferring already-present files.
3. **Install-Time Flattening — Zero Runtime `OverlayFS` Stacking (`HardlinkCasTree` & `ComposefsCas`):** Individual mixins do **not** need to be overlayed separately every time an app starts. At `cpm sync` time, `cpm-compose` flattens the resolved DAG (plus its Trigger Layer) **once** into a single final read-only rootfs backed by a file-level SHA-256 store (`objects/<sha256>`), using either an OSTree-style hardlink/reflink directory tree [@walters2023ostree] or a `composefs` EROFS image [@larsson2023composefs]. At launch time, the runtime mounts **that single flattened rootfs**—delivering $O(1)$ mount cost, native-like flat VFS path lookup, shared kernel RAM page cache across apps, and zero unneeded binaries inside the sandbox.

## The Layer-Mixing Correctness Problem (Deep Technical Analysis)

Naive concatenation of independently built OCI layers fails silently on real Linux filesystems for four distinct reasons that `cpm` must resolve explicitly in `cpm-core` ([[architecture/multi-base-layer-graph]]):

1. **Path Collisions:** Two mixins (e.g., `python3.12` and `llvm19`) may both write `/usr/local/lib/libz.so.1` or `/etc/ssl/certs/ca-bundle.crt`. Under silent last-layer-wins semantics, runtime behavior depends arbitrarily on list order.
2. **OCI Whiteout (`.wh.*`) Interference:** In OCI layer tars [@oci2023imagespec], a file `.wh.<name>` or `.wh..wh..opq` deletes entries from lower layers. If `mixin_B` contains a `.wh.` whiteout intended to clean its *own* build cache or replace a file from `base`, stacking `mixin_B` above `mixin_A` can accidentally delete files provided by `mixin_A`!
3. **Distro Package Database Divergence (`/var/lib/rpm`, `/var/lib/dpkg`):** If two mixins both invoke `dnf install` on top of `base` independently, both mutate `/var/lib/rpm/rpmdb.sqlite`. Stacking them overwrites one database with the other, breaking subsequent `dnf` queries or package builds.
4. **Shared Runtime Cache Triggers:** Libraries installed by `mixin_A` into `/usr/lib64/` and `mixin_B` into `/usr/local/lib/` require a unified `/etc/ld.so.cache` (plus `fc-cache` for fonts, `glib-compile-schemas` for GTK schemas, and `update-mime-database` for desktop files).

### Two Candidate Isolation Strategies for Mixin Layers

* **Strategy A — Disjoint Prefix Isolation (`/opt/cpm/mixins/<name>-<hash>/`) + Deterministic Trigger Layer:** Mixins install payloads into content-scoped prefixes (like `/nix/store` or `/opt/...`) and expose unified entrypoints via a synthesized lightweight trigger/symlink layer (`ld.so.conf.d`, `PATH`, `PKG_CONFIG_PATH`). Eliminates FHS collisions and `.wh.*` interference at the cost of requiring mixin recipes to be prefix-aware.
* **Strategy B — FHS-Compatible Mixin Recipes + Static Tree Conflict Checker + Synthesized Trigger Layer:** Mixins build standard FHS trees against a stripped `core_base` (excluding package-manager DB mutations via `dnf --installroot` / cleanup), `cpm-core` computes the exact file manifest of every layer and rejects unannotated path collisions or cross-mixin whiteouts at resolve time, and `cpm-compose` appends a deterministic thin trigger layer (regenerated `ld.so.cache`, `fc-cache`, schemas) on top of the merged tree.

## Architectural Implications for `cpm` (Hypotheses Under Design)

1. **Directed Acyclic Graph (DAG) Package Manifests (`[A-RES-02-1]`):** Packages declare `base = "cli"` plus an ordered list `mixins = ["python-3.12", "cuda-12.6"]` (or `bases = [...]`), resolved into a topologically sorted layer DAG where shared base and mixin layers are fetched, stored, and mounted once across all dependent packages ([[architecture/multi-base-layer-graph]], [[adr/003-multi-base-layer-mixing-and-cas-dedup|ADR-003]]).
2. **Static Conflict & Whiteout Verification Before Composition (`[A-RES-02-2]`):** Before mounting or synthesizing a multi-base image, `cpm-core` inspects layer file indices to flag overlapping regular files, disallowed `.wh.` whiteouts across sibling mixins, and colliding symlinks—turning silent runtime corruption into deterministic resolve-time errors.
3. **`composefs` CAS Store vs. OCI Layer-List DAG Trade-off (`[A-RES-02-3]`, `[A-RES-02-4]`):** `cpm-compose` abstracts layer assembly behind a `LayerComposer` trait supporting both `OciLayerListDag` (zero kernel dependencies, pushes cleanly to standard registries) and `ComposefsCas` (file-level deduplication, page-cache sharing, and `fs-verity` integrity), paired orthogonally with `zstd:chunked` for network efficiency.

## Assumptions

- [ ] **Active:** `[A-RES-02-1]` Composing package environments from a DAG of independent base and mixin layers reduces total local storage footprint ($\text{DR}_{\text{multi}}$) and network pull bytes ($B_{\text{pull}}$) substantially compared to linear single-base OCI images (`ctpm` baseline) across multi-stack package matrices (`python`, `cuda`, `qt6`, `cli`). #assumption
- [ ] **Active:** `[A-RES-02-2]` Static file-tree conflict detection (checking path collisions and cross-mixin `.wh.*` whiteouts) combined with deterministic post-merge cache trigger synthesis (`ldconfig`, `fc-cache`, `glib-compile-schemas`) is sufficient to compose FHS-layout distro mixins reliably without broken shared library resolution. #assumption
- [ ] **Active:** `[A-RES-02-3]` File-level content-addressed storage via `composefs` (EROFS + `objects/<sha256>`) achieves measurably higher storage deduplication and lower multi-container RSS memory overhead (via shared page cache) than layer-granularity OCI `overlayfs` when independent packages include overlapping libraries. #assumption
- [ ] **Active:** `[A-RES-02-4]` Encoding base and mixin layers with `zstd:chunked` reduces incremental network pull bytes during mixin/package upgrades compared to standard gzip or unchunked zstd OCI tarballs. #assumption
- [ ] **Active:** `[A-RES-02-5]` Flattening resolved multi-base DAGs (including zero-payload transient group mixins) once at `cpm sync` time into a single CAS-backed rootfs (`HardlinkCasTree` or `ComposefsCas`) eliminates runtime `OverlayFS` stacking overhead while reducing exposed sandbox file count compared to monolithic utility layers. #assumption

## What Was Tried

* **Analysis of `ctpm` Single-Base Constraint (`docs/design/m1.md`):** Audited `ReleaseManifest::base_for(&self, tier: Tier)` and `BuildInputs.base_digest` in `ctpm`, confirming that `ctpm` accepts strictly one base digest per package build (`Tier::Cli | Tier::Gui | Tier::Compute`), forcing any package needing two orthogonal runtimes (e.g., `gui` + `compute`) to either duplicate one inside the upper layer or introduce combinatorial tiers.
* **OCI Spec & Kernel `OverlayFS` Inspection:** Verified `layers[]` / `diff_ids[]` ordering rules in `oci2023imagespec` and multi-`lowerdir` left-to-right precedence in `overlayfs2024kernel`.

## Conclusions

* **From Literature (`[@oci2023imagespec; @overlayfs2024kernel; @larsson2023composefs; @podman2024storage]`):** OCI manifests, Linux `overlayfs` multi-`lowerdir`, `composefs` EROFS+CAS, and `zstd:chunked` each operate at complementary layers (manifest/transport, VFS mount, file-granularity CAS, and chunked HTTP range pulls).
* **For `cpm`:** Multi-base mixing is structurally feasible without inventing a proprietary archive format, provided cross-mixin file collisions, `.wh.*` whiteouts, package-DB divergence, and shared cache triggers are governed by explicit static checks and deterministic trigger synthesis (`[A-RES-02-1]`–`[A-RES-02-4]`).

## Revision Log

| Date | Change | Trigger |
| :--- | :--- | :--- |
| 2026-12-06 | Created multi-base layer composition research chapter, peer table, and conflict semantics analysis | Repo initialization & [[adr/003-multi-base-layer-mixing-and-cas-dedup\|ADR-003]] |
| 2026-12-06 | Added `HardlinkCasTree` backend, layer granularity spectrum, zero-payload transient group mixins, and install-time flattening (decoupling OCI transport from single-mount runtime rootfs) | [[architecture/multi-base-layer-graph]] |
