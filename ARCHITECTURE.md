# CellTrace Architecture & Audit Report

**Cloud Dynasty · CellTrace** — *Beyond Boundaries. Beyond Time.*  
Audit scope: full repository inspection (React/Vite UI, Express API, `src/core/*`, `infra/*`, and regression test suite).

> **Honesty note**: This document reflects a single-session multidisciplinary audit structured across architecture, cryptography, backend security, battery domain engineering, and regulatory compliance lenses. It does **not** claim separate autonomous agent execution or external infrastructure verification.

---

## 1. Verified System Architecture

```mermaid
flowchart LR
  UI["React 18 + Vite UI<br/>(Overview · Pilot · Passport · Ledger · Tests)"] --> API["Express API (server.ts)<br/>Rate Limit + Bounds + Headers"]
  API --> Core["Core Domain Engines (src/core/*)"]
  Core --> Batt["battery.ts + intelligence.ts<br/>Multi-chemistry SoH / RUL / SoC"]
  Core --> Comp["classification.ts + compliance.ts + recycling.ts<br/>US DOT / CA / NY / WA / UN 38.3 / EU"]
  Core --> Crypto["crypto.ts + zk.ts + groth16.ts<br/>Ed25519 + SHA-256 Sim + Live snarkjs"]
  Core --> Ledger["ledger.ts + manifest.ts + passport.ts<br/>Merkle 0x00/0x01 + Replay Guards"]
  Core --> IoT["iot.ts<br/>Live BMS Ingestion + Key Auth"]
  API --> Ext["External Blueprints (infra/*)"]
  Ext --> ZK["infra/zk/soh_range_v2.circom"]
  Ext --> Besu["infra/besu/ (Solidity Compiled + QBFT)"]
  Ext --> Nitro["infra/nitro/ (COSE/PCR Spec)"]
  Ext --> DB["infra/db/schema.sql (Postgres RLS)"]
```

## 2. Audit Findings & Remediations Implemented

| Severity | Finding | Module | Status |
| :--- | :--- | :--- | :--- |
| **High** | `TransportManifest.hash()` omitted classifications, custody proof hashes, ZK commitments, and status; unframed concat; same-second ID collision risk. | `src/core/manifest.ts` | **Fixed** (canonical framing v2 + CSPRNG ID suffix) |
| **High** | Merkle tree lacked leaf/internal-node domain separation (RFC 6962 `0x00`/`0x01`), and `addManifest()`/`verifyIntegrity()` didn't re-verify embedded manifests. | `src/core/ledger.ts` | **Fixed** (`0x00`/`0x01` prefixes, `verifyAll()` enforced, added `findAllEntriesByBatteryId`) |
| **High** | `ZkProof.verifyOpening()` passed raw hex buffers to `timingSafeEqual` without length validation (could throw `RangeError` on malformed inputs). | `src/core/zk.ts` | **Fixed** (safe hex & byte-length guards return `false`) |
| **Medium** | `classifyTransport()` missed `WA` override listed in compliance catalog and did not normalize state code casing. | `src/core/classification.ts` | **Fixed** (uppercase normalization + `CA`/`NY`/`WA`) |
| **Medium** | `analyzeBatteryIntelligence()` used a single NMC-style voltage curve for all chemistries, clamping healthy LTO cells (2.4 V) to 5% SoC. | `src/core/intelligence.ts` | **Fixed** (per-chemistry voltage windows) |
| **Medium** | Express rate-limiter map and IoT nonce set grew unboundedly in long-running processes. | `server.ts`, `src/core/iot.ts` | **Fixed** (expired window pruning + 10,000-entry FIFO nonce cap) |
| **Low** | Missing regression coverage for manifest field tampering, Merkle domain separation, malformed ZK openings, WA overrides, LTO SoC, and multi-hop custody chains. | `src/core/pilot.ts` | **Fixed** (21/21 tests passing) |

## 3. Scenario & Failure Analysis (Conceptual)

| Scenario | Behavior | Mitigation |
| :--- | :--- | :--- |
| **Normal** (5–500 batteries, TX→CA) | Full Ed25519 custody signing, manifest verification, Merkle proofs, passport redaction. | Automated regression suite (`POST /api/tests`). |
| **Stress** (high-frequency IoT frames) | Rate limiter (`60/min` per IP) and bounded ring buffers (`200` readings, `10,000` nonces). | Migrate persistence + durable queue to PostgreSQL/broker per `futureroadmap.md`. |
| **Tamper / Replay** | Mutated party, classification, or duplicate nonce rejected fail-closed (`409` / `422`). | Asymmetric Ed25519 + canonical framing + Merkle `0x00`/`0x01` separation. |
| **External Infra Offline** | Groth16 rejects incomplete VKs (`snarkjs` live); Besu RPC returns `not_configured`; Nitro returns `requires_aws_nitro_hardware`. | Zero fake verification flags; see `infra/DEPLOY.md` and `futureroadmap.md`. |

## 4. Verification Summary & Remaining External Work

- **Live & Verified in Runtime**: Ed25519 signatures, canonical manifest hashing, RFC-6962-style Merkle inclusion proofs, multi-hop custody transfers (`POST /api/custody/transfer`) with chronological history in Digital Battery Passport, multi-chemistry intelligence, compliance screening catalog, second-life grading and fleet recycling summary (`GET /api/recycling/summary`), Digital Battery Passport RBAC redaction, `snarkjs` Groth16 verifier runtime, `solc`-compiled `CellTraceLedger` ABI/bytecode, live `POST /api/iot/telemetry`, and 21/21 tests passing.
- **Tracked in `futureroadmap.md`**: `circom` CLI compilation + MPC trusted setup, 4-validator Hyperledger Besu QBFT deployment, AWS EC2 Nitro hardware attestation, external PostgreSQL 16+ persistence with SSO/RBAC, and qualified legal/regulatory validation.
