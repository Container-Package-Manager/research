---
id: RES-04
title: "Host Integration, Declarative Host Requirements, Portal Sandboxing, and SELinux Security"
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
  - portals
  - sandboxing
  - host-requirements
  - bubblewrap
  - crun
aliases:
  - "04-host-integration-desktop-and-security"
  - "RES-04"
---

# Host Integration, Declarative Host Requirements, Portal Sandboxing, and SELinux Security

## Overview

A container-based package manager succeeds or fails on everyday developer ergonomics, security boundaries, and lifecycle hygiene. Users want packages that behave like native desktop apps and CLI binaries while retaining strong isolation and predictable host compatibility:
1. **App-Bound Lifecycle + Instant Spin-Up from Off:** When the user closes an application or CLI command finishes, **the container must shut down immediately with the app itself** (leaving zero lingering background containers or memory footprint), yet **spin up near-instantly from an off state** without waiting for daemon warming or container creation overhead.
2. **User vs. System Scope Precedence:** `--system` packages shared across all users must coexist cleanly with per-user `--user` overrides without modifying host `/usr`.
3. **Flatpak-Style Sandboxing & XDG Desktop Portal Reuse:** Because `cpm` already executes packages in `bubblewrap`/`crun` containers, GUI and untrusted packages can enforce Flatpak-style default-deny sandboxing and **reuse the host's existing `xdg-desktop-portal` and `xdg-dbus-proxy` infrastructure** instead of punching wide holes into `$HOME` or session D-Bus.
4. **Declarative Host Requirements (`[host_requirements]`):** Packages and mixins often depend on specific host kernel versions, GPU devices (`/dev/dri`, CUDA/ROCm), CPU instruction sets, Wayland compositors, or desktop portals. Declaring these explicitly in `pkg.toml` lets `cpm-core` validate compatibility deterministically *before* pulling gigabytes of layers.
5. **Host Fidelity & SELinux Safety:** CLI pipes, `$PWD`, Wayland GUIs, GPU devices (`/dev/dri`), and systemd services must work cleanly under `SELinux=enforcing` on Fedora Atomic / Bazzite without corrupting host file labels.

This chapter compares ephemeral Podman shims, warm sidecars (which violate app-bound shutdown), direct stateless `bubblewrap`/`crun` execution over pre-materialized `composefs`/OCI bundles, Flatpak-compatible portal sandboxing, declarative host-capability matching, and systemd Quadlet services.

## Literature Survey & Paper Notes

### Desktop Sandboxing, Portals, & Host Integration (`Flatpak`, `xdg-desktop-portal`, `xdg-dbus-proxy`, `Distrobox`, `Quadlet`)

