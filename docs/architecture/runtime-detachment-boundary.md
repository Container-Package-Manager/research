---
id: ARCH-RUNTIME-DETACH
title: "Runtime Detachment Boundary and ContainerRuntime Trait Specification"
type: architecture-spec
status: active
date: "2026-12-06"
tags:
  - cpm
  - architecture
  - podman
  - isolation
  - selinux
  - crun
aliases:
  - "runtime-detachment-boundary"
  - "ARCH-RUNTIME-DETACH"
---

# Runtime Detachment Boundary and `ContainerRuntime` Trait Specification

## 1. Design Principle: Zero Ambient Podman Coupling

`cpm` MUST NOT depend on `~/.config/containers/` or `~/.local/share/containers/storage` for correctness or persistence. A user must be able to run `podman system prune -a --volumes` or customize host Podman networking/storage settings without affecting any installed `cpm` package, shim, or Quadlet service.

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

    Trait -->|"Mode 1"| Detached["DetachedPathPodman (System podman + Private Config & Store)"]
    Trait -->|"Mode 2"| Vendored["VendoredDetachedPodman (Private libexec/ podman + crun + Store)"]
    Trait -->|"Mode 3"| PiNP["PodmanInPodman (Hermetic Outer Build Container)"]
    Trait -->|"Mode 4"| Direct["DirectOciEngine (Native Puller + composefs/overlay + crun)"]
    Trait -->|"Baseline"| Host["HostSharedPodman (Ambient Host Store Baseline)"]

    Detached --> Store["Private Store (~/.local/share/cpm/containers/storage)"]
    Vendored --> Store
    Direct --> CasStore["Private CAS / Bundle Store (~/.local/share/cpm/store)"]
```

### Private Environment Wiring (`DetachedPathPodman` & `VendoredDetachedPodman`)

When invoking Podman or Buildah, `cpm-runtime` clears ambient container variables and injects an explicit `cpm`-owned environment:
* `CONTAINERS_CONF=~/.config/cpm/containers/containers.conf`
* `CONTAINERS_STORAGE_CONF=~/.config/cpm/containers/storage.conf`
* `CONTAINERS_REGISTRIES_CONF=~/.config/cpm/containers/registries.conf`
* `REGISTRY_AUTH_FILE=~/.config/cpm/containers/auth.json`
* Private `graphroot = "~/.local/share/cpm/containers/storage"` and `runroot = "$XDG_RUNTIME_DIR/cpm/containers/run"` [@podman2024storage].
* Optional read-only `additionalimagestores = [...]` strictly opt-in for immutable OS pre-seeded base layers—never referencing the user's mutable `~/.local/share/containers/storage`.

In `VendoredDetachedPodman`, `PATH` and `containers.conf` `[engine]` helper paths (`conmon_path`, `runtime_path`, `network_cmd_path`) point strictly to pinned binaries inside `~/.local/share/cpm/libexec/`, detaching even binary upgrades from the host OS.

## 4. SELinux Enforcing & Quadlet Invariants

1. **Custom `graphroot` Labeling:** On SELinux-enforcing hosts (Fedora Atomic / Bazzite), `ensure_initialized()` verifies that `~/.local/share/cpm/containers/storage` carries `container_var_lib_t` / `container_ro_file_t` context equivalence (`semanage fcontext` / `restorecon` check in `cpm doctor`) so confined containers never hit `AVC denied` reading `overlayfs` lowerdirs.
2. **Host Path Relabeling Ban:** `cpm-runtime` rejects any mount configuration applying `:Z` or `:z` to `$HOME`, `$PWD`, or external host paths. `:Z` is strictly confined to `cpm`-owned service volumes under `~/.local/share/cpm/volumes/<service>/`.
3. **Detached Quadlet Emission:** Generated systemd user units (`~/.config/systemd/user/cpm-<svc>.service` or Quadlets) explicitly embed `Environment=CONTAINERS_CONF=...` and `Environment=CONTAINERS_STORAGE_CONF=...` (or invoke `crun` / `cpm-shim` directly), preventing `systemd --user` from falling back to host `~/.local/share/containers/storage` [@podman2024quadlet].
4. **Podman-in-Podman Scope:** `PodmanInPodman` [@walsh2021podmaninpodman] is supported as a dedicated **hermetic build backend** (`cpm build --builder=pinp`) for reproducible recipe builds without host `buildah` version drift, while remaining decoupled from low-latency desktop shims.
