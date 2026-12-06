---
id: ARCH-GIT-REPO
title: "Git Package Repository Layout, Declarative Manifests, and Dual-Scope Generation Model"
type: architecture-spec
status: active
date: "2026-12-06"
tags:
  - cpm
  - architecture
  - git-repo
  - generations
  - lockfile
  - flatpak
aliases:
  - "git-repo-and-generation-model"
  - "ARCH-GIT-REPO"
---

# Git Package Repository Layout, Declarative Manifests, and Dual-Scope Generation Model

## 1. Git Package Repository Structure

Modeled on `nixpkgs` [@dolstra2004nix] and extended from `ctpm`'s `pkg.toml` convention, a `cpm` Git package repository organizes release bases, reusable mixins, and package definitions cleanly:

```text
cpm-packages/
├── releases/
│   ├── fedora-43.toml          # Maps release aliases (e.g. bazzite-43) & core bases (cli, gui)
│   └── debian-13.toml
├── mixins/
│   ├── python-3.12/
│   │   ├── pkg.toml            # Mixin metadata + conflict/export rules
│   │   └── Containerfile
│   ├── cuda-12.6/
│   │   ├── pkg.toml
│   │   └── Containerfile
│   └── qt6-wayland/
│       ├── pkg.toml
│       └── Containerfile
└── packages/
    ├── ripgrep/
    │   ├── pkg.toml            # Declares core_base, mixins[], bins{}, service{}
    │   └── Containerfile
    └── pytorch-studio/
        ├── pkg.toml
        └── Containerfile
```

## 2. Declarative Host Requirements & Flatpak-Style Sandbox Schema (`pkg.toml`)

Every package or mixin manifest (`pkg.toml`) may declare explicit **`[host_requirements]`** (validated statically inside pure `cpm-core` against a `HostCapabilities` snapshot before pulling layers) and Flatpak-inspired **`[sandbox]` / `[portals]`** permissions [@flatpak2024sandbox; @xdgportal2024docs; @xdgdbusproxy2024docs]:

```toml
schema_version = 1
name = "pytorch-studio"
app_id = "io.cpm.PyTorchStudio"
core_base = "gui"
mixins = ["python-3.12", "qt6-wayland", "cuda-12.6"]

[host_requirements]
min_kernel = "6.6"
arch = ["x86_64", "aarch64"]
cpu_features = ["avx2"]
devices = ["dri", "nvidia"]             # Checked before pull; enables fallback mixins
display = ["wayland"]                   # Requires active Wayland session
portals = [
  "org.freedesktop.portal.FileChooser",
  "org.freedesktop.portal.ScreenCast",
]

[sandbox]
mode = "portal"                         # "portal" (GUI default) | "scoped-cli" | "service"
share = ["ipc", "network"]              # Default-deny: no network/IPC unless declared
sockets = ["wayland", "pulseaudio"]
devices = ["dri", "nvidia"]
filesystem = []                         # No blanket $HOME access; files arrive via portal

[sandbox.portals]
entitlement_version = 1                 # Synthesized into /.flatpak-info [Policy entitlement]
grant = [
  "org.freedesktop.portal.FileChooser",
  "org.freedesktop.portal.ScreenCast",
  "org.freedesktop.portal.Print",
]
```

Users may tighten or override `[sandbox]` permissions per package inside `cpm.toml` (analogous to `flatpak override` [@flatpak2024sandbox]), and `cpm-core` merges mixin `[host_requirements]` as the union of all selected mixins during DAG resolution.

## 3. User/System Manifests (`cpm.toml`) & Lockfiles (`cpm.lock`)

Mirroring Flatpak's dual installation scopes [@flatpak2024installations], `cpm` reads scope-specific manifests:
* **`--user` Scope (default for unprivileged users):** `~/.config/cpm/cpm.toml` and `~/.config/cpm/cpm.lock` materializing into `~/.local/share/cpm/`.
* **`--system` Scope (shared across all local users):** `/etc/cpm/cpm.toml` and `/etc/cpm/cpm.lock` materializing into `/var/lib/cpm/`.

Each `cpm.toml` declares host release/arch (`"auto"` or explicit), binary cache registries + Sigstore/Cosign trust anchors, Git sources (`official = { github = "...", ref = "main" }`, local overrides `{ path = "../my-pkgs" }`), runtime detachment policy, installed packages with optional argument/mount/device overrides, and explicit service volume bindings. Each `cpm.lock` pins every resolved package and mixin to:
* Exact Git 40-hex commit SHA (`rev`)
* Resolved `core_base` digest (`PinnedOciRef`)
* Ordered list of resolved `mixin` digests
* Canonical `cpm-build-v2` `build_hash` (64 lowercase hex)
* Signed per-layer CycloneDX/SPDX SBOM attestation references for `core_base`, each `mixin`, and the package upper layer [@sigstore2024docs; @trustify2024docs]
* Local detached store tag / `composefs` superblock digest and pre-materialized bundle manifest

## 4. Multi-Source Federation, Release Branches, Upstream Incubation & Source Migration

Because binary packages are standard OCI images (e.g., on `ghcr.io`), `cpm` supports multiple repository sources simultaneously in `cpm.toml` while keeping shared base/mixin deduplication intact [@tuf2024spec; @flathub2024governance]:

