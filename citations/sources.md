---
id: CITATIONS-SOURCES
title: "Master Citation Sources, Local PDFs, and Reference HTML Index"
type: citation-index
status: active
date: "2026-12-06"
tags:
  - cpm
  - citations
  - literature
  - bibtex
aliases:
  - "Citation Sources"
  - "sources"
  - "CITATIONS-SOURCES"
---

# Master Citation Sources, Local PDFs, and Reference HTML Index

> [!IMPORTANT]
> Every `[@citekey]` used across `docs/research/`, `docs/architecture/`, `docs/adr/`, and `docs/experiments/` MUST have a corresponding entry in both `citations/references.bib` and the table below, backed by downloaded local reference HTML snapshots in `citations/html/<citekey>.html` and reference PDFs in `citations/pdfs/<citekey>.pdf`. **Epistemic Source Rule:** Only cite claims verified directly from downloaded local files in `citations/pdfs/` and `citations/html/`. Run `make check` (`npx tsx scripts/check_consistency.ts`) to validate citation and file integrity.

## Citation Registry Table

| Citation Key | Title | Venue / Year | DOI / URL | Local PDF (`citations/pdfs/`) | Local HTML (`citations/html/`) | License / Access Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `[@dolstra2004nix]` | Nix: A Safe and Policy-Free System for Software Deployment | USENIX LISA '04 (2004) | https://www.usenix.org/conference/lisa-04/nix-safe-and-policy-free-system-software-deployment | `dolstra2004nix.pdf` | `dolstra2004nix.html` | USENIX Open Access |
| `[@courtes2013guix]` | Functional Package Management with Guix | ELS '13 / arXiv:1305.4584 (2013) | https://arxiv.org/abs/1305.4584 | `courtes2013guix.pdf` | `courtes2013guix.html` | arXiv Open Access |
| `[@oci2023imagespec]` | OCI Image Format Specification v1.1 | Open Container Initiative (2024) | https://github.com/opencontainers/image-spec/blob/main/spec.md | `oci2023imagespec.pdf` | `oci2023imagespec.html` | Apache-2.0 / Public Spec |
| `[@oci2023runtimespec]` | OCI Runtime Specification v1.2 | Open Container Initiative (2024) | https://github.com/opencontainers/runtime-spec/blob/main/spec.md | `oci2023runtimespec.pdf` | `oci2023runtimespec.html` | Apache-2.0 / Public Spec |
| `[@larsson2023composefs]` | composefs: An Opportunistic Sharing Verified Image Filesystem | Red Hat / `containers/composefs` (2023) | https://github.com/containers/composefs | `larsson2023composefs.pdf` | `larsson2023composefs.html` | GPL-2.0+ / LGPL-2.1+ / Public Repo |
| `[@overlayfs2024kernel]` | Overlay Filesystem (`Documentation/filesystems/overlayfs.rst`) | Linux Kernel Docs (2024) | https://docs.kernel.org/filesystems/overlayfs.html | `overlayfs2024kernel.pdf` | `overlayfs2024kernel.html` | GPL-2.0 / Public Docs |
| `[@harter2016slacker]` | Slacker: Fast Distribution with Lazy Docker Containers | USENIX FAST '16 (2016) | https://www.usenix.org/conference/fast16/technical-sessions/presentation/harter | `harter2016slacker.pdf` | `harter2016slacker.html` | USENIX Open Access |
| `[@chen2022starlight]` | Starlight: Fast Container Provisioning on the Edge and over the WAN | USENIX NSDI '22 (2022) | https://www.usenix.org/conference/nsdi22/presentation/chen-jun-lin | `chen2022starlight.pdf` | `chen2022starlight.html` | USENIX Open Access |
| `[@walsh2021podmaninpodman]` | How to Use Podman Inside of a Container | Red Hat Enable Sysadmin (2021) | https://www.redhat.com/en/blog/podman-inside-container | `walsh2021podmaninpodman.pdf` | `walsh2021podmaninpodman.html` | Public Technical Article |
| `[@podman2024storage]` | `containers-storage.conf(5)`: `additionalimagestores` and `zstd:chunked` | `containers/storage` Docs (2024) | https://github.com/containers/storage/blob/main/docs/containers-storage.conf.5.md | `podman2024storage.pdf` | `podman2024storage.html` | Apache-2.0 / Public Docs |
| `[@podman2024quadlet]` | `podman-systemd.unit(5)` / Quadlet Systemd Integration | Podman Docs (2024) | https://docs.podman.io/en/latest/markdown/podman-systemd.unit.5.html | `podman2024quadlet.pdf` | `podman2024quadlet.html` | Apache-2.0 / Public Docs |
| `[@walters2023ostree]` | OSTree: Operating System and Container Binary Deployment | OSTree Docs (2023) | https://ostreedev.github.io/ostree/introduction/ | `walters2023ostree.pdf` | `walters2023ostree.html` | LGPL-2.0+ / Public Docs |
| `[@larsson2018flatpak]` | Flatpak Architecture, Sandboxing, and XDG Desktop Portals | Flatpak Docs (2024) | https://docs.flatpak.org/en/latest/under-the-hood.html | `larsson2018flatpak.pdf` | `larsson2018flatpak.html` | LGPL-2.1+ / Public Docs |
| `[@lamb2022reproducible]` | Reproducible Builds: Increasing the Integrity of Software Supply Chains | IEEE Software 39(2) (2022) | `10.1109/MS.2021.3073045` (arXiv:2104.06020) | `lamb2022reproducible.pdf` | `lamb2022reproducible.html` | arXiv Open Copy |
| `[@sigstore2024docs]` | Sigstore Overview: Keyless Signing with Cosign, Fulcio, and Rekor | OpenSSF / Sigstore Docs (2024) | https://docs.sigstore.dev/ | `sigstore2024docs.pdf` | `sigstore2024docs.html` | Apache-2.0 / Public Docs |
| `[@distrobox2024docs]` | Distrobox: Host-Integrated Linux Containers on Immutable Systems | GitHub Docs (2024) | https://github.com/89luca89/distrobox | `distrobox2024docs.pdf` | `distrobox2024docs.html` | GPL-3.0 / Public Docs |
| `[@flatpak2024installations]` | Using Flatpak & `flatpak-installation(5)`: System-Wide vs. Per-User Installations | Flatpak Docs (2024) | https://docs.flatpak.org/en/latest/using-flatpak.html | `flatpak2024installations.pdf` | `flatpak2024installations.html` | LGPL-2.1+ / Public Docs |
| `[@bubblewrap2024docs]` | Bubblewrap: Unprivileged Sandboxing via Linux User Namespaces | GitHub Docs (`containers/bubblewrap`) (2024) | https://github.com/containers/bubblewrap | `bubblewrap2024docs.pdf` | `bubblewrap2024docs.html` | LGPL-2.0+ / Public Docs |
| `[@crun2024docs]` | `crun`: Fast, Low-Memory C OCI Container Runtime and Embeddable Library | GitHub Docs (`containers/crun`) (2024) | https://github.com/containers/crun | `crun2024docs.pdf` | `crun2024docs.html` | GPL-2.0+ / LGPL-2.1+ / Public Docs |
| `[@podman2024containersconf]` | `containers.conf(5)`: `CONTAINERS_CONF`, `static_dir`, `volume_path`, and Engine Overrides | `containers/common` Docs (2024) | https://github.com/containers/common/blob/main/docs/containers.conf.5.md | `podman2024containersconf.pdf` | `podman2024containersconf.html` | Apache-2.0 / Public Docs |
| `[@flatpak2024sandbox]` | Flatpak Sandbox Permissions and `flatpak-metadata(5)` (`/.flatpak-info`) | Flatpak Docs (2024) | https://docs.flatpak.org/en/latest/sandbox-permissions.html | `flatpak2024sandbox.pdf` | `flatpak2024sandbox.html` | LGPL-2.1+ / Public Docs |
| `[@xdgportal2024docs]` | XDG Desktop Portal: Security Model, Document Portal FUSE, and Entitlements | XDG Desktop Portal Docs (2024) | https://flatpak.github.io/xdg-desktop-portal/docs/ | `xdgportal2024docs.pdf` | `xdgportal2024docs.html` | LGPL-2.1+ / Public Docs |
| `[@xdgdbusproxy2024docs]` | `xdg-dbus-proxy(1)`: Filtering Proxy for D-Bus Connections | GitHub Docs (`flatpak/xdg-dbus-proxy`) (2024) | https://github.com/flatpak/xdg-dbus-proxy | `xdgdbusproxy2024docs.pdf` | `xdgdbusproxy2024docs.html` | LGPL-2.1+ / Public Docs |
| `[@tuf2024spec]` | The Update Framework (TUF) Specification | CNCF / Linux Foundation (2024) | https://theupdateframework.github.io/specification/latest/ | `tuf2024spec.pdf` | `tuf2024spec.html` | CC-BY-4.0 / Public Spec |
| `[@flathub2024governance]` | Flathub Documentation: Submission, Maintenance, Permission Moderation, Verification & Linter | Flathub Docs (2024) | https://docs.flathub.org/docs/for-app-authors/submission | `flathub2024governance.pdf` | `flathub2024governance.html` | CC-BY-SA-4.0 / Public Docs |
| `[@trustify2024docs]` | Trustify (RHTPA Upstream): SBOM (CycloneDX/SPDX), Advisory & VEX Supply-Chain Platform | GitHub Docs (`guacsec/trustify`) (2024) | https://github.com/guacsec/trustify | `trustify2024docs.pdf` | `trustify2024docs.html` | Apache-2.0 / Public Docs |

