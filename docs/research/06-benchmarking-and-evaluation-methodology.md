---
id: RES-06
title: "Benchmarking Methodology: Deduplication Matrices, Latency Harness, and Chaos Isolation Tests"
type: research-chapter
status: active
date: "2026-12-06"
tags:
  - cpm
  - research
  - benchmarking
  - evaluation
  - thesis-methodology
aliases:
  - "06-benchmarking-and-evaluation-methodology"
  - "RES-06"
---

# Benchmarking Methodology: Deduplication Matrices, Latency Harness, and Chaos Isolation Tests

## Overview

To substantiate `cpm` as a rigorous Master's thesis contribution, every architectural claim regarding multi-base space savings, network transfer reduction, CLI latency, runtime detachment, and SELinux safety must be evaluated empirically against same-level peer baselines rather than synthetic anecdotes.

This chapter defines the experimental methodology, quantitative metrics, reference package matrix, and adversarial "break-point / chaos" regimes that every future dated experiment log in [[experiments/README|docs/experiments/]] will execute and report.

## Literature Survey & Paper Notes

### Container Startup, I/O, and Storage Evaluation Practices (`[@harter2016slacker; @chen2022starlight; @podman2024storage; @podman2024containersconf; @larsson2023composefs; @walsh2021podmaninpodman; @flatpak2024installations; @bubblewrap2024docs; @crun2024docs]`)

* **Pull vs. Runtime Latency Decomposition (`[@harter2016slacker; @chen2022starlight]`):** Both Slacker (FAST '16) and Starlight (NSDI '22) isolate **registry pull/unpack time** from **container execution startup time**, demonstrating that measuring only cold `run` conflates network/decompression I/O with runtime namespace setup.
* **Storage Amplification & Page-Cache Accounting (`[@larsson2023composefs; @podman2024storage]`):** Evaluating deduplication requires measuring *actual allocated physical blocks* (`du -s --apparent-size` vs. physical filesystem blocks / `btrfs fi du` / `overlay` lowerdir totals) alongside aggregate RSS / page-cache resident pages across concurrently running containers.
* **Nesting Overhead Quantification (`[@walsh2021podmaninpodman]`):** Assessing Podman-in-Podman vs. detached host Podman vs. direct `crun` requires testing under realistic rootless `subuid`/`subgid` and SELinux-enforcing Fedora/Bazzite environments rather than permissive root containers.

## Core Evaluation Metrics

Every experiment in `docs/experiments/` reports across five standardized axes:

1. **Multi-Base Storage Deduplication Ratio ($\text{DR}_{\text{multi}}$):**
   $$\text{DR}_{\text{multi}} = \frac{\sum_{i=1}^{N} \text{Size}_{\text{unshared}}(P_i)}{\text{Bytes}_{\text{physical\_store}}(\{P_1, \dots, P_N\})}$$
   Measured across an $N$-package combinatorial matrix sharing orthogonal runtimes (e.g., `{cli, gui}` $\times$ `{python3.12, nodejs22, rust}` $\times$ `{cuda, vulkan}`).
2. **Incremental Network Transfer ($B_{\text{pull}}$):**
   Total compressed HTTP bytes downloaded when installing package $P_{k+1}$ after $\{P_1, \dots, P_k\}$ are already present in the store, comparing full linear pull vs. shared multi-base DAG layers vs. `zstd:chunked` partial pulls.
