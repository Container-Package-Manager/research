---
id: ADR-004
title: "Flatpak-Inspired User/System Scopes, Zero-Spam Prune Immunity, and App-Bound Instant Spin-Up"
type: adr
status: proposed
date: "2026-12-06"
tags:
  - cpm
  - adr
  - architecture
  - flatpak
  - bubblewrap
  - crun
  - podman
  - lifecycle
aliases:
  - "ADR-004"
---

# ADR-004: Flatpak-Inspired User/System Scopes, Zero-Spam Prune Immunity, and App-Bound Instant Spin-Up

## Status

Proposed (2026-12-06)

## Context

Relying solely on ambient Podman introduces four coupled problems for a container-based package manager ([[research/03-runtime-detachment-and-podman-isolation]], [[research/04-host-integration-desktop-and-security]]):
1. **Host Podman Spam & Destructive Prunes:** Package images, shim containers, and persistent app volumes appear in developers' `podman ps -a`, `podman images`, and `podman volume ls`, and can be wiped by `podman system prune -a --volumes` or `podman volume prune -f`. Even setting `CONTAINERS_STORAGE_CONF` alone leaves libpod's `static_dir` and `volume_path` coupled unless `CONTAINERS_CONF` is also detached [@podman2024containersconf].
2. **Podman's Rootful vs. Rootless User/System Split:** Podman separates rootful (`/var/lib/containers/storage`) from rootless (`~/.local/share/containers/storage`) storage, forcing multi-user hosts to duplicate per-user stores or rely on `additionalimagestores` + `ignore_chown_errors` UID squashing [@podman2024storage].
3. **Cold-from-Off Startup vs. App-Bound Lifecycle:** Developers want containers to **shut down cleanly when the app exits** (no lingering background containers or wasted RAM), yet **spin up near-instantly from an off state**. Standard `podman run --rm` pays Go CLI + libpod DB + `conmon` startup latency, whereas Distrobox-style warm sidecars [@distrobox2024docs] violate app-bound shutdown.

## Decision

`cpm` adopts three architectural invariants ([[architecture/runtime-detachment-boundary]], [[architecture/git-repo-and-generation-model]]):
1. **Flatpak-Inspired Dual Scopes (`--system` vs. `--user`) Decoupled from Privilege:** Mirroring Flatpak [@flatpak2024installations], `cpm` supports system-wide shared installations (`/var/lib/cpm/`) and per-user installations (`~/.local/share/cpm/`, taking `$PATH` precedence), while executing **both** scopes unprivileged per caller via `bubblewrap` (`PR_SET_NO_NEW_PRIVS` [@bubblewrap2024docs]) or `crun`/`libcrun` [@crun2024docs].
2. **Mandatory Zero-Spam & Prune-Immunity Boundary:** All Podman-backed modes MUST isolate **both** `CONTAINERS_CONF` (`static_dir`, `volume_path`) [@podman2024containersconf] and `CONTAINERS_STORAGE_CONF` (`graphroot`, `runroot`) [@podman2024storage], and all persistent data MUST live in explicit `cpm`-owned volume directories (`~/.local/share/cpm/volumes/`, `/var/lib/cpm/volumes/`) rather than Podman-managed named volumes.
3. **App-Bound Stateless Execution (`DirectStatelessBwrapCrun`) Over Pre-Materialized Bundles:** For interactive CLI/GUI packages, `cpm` evaluates direct C `bubblewrap` / `crun` (`libcrun`) launch over pre-materialized generation bundles backed by `composefs` shared kernel page cache [@larsson2023composefs]—eliminating Go/Podman startup overhead so apps spin up from off in milliseconds and tear down all container processes immediately on exit.

## Consequences

### Positive

* Zero `cpm` entries ever appear in developers' `podman ps`, `podman images`, or `podman volume ls`, and `podman system prune -a --volumes` cannot delete any `cpm` package or data volume.
* Multi-user systems share `--system` packages on disk without sacrificing unprivileged execution or per-user `--user` overrides.
* Reconciles zero idle container processes (clean app-bound shutdown) with instant cold-from-off responsiveness.

### Negative / Trade-offs

* Direct `bubblewrap`/`crun` execution requires `cpm-runtime` to assemble mount/namespace descriptors and manage OCI pulls/unpacking (`cpm-compose`) without delegating everything to Podman's CLI.
* System-wide installations (`/var/lib/cpm/`) require an explicit privileged installer helper or root invocation at `cpm sync --system` time (identical to Flatpak).

### Verification Links

* [[research/03-runtime-detachment-and-podman-isolation]]
* [[research/04-host-integration-desktop-and-security]]
* [[research/06-benchmarking-and-evaluation-methodology]]
* [[architecture/runtime-detachment-boundary]]
* [[experiments/README|experiments/]]
