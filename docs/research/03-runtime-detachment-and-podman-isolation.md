---
id: RES-03
title: "Runtime Detachment: Podman-in-Podman vs. Top-Level Host Podman vs. Isolated Podman Paths and Binaries"
type: research-chapter
status: active
date: "2026-12-06"
tags:
  - cpm
  - research
  - podman
  - podman-in-podman
  - isolation
  - selinux
  - crun
aliases:
  - "03-runtime-detachment-and-podman-isolation"
  - "RES-03"
---

# Runtime Detachment: Podman-in-Podman vs. Top-Level Host Podman vs. Isolated Podman Paths and Binaries

## Overview

A container-based package manager that simply shells out to the user's ambient `podman` configuration inherits an unacceptable coupling:
* Running `podman system prune -a` or `podman rmi` for unrelated development projects can silently delete installed packages or break active shims.
* User edits to `~/.config/containers/storage.conf` or `containers.conf` (e.g., changing `driver`, `network_backend`, or `authfile`) can break `cpm` builds or runtime behavior across machines.
* Host OS upgrades that bump system `podman`, `crun`, or `pasta` versions can subtly alter CLI flags, Quadlet syntax, or rootless user-namespace behavior.

To detach `cpm` from the user's ambient container environment, there are four primary architectural paths—plus direct OCI runtime execution bypassing Podman:
1. **Top-Level Host Podman (Shared Store)** (`ctpm` baseline)
2. **System Podman Binary + Detached Paths** (`CONTAINERS_CONF`, `CONTAINERS_STORAGE_CONF`, private `graphroot`/`runroot`)
3. **Vendored/Pinned Podman + Runtime Binaries + Detached Paths** (`~/.local/share/cpm/libexec/` + private `graphroot`/`runroot`)
4. **Podman-in-Podman (PiNP)** (running a dedicated rootless Podman engine inside an outer isolation container)
5. **Direct OCI Runtime Engine** (`crun` / `youki` + `composefs`/`overlayfs` + native OCI puller)

This chapter analyzes the kernel, SELinux, storage-driver, UID-mapping, startup-latency, and maintenance trade-offs across all five detachment models.

## Literature Survey & Paper Notes

### `Podman-in-Podman` Mechanics & Constraints (`[@walsh2021podmaninpodman]`)

* **Four-Quadrant Nesting Matrix:** Dan Walsh and Urvashi Mohnani document four combinations of rootful/rootless nesting when running Podman inside a container: rootful-in-rootful, rootless-in-rootful, rootful-in-rootless, and rootless-in-rootless [@walsh2021podmaninpodman].
* **Namespace, Storage & Privilege Trade-offs:**
  * Rootless-in-rootless requires either nesting `user_namespaces` with carved sub-ranges of `/etc/subuid` and `/etc/subgid` inside the outer user namespace, or running the outer container with `--privileged` (or elevated `CAP_SYS_ADMIN` / `fuse-overlayfs` / `vfs`), which weakens isolation boundaries [@walsh2021podmaninpodman].
  * Kernel `overlayfs` inside an unprivileged user namespace inside another user namespace historically forces fallback to userspace `fuse-overlayfs` or `vfs` (copy-on-write duplication), adding I/O and CPU overhead on image pulls and container startups.
  * Passing desktop resources (`$PWD`, arbitrary host paths, Wayland sockets, PipeWire, `/dev/dri`, and interactive TTYs) across *two* container namespace boundaries doubles mount-propagation complexity and UID-mapping friction compared to a single top-level rootless container.

### Isolated Storage & Configuration in `containers/storage` (`[@podman2024storage]`)

* **Environment-Isolated Stores:** `containers/storage` and Podman honor `CONTAINERS_STORAGE_CONF`, `CONTAINERS_CONF`, `XDG_DATA_HOME`, `XDG_RUNTIME_DIR`, or explicit `--root` (`graphroot`) and `--runroot` (`runroot`) flags [@podman2024storage]. Pointing `cpm` at `~/.local/share/cpm/containers/storage` and `$XDG_RUNTIME_DIR/cpm/containers/run` completely isolates `cpm`'s images, containers, locks, and `podman system prune` scope from the user's normal `~/.local/share/containers/storage`.
* **Optional Read-Only Layer Borrowing (`additionalimagestores`):** Through `additionalimagestores` in `cpm`'s private `storage.conf` [@podman2024storage], `cpm` can optionally consume read-only shared base stores (e.g., `/usr/share/cpm/base-store` provisioned by an immutable OS image) while keeping all writable state private and immune to user `podman system prune`.
* **SELinux File Context Hazard on Custom `graphroot`:** On SELinux-enforcing distributions (Fedora Atomic / Bazzite), `/var/lib/containers/storage` and `~/.local/share/containers/storage` carry explicit `semanage fcontext` rules (`container_var_lib_t`, `container_ro_file_t`). Placing a custom `graphroot` under `~/.local/share/cpm/storage` without restoring or matching SELinux labels (`container_ro_file_t` / `container_file_t`) causes `crun` / `overlayfs` permission denials (`AVC denied`) when confined container processes read their own rootfs!

