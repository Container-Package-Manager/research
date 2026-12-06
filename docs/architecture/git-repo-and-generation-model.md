---
id: ARCH-GIT-REPO
title: "Git Package Repository Layout, Declarative Manifests, and Atomic Generation Model"
type: architecture-spec
status: active
date: "2026-12-06"
tags:
  - cpm
  - architecture
  - git-repo
  - generations
  - lockfile
aliases:
  - "git-repo-and-generation-model"
  - "ARCH-GIT-REPO"
---

# Git Package Repository Layout, Declarative Manifests, and Atomic Generation Model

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

## 2. User Manifest (`cpm.toml`) & Lockfile (`cpm.lock`)

* **User Declarative Config (`~/.config/cpm/cpm.toml`):** Declares host release/arch (`"auto"` or explicit), binary cache registries + Sigstore/cosign trust anchors, Git sources (`official = { github = "...", ref = "main" }`, local overrides `{ path = "../my-pkgs" }`), runtime detachment policy, installed packages with optional argument/mount/device overrides, and service volume bindings.
* **Lockfile (`~/.config/cpm/cpm.lock`):** Pins every resolved package and mixin to:
  * Exact Git 40-hex commit SHA (`rev`)
  * Resolved `core_base` digest (`PinnedOciRef`)
  * Ordered list of resolved `mixin` digests
  * Canonical `cpm-build-v2` `build_hash` (64 lowercase hex)
  * Local detached store tag / `composefs` superblock digest

## 3. Atomic Generation Switching & Garbage Collection

```mermaid
flowchart TD
    Lock["Resolved cpm.lock"] --> BuildGen["Materialize ~/.local/share/cpm/generations/42/"]
    BuildGen --> Bins["bin/ (cpm-shim Hardlinks + Manifests)"]
    BuildGen --> Desktop["share/applications/ (.desktop Exports)"]
    BuildGen --> Units["systemd/ (Detached Service Units)"]

    Bins --> Switch["Atomic Rename Symlink: current -> generations/42"]
    Desktop --> Switch
    Units --> Switch

    PathEntry["~/.local/bin or ~/.local/share/cpm/current/bin in PATH"] --> Switch
    GC["cpm gc --keep-generations 5"] -->|"Keep Roots"| Gen42["generations/38..42"]
    GC -->|"Prune Unreferenced"| Unref["Unreferenced Store Layers & CAS Objects"]
```

1. **Zero-Downtime Generation Materialization:** `cpm sync` builds or pulls all missing base, mixin, and package layers into the detached store, writes generation `N+1` into a staging directory (`generations/.tmp-<N+1>`), syncs files, and atomically swaps `~/.local/share/cpm/current` via `renameat2`/symlink replacement.
2. **Instant Rollback (`cpm rollback`):** Repoints `current` to generation `N` and reloads systemd user units without touching the network or host `/usr`.
3. **Reachability-Based Garbage Collection (`cpm gc`):** Computes GC roots strictly from retained generations (e.g., last $K$ generations plus currently running Quadlet service digests) and prunes unreachable layers/CAS objects *only inside `cpm`'s detached store*.