* **Default-Deny Sandbox Permissions & `/.flatpak-info` (`[@larsson2018flatpak; @flatpak2024sandbox]`):** Flatpak isolates GUI applications inside `bubblewrap` user namespaces with an extremely restricted default posture: no host files outside the runtime, app, `~/.var/app/$FLATPAK_ID`, and `$XDG_RUNTIME_DIR/app/$FLATPAK_ID`; no network; no device nodes beyond `/dev/null`; no access to external processes; restricted syscalls; and no access to X11, PulseAudio, or host session D-Bus beyond owning the app's own name [@flatpak2024sandbox]. Additional capabilities are granted strictly through static declarative permissions such as `--share=network`, `--share=ipc`, `--socket=wayland`, `--socket=fallback-x11`, `--socket=pulseaudio`, `--device=dri`, and scoped `--filesystem=...`, and the effective runtime configuration is materialized inside the running sandbox at `/.flatpak-info` (with `[Application]`, `[Context]`, and `[Instance]` groups) [@flatpak2024sandbox].
* **XDG Desktop Portal Trust Boundary, FUSE Documents, & Entitlements (`[@xdgportal2024docs]`):** `xdg-desktop-portal` establishes an explicit trust boundary between the trusted user desktop session (frontend, desktop-specific backends, compositor, permission store) and untrusted sandboxed applications, enforcing isolation, least privilege, user consent, app separation, host separation, and fail-safe denial [@xdgportal2024docs]. Toolkits such as GTK and Qt transparently invoke portal D-Bus APIs—including `org.freedesktop.portal.FileChooser`, `ScreenCast` (the primary Wayland screen-capture mechanism), `Print`, notifications, and URI opening—without weakening the sandbox [@flatpak2024sandbox; @xdgportal2024docs]. Selected host files are exposed safely via `xdg-document-portal`, a FUSE virtual filesystem mounted at `/run/user/$UID/doc` that compartmentalizes files into per-app `by-app/<app-id>/<doc-id>` domains (mounted at `/run/flatpak/doc` inside sandboxes) with read-only `user.document-portal.host-path` xattrs [@xdgportal2024docs]. Furthermore, `xdg-desktop-portal` supports versioned interface-level (e.g., `org.freedesktop.portal.Print`) and feature-level (e.g., `org.freedesktop.portal.Usb.Devices`) **entitlements** declared in sandbox metadata (`[Policy entitlement]`), returning `NotAllowed` when a required entitlement is not granted [@xdgportal2024docs].
* **Standalone D-Bus Filtering & App-Bound Proxy Teardown (`[@xdgdbusproxy2024docs]`):** `xdg-dbus-proxy` was broken out from Flatpak specifically as a reusable filtering proxy for D-Bus connections in other containment frameworks [@xdgdbusproxy2024docs]. In `--filter` mode, clients can only `TALK` to `org.freedesktop.DBus` and their own unique ID by default, while explicit `--see`, `--talk`, `--own`, `--call=NAME=RULE`, and `--broadcast=NAME=RULE` flags allow fine-grained access strictly to portal interfaces (e.g., `--call=org.freedesktop.portal.*=* --broadcast=org.freedesktop.portal.*=@/org/freedesktop/portal/*`) [@xdgdbusproxy2024docs]. Crucially, `--fd=FD` instructs `xdg-dbus-proxy` to signal readiness on `FD` and **automatically stop when `FD` is closed**, enabling strict app-bound lifecycle teardown with zero orphaned proxy daemons [@xdgdbusproxy2024docs].
* **Transparent Host Integration (`[@distrobox2024docs]`):** Distrobox wraps Podman/Docker to integrate distro containers tightly with the user's `$HOME` directory, Wayland and X11 sockets, audio, external storage/USB devices, and `distrobox-export` for launching apps and binaries from the host. Keeping a long-lived container warm avoids cold-start latency on repeated invocations, at the cost of mutable runtime drift and lingering idle containers even after the user closes an app.
* **Declarative Systemd Services (`[@podman2024quadlet; @podman2024containersconf]`):** Podman Quadlets (`podman-systemd.unit(5)`) translate declarative `.container` and `.volume` units into systemd user services (`systemd --user`), supporting `Restart=on-failure`, `Environment=` injection, and socket/lifecycle management [@podman2024quadlet]. To keep Quadlet services detached from host `podman ps` and immune to `podman volume prune`, generated units must inject private `CONTAINERS_CONF` (`static_dir`, `volume_path`) [@podman2024containersconf] and `CONTAINERS_STORAGE_CONF`, or launch `crun` directly.
* **OCI Runtime Security & SELinux (`[@oci2023runtimespec]`):** The OCI Runtime Specification defines `linux.seccomp`, `linux.namespaces`, `linux.maskedPaths`, and `process.selinuxLabel` / mount labeling. As established in `ctpm`'s design (`AGENTS.md`), applying `:Z` or `:z` SELinux relabeling flags to `$HOME` or `$PWD` is catastrophic because it rewrites security labels across the user's host files and can break host desktop sessions or SSH keys. `:Z` must be restricted exclusively to `cpm`-owned private volumes (e.g., `~/.local/share/cpm/volumes/`).

### Declarative Host Requirements & Capability Matching

Container images abstract userspace libraries, but they still share the **host Linux kernel, hardware devices, CPU ISA, display server, and desktop portal services**. Without explicit host requirement declarations, a package that needs `/dev/dri`, CUDA kernel drivers, AVX2, Linux $\ge 6.6$ (e.g., `composefs`/overlay features), or `org.freedesktop.portal.ScreenCast` fails cryptically at runtime *after* downloading gigabytes of layers.

