---
id: RES-03
title: "Runtime Detachment: Podman Namespace Spam, User vs. System Scopes, and Alternatives Beyond Podman"
type: research-chapter
status: active
date: "2026-12-06"
tags:
  - cpm
  - research
  - podman
  - podman-in-podman
  - flatpak
  - bubblewrap
  - crun
  - isolation
  - selinux
aliases:
  - "03-runtime-detachment-and-podman-isolation"
  - "RES-03"
---

# Runtime Detachment: Podman Namespace Spam, User vs. System Scopes, and Alternatives Beyond Podman

## Overview

A container-based package manager that simply shells out to the user's ambient `podman` configuration creates severe operational friction for developers:
1. **Container, Image, and Volume Spam:** Every installed package, base/mixin layer, ephemeral shim execution, and persistent app volume appears inside `podman ps -a`, `podman images`, and `podman volume ls`, polluting the developer's normal container workspace.
2. **Destructive Host Prune Collisions:** Routine developer cleanup commands (`podman system prune -a --volumes`, `podman image prune -a`, `podman volume prune -f`, `podman rm -af`) can silently delete installed package images and wipe persistent user data volumes.
3. **Configuration & Binary Drift:** User edits to `~/.config/containers/storage.conf` or `containers.conf`, or host OS upgrades bumping `podman`, can subtly break `cpm` builds, Quadlet units, or rootless user-namespace behavior.
4. **Rootful vs. Rootless User/System Scope Split:** Podman cleanly separates rootful (`/var/lib/containers/storage`) from rootless (`~/.local/share/containers/storage`) storage, whereas a true OS package manager needs **Flatpak-style `--system` and `--user` installation scopes** where system-installed packages are shared across all users on disk yet still run unprivileged.

This chapter evaluates **Podman-in-Podman**, **Top-Level Host Podman**, **Detached Podman Paths (`CONTAINERS_CONF` / `CONTAINERS_STORAGE_CONF`)**, **Vendored Podman Binaries**, **Direct OCI Execution (`crun` / `libcrun`)**, and a **Flatpak-Inspired `bubblewrap` / `crun` Engine** across zero-spam isolation, prune immunity, multi-user sharing, startup latency, and SELinux enforcing safety.

## Literature Survey & Paper Notes

### `Podman-in-Podman` Mechanics & Host Visibility Caveat (`[@walsh2021podmaninpodman]`)

* **Four-Quadrant Nesting Matrix:** Dan Walsh and Urvashi Mohnani document four combinations of rootful/rootless nesting when running Podman inside a container: rootful-in-rootful, rootless-in-rootful, rootful-in-rootless, and rootless-in-rootless [@walsh2021podmaninpodman].
* **Namespace, Storage & Privilege Trade-offs:**
  * Rootless-in-rootless requires either nesting `user_namespaces` with carved sub-ranges of `/etc/subuid` and `/etc/subgid` inside the outer user namespace, or running the outer container with `--privileged` (or elevated `CAP_SYS_ADMIN` / `fuse-overlayfs` / `vfs`), which weakens isolation boundaries [@walsh2021podmaninpodman].
  * Kernel `overlayfs` inside an unprivileged user namespace inside another user namespace historically forces fallback to userspace `fuse-overlayfs` or `vfs` (copy-on-write duplication), adding I/O and CPU overhead on image pulls and container startups.
  * Passing desktop resources (`$PWD`, arbitrary host paths, Wayland sockets, audio, `/dev/dri`, and interactive TTYs) across *two* container namespace boundaries doubles mount-propagation complexity and UID-mapping friction compared to a single top-level rootless container.
* **Subtle Spam & Prune Caveat:** While inner containers, images, and volumes inside `PodmanInPodman` are hidden from host `podman ps`, `podman images`, and `podman volume ls`, the **outer `cpm` container, its outer Podman image, and its backing storage volume still appear in the host's Podman lists** and remain vulnerable to host `podman system prune -a --volumes`.

### Complete Podman Detachment via `containers.conf(5)` & `containers-storage.conf(5)` (`[@podman2024storage; @podman2024containersconf]`)