## Chapter-to-Citation Cross-Reference

* [[research/01-declarative-git-package-management]]: `[@dolstra2004nix]`, `[@courtes2013guix]`, `[@walters2023ostree]`, `[@larsson2018flatpak]`, `[@flatpak2024installations]`, `[@flatpak2024sandbox]`, `[@xdgportal2024docs]`, `[@flathub2024governance]`, `[@tuf2024spec]`, `[@distrobox2024docs]`, `[@oci2023imagespec]`
* [[research/02-multi-base-layer-composition-and-dedup]]: `[@oci2023imagespec]`, `[@overlayfs2024kernel]`, `[@larsson2023composefs]`, `[@podman2024storage]`, `[@harter2016slacker]`, `[@chen2022starlight]`, `[@walters2023ostree]`
* [[research/03-runtime-detachment-and-podman-isolation]]: `[@walsh2021podmaninpodman]`, `[@podman2024storage]`, `[@podman2024containersconf]`, `[@oci2023runtimespec]`, `[@podman2024quadlet]`, `[@flatpak2024installations]`, `[@larsson2018flatpak]`, `[@bubblewrap2024docs]`, `[@crun2024docs]`
* [[research/04-host-integration-desktop-and-security]]: `[@larsson2018flatpak]`, `[@flatpak2024installations]`, `[@flatpak2024sandbox]`, `[@xdgportal2024docs]`, `[@xdgdbusproxy2024docs]`, `[@flathub2024governance]`, `[@bubblewrap2024docs]`, `[@crun2024docs]`, `[@larsson2023composefs]`, `[@distrobox2024docs]`, `[@podman2024quadlet]`, `[@podman2024containersconf]`, `[@oci2023runtimespec]`
* [[research/05-reproducibility-caching-and-supply-chain]]: `[@dolstra2004nix]`, `[@lamb2022reproducible]`, `[@sigstore2024docs]`, `[@tuf2024spec]`, `[@flathub2024governance]`, `[@trustify2024docs]`, `[@larsson2023composefs]`, `[@oci2023imagespec]`
* [[research/06-benchmarking-and-evaluation-methodology]]: `[@harter2016slacker]`, `[@chen2022starlight]`, `[@podman2024storage]`, `[@podman2024containersconf]`, `[@larsson2023composefs]`, `[@walsh2021podmaninpodman]`, `[@flatpak2024installations]`, `[@flatpak2024sandbox]`, `[@xdgportal2024docs]`, `[@xdgdbusproxy2024docs]`, `[@flathub2024governance]`, `[@tuf2024spec]`, `[@trustify2024docs]`, `[@bubblewrap2024docs]`, `[@crun2024docs]`

## Optional Private PDF Submodule (`citations/pdfs/`)

Full-text academic and archival reference PDFs in `citations/pdfs/` are tracked in the private Git submodule `git@github.com:Container-Package-Manager/research-pdfs.git` configured with `update = none` in `.gitmodules` so public clones and CI checks succeed without private credentials:

```bash
# Public / anonymous clone (submodule skipped automatically via update = none):
git clone https://github.com/Container-Package-Manager/research.git

# Authorized researcher opt-in PDF checkout:
git submodule update --init --checkout citations/pdfs
```