Extending `ctpm-core`'s pure `HostEnv` / `TargetPlatform` abstraction, `cpm` introduces a declarative `[host_requirements]` table in `pkg.toml` and `mixins/*/pkg.toml` evaluated purely inside `cpm-core` against an immutable `HostCapabilities` snapshot collected once at command startup:
* **Kernel & OS ABI:** `min_kernel` (e.g., `"6.6"`), required kernel namespaces/features (`userns`, `fuse`, `seccomp`).
* **CPU & Hardware Accelerators:** `arch` (`x86_64`, `aarch64`), optional `cpu_features` (`avx2`, `avx512f`), `gpu` / device nodes (`dri`, `kfd`, `nvidia`, `kvm`), and optional minimum driver/ABI selectors.
* **Desktop & Portal Session:** `display` (`wayland`, `x11`), `audio` (`pipewire`, `pulseaudio`), `portals` (required D-Bus portal interfaces such as `org.freedesktop.portal.FileChooser` or `org.freedesktop.portal.ScreenCast`), and `systemd_user` (for user services).
* **Hard vs. Conditional Resolution:** Unsatisfied hard requirements fail cleanly during `cpm lock`/`cpm sync` with actionable diagnostics before any OCI pull; optional requirements enable conditional mixin selection (e.g., choosing a `vulkan` mixin when NVIDIA CUDA host devices are unavailable).

### User-Scope vs. System-Scope Activation, Precedence, and Persistent Volumes (`[@flatpak2024installations; @bubblewrap2024docs; @crun2024docs; @larsson2023composefs]`)

Inspired by Flatpak's dual installation model [@flatpak2024installations], `cpm` separates where a package is installed from the privilege used to run it:
* **`--system` Scope (`/var/lib/cpm/`):** Installed once by an administrator and exposed to all users via `/var/lib/cpm/current/bin` and system `.desktop` exports, yet executed strictly unprivileged per caller inside `bubblewrap` (`PR_SET_NO_NEW_PRIVS`) [@bubblewrap2024docs] or rootless `crun` [@crun2024docs] user namespaces.
* **`--user` Scope (`~/.local/share/cpm/`):** Installed without privileges and exported to `~/.local/share/cpm/current/bin`, taking precedence over `--system` entries in `$PATH` so individual users can pin overrides or test recipes without affecting the host.
* **App-Bound Shutdown & Native-Feel Cold Spin-Up (`[@bubblewrap2024docs; @crun2024docs; @larsson2023composefs]`):** Because `bubblewrap` and `crun`/`libcrun` execute directly in C without Go CLI startup, libpod DB locks, or persistent background sidecar daemons, the kernel immediately tears down the container's PID and mount namespaces the moment the application process exits. Simultaneously, flattening each package's multi-base DAG **once at `cpm sync` time** into a single CAS-backed read-only rootfs (`HardlinkCasTree` single `bwrap --ro-bind` or `ComposefsCas` single EROFS mount) eliminates runtime `OverlayFS` stacking overhead and shares immutable ELF binaries in the kernel page cache across apps [@larsson2023composefs]. To prevent the *real* desktop cold-start cliffs (font rescans and GPU shader recompilation), `cpm` pre-bakes `/etc/ld.so.cache` and `fc-cache` in the install-time Trigger Layer ([[research/02-multi-base-layer-composition-and-dedup]]) and persists per-app `$XDG_CACHE_HOME` (including Mesa/Vulkan shader caches) inside `~/.local/share/cpm/volumes/<app_id>/cache/`.
* **Prune-Immune Explicit Volume Directories:** Rather than creating Podman-managed named volumes visible in `podman volume ls`, persistent app/service data binds explicitly to `cpm`-owned host directories (`~/.local/share/cpm/volumes/<pkg>/` for user scope, `/var/lib/cpm/volumes/<svc>/` for system services) and is never touched by `podman volume prune`.
* **Service Scope Alignment:** `--user` background services run under `systemd --user` (`~/.config/systemd/user/`), whereas `--system` daemons run under system `systemd` (`/etc/systemd/system/`).

## Same-Level Peer Alternatives to Test Against

