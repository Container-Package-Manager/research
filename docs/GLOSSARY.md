---
id: GLOSSARY
title: "Plain-English Glossary of Container and Package Management Terms"
type: glossary
status: active
date: "2026-12-06"
tags:
  - cpm
  - glossary
  - terminology
  - oci
  - podman
aliases:
  - "Glossary"
  - "Terminology Cheat Sheet"
  - "GLOSSARY"
---

# Plain-English Glossary of Container and Package Management Terms

This glossary translates the container, filesystem, functional-packaging, and SELinux terms used across the [[INDEX|cpm Knowledge Base]] into plain English.

---

## 1. Core `cpm` & Functional Packaging Concepts

| Term | Plain-English Meaning |
| :--- | :--- |
| **Container Package Manager (`cpm`)** | A declarative package manager inspired by Nix where every installed CLI tool, GUI app, or background service is packaged as an OCI container image resolved from a Git repository. |
| **Prior Prototype (`ctpm`)** | The earlier local Rust prototype (`/home/lux/Projects/ctpm`) establishing pure-core separation, `pkg.toml` + `Containerfile` recipes, `ctpm-build-v1` canonical hashing, and SELinux rules, limited to a single base tier per package and shared host Podman. |
| **Multi-Base Layer Mixing / Mixin** | Allowing one package image to combine a core OS base (`cli`) with multiple independent capability layers (`python-3.12`, `cuda-12.6`, `qt6-wayland`) as a DAG so shared runtimes are stored and downloaded once rather than duplicated per package. |
| **Atomic Generation Switching** | Preparing a complete new set of installed shims, `.desktop` launchers, and systemd units in `~/.local/share/cpm/generations/<N>` and swapping `~/.local/share/cpm/current` in a single atomic symlink rename—making upgrades and `cpm rollback` instantaneous. |
| **Canonical Build Hash (`cpm-build-v2`)** | A deterministic SHA-256 hash computed over length-prefixed records of target platform, composition mode, ordered base/mixin digests, `Containerfile` bytes, sorted build context, and build arguments. Acts as the binary-cache key. |
| **Storage Deduplication Ratio ($\text{DR}_{\text{multi}}$)** | Unshared naive size of $N$ packages divided by the actual physical bytes consumed in `cpm`'s store after layer/file deduplication. |

---

## 2. OCI Images, Filesystems & Deduplication

| Term | Plain-English Meaning |
| :--- | :--- |
| **OCI Image / Manifest (`layers[]`, `diff_ids[]`)** | The open standard format (`[@oci2023imagespec]`) for container images. A manifest lists compressed layer tarballs (`layers[]`), while the config lists the uncompressed tar SHA-256 digests (`diff_ids[]`). |
| **`OverlayFS` (`lowerdir`)** | The Linux kernel union filesystem (`[@overlayfs2024kernel]`) that stacks multiple read-only `lowerdir` directories (`lower1:lower2:base`, left-most wins) beneath an optional writable `upperdir` into one unified view. |
| **Whiteout File (`.wh.<name>`)** | A special marker file inside an OCI tar layer that tells `OverlayFS` to hide/delete a file from lower layers. In multi-base mixing, unintended whiteouts in one mixin can accidentally delete files from a sibling mixin. |
| **`composefs` (`EROFS` + `CAS`)** | A Linux container storage architecture (`[@larsson2023composefs]`) that stores directory metadata in a compact read-only EROFS image while storing every unique file payload once by SHA-256 in a flat Content-Addressed Store (`objects/`), allowing containers to share both disk blocks and kernel RAM page cache. |
| **Hardlink CAS Tree (`HardlinkCasTree`)** | An OSTree/Flatpak-style (`[@walters2023ostree]`) install-time flattening backend that compiles a package's resolved multi-base DAG once at `cpm sync` into a single flat read-only directory of hardlinks/reflinks pointing to `objects/<sha256>`—needing zero runtime `OverlayFS` stacking and launching via one unprivileged `bwrap --ro-bind`. |
| **Transient Group Mixin** | A zero-payload virtual mixin manifest declaring only `mixins = [...]` (e.g., `meta/qt6-wayland-desktop`) for ergonomic authoring; flattened and deduplicated by `cpm-core` so minimal or security-sensitive apps can select only the exact capability mixins they need without extra attack surface. |
| **`zstd:chunked` (`enable_partial_images`)** | A `containers/storage` pull option (`[@podman2024storage]`) enabling partial image pulls that reuse content already present on the system via hard links (`use_hard_links = "true"`). |
| **Trigger Layer (`ldconfig`, `fc-cache`)** | A small synthesized top layer generated after mixing independent base/mixin trees so shared dynamic linker caches (`/etc/ld.so.cache`), font caches, and GTK schemas know about libraries from all mixins. |

---

## 3. Runtime Detachment, Podman & Linux Security