* **Detaching Both Storage *and* Libpod State (`[@podman2024storage; @podman2024containersconf]`):** Setting `CONTAINERS_STORAGE_CONF` alone (with private `graphroot` and `runroot` [@podman2024storage]) is **not sufficient** to stop `podman ps` / `podman volume ls` spam or protect volumes from `podman volume prune`: `containers.conf(5)` [@podman2024containersconf] specifies that setting `CONTAINERS_CONF` overrides system and user configuration files and governs `[engine]` paths including `static_dir` (libpod container database, default `/var/lib/containers/storage/libpod`), `volume_path` (named volume storage, default `/var/lib/containers/storage/volumes`), `conmon_path`, and `runtime_path`. Detaching **both** `CONTAINERS_CONF` (`static_dir`, `volume_path`) and `CONTAINERS_STORAGE_CONF` (`graphroot`, `runroot`) hides every `cpm` container, image, and volume completely from ambient `podman ps`/`images`/`volume ls` and makes them unreachable by host `podman system prune`.
* **Optional Read-Only Layer Borrowing (`additionalimagestores` & `ignore_chown_errors`):** Through `additionalimagestores` in `storage.conf`, Podman can read external read-only image stores [@podman2024storage]. However, sharing multi-UID images across unprivileged users in `overlay` or `vfs` requires `ignore_chown_errors = "true"`, which squashes file ownership down to the default UID inside the container [@podman2024storage].
* **SELinux File Context Hazard on Custom `graphroot` (`[@podman2024storage]`):** `containers-storage.conf(5)` explicitly warns that when moving `graphroot` on an SELinux system, the new directory's SELinux labeling must match the standard storage directory so confined containers do not fail when reading their rootfs.

### Why Podman Alone May Not Be Enough: Flatpak-Inspired User vs. System Scopes (`[@flatpak2024installations; @larsson2018flatpak; @bubblewrap2024docs; @crun2024docs]`)

* **Flatpak Dual-Scope Model (`[@flatpak2024installations; @larsson2018flatpak]`):** Flatpak natively separates **system-wide installations** (`$prefix/var/lib/flatpak/`, extensible via `/etc/flatpak/installations.d/`, available to all users on the machine) from **per-user installations** (`$HOME/.local/share/flatpak/`, invoked via `--user`, private to one user) [@flatpak2024installations]. Crucially, installation scope is orthogonal to execution privilege: system-wide applications are stored once on disk via OSTree hardlinks [@larsson2018flatpak] and still launched unprivileged by any user.
* **Unprivileged Sandboxing with `bubblewrap` (`[@bubblewrap2024docs]`):** Bubblewrap (`bwrap`) constructs unprivileged sandboxes using Linux user namespaces and `PR_SET_NO_NEW_PRIVS` (disabling setuid privilege escalation), explicitly noting that infrastructure container tools like `docker` and `systemd-nspawn` are unsuitable for direct unprivileged user invocation [@bubblewrap2024docs].
* **Fast C OCI Runtime & Embeddable `libcrun` (`[@crun2024docs; @oci2023runtimespec]`):** `crun` is a fast, low-memory OCI Runtime written in C (unlike Go-based `runc`, which re-execs itself) that conforms to the OCI Runtime Specification [@oci2023runtimespec] and is designed to be usable directly as an embeddable library (`libcrun`) without spawning external management wrappers [@crun2024docs]. For CLI and GUI packages that must **shut down cleanly with the app itself yet spin up near-instantly from an off state**, avoiding Podman's Go CLI initialization, libpod DB locking, and `conmon` overhead in favor of direct `bubblewrap` / `crun` (`libcrun`) execution over pre-materialized generation bundles is a decisive structural advantage.
* **OCI Runtime Security & Quadlet Integration (`[@oci2023runtimespec; @podman2024quadlet]`):** Podman Quadlets (`podman-systemd.unit(5)`) translate `.container` and `.volume` units into `systemd --user` services, honoring `Environment=` and `PodmanArgs=` flags [@podman2024quadlet]. Unless generated units explicitly inject `Environment=CONTAINERS_CONF=...` and `Environment=CONTAINERS_STORAGE_CONF=...`, systemd-managed services fall back to the user's ambient Podman store and appear in host `podman ps`.

## Same-Level Peer Alternatives to Test Against

