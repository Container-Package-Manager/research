---
id: ARCH-MULTI-BASE
title: "Multi-Base Layer Graph, Conflict Detection, and cpm-build-v2 Specification"
type: architecture-spec
status: active
date: "2026-12-06"
tags:
  - cpm
  - architecture
  - multi-base
  - dag
  - composefs
  - hasher
aliases:
  - "multi-base-layer-graph"
  - "ARCH-MULTI-BASE"
---

# Multi-Base Layer Graph, Conflict Detection, and `cpm-build-v2` Specification

## 1. Declarative Multi-Base Recipe Model

Instead of `ctpm`'s single `tier = "cli" | "gui" | "compute"` base lookup, a `cpm` package recipe (`pkg.toml`) declares a root distribution base and an ordered list of composable **mixins** (declared in `mixins/<name>/pkg.toml` inside the Git package repository):

```toml
schema_version = 1
name = "pytorch-studio"
version = "2.5.1"
core_base = "cli"
mixins = ["python-3.12", "cuda-12.6", "qt6-wayland"]
composition = "fhs-checked"   # "fhs-checked" | "prefix-isolated"
```

Each node in the dependency graph resolves to a `LayerNode`:
1. **`CoreBase` (depth 0):** Minimal OS foundation (`core-libc` / `cli` / `gui`) pinned per host release in `releases/<distro>.toml`.
2. **`TransientGroup` (virtual, zero payload):** Ergonomic metapackage manifest declaring only `mixins = [...]` (e.g., `meta/qt6-wayland-desktop`), flattened and deduplicated by `cpm-core` during DAG resolution without adding extra files to apps that opt for minimal slices.
3. **`Mixin` (depth $1..k$):** Focused orthogonal runtime capability built directly against `CoreBase` (e.g., `python-3.12`, `cuda-12.6`, `qt6-wayland`), producing a standalone delta layer (`mixin_delta`) with its file-index manifest (`FileTreeIndex`) and build metadata. Mixins may declare prerequisite mixins, forming a **Directed Acyclic Graph (DAG)**.
4. **`PackageUpper` (top):** The package's own `Containerfile` payload built against the composed build root, producing the package's delta layer (`pkg_delta`).
5. **`TriggerLayer` (synthesized, optional):** A tiny deterministic layer generated at `cpm sync` time containing pre-baked shared caches (`/etc/ld.so.cache`, `/var/cache/fontconfig`, `/usr/share/glib-2.0/schemas/gschemas.compiled`) so cold app launches never waste startup latency rebuilding library or font caches.

## 2. Multi-Base Composition & Install-Time Flattening Pipeline

```mermaid
flowchart LR
    Core["Core Base (core-libc-f43)"] --> Py["Mixin: python-3.12"]
    Core --> Cuda["Mixin: cuda-12.6"]
    Core --> Qt6["Mixin: qt6-wayland"]
    Group["Transient Group (Zero Payload)"] -.->|"Expands"| Qt6

    Py --> Topo["Deterministic Topological Sort"]
    Cuda --> Topo
    Qt6 --> Topo

    Topo --> Checker["Static File-Tree & Whiteout Checker"]
    Checker -->|"Conflict Found"| Fail["Fail Resolve with Actionable Path Diff"]
    Checker -->|"Clean DAG"| Composer{"LayerComposer Backend (at cpm sync)"}

    Composer -->|"Mode A"| OciList["OCI Layer-List Manifest + Trigger Layer"]
    Composer -->|"Mode B"| OverlayLower["Mount-Time Multi-Lowerdir OverlayFS"]
    Composer -->|"Mode C"| HardlinkCas["HardlinkCasTree (1 Flat Read-Only Dir + objects/ CAS)"]
    Composer -->|"Mode D"| Composefs["ComposefsCas (1 EROFS Image + objects/ CAS + fs-verity)"]
```

### Static Conflict & Whiteout Rules (`cpm-core`)