| Alternative ID | Execution & Lifecycle Model | Spin-Up from Off Latency | Shuts Down with App? | Statefulness / Purity | Security / SELinux Posture |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`Exec::EphemeralPodmanShim`** (`ctpm-shim` / `podman run --rm`) | Compiled shim `execvp`s `podman run --rm` per launch; `-t` only if stdin & stdout are TTYs | ~40–90 ms (Go CLI + DB lock + `conmon`) | **Yes** (0 lingering processes) | **Pure & stateless** per invocation | Narrow per-command mounts/devices; zero `:Z` on host paths |
| **`Exec::WarmSidecarExec`** (Distrobox-style) | Long-lived background container per package/profile; shim runs `exec` into it | ~8–20 ms (only when already running) | **No** (keeps idle container alive after app exits) | **Mutable** unless rootfs mounted read-only + `tmpfs` | Shared container process boundary across invocations |
| **`Exec::DirectStatelessBwrapCrun`** (`cpm` Target) | Direct C `bubblewrap` (`[@bubblewrap2024docs]`) or `crun`/`libcrun` (`[@crun2024docs]`) over pre-materialized `composefs`/OCI bundle | **Lowest (~5–15 ms from completely off)**; ELF binaries warm in `composefs` page cache (`[@larsson2023composefs]`) | **Yes** (PID 1 exit tears down namespace immediately) | **Pure & stateless**; zero `conmon`/daemon overhead | Unprivileged userns + `PR_SET_NO_NEW_PRIVS` + scoped mounts |
| **`Exec::SystemdQuadletService`** | Declarative `.container` Quadlet unit (explicit background daemon only) | Daemon (boot / on-demand) | N/A (explicit daemon service) | Persistent private `:Z` volumes only | Dedicated service container + explicit detached `CONTAINERS_CONF` |

### Sandboxing & Portal Mediation Alternatives

| Alternative ID | Filesystem & Device Boundary | Session D-Bus & Portal Reuse | Best-Fit Workload | Residual Risk / Tradeoff |
| :--- | :--- | :--- | :--- | :--- |
| **`Sandbox::HostDirectMount`** (Distrobox-style) | Broad `$HOME` + host socket bind mounts | Unfiltered host session bus or none | Interactive dev shells | Wide host attack surface; any app can read `$HOME` secrets |
| **`Sandbox::ScopedCliBwrap`** (`cpm` CLI Default) | Read-only package rootfs + `$PWD` (or declared args) + private state dir | No D-Bus by default; network opt-in | POSIX CLI binaries (`rg`, `jq`, `gcc`, `python`) | Grants access to `$PWD`; unsuitable for untrusted GUI apps |
| **`Sandbox::FlatpakPortalSandbox`** (`cpm` GUI Default) | Flatpak-like default-deny (`bubblewrap`/`crun` + `PR_SET_NO_NEW_PRIVS` + private `~/.local/share/cpm/volumes/<pkg>/` + `/run/flatpak/doc` FUSE) (`[@flatpak2024sandbox; @xdgportal2024docs]`) | **`xdg-dbus-proxy --filter --fd=N`** permitting only `org.freedesktop.portal.*` + synthesized `/.flatpak-info` & `[Policy entitlement]` (`[@xdgdbusproxy2024docs; @xdgportal2024docs]`) | Desktop GUI apps (Wayland, GTK/Qt/Electron) | Requires host `xdg-desktop-portal` & `xdg-document-portal` (verified via `[host_requirements]`) |

## Architectural Implications for `cpm` (Hypotheses Under Design)

