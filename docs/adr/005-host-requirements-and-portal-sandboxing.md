---
id: ADR-005
title: "Declarative Host Requirements and Flatpak-Style Sandboxing Reusing XDG Desktop Portals"
type: adr
status: proposed
date: "2026-12-06"
tags:
  - cpm
  - adr
  - architecture
  - flatpak
  - portals
  - sandboxing
  - host-requirements
  - dbus
aliases:
  - "ADR-005"
---

# ADR-005: Declarative Host Requirements and Flatpak-Style Sandboxing Reusing XDG Desktop Portals

## Status

Proposed (2026-12-06)

## Context

Containerized packages isolate userspace libraries cleanly, yet two real-world desktop gaps remain ([[research/01-declarative-git-package-management]], [[research/04-host-integration-desktop-and-security]]):
1. **Undeclared Host Dependencies:** Packages and mixins still depend on the host Linux kernel version, CPU ISA (`avx2`), GPU devices (`/dev/dri`, CUDA/ROCm), Wayland compositors, or host portal services. Without declarative host requirements, incompatible packages waste bandwidth pulling gigabytes of OCI layers only to fail cryptically at launch.
2. **GUI Sandboxing Without Reinventing Portals:** Because `cpm` already executes packages in unprivileged `bubblewrap`/`crun` containers ([[adr/004-flatpak-inspired-user-and-system-scopes|ADR-004]]), running GUI apps with broad `$HOME` and unfiltered session D-Bus mounts forfeits container security—while building a bespoke desktop portal stack would duplicate years of upstream desktop integration work. Meanwhile, Flatpak's portal stack (`xdg-desktop-portal`, `xdg-document-portal`, and standalone `xdg-dbus-proxy`) was explicitly engineered to be reusable by other containment frameworks [@flatpak2024sandbox; @xdgportal2024docs; @xdgdbusproxy2024docs].

## Decision

`cpm` adopts two coupled design decisions ([[architecture/git-repo-and-generation-model]], [[architecture/runtime-detachment-boundary]]):
1. **Declarative `[host_requirements]` Validated in Pure `cpm-core`:**
   * Packages and mixins (`pkg.toml`) declare explicit host constraints (`min_kernel`, `arch`, `cpu_features`, `devices`, `display`, `portals`, `systemd_user`).
   * `cpm-runtime` probes an immutable `HostCapabilities` snapshot once per invocation and passes it into pure `cpm-core`, which merges mixin requirements during DAG resolution, fails fast with actionable diagnostics before any OCI pull if hard requirements are missing, and supports conditional fallback mixins (e.g., `vulkan` vs. `cuda`).
2. **Flatpak-Compatible Sandboxing Reusing Host XDG Desktop Portals (`sandbox.mode = "portal"`):**
   * GUI packages default to a Flatpak-inspired default-deny sandbox (`bubblewrap`/`crun` with `PR_SET_NO_NEW_PRIVS` [@bubblewrap2024docs], explicit opt-in `share`/`sockets`/`devices`/`filesystem` permissions [@flatpak2024sandbox], and user overrides in `cpm.toml`).
   * `cpm-shim` launches a per-app `xdg-dbus-proxy --filter --fd=N` restricted to declared `org.freedesktop.portal.*` calls/broadcasts [@xdgdbusproxy2024docs], relying on `--fd=N` to terminate the proxy automatically when the app exits (preserving app-bound lifecycle).
   * `cpm-shim` synthesizes read-only `/.flatpak-info` metadata (including `[Application]`, `[Context]`, `[Instance]`, and versioned `[Policy entitlement]` grants [@flatpak2024sandbox; @xdgportal2024docs]) and binds the app's `xdg-document-portal` FUSE domain (`/run/user/$UID/doc/by-app/<app_id>` $\rightarrow$ `/run/flatpak/doc`) [@xdgportal2024docs] so GTK/Qt/Wayland apps reuse native host portals (`FileChooser`, `ScreenCast`, `Print`, notifications) without weakening sandbox boundaries.
   * CLI packages retain `sandbox.mode = "scoped-cli"` (read-only rootfs + `$PWD` + conditional TTY fidelity, no D-Bus by default) so POSIX pipelines work naturally where portal-only GUIs do not.

## Consequences

### Positive

* Reuses mature upstream host portal backends (`xdg-desktop-portal-gtk`, `xdg-desktop-portal-kde`, `xdg-desktop-portal-gnome`) across Wayland desktops with zero portal duplication.
* Gives `cpm` GUI packages Flatpak-grade isolation and user consent prompts while retaining `cpm`'s core differentiators: Git-backed declarative lockfiles, atomic generations, standard OCI registries, multi-base DAG mixins, and unified CLI + GUI + service packaging ([[research/01-declarative-git-package-management]]).
* Eliminates wasted downloads and cryptic runtime crashes on incompatible hardware via pre-flight `[host_requirements]` checks.
* Preserves app-bound teardown (`0` lingering proxy or container processes after exit) via `xdg-dbus-proxy --fd=N`.

### Negative / Trade-offs

* Spawning `xdg-dbus-proxy` on GUI launch adds a small per-launch startup step (`cpm` must benchmark this in Suite F of [[research/06-benchmarking-and-evaluation-methodology]] and ensure `cpm-shim` skips spawning the proxy entirely for CLI packages with `sandbox.mode = "scoped-cli"`).
* Relying on synthesized `/.flatpak-info` couples portal identity integration to `xdg-desktop-portal`'s Flatpak metadata conventions; compatibility across host portal versions must be verified empirically in Suite F.

### Verification Links

* [[research/01-declarative-git-package-management]]
* [[research/04-host-integration-desktop-and-security]]
* [[research/06-benchmarking-and-evaluation-methodology]]
* [[architecture/git-repo-and-generation-model]]
* [[architecture/runtime-detachment-boundary]]
* [[experiments/README|experiments/]]