### OCI Runtime Specification & Systemd Quadlets (`[@oci2023runtimespec; @podman2024quadlet]`)

* **Direct OCI Runtime Boundary (`[@oci2023runtimespec]`):** Podman itself delegates actual namespace setup, cgroup placement, pivot_root, and process execution to an OCI Runtime (`crun` or `runc`) driven by `config.json`. Invoking `crun` directly on a prepared bundle (`overlayfs` or `composefs` rootfs) eliminates Podman's Go-binary CLI initialization, database locking (`boltdb`/`sqlite`), and `conmon` overhead for hot CLI shims.
* **Systemd Quadlet Coupling (`[@podman2024quadlet]`):** Podman's Quadlet generator (`/usr/lib/systemd/user-generators/podman-user-generator`) reads `.container` units from `~/.config/containers/systemd/`. Importantly, the host's systemd Quadlet generator uses the *system* `podman` binary and default user storage unless generated units explicitly inject `Environment=CONTAINERS_STORAGE_CONF=...` or `PodmanArgs=--root ...` (or `cpm` emits plain systemd service units invoking `cpm-shim` / `crun` directly).

## Same-Level Peer Alternatives to Test Against

| Alternative ID | Podman Binary & Store Topology | Isolation from Host `podman prune` / Config | Startup Latency Overhead | SELinux & Desktop Passthrough Friction | Maintenance & Upgrade Burden |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`Runtime::HostSharedPodman` (`ctpm`)** | System `podman` + default `~/.local/share/containers/storage` | **None** (shared store & config) | Medium (~40–90 ms Podman CLI) | Low (standard `~/.local/share/containers/storage` labels) | Zero (OS-managed) |
| **`Runtime::DetachedPathPodman`** | System `podman` + private `CONTAINERS_CONF` / `CONTAINERS_STORAGE_CONF` / `graphroot` | **Strong store/config isolation**; shares binary ABI | Medium (~40–90 ms Podman CLI) | Medium (must label custom `graphroot` for SELinux enforcing) | Low (OS-managed Podman; `cpm` owns config files) |
| **`Runtime::VendoredDetachedPodman`** | Private pinned `podman` + `crun` + `conmon` + `pasta` in `~/.local/share/cpm/libexec/` + private `graphroot` | **Complete** (binary, config, and storage detached from host) | Medium (~40–90 ms Podman CLI) | Medium–High (custom binary + `graphroot` SELinux labels; host kernel compatibility) | High (must bundle/patch CVE updates for Podman stack) |
| **`Runtime::PodmanInPodman`** | Outer rootless Podman container hosting inner `podman` (`[@walsh2021podmaninpodman]`) | **Total** (separate mount/user/net namespace + private store) | **High** (outer + inner container/FUSE startup) | **High** (double UID mapping, nested Wayland/GPU/`$PWD` forwarding, `fuse-overlayfs` cost) | Medium (pinned outer Podman OCI image) |
| **`Runtime::DirectOciEngine`** | `cpm` embeds OCI registry puller + `composefs`/`overlayfs` mount + direct `crun` (`[@oci2023runtimespec]`) | **Total** (no dependency on host `podman` at all) | **Lowest** (~5–15 ms `crun` exec, bypasses Go Podman CLI) | Medium (explicit `cpm`-managed SELinux labeling & `slirp4netns`/`pasta` wiring) | High (owns OCI pull/unpack/network lifecycle) |

## Architectural Implications for `cpm` (Hypotheses Under Design)

