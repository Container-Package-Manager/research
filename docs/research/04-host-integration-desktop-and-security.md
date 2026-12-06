---
id: RES-04
title: "Host Integration, App-Bound Lifecycle, User/System Scopes, and SELinux Security"
type: research-chapter
status: active
date: "2026-12-06"
tags:
  - cpm
  - research
  - selinux
  - quadlet
  - wayland
  - desktop
  - shims
  - flatpak
  - bubblewrap
  - crun
aliases:
  - "04-host-integration-desktop-and-security"
  - "RES-04"
---

# Host Integration, App-Bound Lifecycle, User/System Scopes, and SELinux Security

## Overview

A container-based package manager succeeds or fails on everyday developer ergonomics and lifecycle hygiene. Users want packages that behave like native desktop apps and CLI binaries:
1. **App-Bound Lifecycle + Instant Spin-Up from Off:** When the user closes an application or CLI command finishes, **the container must shut down immediately with the app itself** (leaving zero lingering background containers or memory footprint), yet **spin up near-instantly from an off state** without waiting for daemon warming or container creation overhead.
2. **User vs. System Scope Precedence:** `--system` packages shared across all users must coexist cleanly with per-user `--user` overrides without modifying host `/usr`.
3. **Host Fidelity & SELinux Safety:** CLI pipes, `$PWD`, Wayland GUIs, GPU devices (`/dev/dri`), and systemd services must work cleanly under `SELinux=enforcing` on Fedora Atomic / Bazzite without corrupting host file labels.

This chapter compares ephemeral Podman shims, warm sidecars (which violate app-bound shutdown), direct stateless `bubblewrap`/`crun` execution over pre-materialized `composefs`/OCI bundles, and systemd Quadlet services.

## Literature Survey & Paper Notes

### Desktop Sandboxing & Host Integration (`Flatpak`, `Distrobox`, `Quadlet`)

* **Desktop Portals & Runtime Isolation (`[@larsson2018flatpak]`):** Flatpak isolates GUI applications inside `bubblewrap` user namespaces and mediates host filesystem, webcam, and notification access through D-Bus XDG Desktop Portals (`xdg-desktop-portal`). While strong for untrusted GUI apps, portals do not generalize to arbitrary POSIX CLI pipes (`rg`, `jq`, `gcc`) expecting synchronous access to `$PWD` and standard file descriptors.
* **Transparent Host Integration (`[@distrobox2024docs]`):** Distrobox wraps Podman/Docker to integrate distro containers tightly with the user's `$HOME` directory, Wayland and X11 sockets, audio, external storage/USB devices, and `distrobox-export` for launching apps and binaries from the host. Keeping a long-lived container warm avoids cold-start latency on repeated invocations, at the cost of mutable runtime drift and lingering idle containers even after the user closes an app.
* **Declarative Systemd Services (`[@podman2024quadlet; @podman2024containersconf]`):** Podman Quadlets (`podman-systemd.unit(5)`) translate declarative `.container` and `.volume` units into systemd user services (`systemd --user`), supporting `Restart=on-failure`, `Environment=` injection, and socket/lifecycle management [@podman2024quadlet]. To keep Quadlet services detached from host `podman ps` and immune to `podman volume prune`, generated units must inject private `CONTAINERS_CONF` (`static_dir`, `volume_path`) [@podman2024containersconf] and `CONTAINERS_STORAGE_CONF`, or launch `crun` directly.
* **OCI Runtime Security & SELinux (`[@oci2023runtimespec]`):** The OCI Runtime Specification defines `linux.seccomp`, `linux.namespaces`, `linux.maskedPaths`, and `process.selinuxLabel` / mount labeling. As established in `ctpm`'s design (`AGENTS.md`), applying `:Z` or `:z` SELinux relabeling flags to `$HOME` or `$PWD` is catastrophic because it rewrites security labels across the user's host files and can break host desktop sessions or SSH keys. `:Z` must be restricted exclusively to `cpm`-owned private volumes (e.g., `~/.local/share/cpm/volumes/`).

### User-Scope vs. System-Scope Activation, Precedence, and Persistent Volumes (`[@flatpak2024installations; @bubblewrap2024docs; @crun2024docs; @larsson2023composefs]`)