1. **Compiled Rust Shim (`cpm-shim`) with Strict TTY & Descriptor Rules (`[A-RES-04-1]`):** Modeled on `ctpm-shim`, `cpm-shim` avoids interpreted shell-script overhead (`sh`/`bash`), passes `-t` exclusively when both `stdin` and `stdout` are TTYs (preserving Unix pipe integrity), forwards signals cleanly, and resolves its target bundle/image from an immutable symlinked generation manifest ([[architecture/git-repo-and-generation-model]]).
2. **App-Bound Instant Spin-Up Without Warm Sidecars (`[A-RES-04-5]`):** Instead of trading purity and idle RAM for a long-lived `WarmSidecarExec`, `cpm` targets `DirectStatelessBwrapCrun` over pre-materialized generation bundles + `composefs` shared page cache [@larsson2023composefs], achieving both **immediate shutdown when the app closes** and **sub-15 ms cold-from-off startup** ([[adr/004-flatpak-inspired-user-and-system-scopes|ADR-004]]).
3. **Flatpak-Compatible GUI Sandboxing Reusing Host XDG Portals (`[A-RES-04-6]`):** Rather than inventing a proprietary portal daemon, `cpm` adopts Flatpak's declarative permission vocabulary (`network`, `wayland`, `dri`, `pulseaudio`, scoped paths) [@flatpak2024sandbox], spawns a per-launch `xdg-dbus-proxy --filter --fd=N` restricted to declared `org.freedesktop.portal.*` calls [@xdgdbusproxy2024docs], binds the per-app `xdg-document-portal` FUSE domain, and synthesizes read-only `/.flatpak-info` metadata (including `[Policy entitlement]` grants) [@flatpak2024sandbox; @xdgportal2024docs] so GTK/Qt apps reuse the host desktop's native file chooser, screencast, print, and notification portals—and both sandbox and proxy terminate immediately when the app exits ([[adr/005-host-requirements-and-portal-sandboxing|ADR-005]]). At the repository level, PR sandbox hygiene is enforced by automated permission-diff analysis and separate permission moderation modeled on Flathub's `flathub/permissions` pipeline [@flathub2024governance], while `cpm audit` / `cpm diff` surfaces every permission change to the end user before generation activation ([[research/05-reproducibility-caching-and-supply-chain]]).
4. **Pure-Core Declarative `[host_requirements]` Pre-Flight Validation (`[A-RES-04-7]`):** Evaluating `[host_requirements]` against an immutable `HostCapabilities` snapshot inside `cpm-core` catches missing kernel versions, GPU devices, Wayland sessions, or portal services deterministically before downloading OCI layers, while supporting user-overridable sandbox policies in `cpm.toml` (analogous to `flatpak override`).
5. **SELinux-Safe Passthrough Policy (`[A-RES-04-3]`):** `cpm` enforces a compile-time/core-validated policy: `:Z` is permitted *only* on `cpm`-owned private volumes; `$PWD`, `$HOME`, Wayland/PipeWire sockets, and declared host mounts use `--security-opt label=disable` (or explicit targeted labels where supported) with `--userns=keep-id` so host files are never relabeled.
6. **Dual User/System `$PATH` Precedence & Explicit Volume Roots (`[A-RES-04-4]`):** User-scoped generations (`~/.local/share/cpm/current/bin`) precede system-scoped generations (`/var/lib/cpm/current/bin`), while persistent state uses `cpm`-owned volume directories completely outside ambient Podman's `volume_path`.

## Assumptions

- [ ] **Active:** `[A-RES-04-1]` A minimal Rust `cpm-shim` binary executing via `execvp` with conditional TTY allocation (`isatty(stdin) && isatty(stdout)`) preserves Unix pipeline semantics, exit codes, and interactive terminal behavior identically to native host binaries. #assumption
- [ ] **Active:** `[A-RES-04-2]` Using a read-only warm sidecar container (`--read-only` rootfs + ephemeral `tmpfs`) reduces `podman` repeat-exec latency below 20 ms, at the cost of violating app-bound shutdown unless an idle timeout reaper is added. #assumption
- [ ] **Active:** `[A-RES-04-3]` Restricting `:Z` relabeling strictly to `cpm`-owned private volumes while pairing `--userns=keep-id` and scoped mount policies for `$PWD`, Wayland, PipeWire, and `/dev/dri` avoids host file label corruption and yields zero unintended SELinux AVC denials under `SELinux=enforcing`. #assumption
- [ ] **Active:** `[A-RES-04-4]` Placing `--user` generation binaries ahead of `--system` generation binaries in `$PATH` while launching both unprivileged via `bubblewrap`/`crun` and storing persistent data in `cpm`-owned volume directories enables Flatpak-like per-user overrides without breaking system-wide package sharing or exposing volumes to `podman volume prune`. #assumption
- [ ] **Active:** `[A-RES-04-5]` Launching pre-materialized generation bundles directly with `bubblewrap` or `crun`/`libcrun` over a `composefs` backing store achieves cold-from-off spin-up in <15 ms while guaranteeing **zero** lingering container, `conmon`, or sidecar processes once the application exits. #assumption
- [ ] **Active:** `[A-RES-04-6]` Combining `bubblewrap`/`crun` with a per-launch `xdg-dbus-proxy --filter --fd=N`, per-app `xdg-document-portal` FUSE mounts, and synthesized read-only `/.flatpak-info` metadata allows sandboxed `cpm` GUI packages to reuse host XDG Desktop Portals (`FileChooser`, `ScreenCast`, `Print`, notifications) with strict per-app isolation and zero lingering `xdg-dbus-proxy` processes after app exit. #assumption
- [ ] **Active:** `[A-RES-04-7]` Validating declarative `[host_requirements]` (kernel, arch/CPU ISA, GPU devices, Wayland, and portal services) inside pure `cpm-core` against a `HostCapabilities` snapshot deterministically rejects incompatible hosts before registry pulls and enables declarative fallback mixin selection. #assumption

