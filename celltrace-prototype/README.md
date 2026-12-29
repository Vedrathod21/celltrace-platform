# CellTrace

**Cloud Dynasty · Beyond Boundaries. Beyond Time.**

Zero-Knowledge Cryptographic Ledger for EV Battery Reverse Logistics Compliance.

## Overview

CellTrace automates reverse logistics compliance for electric vehicle (EV) battery recycling. It tracks the state of health of hazardous lithium-ion batteries during transportation using cryptographic custody proofs and a permissioned distributed ledger, with zero-knowledge proofs to verify classifications across state borders without exposing confidential data.

## Prototype Scope

This repository implements the recommended pilot:

- Private (simulated) permissioned ledger validating interstate Li-ion battery transportation manifests
- Cryptographic custody chain (Ed25519)
- Simulated ZK-SNARK proofs for SoH range & hazard status (Circom circuit template included)
- Telematics simulation
- Full verification & integrity checks

## Technology Mapping

| Production Target          | Prototype Implementation          |
|---------------------------|-----------------------------------|
| Hyperledger Besu          | In-memory permissioned ledger     |
| Circom ZK-SNARKs          | Circom circuit + simulated prover |
| AWS Nitro Enclaves        | Documented; salt-based simulation |
| Cellular telematics APIs  | Deterministic + noisy simulator   |
| Rust                      | Full core + CLI                   |

## Quick Start

```bash
# Build
cargo build --release

# Run pilot demo (5 batteries TX → CA)
cargo run -- demo --batteries 5 --origin TX --destination CA --output demo_report.json

# Run tests
cargo test

# Info
cargo run -- info
```

## Project Structure

```
src/
  lib.rs          — public API
  battery.rs      — SoH, telematics simulation
  crypto.rs       — Ed25519 custody proofs, commitments
  ledger.rs       — permissioned chain, Merkle, integrity
  classification.rs — hazard class logic (federal + state variance)
  zk.rs           — ZK proof simulation + Circom template
  manifest.rs     — transport manifest
  error.rs
  main.rs         — CLI (demo / verify / info)
circuits/
  soh_range.circom — production-oriented Circom circuit
tests/
  integration.rs  — end-to-end tests
```

## Mission Alignment

1. Deploy a private zero-knowledge ledger → **done (simulated)**
2. Integrate telematics from test batteries → **simulated 500-scale ready**
3. Execute a pilot verification run → **`cargo run -- demo`**

## Risks Addressed in Design

- Regulatory acceptance of digital manifests → structured classification objects + audit trail
- Incorrect cryptographic validation of damaged batteries → SoH band + hazard flags + integrity checks

## Branding

Cloud Dynasty design system applied throughout documentation and CLI output.

---

© Cloud Dynasty. All rights reserved.