| Alternative ID | Binary & Store Topology | Host Podman Spam (`ps`/`images`/`volumes`) & Prune Safety | User vs. System Scope Sharing | Startup Latency Overhead | SELinux & Desktop Passthrough Friction |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`Runtime::HostSharedPodman` (`ctpm`)** | System `podman` + default `~/.local/share/containers/storage` | **Full spam**; `podman system prune` deletes packages & volumes | Rootless per-user only (or rootful daemon) | Medium (~40–90 ms Podman CLI) | Low (standard `~/.local/share/containers/storage` labels) |
| **`Runtime::DetachedPathPodman`** | System `podman` + private `CONTAINERS_CONF` (`static_dir`, `volume_path`) & `CONTAINERS_STORAGE_CONF` (`graphroot`, `runroot`) | **Zero spam & prune-safe** (fully isolated libpod DB, storage, volumes) | Possible via `additionalimagestores` + `ignore_chown_errors` | Medium (~40–90 ms Podman CLI) | Medium (must label custom `graphroot` for SELinux) |
| **`Runtime::VendoredDetachedPodman`** | Private pinned `podman` + `crun` + `conmon` in `~/.local/share/cpm/libexec/` + private `CONTAINERS_CONF` / `graphroot` | **Zero spam & prune-safe** (binary + config + storage detached) | Same as `DetachedPathPodman` | Medium (~40–90 ms Podman CLI) | Medium–High (vendored binaries + custom `graphroot` labels) |
| **`Runtime::PodmanInPodman`** | Outer rootless Podman container hosting inner `podman` (`[@walsh2021podmaninpodman]`) | **Outer container/volume still spams host Podman** & vulnerable to `prune` | Poor (isolated inside outer user's namespace) | **High** (outer + inner container/FUSE startup) | **High** (double UID mapping, nested desktop/`$PWD` forwarding) |
| **`Runtime::DirectOciEngine`** | `cpm` embeds OCI puller + `composefs`/`overlayfs` + direct `crun` / `libcrun` (`[@crun2024docs; @oci2023runtimespec]`) | **Zero Podman spam & 100% prune-immune** (no Podman involvement) | Supports shared read-only `/var/lib/cpm` + user `~/.local/share/cpm` | **Lowest** (C `crun` / `libcrun`, bypasses Go Podman CLI) | Medium (explicit `cpm`-managed SELinux labeling & networking) |
| **`Runtime::FlatpakStyleBwrapCrun`** | Unprivileged `bubblewrap` (`[@bubblewrap2024docs]`) / `crun` over dual `--system` (`/var/lib/cpm`) + `--user` (`~/.local/share/cpm`) stores (`[@flatpak2024installations]`) | **Zero Podman spam & 100% prune-immune** (native dual store) | **Native `--system` (all users, unprivileged exec) + `--user`** | **Lowest** (`bwrap` / `crun` direct exec) | Low–Medium (unprivileged userns + `PR_SET_NO_NEW_PRIVS` + explicit mounts) |

## Architectural Implications for `cpm` (Hypotheses Under Design)

1. **Swappable `ContainerRuntime` Adapter Boundary (`[A-RES-03-1]`):** Rather than hardcoding `podman` CLI assumptions across the codebase, `cpm-runtime` defines a strict `ContainerRuntime` trait covering `pull_layer`, `build_recipe`, `run_ephemeral`, `exec_warm`, and `render_service`, allowing controlled benchmarking across all six architectures ([[architecture/runtime-detachment-boundary]], [[adr/001-pure-core-and-swappable-runtime-adapters|ADR-001]]).
2. **Zero-Spam & Prune-Immunity Invariant (`[A-RES-03-2]`, `[A-RES-03-6]`):** Any Podman-backed mode MUST isolate **both** `CONTAINERS_STORAGE_CONF` (`graphroot`, `runroot`) and `CONTAINERS_CONF` (`static_dir`, `volume_path`), and store persistent package volumes under `cpm`-owned directories (`~/.local/share/cpm/volumes/` or `/var/lib/cpm/volumes/`) rather than ambient Podman volumes. Even better, `DirectOciEngine` and `FlatpakStyleBwrapCrun` eliminate Podman from the runtime path altogether.
3. **Flatpak-Inspired `--system` vs. `--user` Scopes Beyond Podman (`[A-RES-03-5]`):** Following Flatpak [@flatpak2024installations], `cpm` decouples installation scope (`--system` in `/var/lib/cpm` vs. `--user` in `~/.local/share/cpm`) from runtime privilege, executing both scopes unprivileged via `bubblewrap` [@bubblewrap2024docs] or `crun` / `libcrun` [@crun2024docs] ([[adr/004-flatpak-inspired-user-and-system-scopes|ADR-004]]).
4. **Why Podman-in-Podman Is Unsuitable for Interactive Desktop Shims (`[A-RES-03-4]`):** While `PodmanInPodman` can isolate `Containerfile` builds, its outer container still pollutes host `podman ps`/`volume ls` and it imposes severe latency and double-namespace passthrough complexity for everyday CLI shims.

## Assumptions

- [ ] **Active:** `[A-RES-03-1]` Isolating `cpm`'s Podman state via private `CONTAINERS_CONF` (`static_dir`, `volume_path`) and `CONTAINERS_STORAGE_CONF` (`graphroot`, `runroot`) prevents host `podman system prune -a --volumes` and arbitrary host `containers.conf` edits from disrupting `cpm` packages, volumes, or shims. #assumption
- [ ] **Active:** `[A-RES-03-2]` Aligning SELinux file contexts on `cpm`'s custom `graphroot` with standard container storage labeling allows `DetachedPathPodman` and `VendoredDetachedPodman` to run cleanly under `SELinux=enforcing` with zero unintended AVC denials. #assumption
- [ ] **Active:** `[A-RES-03-3]` Direct OCI execution (`DirectOciEngine` / `FlatpakStyleBwrapCrun` via `crun`/`libcrun` or `bubblewrap`) reduces cold CLI shim latency by >3× compared to `DetachedPathPodman` and >5× compared to `PodmanInPodman` while maintaining equivalent namespace isolation. #assumption
- [ ] **Active:** `[A-RES-03-4]` Rootless `PodmanInPodman` incurs unacceptable cold-start latency and double-namespace passthrough complexity for interactive desktop/CLI shims compared to `DetachedPathPodman`, while still exposing an outer container/volume to host `podman ps` and `podman system prune`. #assumption
- [ ] **Active:** `[A-RES-03-5]` Adopting Flatpak-inspired `--system` (`/var/lib/cpm`, shared read-only across users) and `--user` (`~/.local/share/cpm`) stores executed unprivileged via `bubblewrap` or `crun` eliminates multi-user package duplication without requiring rootful container execution or Podman `ignore_chown_errors` UID squashing. #assumption
- [ ] **Active:** `[A-RES-03-6]` Under `DetachedPathPodman`, `DirectOciEngine`, and `FlatpakStyleBwrapCrun`, installing and running 12 `cpm` packages produces **zero** new entries in host `podman ps -a`, `podman images`, and `podman volume ls`, and retains 100% of installed packages and persistent volumes after `podman system prune -a --volumes` and `podman volume prune -f`. #assumption

## What Was Tried

* **Audit of `ctpm` Runtime Assumptions (`crates/ctpm-cli`, `docs/design/m1.md`):** Confirmed that `ctpm` assumes system `podman` sharing the default user store (`localhost/ctpm-store:<name>-<32 hex>`), exposing every package to `podman images` spam and `podman system prune`.
* **Literature & Configuration Audit:** Verified Dan Walsh's Podman-in-Podman nesting matrix [@walsh2021podmaninpodman], `containers-storage.conf(5)` overrides (`graphroot`, `runroot`, `additionalimagestores`, `ignore_chown_errors`, SELinux labeling) [@podman2024storage], `containers.conf(5)` (`CONTAINERS_CONF`, `static_dir`, `volume_path`) [@podman2024containersconf], `podman-systemd.unit(5)` Quadlets [@podman2024quadlet], Flatpak dual-scope installations [@flatpak2024installations; @larsson2018flatpak], `bubblewrap` [@bubblewrap2024docs], and `crun`/`libcrun` [@crun2024docs].

## Conclusions

* **From Literature (`[@walsh2021podmaninpodman; @podman2024storage; @podman2024containersconf; @oci2023runtimespec; @podman2024quadlet; @flatpak2024installations; @larsson2018flatpak; @bubblewrap2024docs; @crun2024docs]`):** Avoiding Podman spam and prune destruction requires isolating both `containers.conf` (`static_dir`, `volume_path`) and `storage.conf` (`graphroot`, `runroot`)—or moving past Podman to `bubblewrap`/`crun`/`libcrun`. Meanwhile, Flatpak demonstrates how `--system` and `--user` scopes can share system-wide packages across all users while executing strictly unprivileged.
* **For `cpm`:** All six runtime modes (`HostSharedPodman`, `DetachedPathPodman`, `VendoredDetachedPodman`, `PodmanInPodman`, `DirectOciEngine`, `FlatpakStyleBwrapCrun`) sit behind the `ContainerRuntime` trait so [[research/06-benchmarking-and-evaluation-methodology]] can evaluate `[A-RES-03-1]`–`[A-RES-03-6]` empirically.

## Revision Log

| Date | Change | Trigger |
| :--- | :--- | :--- |
| 2026-12-06 | Initialized runtime detachment chapter comparing PiNP, host Podman, detached paths, vendored Podman, and direct `crun` | Repo initialization & [[adr/001-pure-core-and-swappable-runtime-adapters\|ADR-001]] |
| 2026-12-06 | Added Podman container/volume/image spam & prune-immunity analysis (`containers.conf(5)`) and Flatpak-inspired User vs. System scopes (`bubblewrap`, `crun`/`libcrun`) | [[adr/004-flatpak-inspired-user-and-system-scopes\|ADR-004]] |