Inspired by Flatpak's dual installation model [@flatpak2024installations], `cpm` separates where a package is installed from the privilege used to run it:
* **`--system` Scope (`/var/lib/cpm/`):** Installed once by an administrator and exposed to all users via `/var/lib/cpm/current/bin` and system `.desktop` exports, yet executed strictly unprivileged per caller inside `bubblewrap` (`PR_SET_NO_NEW_PRIVS`) [@bubblewrap2024docs] or rootless `crun` [@crun2024docs] user namespaces.
* **`--user` Scope (`~/.local/share/cpm/`):** Installed without privileges and exported to `~/.local/share/cpm/current/bin`, taking precedence over `--system` entries in `$PATH` so individual users can pin overrides or test recipes without affecting the host.
* **App-Bound Shutdown & Instant Spin-Up via `composefs` Page-Cache Sharing (`[@bubblewrap2024docs; @crun2024docs; @larsson2023composefs]`):** Because `bubblewrap` and `crun`/`libcrun` execute directly in C without Go CLI startup, libpod DB locks, or persistent background sidecar daemons, the kernel immediately tears down the container's PID and mount namespaces the moment the application process exits. Simultaneously, pre-materializing generation rootfs bundles and sharing immutable ELF binaries in the kernel page cache via `composefs` [@larsson2023composefs] keeps subsequent cold-from-off launches near-instantaneous with **zero** lingering idle processes.
* **Prune-Immune Explicit Volume Directories:** Rather than creating Podman-managed named volumes visible in `podman volume ls`, persistent app/service data binds explicitly to `cpm`-owned host directories (`~/.local/share/cpm/volumes/<pkg>/` for user scope, `/var/lib/cpm/volumes/<svc>/` for system services) and is never touched by `podman volume prune`.
* **Service Scope Alignment:** `--user` background services run under `systemd --user` (`~/.config/systemd/user/`), whereas `--system` daemons run under system `systemd` (`/etc/systemd/system/`).

## Same-Level Peer Alternatives to Test Against

| Alternative ID | Execution & Lifecycle Model | Spin-Up from Off Latency | Shuts Down with App? | Statefulness / Purity | Security / SELinux Posture |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`Exec::EphemeralPodmanShim`** (`ctpm-shim` / `podman run --rm`) | Compiled shim `execvp`s `podman run --rm` per launch; `-t` only if stdin & stdout are TTYs | ~40–90 ms (Go CLI + DB lock + `conmon`) | **Yes** (0 lingering processes) | **Pure & stateless** per invocation | Narrow per-command mounts/devices; zero `:Z` on host paths |
| **`Exec::WarmSidecarExec`** (Distrobox-style) | Long-lived background container per package/profile; shim runs `exec` into it | ~8–20 ms (only when already running) | **No** (keeps idle container alive after app exits) | **Mutable** unless rootfs mounted read-only + `tmpfs` | Shared container process boundary across invocations |
| **`Exec::DirectStatelessBwrapCrun`** (`cpm` Target) | Direct C `bubblewrap` (`[@bubblewrap2024docs]`) or `crun`/`libcrun` (`[@crun2024docs]`) over pre-materialized `composefs`/OCI bundle | **Lowest (~5–15 ms from completely off)**; ELF binaries warm in `composefs` page cache (`[@larsson2023composefs]`) | **Yes** (PID 1 exit tears down namespace immediately) | **Pure & stateless**; zero `conmon`/daemon overhead | Unprivileged userns + `PR_SET_NO_NEW_PRIVS` + scoped mounts |
| **`Exec::SystemdQuadletService`** | Declarative `.container` Quadlet unit (explicit background daemon only) | Daemon (boot / on-demand) | N/A (explicit daemon service) | Persistent private `:Z` volumes only | Dedicated service container + explicit detached `CONTAINERS_CONF` |

## Architectural Implications for `cpm` (Hypotheses Under Design)

1. **Compiled Rust Shim (`cpm-shim`) with Strict TTY & Descriptor Rules (`[A-RES-04-1]`):** Modeled on `ctpm-shim`, `cpm-shim` avoids interpreted shell-script overhead (`sh`/`bash`), passes `-t` exclusively when both `stdin` and `stdout` are TTYs (preserving Unix pipe integrity), forwards signals cleanly, and resolves its target bundle/image from an immutable symlinked generation manifest ([[architecture/git-repo-and-generation-model]]).
2. **App-Bound Instant Spin-Up Without Warm Sidecars (`[A-RES-04-5]`):** Instead of trading purity and idle RAM for a long-lived `WarmSidecarExec`, `cpm` targets `DirectStatelessBwrapCrun` over pre-materialized generation bundles + `composefs` shared page cache [@larsson2023composefs], achieving both **immediate shutdown when the app closes** and **sub-15 ms cold-from-off startup** ([[adr/004-flatpak-inspired-user-and-system-scopes|ADR-004]]).
3. **SELinux-Safe Passthrough Policy (`[A-RES-04-3]`):** `cpm` enforces a compile-time/core-validated policy: `:Z` is permitted *only* on `cpm`-owned private volumes; `$PWD`, `$HOME`, Wayland/PipeWire sockets, and declared host mounts use `--security-opt label=disable` (or explicit targeted labels where supported) with `--userns=keep-id` so host files are never relabeled.
4. **Dual User/System `$PATH` Precedence & Explicit Volume Roots (`[A-RES-04-4]`):** User-scoped generations (`~/.local/share/cpm/current/bin`) precede system-scoped generations (`/var/lib/cpm/current/bin`), while persistent state uses `cpm`-owned volume directories completely outside ambient Podman's `volume_path`.