1. **Swappable `ContainerRuntime` Adapter Boundary (`[A-RES-03-1]`):** Rather than hardcoding `podman` CLI assumptions across the codebase, `cpm-runtime` defines a strict `ContainerRuntime` trait covering `pull_layer`, `build_recipe`, `run_ephemeral`, `exec_warm`, and `render_service`, allowing controlled benchmarking across all five detachment architectures ([[architecture/runtime-detachment-boundary]], [[adr/001-pure-core-and-swappable-runtime-adapters|ADR-001]]).
2. **Detached Path Podman as Practical Primary Mode vs. Vendored/Direct (`[A-RES-03-2]`, `[A-RES-03-3]`):** `DetachedPathPodman` (custom `CONTAINERS_CONF`, `CONTAINERS_STORAGE_CONF`, private `graphroot`/`runroot` with explicit SELinux context alignment) achieves full immunity from `podman system prune` and host config drift without bundling Go/C runtime binaries or paying `PodmanInPodman`'s double-namespace tax, while `VendoredDetachedPodman` and `DirectOciEngine` remain testable upgrades when host Podman version drift or CLI latency dominates.
3. **Why Podman-in-Podman Is Unsuitable for Interactive Desktop Shims (`[A-RES-03-4]`):** While `PodmanInPodman` is valuable as an isolated **build sandbox** (ensuring reproducible builds independent of host `buildah`/`podman` versions), using it for everyday CLI shims (`rg`, `python`, `ffmpeg`) introduces severe startup latency, `subuid` exhaustion, and nested Wayland/PipeWire/`$PWD` forwarding fragility.

## Assumptions

- [ ] **Active:** `[A-RES-03-1]` Isolating `cpm`'s Podman state via private `CONTAINERS_CONF`, `CONTAINERS_STORAGE_CONF`, `graphroot`, and `runroot` prevents host `podman system prune -a` and arbitrary host `containers.conf` edits from disrupting `cpm` packages or shims. #assumption
- [ ] **Active:** `[A-RES-03-2]` Configuring SELinux file contexts on `cpm`'s custom `graphroot` (`container_var_lib_t` / `container_ro_file_t` via `restorecon` or equivalent label rules) allows `DetachedPathPodman` and `VendoredDetachedPodman` to run cleanly under `SELinux=enforcing` on Fedora Atomic / Bazzite with zero AVC denials. #assumption
- [ ] **Active:** `[A-RES-03-3]` Direct OCI execution (`DirectOciEngine` via `crun` + `composefs`/`overlayfs`) reduces cold CLI shim latency by >3× compared to `DetachedPathPodman` and >5× compared to `PodmanInPodman` while maintaining identical OCI runtime isolation. #assumption
- [ ] **Active:** `[A-RES-03-4]` Rootless `PodmanInPodman` incurs unacceptable cold-start latency and double-namespace passthrough complexity for interactive desktop/CLI shims compared to `DetachedPathPodman`, making `PodmanInPodman` viable primarily as an optional hermetic builder backend rather than the default execution runtime. #assumption

## What Was Tried

* **Audit of `ctpm` Runtime Assumptions (`crates/ctpm-cli`, `docs/design/m1.md`):** Confirmed that `ctpm` assumes system `podman` sharing the default user store (`localhost/ctpm-store:<name>-<32 hex>`), meaning any `podman system prune` or user `storage.conf` change affects `ctpm` directly.
* **Literature & Configuration Audit:** Reviewed Dan Walsh's Podman-in-Podman nesting matrix [@walsh2021podmaninpodman], `containers-storage.conf(5)` environment overrides [@podman2024storage], and `podman-systemd.unit(5)` Quadlet generator path assumptions [@podman2024quadlet].

## Conclusions

* **From Literature (`[@walsh2021podmaninpodman; @podman2024storage; @oci2023runtimespec; @podman2024quadlet]`):** Detachment spans a clean spectrum from shared host Podman $\rightarrow$ isolated storage/config paths $\rightarrow$ vendored Podman binaries $\rightarrow$ Podman-in-Podman $\rightarrow$ direct `crun` execution. Podman-in-Podman isolates the build/runtime engine completely but forces nested namespaces, `subuid` slicing, and FUSE/double-overlay costs; private `CONTAINERS_STORAGE_CONF` + `graphroot` achieves storage/config detachment at zero nesting cost, provided SELinux labeling and Quadlet environment propagation are handled explicitly.
* **For `cpm`:** All five modes are modeled behind a single `ContainerRuntime` abstraction so quantitative latency, SELinux AVC, and chaos-isolation benchmarks in [[research/06-benchmarking-and-evaluation-methodology]] can test `[A-RES-03-1]`–`[A-RES-03-4]` directly.

## Revision Log

| Date | Change | Trigger |
| :--- | :--- | :--- |
| 2026-12-06 | Initialized runtime detachment chapter comparing PiNP, host Podman, detached paths, vendored Podman, and direct `crun` | Repo initialization & [[adr/001-pure-core-and-swappable-runtime-adapters\|ADR-001]] |
