---
id: ARCH-RUNTIME-DETACH
title: "Runtime Detachment Boundary, User/System Scopes, and App-Bound Execution"
type: architecture-spec
status: active
date: "2026-12-06"
tags:
  - cpm
  - architecture
  - podman
  - flatpak
  - bubblewrap
  - crun
  - isolation
  - selinux
aliases:
  - "runtime-detachment-boundary"
  - "ARCH-RUNTIME-DETACH"
---

# Runtime Detachment Boundary, User/System Scopes, and App-Bound Execution

## 1. Design Principle: Zero Host Podman Spam & Complete Prune Immunity

`cpm` MUST NOT pollute a developer's ambient `podman ps -a`, `podman images`, or `podman volume ls`, and MUST NOT break if a user runs `podman system prune -a --volumes`, `podman image prune -a -f`, `podman volume prune -f`, or edits `~/.config/containers/` [@podman2024containersconf; @podman2024storage]. Furthermore, interactive CLI and GUI packages MUST **shut down cleanly when the application exits** while **spinning up near-instantly from an off state**.

## 2. Swappable `ContainerRuntime` Trait Contract (`cpm-runtime`)

All runtime backends implement a single trait boundary consumed by `cpm-cli` and `cpm-shim` descriptors:

```rust
pub trait ContainerRuntime: Send + Sync {
    fn kind(&self) -> RuntimeKind;
    fn ensure_initialized(&self) -> Result<(), CpmError>;
    fn pull_oci(&self, reference: &PinnedOciRef, policy: SignaturePolicy) -> Result<LocalImageHandle, CpmError>;
    fn build_recipe(&self, plan: &BuildPlan) -> Result<LocalImageHandle, CpmError>;
    fn inspect_tree(&self, handle: &LocalImageHandle) -> Result<FileTreeIndex, CpmError>;
    fn exec_command(&self, invocation: &ShimInvocation) -> Result<ExitStatus, CpmError>;
    fn render_service_unit(&self, service: &ServicePlan) -> Result<RenderedUnit, CpmError>;
}
```

## 3. Runtime Detachment Topologies

```mermaid
flowchart TD
    CpmCli["cpm / cpm-shim"] --> Trait{"ContainerRuntime Trait"}

    Trait -->|"Mode 1"| Detached["DetachedPathPodman (Private CONTAINERS_CONF & storage.conf)"]
    Trait -->|"Mode 2"| Vendored["VendoredDetachedPodman (Private libexec/ + Private Store)"]
    Trait -->|"Mode 3"| PiNP["PodmanInPodman (Hermetic Outer Build Container)"]
    Trait -->|"Mode 4"| Direct["DirectOciEngine (Native Puller + composefs/overlay + crun)"]
    Trait -->|"Mode 5"| BwrapCrun["FlatpakStyleBwrapCrun (System/User Stores + bwrap/crun)"]
    Trait -->|"Baseline"| Host["HostSharedPodman (Ambient Host Store Baseline)"]

    Detached --> Store["Detached Podman DB, Volumes & Store (~/.local/share/cpm/containers/)"]
    Vendored --> Store
    Direct --> CasStore["Dual-Scope CAS & Pre-Materialized Bundles"]
    BwrapCrun --> CasStore
```

### Private Environment Wiring (`DetachedPathPodman` & `VendoredDetachedPodman`)

Setting `CONTAINERS_STORAGE_CONF` alone leaves libpod's container database and named volumes coupled to host defaults. Therefore, when invoking Podman or Buildah, `cpm-runtime` clears ambient container variables and injects an explicit `cpm`-owned configuration covering both storage [@podman2024storage] and engine state [@podman2024containersconf]:
* `CONTAINERS_CONF=~/.config/cpm/containers/containers.conf` containing `[engine]` `static_dir = "~/.local/share/cpm/containers/libpod"` and `volume_path = "~/.local/share/cpm/containers/volumes"` [@podman2024containersconf] — hiding all `cpm` containers and volumes from host `podman ps` and `podman volume ls` and isolating them from host `prune`.
* `CONTAINERS_STORAGE_CONF=~/.config/cpm/containers/storage.conf` containing private `graphroot = "~/.local/share/cpm/containers/storage"` and `runroot = "$XDG_RUNTIME_DIR/cpm/containers/run"` [@podman2024storage].
* `CONTAINERS_REGISTRIES_CONF=~/.config/cpm/containers/registries.conf` and `REGISTRY_AUTH_FILE=~/.config/cpm/containers/auth.json`.
* Optional read-only `additionalimagestores = [...]` strictly opt-in for immutable OS pre-seeded base layers—never referencing the user's mutable `~/.local/share/containers/storage`.

In `VendoredDetachedPodman`, `PATH` and `containers.conf` `[engine]` helper paths (`conmon_path`, `runtime_path`, `network_cmd_path`) [@podman2024containersconf] point strictly to pinned binaries inside `~/.local/share/cpm/libexec/`, detaching even binary upgrades from the host OS.

## 4. SELinux Enforcing, Volume Ownership & Quadlet Invariants

