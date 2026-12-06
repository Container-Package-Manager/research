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

### Container Startup, I/O, and Storage Evaluation Practices (`[@harter2016slacker; @chen2022starlight; @podman2024storage; @larsson2023composefs; @walsh2021podmaninpodman]`)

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
3. **Cold & Warm CLI Invocation Latency ($T_{\text{cold}}, T_{\text{warm}}$):**
   P50, P95, and P99 wall-clock latency (via `hyperfine`, minimum 50 runs after warmup) for a minimal workload (`/usr/bin/true` and `/usr/bin/rg --version` over a piped stream), comparing native host binary, `DirectOciEngine` (`crun`), `WarmSidecarExec`, `DetachedPathPodman`, `VendoredDetachedPodman`, and `PodmanInPodman`.
4. **Detachment & Chaos Survival Rate:**
   Binary pass/fail across adversarial host-interference tests:
   * Executing `podman system prune -a --volumes` on the ambient host Podman.
   * Injecting an invalid syntax error into `~/.config/containers/storage.conf` and `~/.config/containers/containers.conf`.
   * Inspecting `ausearch -m AVC` / `journalctl` under `SELinux=enforcing` across all CLI, GUI (Wayland), GPU (`/dev/dri`), and Quadlet service invocations (target: **0 unintended AVC denials**).
5. **Layer-Mixing Conflict Torture Suite:**
   Synthetic and real-world mixin pairs testing:
   * Overlapping regular files (expected: deterministic resolve-time conflict rejection unless explicitly resolved).
   * Cross-mixin `.wh.<file>` whiteout edge cases.
   * Shared-library resolution across independent mixins (`ldconfig` trigger synthesis verification).

## Reference Workload & Baseline Matrix

| Benchmark Suite | Baselines Evaluated | Controlled Variables | Primary Metrics Collected |
| :--- | :--- | :--- | :--- |
| **Suite A: Storage & Network Matrix (12-Package Matrix)** | Unshared linear OCI, `ctpm` tier-based (`cli`/`gui`/`compute`), `cpm` `OciLayerListDag`, `cpm` `ComposefsCas`, `zstd:chunked`, Nix/Flatpak reference | Identical payload binaries, fixed compression level (`zstd` lvl 3), clean store before run | $\text{DR}_{\text{multi}}$, physical bytes on disk, $B_{\text{pull}}$, shared page-cache RSS |
| **Suite B: Shim & Runtime Latency** | Native binary, `DirectOciEngine` (`crun`), `WarmSidecarExec`, `DetachedPathPodman`, `VendoredDetachedPodman`, `PodmanInPodman` | Fixed CPU governor, warm vs. dropped kernel page cache (`echo 3 > drop_caches`), identical bind mounts | P50/P95/P99 latency (ms), fork/exec count, memory per shim |
| **Suite C: Detachment & SELinux Chaos** | `HostSharedPodman`, `DetachedPathPodman`, `VendoredDetachedPodman`, `PodmanInPodman` | Fedora / Bazzite with `SELinux=enforcing`, ambient host `podman system prune -a` & broken host config | Package survival %, AVC denial count, `$PWD` / `$HOME` label invariance |
| **Suite D: Conflict & Trigger Torture** | Naive OCI stack vs. `cpm-core` static checker + trigger synthesizer | Overlapping FHS paths, `.wh.*` whiteouts, cross-mixin `.so` dependencies | Detection precision/recall, runtime `ldd` resolution success |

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

* **From Literature (`[@harter2016slacker; @chen2022starlight; @larsson2023composefs; @podman2024storage; @walsh2021podmaninpodman]`):** Sound evaluation of container-based package managers must decouple registry transfer, disk deduplication, runtime startup latency, and security/isolation invariants across realistic multi-package matrices.
* **For `cpm`:** Suites A–D establish the quantitative acceptance criteria for `cpm`'s thesis evaluation (`[A-RES-06-1]`–`[A-RES-06-3]`), recorded via `make new-exp SLUG=...` as experiments are executed.

## Revision Log

| Date | Change | Trigger |
| :--- | :--- | :--- |
| 2026-12-06 | Defined thesis evaluation metrics, baseline suites A–D, and chaos/conflict torture methodology | Repo initialization |