| Term | Plain-English Meaning |
| :--- | :--- |
| **Detached Podman (`DetachedPathPodman`)** | Running Podman with private `CONTAINERS_CONF` (`static_dir`, `volume_path` `[@podman2024containersconf]`) and `CONTAINERS_STORAGE_CONF` (`graphroot`, `runroot` `[@podman2024storage]`) directories under `~/.local/share/cpm/` so host `podman ps`/`images`/`volume ls` stay completely clean and `podman system prune -a --volumes` cannot break `cpm`. |
| **Vendored Podman (`VendoredDetachedPodman`)** | Shipping pinned `podman`, `crun`, `conmon`, and `pasta` binaries inside `~/.local/share/cpm/libexec/` alongside private storage paths so even host OS Podman upgrades cannot alter `cpm` behavior. |
| **Podman-in-Podman (`PiNP`)** | Running a nested `podman` engine inside an outer Podman container (`[@walsh2021podmaninpodman]`). Hides inner containers from host `podman ps`, but the outer container/volume still spams host Podman and remains vulnerable to `prune`, while adding double-namespace latency. |
| **System vs. User Scope (`--system` / `--user`)** | Flatpak-inspired installation split (`[@flatpak2024installations]`): `--system` (`/var/lib/cpm/`) installs once for all users on disk, while `--user` (`~/.local/share/cpm/`) installs without privileges and overrides system packages in `$PATH`. Both execute unprivileged. |
| **`bubblewrap` (`bwrap`)** | Lightweight C unprivileged sandboxing tool (`[@bubblewrap2024docs]`) using Linux user namespaces and `PR_SET_NO_NEW_PRIVS` (used by Flatpak) to construct app containers without a root daemon or Podman CLI overhead. |
| **`crun` / `libcrun`** | Fast, low-memory C OCI Container Runtime (`[@crun2024docs]`) conforming to the OCI Runtime Spec (`[@oci2023runtimespec]`) and usable directly or as an embeddable C library (`libcrun`) without Go re-exec or `conmon` overhead. |
| **App-Bound Instant Cold Spin-Up** | Launching a pre-materialized `composefs`/OCI bundle directly via `bubblewrap` or `crun` so the container starts in milliseconds from completely off (leveraging `composefs` shared kernel page cache `[@larsson2023composefs]`) and shuts down immediately when the app exits (0 idle containers). |
| **Compiled Shim (`cpm-shim`)** | A tiny compiled Rust binary invoked when the user runs an installed CLI command. It `execvp`s into the container runtime without shell startup overhead and passes `-t` only when both `stdin` and `stdout` are TTYs so Unix pipes never break. |
| **Quadlet (`podman-systemd.unit(5)`)** | Podman's systemd generator (`[@podman2024quadlet]`) that turns declarative `.container` INI files into `systemd --user` services. Must be given `cpm`'s detached storage environment explicitly so it doesn't fall back to host Podman storage. |
| **SELinux `:Z` Hazard** | On SELinux-enforcing OSes (Fedora Atomic / Bazzite), adding `:Z` to a bind mount rewrites host file security labels. Applying `:Z` to `$HOME` or `$PWD` can break the host desktop; `cpm` allows `:Z` only on `cpm`-owned private volumes. |
| **Declarative Host Requirements (`[host_requirements]`)** | Package/mixin manifest constraints (`min_kernel`, `arch`, `cpu_features`, `devices`, `display`, `portals`) validated inside pure `cpm-core` against a `HostCapabilities` snapshot before pulling OCI layers. |
| **XDG Desktop Portal (`xdg-desktop-portal`)** | Host desktop session service (`[@xdgportal2024docs]`) acting as a trust boundary that grants sandboxed apps user-consented access to native file choosers, Wayland screencasts, printing, and notifications, backed by `xdg-document-portal` FUSE per-app domains (`/run/user/$UID/doc/by-app/`) and versioned `[Policy entitlement]` checks. |
| **`xdg-dbus-proxy`** | Standalone filtering proxy for D-Bus connections (`[@xdgdbusproxy2024docs]`) that restricts a sandboxed container to allowed interfaces (e.g., `org.freedesktop.portal.*`) and terminates automatically on app exit when bound via `--fd=FD`. |
| **`/.flatpak-info`** | Read-only INI metadata file inside a running sandbox (`[@flatpak2024sandbox]`) describing app ID, effective permissions, instance state, and portal `[Policy entitlement]` grants (`[@xdgportal2024docs]`). |
| **TUF Partial-Trust Delegation** | Mechanism in The Update Framework (`[@tuf2024spec]`) allowing a repository's `Targets` role to delegate signing authority for specific package paths to independent maintainers with instant revocation and compromise containment. |
| **PR Permission-Diff Gate (`cpm-diff-bot`)** | Automated CI analyzer inspired by Flathub's `flathub/permissions` (`[@flathub2024governance]`) that diffs `[sandbox]` and `[host_requirements]` on every PR into `LOW`/`MEDIUM`/`HIGH` security-impact tiers so zero-diff app updates land fast while sandbox weakenings require separate security-moderator approval. |
| **Tiered Federated Catalog (`RepoGov::TieredFederatedIndex`)** | Multi-repo topology separating a quiet Tier-1 `cpm-core-bases` repo (shared `releases/` + `mixins/` per release branch) from Tier-2 curated per-app repos indexed by a TUF-signed per-release catalog and Tier-3 upstream self-hosted `ghcr.io` repos—avoiding Git-submodule noise while preserving cross-repo deduplication. |
| **Cache-First Channel Promotion (`staging` $\rightarrow$ `unstable` $\rightarrow$ `stable`)** | Layer-aware release pipeline where core base/mixin updates build, verify, and publish signed OCI layers on `staging` before fast-forwarding `unstable` (cutting edge) and `stable` channels—guaranteeing binary-cache hits and allowing per-package channel mixing on a stable host. |
| **Composable Per-Mixin SBOM & VEX (`Trustify` / `RHTPA`)** | Attaching signed CycloneDX/SPDX SBOMs (`pURL`s) to each base and mixin layer so tools like Trustify / Red Hat Trusted Profile Analyzer (`[@trustify2024docs]`) can compose package SBOMs across the layer DAG, cross-reference Red Hat/GHSA/NVD/OSV advisories and CSAF/VEX statements, and remediate shared CVEs via one patched mixin layer. |