1. **Custom `graphroot` Labeling:** On SELinux-enforcing hosts, `ensure_initialized()` verifies that `cpm`'s custom `graphroot` carries SELinux labeling matching standard container storage [@podman2024storage] so confined containers do not fail reading `overlayfs` lowerdirs.
2. **Host Path Relabeling Ban & Prune-Immune Explicit Volumes:** `cpm-runtime` rejects any mount configuration applying `:Z` or `:z` to `$HOME`, `$PWD`, or external host paths. Persistent app and service data mounts explicit `cpm`-owned host directories (`~/.local/share/cpm/volumes/<pkg>/` for `--user`, `/var/lib/cpm/volumes/<svc>/` for `--system`) rather than anonymous Podman volumes, ensuring `podman volume prune` can never touch user data.
3. **Detached Quadlet Emission:** Generated systemd units explicitly embed `Environment=CONTAINERS_CONF=...` and `Environment=CONTAINERS_STORAGE_CONF=...` (or invoke `crun` / `cpm-shim` directly), preventing `systemd --user` from falling back to host Podman state [@podman2024quadlet; @podman2024containersconf].
4. **Podman-in-Podman Scope:** `PodmanInPodman` [@walsh2021podmaninpodman] is reserved as an optional **hermetic build backend** (`cpm build --builder=pinp`), noting that its outer container still appears in host `podman ps` and remains vulnerable to host `podman system prune`.

## 5. Two-Tier Scope (`--system` vs. `--user`) & App-Bound Instant Spin-Up

Inspired by Flatpak [@flatpak2024installations; @larsson2018flatpak], `cpm` separates **installation scope** from **runtime privilege**:

| Scope | Root Store & Generation Path | Admin Required to Install? | Runtime Privilege & Sandbox | Persistent Volumes |
| :--- | :--- | :--- | :--- | :--- |
| **`--system`** | `/var/lib/cpm/` (shared read-only across all local users) | Yes (root / helper) | **Unprivileged per-user execution** via `bubblewrap` (`PR_SET_NO_NEW_PRIVS` [@bubblewrap2024docs]) or rootless `crun`/`libcrun` [@crun2024docs] | Per-user runtime state in `~/.local/share/cpm/volumes/`; system daemon state in `/var/lib/cpm/volumes/` |
| **`--user`** | `~/.local/share/cpm/` (private to user; `$PATH` overrides `--system`) | **No** (fully unprivileged) | **Unprivileged** via `bubblewrap` or `crun`/`libcrun` | `~/.local/share/cpm/volumes/` |

1. **App-Bound Teardown:** Under `DirectOciEngine` and `FlatpakStyleBwrapCrun`, `cpm-shim` executes `bubblewrap` [@bubblewrap2024docs] or `crun` / embedded `libcrun` [@crun2024docs] directly without `conmon` or a background sidecar container. When the application process exits, the kernel destroys its namespaces immediately—leaving **0 idle containers** and **0 background RAM overhead**.
2. **Instant Cold Spin-Up from Off:** `cpm sync` pre-materializes each package's read-only OCI/EROFS bundle descriptor at install time, and `composefs` maps shared ELF libraries and binaries from a flat SHA-256 store kept warm in the Linux kernel page cache [@larsson2023composefs], eliminating registry/storage-DB lookups on launch.

## 6. Flatpak-Compatible Sandbox & XDG Desktop Portal Mediation

For packages configured with `sandbox.mode = "portal"` (the default for GUI apps), `cpm-shim` reuses the host desktop's `xdg-desktop-portal` and `xdg-document-portal` services without duplicating portal backends [@flatpak2024sandbox; @xdgportal2024docs; @xdgdbusproxy2024docs]:

```mermaid
flowchart LR
    Shim["cpm-shim"] -->|"1. Create pipe FD & spawn"| Proxy["xdg-dbus-proxy --filter --fd=N"]
    Proxy -->|"Filtered Unix Socket"| Sandbox["bwrap / crun GUI Sandbox"]
    Shim -->|"2. Mount /.flatpak-info & /run/flatpak/doc"| Sandbox
    Sandbox -->|"org.freedesktop.portal.* calls"| Proxy
    Proxy -->|"Forward Allowed Portal Calls"| HostPortal["Host xdg-desktop-portal (Trust Boundary)"]
    HostPortal -->|"FUSE Grant"| DocPortal["xdg-document-portal (/run/user/UID/doc/by-app/)"]
    Sandbox -.->|"App Exit Closes FD -> Immediate Proxy Stop"| Proxy
```

1. **Filtered Session Bus (`xdg-dbus-proxy`):** Before entering `bubblewrap`/`crun`, `cpm-shim` spawns `xdg-dbus-proxy --fd=N unix:path=$XDG_RUNTIME_DIR/bus <private-proxy-sock> --filter --own=<app_id>.* --call=org.freedesktop.portal.*=* --broadcast=org.freedesktop.portal.*=@/org/freedesktop/portal/*` [@xdgdbusproxy2024docs] and bind-mounts `<private-proxy-sock>` inside the container as `$DBUS_SESSION_BUS_ADDRESS`. Arbitrary host D-Bus peers remain invisible.
2. **App-Bound Proxy Exit (`--fd=N`):** Passing a sync/lifecycle pipe FD to `--fd=N` guarantees `xdg-dbus-proxy` terminates automatically the instant the sandboxed app exits and closes the inherited descriptor [@xdgdbusproxy2024docs], preserving **0 lingering processes**.
3. **Sandbox Identity & Entitlements (`/.flatpak-info`):** `cpm-shim` synthesizes a read-only `/.flatpak-info` file inside the sandbox root containing `[Application]`, `[Context]`, `[Instance]`, and versioned `[Policy entitlement]` grants [@flatpak2024sandbox; @xdgportal2024docs], and bind-mounts the app's per-app `xdg-document-portal` FUSE directory (`/run/user/$UID/doc/by-app/<app_id>` $\rightarrow$ `/run/flatpak/doc`) [@xdgportal2024docs] so native GTK/Qt file choosers, screencasts, and print dialogs operate seamlessly inside a default-deny sandbox.
