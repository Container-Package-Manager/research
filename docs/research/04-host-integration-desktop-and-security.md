---
id: RES-04
title: "Host Integration, Desktop Passthrough, Shims, Quadlets, and SELinux Security"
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
aliases:
  - "04-host-integration-desktop-and-security"
  - "RES-04"
---

# Host Integration, Desktop Passthrough, Shims, Quadlets, and SELinux Security

## Overview

A container-based package manager succeeds or fails on everyday developer ergonomics. Even if storage deduplication and runtime detachment are optimal, users will reject a system whose CLI tools break pipes, mangle `$PWD`, fail under SELinux enforcing mode on Fedora Atomic / Bazzite, or cannot expose Wayland GUIs, GPU acceleration (`/dev/dri`), or systemd user services.

This chapter examines how `cpm` bridges isolated container packages onto a Linux desktop host across three execution modes—ephemeral shims, warm sidecar `exec` containers, and systemd Quadlet services—while enforcing strict rootless UID mapping and SELinux safety invariants.

## Literature Survey & Paper Notes

### Desktop Sandboxing & Host Integration (`Flatpak`, `Distrobox`, `Quadlet`)

* **Desktop Portals & Runtime Isolation (`[@larsson2018flatpak]`):** Flatpak isolates GUI applications inside `bubblewrap` user namespaces and mediates host filesystem, webcam, and notification access through D-Bus XDG Desktop Portals (`xdg-desktop-portal`). While strong for untrusted GUI apps, portals do not generalize to arbitrary POSIX CLI pipes (`rg`, `jq`, `gcc`) expecting synchronous access to `$PWD` and standard file descriptors.
* **Transparent Host Integration (`[@distrobox2024docs]`):** Distrobox exports binaries and `.desktop` files via wrapper scripts executing inside a persistent long-lived container (`podman exec`), passing Wayland (`WAYLAND_DISPLAY`), X11, PipeWire (`PIPEWIRE_REMOTE`), D-Bus session sockets, and host `$HOME` with `--userns=keep-id`. Keeping the container warm avoids cold-start latency on repeated invocations, at the cost of mutable runtime drift inside the persistent container.
* **Declarative Systemd Services (`[@podman2024quadlet]`):** Podman Quadlets (`podman-systemd.unit(5)`) translate declarative `.container` and `.volume` INI files into systemd user units (`systemd --user`), supporting `Restart=on-failure`, socket activation, and `pasta` rootless networking. For `cpm`, Quadlets allow long-running package services (databases, local LLM runners, background daemons) to participate in standard `systemctl --user` lifecycle management without root privileges.
* **OCI Runtime Security & SELinux (`[@oci2023runtimespec]`):** The OCI Runtime Specification defines `linux.seccomp`, `linux.namespaces`, `linux.maskedPaths`, and `process.selinuxLabel` / mount labeling. As established in `ctpm`'s design (`AGENTS.md`), applying `:Z` or `:z` SELinux relabeling flags to `$HOME` or `$PWD` is catastrophic because it rewrites security labels across the user's host files and can break host desktop sessions or SSH keys. `:Z` must be restricted exclusively to `cpm`-owned private volumes (e.g., `~/.local/share/cpm/volumes/`).

## Same-Level Peer Alternatives to Test Against

| Alternative ID | Execution & Integration Model | Invocation Latency | Statefulness / Purity | Desktop & TTY Fidelity | Security / SELinux Posture |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`Exec::EphemeralShim`** (`ctpm-shim`) | Small compiled binary `execvp`s runtime container per CLI call; `-t` only if stdin & stdout are TTYs | ~40–90 ms (Podman) or ~5–15 ms (`crun`) | **Pure & stateless** per invocation | Full `$PWD`, piped stdin/stdout, exit-code propagation | Narrow per-command mounts/devices; zero `:Z` on host paths |
| **`Exec::WarmSidecarExec`** (Distrobox-style) | Long-lived background container per package/profile; shim runs `exec` into it | ~8–20 ms (`podman exec` / `crun exec`) | **Mutable** unless rootfs mounted read-only + ephemeral `tmpfs` | Fast repeated toolchains (compilers, LSPs) | Shared container process boundary across calls |
| **`Exec::SystemdQuadletService`** | Declarative `.container` Quadlet unit under `~/.config/containers/systemd/` | Daemon (boot / on-demand) | Persistent private `:Z` volumes only | Native `journalctl --user` & `systemctl --user` | Dedicated service container + `pasta` networking |

