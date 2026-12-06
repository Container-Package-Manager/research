---
id: ARCH-OVERVIEW
title: "cpm End-to-End Architecture and Dataflow"
type: architecture-spec
status: active
date: "2026-12-06"
tags:
  - cpm
  - architecture
  - dataflow
  - multi-base
  - runtime-detachment
aliases:
  - "overview-and-dataflow"
  - "ARCH-OVERVIEW"
---

# `cpm` End-to-End Architecture and Dataflow

## 1. Architectural Goals

`cpm` (Container Package Manager) is a Nix-inspired, Git-backed declarative package manager whose packages are OCI container images [@oci2023imagespec] supporting **multi-base layer mixing** and **runtime detachment** from ambient host container tools. Building on the pure-core discipline pioneered in `ctpm`, `cpm` separates deterministic planning from side-effectful composition and container execution:

1. **Git-Backed Declarative Package Repository ([[architecture/git-repo-and-generation-model]]):** Package recipes, reusable base/mixin layers, and distro release manifests live in versioned Git repositories pinned by commit SHA in `cpm.lock`.
2. **Multi-Base DAG Composition & Deduplication ([[architecture/multi-base-layer-graph]]):** Packages compose a single core rootfs base with zero or more orthogonal mixins (`bases = [...]`) validated statically for path collisions and whiteout safety, then assembled via a swappable `LayerComposer` (`OciLayerListDag`, `MountTimeMultiLowerOverlay`, or `ComposefsCas`).
3. **Detached Container Runtime Boundary ([[architecture/runtime-detachment-boundary]]):** All pull, build, run, exec, and systemd Quadlet operations flow through a swappable `ContainerRuntime` trait, isolating `cpm`'s store, config, and optional vendored binaries from host `podman system prune` and config drift.
4. **Atomic Desktop Integration ([[research/04-host-integration-desktop-and-security]]):** Active packages materialize into numbered generation directories (`~/.local/share/cpm/generations/<N>`) containing compiled `cpm-shim` launchers, `.desktop` exports, and Quadlet user units without modifying host `/usr`.

## 2. System Dataflow

```mermaid
flowchart TD
    subgraph Declarative_Inputs["Declarative Inputs & Federated Git/OCI Sources"]
        UserCfg["User/System Manifest (cpm.toml)"]
        GitRepo["Federated Sources (cpm-core-bases, TUF Catalog, Upstream ghcr.io)"]
        Lockfile["Pinned Lockfile (cpm.lock)"]
        HostCaps["HostCapabilities Snapshot (Kernel, GPU, CPU, Wayland, Portals)"]
    end

    subgraph Pure_Core["cpm-core (Pure Rust, Zero Subprocesses or Network)"]
        Resolver["DAG Resolver & Host-Requirement Validator"]
        ConflictCheck["Static File-Tree & Whiteout Checker"]
        Hasher["Canonical Hasher (cpm-build-v2 SHA-256)"]
        GenPlanner["Generation, Sandbox & Quadlet Planner"]
    end

    subgraph Composition_Layer["cpm-compose (Swappable LayerComposer)"]
        OciDag["OciLayerListDag (OCI Manifest Composition)"]
        OverlayMix["MountTimeMultiLowerOverlay (lowerdir Stacking)"]
        ComposefsCas["ComposefsCas (EROFS + Flat SHA-256 Store)"]
        TriggerGen["Deterministic Trigger Layer (ldconfig, fc-cache)"]
    end

    subgraph Runtime_Layer["cpm-runtime (Swappable ContainerRuntime)"]
        DetachedPodman["DetachedPathPodman / VendoredDetachedPodman"]
        DirectCrun["DirectOciEngine / FlatpakStyleBwrapCrun"]
        PiNP["PodmanInPodman (Hermetic Build Sandbox)"]
        Registry["Remote OCI Registry + Sigstore Verification"]
    end

    subgraph Host_Activation["Host Activation (--user & --system Scopes)"]
        GenLink["Atomic Symlink Switch (current -> generations/N)"]
        ShimExec["cpm-shim (Compiled execvp + Conditional TTY + bwrap/crun)"]
        PortalProxy["xdg-dbus-proxy (--fd) & Host xdg-desktop-portal"]
        QuadletSvc["Systemd User / System Units"]
    end

    UserCfg --> Resolver
    GitRepo --> Resolver
    Lockfile --> Resolver
    HostCaps --> Resolver
    Resolver --> ConflictCheck
    ConflictCheck --> Hasher
    Hasher --> GenPlanner

    GenPlanner --> Composition_Layer
    OciDag --> TriggerGen
    OverlayMix --> TriggerGen
    ComposefsCas --> TriggerGen
    TriggerGen --> Runtime_Layer
    Registry <--> Runtime_Layer

    Runtime_Layer --> GenLink
    GenLink --> ShimExec
    ShimExec --> PortalProxy
    GenLink --> QuadletSvc
```

## 3. Workspace Crate Responsibilities

| Crate | Side Effects Allowed | Core Responsibility |
| :--- | :--- | :--- |
| **`cpm-core`** | **None** (pure domain logic; read-only helpers via trait/bytes) | Versioned TOML/JSON schemas (`schema_version = 1`), Git recipe resolution, declarative `[host_requirements]` matching against `HostCapabilities`, multi-base DAG topological sort, static file/whiteout conflict verification, `cpm-build-v2` canonical hashing, generation & sandbox planning |
| **`cpm-compose`** | Disk CAS / tar / EROFS assembly | Implements `LayerComposer`: OCI manifest layer-list stitching, `composefs` object-store ingest + `mkcomposefs`, deterministic trigger layer synthesis (`ld.so.cache`, `fc-cache`, MIME/schemas) |
| **`cpm-runtime`** | Subprocesses, OCI HTTP, systemd, SELinux relabeling | Implements `ContainerRuntime`: `DetachedPathPodman`, `VendoredDetachedPodman`, `PodmanInPodman`, `DirectOciEngine`, `FlatpakStyleBwrapCrun`, `HostSharedPodman` (baseline), `HostCapabilities` probe, Sigstore/cosign verification, Quadlet emission |
| **`cpm-cli`** | Terminal UX | `cpm` CLI (`sync`, `lock`, `build`, `switch`, `rollback`, `gc`, `verify`, `doctor`), JSON output, structured actionable errors |
| **`cpm-shim`** | Minimal `execvp` + per-launch `xdg-dbus-proxy` only (no async runtime) | Fast compiled host entrypoint reading pre-materialized bundle descriptor, enforcing conditional TTY (`-t`), SELinux-safe mounts, `/.flatpak-info` + `xdg-dbus-proxy --fd` portal wiring, and invoking configured runtime |

## 4. Related Specifications

* [[architecture/multi-base-layer-graph|Multi-Base Layer Graph, Conflict Detection & cpm-build-v2 Spec]]
* [[architecture/runtime-detachment-boundary|Runtime Detachment Boundary & ContainerRuntime Trait Spec]]
* [[architecture/git-repo-and-generation-model|Git Package Repo Layout, Lockfile & Atomic Generation Model]]
* [[adr/001-pure-core-and-swappable-runtime-adapters|ADR-001]] | [[adr/002-git-backed-declarative-repo-and-oci-packages|ADR-002]] | [[adr/003-multi-base-layer-mixing-and-cas-dedup|ADR-003]] | [[adr/004-flatpak-inspired-user-and-system-scopes|ADR-004]] | [[adr/005-host-requirements-and-portal-sandboxing|ADR-005]] | [[adr/006-federated-multi-repo-governance-and-permission-diff-ci|ADR-006]]