Given topologically sorted layers $L_0, L_1, \dots, L_m$ (where $L_0$ is `CoreBase` and $L_1..L_m$ are sibling/ancestor mixins):
1. **Forbidden Cross-Mixin Whiteouts:** A mixin $L_i$ ($i \ge 1$) MUST NOT contain `.wh.*` or `.wh..wh..opq` entries targeting paths present in any sibling mixin $L_j$ ($j \ne i$). Build-time package-manager caches (`/var/cache/dnf`, `/var/lib/rpm`, `/tmp`) are stripped during mixin packaging so whiteouts are unnecessary.
2. **Disjoint Regular File Ownership:** If two unrelated mixins $L_i, L_j$ both introduce a regular file or symlink at path $p$ with differing SHA-256 content or file mode, `cpm-core` rejects the composition with an actionable conflict report unless the package recipe explicitly declares `conflict_policy` (`prefer = "<mixin>"`) or uses `prefix-isolated` mixins (`/opt/cpm/mixins/<name>-<short_hash>/`).
3. **Directory Metadata Compatibility:** Shared parent directories (`/usr`, `/usr/lib64`, `/etc`) are permitted across mixins provided permissions (`uid`, `gid`, `mode`) agree; mismatches fail statically.
4. **Identical File Folding:** If $L_i$ and $L_j$ emit byte-identical files at path $p$ with identical mode, `OciLayerListDag` emits a warning while `ComposefsCas` deduplicates the backing payload automatically to one `objects/<sha256>` blob.

## 3. Swappable `LayerComposer` Backends (`cpm-compose`)

| Backend | Artifact Produced (at `cpm sync`) | Runtime Mount Cost | Registry Push/Pull Compatibility | Deduplication Unit |
| :--- | :--- | :--- | :--- | :--- |
| **`OciLayerListDag`** | Standard OCI Manifest (`layers[]` = `[core, m1, ..., mk, pkg, trigger]`) [@oci2023imagespec] | $N$-layer `OverlayFS` stack | 100% native OCI v1.1 (`zstd:chunked` compatible) | Layer tarball (`sha256` blob) |
| **`MountTimeMultiLowerOverlay`** | Unpacked per-node dirs mounted via `lowerdir=trigger:pkg:mk:...:m1:core` [@overlayfs2024kernel] | $N$-layer `OverlayFS` stack | Pulls individual single-layer OCI blobs per node | Unpacked layer directory |
| **`HardlinkCasTree`** | **1 flattened read-only directory** of hardlinks/reflinks to `objects/<sha256>` [@walters2023ostree] | **1 `bwrap --ro-bind`** (0 `OverlayFS` mounts) | Pulls standard OCI capability layers; flattens locally once | **Individual file (`sha256`)** + kernel page cache |
| **`ComposefsCas`** | **1 EROFS superblock** + flat `objects/<sha256>` store with optional `fs-verity` [@larsson2023composefs] | **1 EROFS mount** (0 `OverlayFS` stacking) | Pulls standard OCI capability layers; compiles EROFS locally once | **Individual file (`sha256`)** + kernel page cache |

## 4. Canonical Build Hash `cpm-build-v2` (Generalizing `ctpm-build-v1`)

Extending `ctpm`'s `ctpm-build-v1` length-prefixed SHA-256 stream (`tag: u8 || len: u64_be || payload`), `cpm-build-v2` replaces the single `0x03 base_digest` record with a deterministic sequence of ordered base/mixin nodes and composition mode:

| # | Tag | Payload |
| :--- | :--- | :--- |
| 1 | `0x01` | `DOMAIN_SEPARATOR` (`b"cpm-build-v2"`) |
| 2 | `0x02` | `target_platform.as_str()` UTF-8 (`"linux/amd64"` / `"linux/arm64"`) |
| 3 | `0x03` | `composition_mode` UTF-8 (`"fhs-checked"` / `"prefix-isolated"`) |
| 4 | `0x04` | Base/mixin layer count as `u64` big-endian |
| 5 | `0x05` | Per node in topological order: `role` (`"core"` / `"mixin"`) + `0x06` `node_name` UTF-8 + `0x07` `layer_digest` (`"sha256:<64 hex>"`) |
| 6 | `0x08` | `containerfile` exact bytes |
| 7 | `0x09` | Context entry count (`u64` big-endian) followed by sorted `ContextTree` entries (`path`, `kind`, `exec`, `bytes`) |
| 8 | `0x0A` | Build-arg count (`u64` big-endian) followed by lexicographically sorted `(key, value)` pairs |

Any change to mixin set, topological order, base digest, composition mode, `Containerfile`, context file, or build argument deterministically changes the 64-hex `BuildHash` and its cache tag.