```toml
schema_version = 1
release_target = "fedora-43"            # Selects release target
channel = "stable"                      # Default channel: "stable" | "unstable"

[sources.core_bases]
git = "https://github.com/Container-Package-Manager/cpm-core-bases"
branch = "release/fedora-43-stable"     # Promoted only after OCI cache + tests pass

[sources.official]
catalog = "oci://ghcr.io/container-package-manager/catalog:fedora-43-stable"

[sources.official_unstable]
catalog = "oci://ghcr.io/container-package-manager/catalog:fedora-43-unstable"

[sources.upstream_mytool]
git = "https://github.com/acme/mytool"  # Upstream-hosted incubation repo
oci = "ghcr.io/acme/mytool"
verify_oidc = "https://github.com/acme/mytool/.github/workflows/release.yml"

[packages."org.gnome.TextEditor"]
source = "official"                     # Tracks stable channel

[packages."io.neovim.Neovim"]
source = "official_unstable"            # Selective cutting-edge override on a stable host

[packages."com.acme.MyTool"]
source = "upstream_mytool"              # Switch to "official" later via `cpm migrate`
```

```mermaid
flowchart LR
    PR["Package PR (Upstream or Curated Repo)"] --> Lint["cpm-lint + Build + Conflict Check"]
    PR --> Diff["cpm-diff-bot (Sandbox & Host-Req Permission Diff)"]
    Diff -->|"LOW: 0 Permission Diff + Verified Digest"| FastTrack["Fast-Track Maintainer / Auto-Merge"]
    Diff -->|"MEDIUM: New App / Scoped Portal"| MaintRev["Delegated Maintainer Review"]
    Diff -->|"HIGH: Broad Host FS / X11 / Ownership Change"| SecMod["Separate Security-Moderator Approval"]
    FastTrack --> Catalog["Per-Release TUF-Signed Catalog Index"]
    MaintRev --> Catalog
    SecMod --> Catalog
```

1. **Upstream-First Incubation:** App authors can host `pkg.toml` + `Containerfile` in their own Git repository, publish signed OCI layers to `ghcr.io/<org>/<app>` referencing Tier-1 `cpm-core-bases` mixins (preserving cross-repo deduplication), and ship to users immediately before submitting to a curated catalog.
2. **User Auditability & Composable SBOM/VEX Attribution (`cpm audit` & `cpm diff`):** Before activating any update or new source, `cpm` displays the exact Git commit SHA, OCI registry digest, Sigstore OIDC identity [@sigstore2024docs], and a highlighted diff of `[sandbox]` permissions and `[host_requirements]`. Furthermore, because each pinned `core_base`, `mixin`, and package digest references a signed CycloneDX/SPDX SBOM (`pURL`), `cpm audit` can compose full-package SBOMs across the layer DAG and query Trustify/RHTPA-compatible advisory & CSAF/VEX feeds [@trustify2024docs] to pinpoint CVE blast radius down to the exact shared mixin.
3. **Lossless Upstream Migration (`cpm migrate <app_id> --to official`):** Because persistent app state is stored strictly under `~/.local/share/cpm/volumes/<app_id>/` (keyed by canonical reverse-DNS `app_id`, never by source repo or maintainer name), graduating an installed app from an incubating upstream repo to `official`—or transferring maintainers between repositories—updates only the package source binding while preserving user data and auditing any permission delta.
4. **Cache-First Channel Promotion (`staging` $\rightarrow$ `unstable` $\rightarrow$ `stable`):** Base and mixin updates on `cpm-core-bases` land on `staging` first; CI builds, conflict-checks, signs, and pushes the OCI layers to the binary cache before fast-forwarding `unstable` (cutting edge) and subsequently `stable`. Because each package runs in its own composed OCI layer DAG, users can stay on `stable` globally while opting individual apps into `unstable` without risking host instability—and without $B \times S$ Git-submodule branch churn.

## 5. Dual-Scope Atomic Generation Switching & Garbage Collection

```mermaid
flowchart TD
    Lock["Resolved cpm.lock (--user or --system)"] --> BuildGen["Materialize generations/42/ (User or /var/lib/cpm)"]
    BuildGen --> Bins["bin/ (cpm-shim Hardlinks + Pre-Materialized Bundle Descriptors)"]
    BuildGen --> Desktop["share/applications/ (.desktop Exports)"]
    BuildGen --> Units["systemd/ (Detached User or System Units)"]

    Bins --> Switch["Atomic Rename Symlink: current -> generations/42"]
    Desktop --> Switch
    Units --> Switch

    PathOrder["PATH Order: ~/.local/share/cpm/current/bin -> /var/lib/cpm/current/bin"] --> Switch
    GC["cpm gc --keep-generations 5"] -->|"Keep Roots"| Gen42["generations/38..42 + Explicit Volumes"]
    GC -->|"Prune Unreferenced"| Unref["Unreferenced Store Layers & CAS Objects"]
```

1. **Zero-Downtime Generation Materialization:** `cpm sync` builds or pulls all missing base, mixin, and package layers into the scoped detached store, pre-materializes each package's read-only bundle descriptor (for instant cold-from-off startup), writes generation `N+1` into a staging directory (`generations/.tmp-<N+1>`), syncs files, and atomically swaps `current` via `renameat2`/symlink replacement.
2. **User-Over-System `$PATH` Precedence:** Putting `~/.local/share/cpm/current/bin` ahead of `/var/lib/cpm/current/bin` lets any user override or test a newer package locally while inheriting shared `--system` packages by default [@flatpak2024installations].
3. **Instant Rollback (`cpm rollback`):** Repoints `current` to generation `N` and reloads scoped systemd units without touching the network or host `/usr`.
4. **Reachability-Based Garbage Collection (`cpm gc`):** Computes GC roots strictly from retained generations (last $K$ generations + active service digests) within the target scope and preserves explicit `cpm`-owned `volumes/` directories completely untouched—while remaining 100% isolated from `podman system prune`.
