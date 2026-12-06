---
id: "{{id}}"
title: "{{title}}"
type: experiment
status: active
date: "{{date}}"
tags:
  - cpm
  - experiment
  - benchmark
aliases:
  - "{{id}}"
---

# Experiment: {{title}} ({{date}})

## Objective & Hypothesis

State the research hypothesis under test and link to the corresponding research chapter ([[research/06-benchmarking-and-evaluation-methodology]]) and ADRs.

## Testbed & Configuration

* **Host OS / Kernel:** Fedora Atomic / Bazzite or standard Linux, kernel version, filesystem (`btrfs`/`ext4`/`overlayfs`), SELinux mode (`enforcing`/`permissive`)
* **Workload / Matrix:** Package set, base/mixin DAG topology, `hyperfine` / storage measurement profile
* **Baselines Compared:** Linear OCI (`ctpm`), OCI Layer-List DAG, `composefs` CAS, Detached Podman vs. Host Podman vs. Podman-in-Podman, Nix / Flatpak

## Assumptions

- [ ] **Active:** `[A-{{id}}-1]` State experimental assumptions (e.g., warm vs. cold page cache, rootless subuid/subgid bounds, registry mirror locality). #assumption

## What Was Tried

* Detail exact commands, matrix runs, configurations tested, dead ends, and any failed runs or anomalies observed.

## Conclusions

* Summarize verified quantitative outcomes across the core benchmark dimensions:
  * **Storage Deduplication Ratio ($\text{DR}_{\text{multi}}$) & Disk Amplification:** Total physical bytes stored across multi-base package combinations vs. naive unshared images and linear single-base `ctpm`.
  * **Cold & Warm CLI Invocation Latency ($T_{\text{cold}}, T_{\text{warm}}$):** P50/P95/P99 command execution overhead (ms) across shim, warm exec, direct `crun`, and Podman-in-Podman.
  * **Network Transfer Savings ($B_{\text{pull}}$):** Bytes pulled over the wire when adding orthogonal mixins or upgrading packages (full layer pull vs. shared digest vs. `zstd:chunked`).
  * **SELinux AVC Denial Count & Security Isolation:** Zero-AVC pass/fail under `enforcing` mode, plus host isolation survival under `podman system prune -a` and host config corruption.
  * **Layer-Mixing Correctness & Drawbacks Observed:** File collisions, whiteout precedence, shared cache trigger validity (`ldconfig`, `fc-cache`), and operational complexity.
* Promote verified takeaways to `docs/research/` or `docs/adr/`.
