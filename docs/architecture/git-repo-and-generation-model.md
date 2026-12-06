---
id: ARCH-GIT-REPO
title: "Git Package Repository Layout, Declarative Manifests, and Dual-Scope Generation Model"
type: architecture-spec
status: active
date: "2026-12-06"
tags:
  - cpm
  - architecture
  - git-repo
  - generations
  - lockfile
  - flatpak
aliases:
  - "git-repo-and-generation-model"
  - "ARCH-GIT-REPO"
---

# Git Package Repository Layout, Declarative Manifests, and Dual-Scope Generation Model

## 1. Git Package Repository Structure

Modeled on `nixpkgs` [@dolstra2004nix] and extended from `ctpm`'s `pkg.toml` convention, a `cpm` Git package repository organizes release bases, reusable mixins, and package definitions cleanly:

```text
cpm-packages/
├── releases/
│   ├── fedora-43.toml          # Maps release aliases (e.g. bazzite-43) & core bases (cli, gui)
│   └── debian-13.toml
├── mixins/
│   ├── python-3.12/
│   │   ├── pkg.toml            # Mixin metadata + conflict/export rules
│   │   └── Containerfile
│   ├── cuda-12.6/
│   │   ├── pkg.toml
│   │   └── Containerfile
│   └── qt6-wayland/
│       ├── pkg.toml
│       └── Containerfile
└── packages/
    ├── ripgrep/
    │   ├── pkg.toml            # Declares core_base, mixins[], bins{}, service{}
    │   └── Containerfile
    └── pytorch-studio/
        ├── pkg.toml
        └── Containerfile
```

## 2. User/System Manifests (`cpm.toml`) & Lockfiles (`cpm.lock`)

Mirroring Flatpak's dual installation scopes [@flatpak2024installations], `cpm` reads scope-specific manifests:
* **`--user` Scope (default for unprivileged users):** `~/.config/cpm/cpm.toml` and `~/.config/cpm/cpm.lock` materializing into `~/.local/share/cpm/`.
* **`--system` Scope (shared across all local users):** `/etc/cpm/cpm.toml` and `/etc/cpm/cpm.lock` materializing into `/var/lib/cpm/`.

Each `cpm.toml` declares host release/arch (`"auto"` or explicit), binary cache registries + Sigstore/Cosign trust anchors, Git sources (`official = { github = "...", ref = "main" }`, local overrides `{ path = "../my-pkgs" }`), runtime detachment policy, installed packages with optional argument/mount/device overrides, and explicit service volume bindings. Each `cpm.lock` pins every resolved package and mixin to:
* Exact Git 40-hex commit SHA (`rev`)
* Resolved `core_base` digest (`PinnedOciRef`)
* Ordered list of resolved `mixin` digests
* Canonical `cpm-build-v2` `build_hash` (64 lowercase hex)
* Local detached store tag / `composefs` superblock digest and pre-materialized bundle manifest

## 3. Dual-Scope Atomic Generation Switching & Garbage Collection

```mermaid
flowchart TD
    Lock["Resolved cpm.lock (--user or --system)"] --> BuildGen["Materialize generations/42/ (User or /var/lib/cpm)"]
    BuildGen --> Bins["bin/ (cpm-shim Hardlinks + Pre-Materialized Bundle Descriptors)"]
    BuildGen --> Desktop["share/applications/ (.desktop Exports)"]
    BuildGen --> Units["systemd/ (Detached User or System Units)"]

    Bins --> Switch["Atomic Rename Symlink: current -> generations/42"]
    Desktop --> Switch
    Units --> Switch

    PathOrder["PATH Order: ~/.local/share/cpm/current/bin -> /var/lib/cpm/current/bin"] --> Switch
    GC["cpm gc --keep-generations 5"] -->|"Keep Roots"| Gen42["generations/38..42 + Explicit Volumes"]
    GC -->|"Prune Unreferenced"| Unref["Unreferenced Store Layers & CAS Objects"]
```

1. **Zero-Downtime Generation Materialization:** `cpm sync` builds or pulls all missing base, mixin, and package layers into the scoped detached store, pre-materializes each package's read-only bundle descriptor (for instant cold-from-off startup), writes generation `N+1` into a staging directory (`generations/.tmp-<N+1>`), syncs files, and atomically swaps `current` via `renameat2`/symlink replacement.
2. **User-Over-System `$PATH` Precedence:** Putting `~/.local/share/cpm/current/bin` ahead of `/var/lib/cpm/current/bin` lets any user override or test a newer package locally while inheriting shared `--system` packages by default [@flatpak2024installations].
3. **Instant Rollback (`cpm rollback`):** Repoints `current` to generation `N` and reloads scoped systemd units without touching the network or host `/usr`.
4. **Reachability-Based Garbage Collection (`cpm gc`):** Computes GC roots strictly from retained generations (last $K$ generations + active service digests) within the target scope and preserves explicit `cpm`-owned `volumes/` directories completely untouched—while remaining 100% isolated from `podman system prune`.