3. **Cold-from-Off Spin-Up Latency & Post-Exit Cleanliness ($T_{\text{off}\rightarrow\text{exec}}$):**
   P50, P95, and P99 wall-clock latency (via `hyperfine`, minimum 50 runs after warmup) launching from **0 running containers** (`/usr/bin/true` and `/usr/bin/rg --version` over a piped stream), comparing native host binary, `DirectStatelessBwrapCrun` (`bubblewrap` / `crun` / `libcrun`), `DetachedPathPodman` (`podman run --rm`), `VendoredDetachedPodman`, `PodmanInPodman`, and `WarmSidecarExec` (noting warm-sidecar's non-zero idle process count). Post-exit verification asserts **0 lingering container, `conmon`, or sidecar processes** and **0 leftover stopped container entries** immediately upon app exit.
4. **Detachment, Zero-Spam, & Prune-Chaos Survival Rate:**
   Measured before/after installing and running 12 `cpm` packages and executing adversarial host cleanup:
   * **Host Podman Spam Audit:** Diff of `podman ps -a`, `podman images`, and `podman volume ls` on the developer's default Podman environment (target: **0 added entries**).
   * **Prune Survival:** Executing `podman system prune -a --volumes`, `podman image prune -a -f`, and `podman volume prune -f` on the ambient host Podman (target: **100% survival** of `cpm` packages and persistent volumes [@podman2024containersconf]).
   * **Broken Host Config Survival:** Injecting invalid syntax into `~/.config/containers/storage.conf` and `~/.config/containers/containers.conf`.
   * **SELinux Audit:** Inspecting `ausearch -m AVC` / `journalctl` under `SELinux=enforcing` across CLI, GUI (Wayland), GPU (`/dev/dri`), and Quadlet service invocations (target: **0 unintended AVC denials**).
5. **Layer-Mixing Conflict Torture Suite:**
   Synthetic and real-world mixin pairs testing:
   * Overlapping regular files (expected: deterministic resolve-time conflict rejection unless explicitly resolved).
   * Cross-mixin `.wh.<file>` whiteout edge cases.
   * Shared-library resolution across independent mixins (`ldconfig` trigger synthesis verification).

## Reference Workload & Baseline Matrix

| Benchmark Suite | Baselines Evaluated | Controlled Variables | Primary Metrics Collected |
| :--- | :--- | :--- | :--- |
| **Suite A: Storage, Granularity & Network Matrix (12-Package Matrix)** | Unshared linear OCI, `ctpm` tier-based (`cli`/`gui`/`compute`), `cpm` `OciLayerListDag`, `HardlinkCasTree`, `ComposefsCas`, `zstd:chunked`, plus granularity sweep (monolithic vs. capability mixins + transient groups vs. micro-mixins) | Identical payload binaries, fixed compression level (`zstd` lvl 3), clean store before run | $\text{DR}_{\text{multi}}$, physical bytes on disk, $B_{\text{pull}}$, shared page-cache RSS, **exposed sandbox file count** |
| **Suite B: App-Bound Cold Spin-Up & Native-Feel GUI/CLI** | Native binary, `HardlinkCasTree` (`bwrap --ro-bind`), `ComposefsCas` (`crun`/EROFS), `OverlayFS` (`OciLayerListDag`), `WarmSidecarExec` (control), `DetachedPathPodman`, `VendoredDetachedPodman`, `PodmanInPodman` | 0 pre-running containers before launch; warm vs. dropped kernel page cache; CLI (`/usr/bin/true`, `rg`) + GUI (time-to-first-Wayland-frame with pre-baked `fc-cache` & persistent GPU shader cache vs. cold cache) | $T_{\text{off}\rightarrow\text{exec}}$ & GUI time-to-first-frame P50/P95/P99 (ms), lingering process count post-exit (=0), `xdg-dbus-proxy` teardown (=0) |
| **Suite C: Detachment, Spam, & Prune Chaos** | `HostSharedPodman`, `DetachedPathPodman`, `VendoredDetachedPodman`, `PodmanInPodman`, `DirectOciEngine`, `FlatpakStyleBwrapCrun` | Fedora / Bazzite with `SELinux=enforcing`, `podman system prune -a --volumes`, `podman volume prune -f`, broken host config | Host `podman ps/images/volume ls` spam count (=0), package & volume survival %, AVC denial count |
| **Suite D: Conflict & Trigger Torture** | Naive OCI stack vs. `cpm-core` static checker + trigger synthesizer | Overlapping FHS paths, `.wh.*` whiteouts, cross-mixin `.so` dependencies | Detection precision/recall, runtime `ldd` resolution success |
| **Suite E: Multi-User System-vs-User Sharing** | Per-user rootless Podman ($U=3$ users) vs. `FlatpakStyleBwrapCrun` (`--system` `/var/lib/cpm` + `--user` override) (`[@flatpak2024installations; @bubblewrap2024docs; @crun2024docs]`) | $U=3$ local user accounts sharing 10 common packages + 2 per-user overrides | Total multi-user disk bytes, cross-user deduplication factor, unprivileged exec isolation |
| **Suite F: Portal Sandbox & Host-Requirement Enforcement** | `Sandbox::HostDirectMount`, `Sandbox::ScopedCliBwrap`, `Sandbox::FlatpakPortalSandbox` (`[@flatpak2024sandbox; @xdgportal2024docs; @xdgdbusproxy2024docs]`) | Sandboxed GUI probe calling `org.freedesktop.portal.*` vs. arbitrary host D-Bus names; synthetic `HostCapabilities` missing `/dev/dri`, Wayland, or kernel floor | Unauthorized D-Bus call block rate (100%), portal `NotAllowed` entitlement check, post-exit `xdg-dbus-proxy` count (=0), pre-pull host-req rejection accuracy |
| **Suite G: PR Permission-Diff, SBOM Blast-Radius & Cross-Source Migration** | `RepoGov::SingleMonorepo`, `RepoGov::CoreWithGitSubmodules`, `RepoGov::TieredFederatedIndex` + Trustify-style CycloneDX/SPDX (`pURL`) & VEX model (`[@tuf2024spec; @flathub2024governance; @trustify2024docs]`) | Synthetic PR corpus (version-only bumps vs. hidden `$HOME`/D-Bus escalations); app incubated in upstream `ghcr.io` repo then migrated to curated catalog; injected CVE on shared mixin layer | Security-tier classification precision/recall (100% catch on `HIGH`), cross-repo mixin dedup retention, post-migration `volumes/<app_id>/` intactness (=100%), single-mixin CVE blast-radius query accuracy & patch-promotion count |

## Architectural Implications for `cpm` (Hypotheses Under Design)

1. **Controlled Single-Variable Ablation (`[A-RES-06-1]`):** Keeping the declarative package corpus (`packages/`, `mixins/`, `releases/`) constant while swapping only `LayerComposer` and `ContainerRuntime` traits ensures observed differences in $\text{DR}_{\text{multi}}$, $B_{\text{pull}}$, and $T_{\text{cold}}$ reflect true architectural costs rather than packaging differences.
2. **Explicit Break-Point & Failure Reporting (`[A-RES-06-2]`):** Following the epistemic discipline in [[experiments/README]], negative results (such as `PodmanInPodman` latency cliffs or `OciLayerListDag` collision failures without trigger synthesis) are logged permanently in `docs/experiments/` and promoted to `Refuted` or `Verified` assumptions.
3. **Immutable Host-OS Verification (`[A-RES-06-3]`):** Requiring zero host `/etc` mutations and zero SELinux AVC denials ensures all thesis experiments run reproducibly on unmodified rootless Fedora Atomic / Bazzite systems.

## Assumptions

- [ ] **Active:** `[A-RES-06-1]` Measuring a 12-package combinatorial matrix (`{cli, gui}` $\times$ `{python, nodejs, rust}` $\times$ `{cuda, vulkan}`) with controlled layer payloads cleanly isolates the storage and network deduplication delta between linear single-base OCI, OCI Layer-List DAG, and `composefs` CAS. #assumption
- [ ] **Active:** `[A-RES-06-2]` Automated `hyperfine` + `ausearch -m AVC` + `podman system prune -a` chaos scripts can deterministically verify both latency distributions (<5% run-to-run variance) and runtime detachment guarantees on Fedora/Bazzite. #assumption
- [ ] **Active:** `[A-RES-06-3]` The Layer-Mixing Conflict Torture Suite catches 100% of injected file-collision, whiteout-shadowing, and missing-`ldconfig`-trigger failure modes before container execution. #assumption

## What Was Tried

* **Benchmarking Methodology Definition:** Synthesized workload axes from Slacker [@harter2016slacker], Starlight [@chen2022starlight], `composefs` [@larsson2023composefs], and Podman storage/nesting documentation [@podman2024storage; @walsh2021podmaninpodman] into Suites A–D. No empirical benchmark runs have been executed yet (pending prototype implementation in `cpm`).

## Conclusions

* **From Literature (`[@harter2016slacker; @chen2022starlight; @larsson2023composefs; @podman2024storage; @podman2024containersconf; @walsh2021podmaninpodman; @flatpak2024installations; @flatpak2024sandbox; @xdgportal2024docs; @xdgdbusproxy2024docs; @flathub2024governance; @tuf2024spec; @trustify2024docs; @bubblewrap2024docs; @crun2024docs]`):** Sound evaluation of container-based package managers must decouple registry transfer, single- and multi-user disk deduplication, runtime startup latency (`bubblewrap`/`crun` vs. Podman), host Podman namespace spam/prune immunity, portal sandbox mediation, host-requirement gating, PR permission-diff governance, per-mixin SBOM/VEX CVE blast-radius attribution, and security invariants.
* **For `cpm`:** Suites A–G establish the quantitative acceptance criteria for `cpm`'s thesis evaluation (`[A-RES-06-1]`–`[A-RES-06-3]`), recorded via `make new-exp SLUG=...` as experiments are executed.

## Revision Log

| Date | Change | Trigger |
| :--- | :--- | :--- |
| 2026-12-06 | Defined thesis evaluation metrics, baseline suites A–D, and chaos/conflict torture methodology | Repo initialization |
| 2026-12-06 | Added host Podman spam/prune assertions to Suite C and added Multi-User System-vs-User Sharing Suite E | [[adr/004-flatpak-inspired-user-and-system-scopes\|ADR-004]] |
| 2026-12-06 | Added Portal Sandbox & Host-Requirement Enforcement Suite F | [[adr/005-host-requirements-and-portal-sandboxing\|ADR-005]] |
| 2026-12-06 | Added PR Permission-Diff & Cross-Source Migration Suite G | [[adr/006-federated-multi-repo-governance-and-permission-diff-ci\|ADR-006]] |
| 2026-12-06 | Extended Suite G with per-mixin CycloneDX/SPDX SBOM (`pURL`) & VEX CVE blast-radius evaluation (`trustify2024docs`) | [[adr/006-federated-multi-repo-governance-and-permission-diff-ci\|ADR-006]] |