## Architectural Implications for `cpm` (Hypotheses Under Design)

1. **Compiled Rust Shim (`cpm-shim`) with Strict TTY & Descriptor Rules (`[A-RES-04-1]`):** Modeled on `ctpm-shim`, `cpm-shim` avoids interpreted shell-script overhead (`sh`/`bash`), passes `-t` exclusively when both `stdin` and `stdout` are TTYs (preserving Unix pipe integrity), forwards signals cleanly, and resolves its target image/generation from an immutable symlinked generation manifest ([[architecture/git-repo-and-generation-model]]).
2. **Read-Only Warm Sidecar Option for High-Frequency Toolchains (`[A-RES-04-2]`):** For high-frequency invocations (e.g., compiler wrappers or editor LSPs), `cpm` can evaluate an optional read-only warm container (`--read-only --tmpfs /tmp`) so repeated `exec` calls achieve near-native latency without accumulating mutable rootfs drift.
3. **SELinux-Safe Passthrough Policy (`[A-RES-04-3]`):** `cpm` enforces a compile-time/core-validated policy: `:Z` is permitted *only* on `cpm`-owned private volumes; `$PWD`, `$HOME`, Wayland/PipeWire sockets, and declared host mounts use `--security-opt label=disable` (or explicit targeted labels where supported) with `--userns=keep-id` so host files are never relabeled.

## Assumptions

- [ ] **Active:** `[A-RES-04-1]` A minimal Rust `cpm-shim` binary executing via `execvp` with conditional TTY allocation (`isatty(stdin) && isatty(stdout)`) preserves Unix pipeline semantics, exit codes, and interactive terminal behavior identically to native host binaries. #assumption
- [ ] **Active:** `[A-RES-04-2]` Using a read-only warm sidecar container (`--read-only` rootfs + ephemeral `tmpfs`) for high-frequency CLI toolchains reduces amortized invocation latency to <20 ms while preventing mutable state drift across runs. #assumption
- [ ] **Active:** `[A-RES-04-3]` Restricting `:Z` relabeling strictly to `cpm`-owned private volumes while pairing `--userns=keep-id` and scoped mount policies for `$PWD`, Wayland, PipeWire, and `/dev/dri` avoids host file label corruption and yields zero unintended SELinux AVC denials under `SELinux=enforcing`. #assumption

## What Was Tried

* **Audit of `ctpm` Host-Integration Rules (`AGENTS.md`, `docs/design/m1.md`):** Extracted the hardened constraints from `ctpm`: conditional `-t` TTY fidelity, `ExecMode::{Direct, Shim}`, `NetworkMode::{None, Pasta, Host}`, `wayland`/`pipewire`/`devices`/`mounts` descriptors in `BinSpec`, and the strict prohibition on `:Z`/`:z` over `$HOME` or `$PWD`.
* **Quadlet & Detached Store Check:** Identified the interaction risk noted in [[research/03-runtime-detachment-and-podman-isolation]] where default systemd Quadlet units inherit the host Podman storage path unless generated units explicitly propagate `CONTAINERS_STORAGE_CONF` or `--root`.

## Conclusions

* **From Literature (`[@larsson2018flatpak; @distrobox2024docs; @podman2024quadlet; @oci2023runtimespec]`):** Desktop container integration requires balancing per-invocation purity (ephemeral shims), interactive responsiveness (warm read-only exec or direct `crun`), daemon lifecycle (Quadlets), and host security boundaries (rootless UID mapping and SELinux label preservation).
* **For `cpm`:** All three execution modes (`EphemeralShim`, `WarmSidecarExec`, `SystemdQuadletService`) share one declarative `BinSpec`/`ServiceSpec` schema, with SELinux safety and TTY fidelity tested empirically in [[research/06-benchmarking-and-evaluation-methodology]].

## Revision Log

| Date | Change | Trigger |
| :--- | :--- | :--- |
| 2026-12-06 | Initialized host integration, shims, Quadlets, and SELinux security chapter | Repo initialization |