## What Was Tried

* **Audit of `ctpm` Host-Integration Rules (`AGENTS.md`, `docs/design/m1.md`):** Extracted the hardened constraints from `ctpm`: conditional `-t` TTY fidelity, `ExecMode::{Direct, Shim}`, `NetworkMode::{None, Pasta, Host}`, `wayland`/`pipewire`/`devices`/`mounts` descriptors in `BinSpec`, pure `HostEnv` probing, and the strict prohibition on `:Z`/`:z` over `$HOME` or `$PWD`.
* **Quadlet & Detached Store Check:** Identified the interaction risk noted in [[research/03-runtime-detachment-and-podman-isolation]] where default systemd Quadlet units inherit the host Podman storage path unless generated units explicitly propagate `CONTAINERS_CONF` / `CONTAINERS_STORAGE_CONF` or `--root`.
* **Primary Documentation Survey of Flatpak Sandboxing & Portals (`[@flatpak2024sandbox; @xdgportal2024docs; @xdgdbusproxy2024docs]`):** Verified that `xdg-dbus-proxy` is explicitly decoupled from Flatpak for reuse in other containment frameworks with `--fd=FD` lifecycle binding, and that `xdg-desktop-portal` enforces trust boundaries, `xdg-document-portal` FUSE per-app domains, and versioned `[Policy entitlement]` checks from sandbox metadata.

## Conclusions

* **From Literature (`[@larsson2018flatpak; @flatpak2024installations; @flatpak2024sandbox; @xdgportal2024docs; @xdgdbusproxy2024docs; @bubblewrap2024docs; @crun2024docs; @larsson2023composefs; @distrobox2024docs; @podman2024quadlet; @podman2024containersconf; @oci2023runtimespec]`):** Direct C container setup (`bubblewrap`/`crun`/`libcrun`) paired with `composefs` shared page cache, `xdg-dbus-proxy --fd=N`, and host `xdg-desktop-portal` reuse reconciles **app-bound teardown**, **instant spin-up from off**, **dual `--system`/`--user` scopes**, and **Flatpak-grade desktop sandboxing**—without duplicating desktop portal infrastructure.
* **For `cpm`:** Ephemeral Podman shims, warm sidecars, `DirectStatelessBwrapCrun`, `FlatpakPortalSandbox`, `[host_requirements]` validation, and explicit Quadlet services are benchmarked and chaos-tested in [[research/06-benchmarking-and-evaluation-methodology]].

## Revision Log

| Date | Change | Trigger |
| :--- | :--- | :--- |
| 2026-12-06 | Initialized host integration, shims, Quadlets, and SELinux security chapter | Repo initialization |
| 2026-12-06 | Added Flatpak-inspired `--user` vs. `--system` activation, explicit prune-immune volume paths, and App-Bound Lifecycle + Instant Cold Spin-Up (`DirectStatelessBwrapCrun`) | [[adr/004-flatpak-inspired-user-and-system-scopes\|ADR-004]] |
| 2026-12-06 | Added declarative `[host_requirements]` capability matching and Flatpak-like sandboxing reusing `xdg-desktop-portal`, `xdg-document-portal`, and `xdg-dbus-proxy --fd` | [[adr/005-host-requirements-and-portal-sandboxing\|ADR-005]] |
| 2026-12-06 | Linked Flathub-inspired PR permission-diff enforcement and user-facing `cpm audit` / `cpm diff` | [[adr/006-federated-multi-repo-governance-and-permission-diff-ci\|ADR-006]] |