## Assumptions

- [ ] **Active:** `[A-RES-04-1]` A minimal Rust `cpm-shim` binary executing via `execvp` with conditional TTY allocation (`isatty(stdin) && isatty(stdout)`) preserves Unix pipeline semantics, exit codes, and interactive terminal behavior identically to native host binaries. #assumption
- [ ] **Active:** `[A-RES-04-2]` Using a read-only warm sidecar container (`--read-only` rootfs + ephemeral `tmpfs`) reduces `podman` repeat-exec latency below 20 ms, at the cost of violating app-bound shutdown unless an idle timeout reaper is added. #assumption
- [ ] **Active:** `[A-RES-04-3]` Restricting `:Z` relabeling strictly to `cpm`-owned private volumes while pairing `--userns=keep-id` and scoped mount policies for `$PWD`, Wayland, PipeWire, and `/dev/dri` avoids host file label corruption and yields zero unintended SELinux AVC denials under `SELinux=enforcing`. #assumption
- [ ] **Active:** `[A-RES-04-4]` Placing `--user` generation binaries ahead of `--system` generation binaries in `$PATH` while launching both unprivileged via `bubblewrap`/`crun` and storing persistent data in `cpm`-owned volume directories enables Flatpak-like per-user overrides without breaking system-wide package sharing or exposing volumes to `podman volume prune`. #assumption
- [ ] **Active:** `[A-RES-04-5]` Launching pre-materialized generation bundles directly with `bubblewrap` or `crun`/`libcrun` over a `composefs` backing store achieves cold-from-off spin-up in <15 ms while guaranteeing **zero** lingering container, `conmon`, or sidecar processes once the application exits. #assumption

## What Was Tried

* **Audit of `ctpm` Host-Integration Rules (`AGENTS.md`, `docs/design/m1.md`):** Extracted the hardened constraints from `ctpm`: conditional `-t` TTY fidelity, `ExecMode::{Direct, Shim}`, `NetworkMode::{None, Pasta, Host}`, `wayland`/`pipewire`/`devices`/`mounts` descriptors in `BinSpec`, and the strict prohibition on `:Z`/`:z` over `$HOME` or `$PWD`.
* **Quadlet & Detached Store Check:** Identified the interaction risk noted in [[research/03-runtime-detachment-and-podman-isolation]] where default systemd Quadlet units inherit the host Podman storage path unless generated units explicitly propagate `CONTAINERS_CONF` / `CONTAINERS_STORAGE_CONF` or `--root`.

## Conclusions

* **From Literature (`[@larsson2018flatpak; @flatpak2024installations; @bubblewrap2024docs; @crun2024docs; @larsson2023composefs; @distrobox2024docs; @podman2024quadlet; @podman2024containersconf; @oci2023runtimespec]`):** Direct C container setup (`bubblewrap`/`crun`/`libcrun`) paired with `composefs` shared page cache reconciles two seemingly conflicting requirements: **app-bound teardown** (no idle containers) and **instant spin-up from off**—while Flatpak's dual `--system`/`--user` scopes enable safe multi-user sharing.
* **For `cpm`:** Ephemeral Podman shims, warm sidecars, `DirectStatelessBwrapCrun`, and explicit Quadlet services are benchmarked head-to-head on cold-from-off latency and post-exit process cleanliness in [[research/06-benchmarking-and-evaluation-methodology]].

## Revision Log

| Date | Change | Trigger |
| :--- | :--- | :--- |
| 2026-12-06 | Initialized host integration, shims, Quadlets, and SELinux security chapter | Repo initialization |
| 2026-12-06 | Added Flatpak-inspired `--user` vs. `--system` activation, explicit prune-immune volume paths, and App-Bound Lifecycle + Instant Cold Spin-Up (`DirectStatelessBwrapCrun`) | [[adr/004-flatpak-inspired-user-and-system-scopes\|ADR-004]] |
