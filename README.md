<!--
  README.md — Cloud Dynasty · CellTrace
  GitHub-flavoured Markdown; no custom CSS or JavaScript required.
-->

<!-- ========================= HERO / BRANDING ========================= -->
<div align="center">

<img src="src/assets/images/cd_hero_celltrace_1798574043682.jpg" alt="Cloud Dynasty · CellTrace — EV Battery Reverse Logistics Compliance" width="100%" />

# ⚡ Cloud Dynasty · CellTrace

<p>
<strong>Zero-Knowledge Cryptographic Ledger for EV Battery Reverse Logistics Compliance across North America — Beyond Boundaries. Beyond Time.</strong>
</p>

<p>
<a href="ARCHITECTURE.md">📚 Architecture</a> · <a href="infra/DEPLOY.md">🛠️ Deployment Runbook</a> · <a href="futureroadmap.md">🗺️ Future Roadmap</a> · <a href="https://github.com/Vedrathod21/celltrace-platform/issues">🐛 Report an Issue</a>
</p>

<p>
<img src="https://img.shields.io/github/stars/Vedrathod21/celltrace-platform?style=for-the-badge&logo=github&color=C8A96B&label=STARS" alt="GitHub stars" />
<img src="https://img.shields.io/github/forks/Vedrathod21/celltrace-platform?style=for-the-badge&logo=github&color=315D91&label=FORKS" alt="GitHub forks" />
<img src="https://img.shields.io/github/issues/Vedrathod21/celltrace-platform?style=for-the-badge&logo=github&color=6550A0&label=ISSUES" alt="Open issues" />
<img src="https://img.shields.io/badge/license-Proprietary-AAB7C8?style=for-the-badge" alt="Project license" />
</p>

<p>
<img src="https://img.shields.io/badge/status-Active%20Pilot%20Runtime-C8A96B?style=flat-square" alt="Project status" />
<img src="https://img.shields.io/badge/version-0.1.0-315D91?style=flat-square" alt="Project version" />
<img src="https://img.shields.io/badge/platform-Node.js%2022%20%7C%20Web-6550A0?style=flat-square" alt="Supported platforms" />
</p>

Simulate interstate EV battery manifests, inspect role-scoped Digital Battery Passports, record Ed25519-signed multi-hop custody transfers, and verify RFC-6962-style Merkle proofs — while keeping raw cell telemetry off-chain.

</div>

---

## 🧭 Navigation

- [Introduction](#-introduction--who-i-am)
- [What You Build](#-what-you-build)
- [Project Overview](#-what-is-this-project)
- [Problem Statement](#-problem-statement)
- [Features](#-features)
- [Tech Stack](#%EF%B8%8F-tech-stack)
- [Installation](#-installation)
- [How to Use](#-how-to-use)
- [Project Architecture](#%EF%B8%8F-project-architecture)
- [Experiments & Benchmarks](#-engineering-experiments--benchmarks)
- [Why Use This Project?](#-why-use-this-project)
- [Roadmap](#%EF%B8%8F-roadmap)
- [FAQ](#-frequently-asked-questions-faq)
- [Contributing](#-contributing)
- [Issues & Feedback](#-issues-and-feedback)
- [License](#-license)
- [Support](#-support)
- [Author & Credits](#-author--credits)

---

## 🧑‍🔬 Introduction — Who I Am

Hello! I'm **Rathod Ved Manishkumar**, an independent technology enthusiast passionate about innovation, programming, artificial intelligence, and building useful digital solutions. I enjoy exploring emerging technologies, learning new concepts, experimenting with ideas, and developing projects that can solve real-world problems.

My mission is to explore the possibilities of technology and contribute to the open-source community by building meaningful, practical, and innovative projects.

### Areas of Interest

- Artificial Intelligence (AI), Generative AI, and Large Language Models (LLMs)
- Agentic AI, AI agents, and intelligent systems
- Software development, automation, and productivity
- Open-source technology and developer tools
- Research, innovation, and emerging technologies
- Human emotional systems

### What I Do

- Explore modern technologies and AI innovations.
- Build and experiment with software projects.
- Research AI-powered tools and applications.
- Explore automation and intelligent systems.
- Learn through practical implementation.
- Share knowledge and contribute to open-source projects.

### My Technology Perspective

I am particularly interested in understanding how AI, intelligent agents, automation, and modern software technologies can work together to create useful solutions.

### Open-Source Vision

I believe open-source technology makes innovation accessible to everyone. My vision is to build, improve, and share projects that developers, learners, and technology enthusiasts can explore and benefit from.

### Collaboration

I welcome opportunities to connect with developers, researchers, innovators, and open-source enthusiasts. I am always interested in learning, exchanging ideas, and exploring meaningful collaborations.

### Personal Philosophy

- Keep learning.
- Think creatively.
- Build practically.
- Experiment continuously.
- Share knowledge.
- Innovate responsibly.
- Quality over quantity.
- Faith over time.
- Trust beyond time.
- Beyond boundaries.
- Beyond time.

*Exploring Technology. Building Ideas. Creating Possibilities.*

---

## 🎁 What You Build

- **Core domain:** EV battery reverse logistics compliance, Digital Battery Passports, and cryptographic traceability (`Cloud Dynasty · CellTrace`).
- **Primary capability:** Automates State-of-Health (SoH) classification, interstate hazard overrides, Ed25519-signed multi-hop custody transfers, Merkle inclusion proofs, and live BMS telemetry ingestion.
- **Target audience:** EV manufacturers (OEMs), battery recycling logistics providers, carriers, recyclers, and regulatory reviewers across North America.
- **Main outcome:** Verify hazardous EV battery custody and transportation classifications across state borders without exposing confidential cell-level telemetry or business secrets.
- **Project type:** Full-stack TypeScript web application (`Express` REST API + `React 18` / `Vite` / `Tailwind CSS v4` interactive console + `infra/` production deployment blueprints).

---

## 🚀 What Is This Project?

**Cloud Dynasty · CellTrace** is a full-stack EV battery intelligence, Digital Battery Passport, and reverse logistics compliance platform. It enables teams to simulate 1–500 battery interstate manifests, evaluate federal (`49 CFR § 173.185` / `UN 38.3`) versus stricter state-level rules (`CA`, `NY`, `WA`), inspect role-scoped passports, record cryptographic custody handoffs, and validate an auditable Merkle ledger — with honest separation between live runtime capabilities and external infrastructure blueprints (`infra/`).

### At a Glance

| Item | Details |
| :--- | :--- |
| **Project** | Cloud Dynasty · CellTrace |
| **Category** | Software AI — Transportation & Reverse Logistics Compliance |
| **Main purpose** | Cryptographic custody traceability & hazmat classification for degraded EV batteries |
| **Audience** | EV OEMs, battery recycling logistics providers, carriers, regulators |
| **Current version** | `0.1.0` |
| **Status** | Active interactive pilot runtime + external `infra/` deployment blueprints |
| **License** | Proprietary (see `package.json`; no `LICENSE` file granting reuse permissions yet) |
| **Documentation** | [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`futureroadmap.md`](futureroadmap.md) · [`infra/DEPLOY.md`](infra/DEPLOY.md) |

---

## 🎯 Problem Statement

EV battery reverse logistics across North America faces significant operational and regulatory friction:

1. **Fragmented state classifications:** Differing federal and state-level hazardous waste rules (e.g., `CA`, `NY`, `WA` overrides on `Class 9` lithium-ion shipments) trigger delays, reclassification disputes, and compliance risk.
2. **Opaque chain of custody:** Paper manifests and disconnected spreadsheets fail to give verifiable, tamper-evident handoff records from OEM → Carrier → Recycler.
3. **Confidential telemetry exposure:** OEMs cannot share proprietary cell-level resistance, thermal curves, or exact voltages openly across carriers and jurisdictions just to prove transport compliance.
4. **Honesty gap in prototypes:** Many compliance prototypes blur simulated cryptography with production hardware attestation or real SNARK proving, creating audit risks.

### Our Approach

CellTrace separates **off-chain private BMS inputs** from **on-chain verifiable commitments**, signs every custody proof with **Ed25519**, chains multi-hop handoffs onto an **RFC-6962-style Merkle ledger** (`0x00` leaf / `0x01` internal node domain separation), normalizes interstate hazmat overrides automatically, and explicitly labels simulated SHA-256 commitments (`is_real_snark: false`) alongside live `snarkjs` Groth16 verification and fail-closed AWS Nitro / Hyperledger Besu boundaries.

---

## ✨ Features

| Feature | Description |
| :--- | :--- |
| ⚡ **500-Battery Interstate Pilot** | Simulates 1–500 battery serials across 12 US states (`TX`, `CA`, `NY`, `WA`, etc.), evaluating capacity bands, EOL/hazard flags, and federal vs. destination overrides. |
| 🧠 **Multi-Chemistry Battery Intelligence** | Estimates SoC using chemistry-specific voltage windows (`NMC`, `LFP`, `NCA`, `LTO`), computes health/risk scores, anomaly checks, RUL estimates, and 12-month SoH decay forecasts. |
| 🛡️ **Multi-Hop Custody & Merkle Ledger** | Records Ed25519-signed custody transfers (`OEM → Carrier → Recycler`) via `POST /api/custody/transfer`, verifies canonical framed manifest hashes, and generates RFC-6962-style Merkle inclusion proofs. |
| 🔌 **Live BMS IoT Ingestion Gateway** | Exposes `POST /api/iot/telemetry` with input validation, optional constant-time API key auth (`CELLTRACE_IOT_INGEST_KEY`), 10,000-entry FIFO replay-nonce rejection (`409`), and live block commits. |
| 🧩 **Digital Battery Passport & Second-Life Grading** | Role-scoped redaction (`regulator`, `oem`, `recycler`, `carrier`, `public`), verification QR matrix, second-life grading (`Grade A`–`Recycle Only`), and fleet recovery summaries (`GET /api/recycling/summary`). |
| 🏛️ **Cloud Dynasty Design System** | Branded with the Celestial Sovereignty palette (`#030509`, `#080F1D`, `#C8A96B`, `#315D91`, `#F4F3EF`), original geometric emblem, 7-pillar Overview, and Eternal Ivory Light Realm contrast section. |

### Feature Showcase

<p align="center">
  <img src="src/assets/images/cd_light_realm_diagnostics_1798574042639.jpg" alt="Cloud Dynasty · CellTrace Light Realm — EV battery cell module on Eternal Ivory travertine" width="85%" />
</p>

*Caption: The Light Realm (`05 · The Vision`) pairs crisp Eternal Ivory clarity with the Digital Battery Passport, second-life grading, and multi-hop chain-of-custody verification.*

---

## 🛠️ Tech Stack

Only technologies genuinely present in `package.json`, `src/`, and `infra/` are listed below.

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Language** | TypeScript `5.8.3` | Strict typing across Express backend, cryptographic core, and React UI |
| **Runtime** | Node.js `22` / `tsx` `4.19.3` | Runs `server.ts` and TypeScript core verification scripts |
| **Frontend** | React `18.3.1`, Vite `6.3.5`, Tailwind CSS `4.1.4` | Interactive Cloud Dynasty · CellTrace workspace and data visualizations |
| **Backend** | Express `4.21.2` | REST API, rate limiting, security headers, static Vite asset serving |
| **Cryptography & ZK** | Node `crypto` (Ed25519 / SHA-256), `snarkjs` `0.8.1` | Live Ed25519 signing, Merkle proofs, simulated commitments, and live Groth16 BN128 pairing verifier |
| **Smart Contracts** | Solidity (`solc` `0.9.0`) | Compiles `infra/besu/CellTraceLedger.sol` to ABI and bytecode (`3,601` bytes, `19` ABI entries) |
| **External Blueprints** | Circom 2.1.0, Hyperledger Besu QBFT, AWS Nitro, PostgreSQL 16+ | Ready-to-deploy specifications under `infra/` (not active inside the local sandbox) |
| **Testing & Checks** | Custom 21-test suite (`src/core/pilot.ts`), `tsc --noEmit` | Automated cryptographic, tamper, compliance, multi-hop custody, and type-safety validation |

### Technical Summary

<p align="left">
  <img src="https://skillicons.dev/icons?i=ts,react,vite,tailwind,nodejs,express,solidity,postgres,docker&theme=dark" alt="Technologies referenced in this project: TypeScript, React, Vite, Tailwind CSS, Node.js, Express, Solidity, PostgreSQL, Docker" />
</p>

*Verification note: TypeScript, React, Vite, Tailwind CSS, Node.js, Express, and `solc` are active in this runtime. PostgreSQL (`infra/db/schema.sql`) and Docker (`infra/besu/docker-compose.yml`) are external deployment blueprints.*

---

## 📥 Installation

### Prerequisites

- **Node.js** `>= 22`
- **npm** (or **Bun** — `bun.lock` is present)
- Optional external tools (only if deploying `infra/`): `circom`, Docker, Java/Besu CLI, AWS EC2 Nitro, PostgreSQL 16+ (see [`infra/DEPLOY.md`](infra/DEPLOY.md))

### Clone the Repository

```bash
git clone https://github.com/Vedrathod21/celltrace-platform.git
cd celltrace-platform
```

### Install Dependencies

```bash
npm install
```

### Configure Environment

```bash
cp .env.example .env
```

Environment variables defined in `.env.example`:

```env
PORT=3000
NODE_ENV=development
# Optional bearer/x-api-key required by POST /api/iot/telemetry when set
CELLTRACE_IOT_INGEST_KEY=
# Optional Hyperledger Besu JSON-RPC endpoint & deployed CellTraceLedger address
BESU_RPC_URL=
CELLTRACE_LEDGER_CONTRACT_ADDRESS=
```

Never commit secrets, access tokens, passwords, or private keys.

---

## 🚀 How to Use

### Quick Start

```bash
npm run dev
```

Open `http://localhost:3000` in your browser to explore the **Overview**, **Pilot**, **Passport**, **Ledger** (including **Live IoT & Infra**), and **Tests** views.

### Build & Type-Check

```bash
npm run lint
npm run build
npm start
```

### API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/info` | Platform metadata, problem statement, 5-step workflow, tech mapping, Circom circuit spec |
| `GET` | `/api/report` | Active pilot run summary, battery records, and ledger snapshot |
| `GET` | `/api/history` | Session history of executed pilot manifests |
| `GET` | `/api/compliance/rules` | Versioned compliance rules catalog (`49 CFR § 173.185`, `UN 38.3`, CA/NY/WA, `ADR SP376`, `EU 2023/1542`) |
| `GET` | `/api/passports/:serial?role=` | Role-scoped Digital Battery Passport (`regulator`, `oem`, `recycler`, `carrier`, `public`) |
| `GET` | `/api/recycling/summary` | Fleet-wide second-life grade counts, reuse eligibility, and estimated recoverable material totals (kg) |
| `POST` | `/api/custody/transfer` | Records an Ed25519-signed multi-hop custody handoff chained onto the latest proof hash and commits a new block |
| `POST` | `/api/ledger/merkle-proof` | Generates and verifies an RFC-6962-style Merkle inclusion proof for a ledger entry index |
| `POST` | `/api/demo` | Runs a simulated interstate pilot (`1–500` batteries) |
| `POST` | `/api/verify` | Verifies full chain integrity or runs a custody tamper rejection simulation |
| `POST` | `/api/classify` | Simulates single-battery SoH classification, hazard overrides, and commitment output |
| `POST` | `/api/tests` | Executes all 21 integration verification checks |
| `GET` | `/api/infra/status` | Reports live runtime vs. external blueprint status across ZK, Besu, Nitro, and PostgreSQL |
| `GET` | `/api/besu/status` | Probes `BESU_RPC_URL` and reports compiled `CellTraceLedger` artifact details |
| `GET` | `/api/iot/readings` | Returns ingested live BMS telemetry readings and auth-key configuration state |
| `POST` | `/api/iot/telemetry` | Validates, classifies, signs (Ed25519), replay-checks, and commits a live BMS JSON frame |
| `POST` | `/api/zk/verify-groth16` | Live `snarkjs` BN128 pairing verifier endpoint (fails closed on incomplete verification keys) |
| `POST` | `/api/nitro/verify-attestation` | Validates base64/CBOR/PCR0–2 shape and fails closed outside AWS EC2 Nitro hardware |

### Example Request (`POST /api/iot/telemetry`)

```bash
curl -X POST "http://localhost:3000/api/iot/telemetry" \
  -H "Content-Type: application/json" \
  -H "x-api-key: $CELLTRACE_IOT_INGEST_KEY" \
  -d '{
    "serial": "BAT-NMC-9001-TX",
    "device_id": "gw-cellular-tx-01",
    "capacity_pct": 68.4,
    "resistance_factor": 1.32,
    "cycle_count": 1140,
    "max_temp_c": 39.5,
    "min_voltage": 3.12,
    "origin": "TX",
    "destination": "CA"
  }'
```

---

## 🏗️ Project Architecture

CellTrace uses a **modular client-server TypeScript architecture** separating presentation (`src/components/`), HTTP routing/security (`server.ts`), cryptographic/domain engines (`src/core/`), and external production blueprints (`infra/`).

### Architecture Layers

| Layer | Responsibility | Key Modules |
| :--- | :--- | :--- |
| **Input Layer** | Receives and validates HTTP API payloads, IoT telemetry frames, rate limits, and UI actions | `server.ts`, `src/components/PilotView.tsx`, `src/components/IotInfraPanel.tsx` |
| **Processing Layer** | Normalizes state codes, validates hex/COSE/Groth16 shapes, checks replay nonces, signs payloads | `src/core/battery.ts`, `src/core/classification.ts`, `src/core/crypto.ts`, `src/core/iot.ts` |
| **Logic Layer** | Applies compliance rules, multi-chemistry SoC/RUL scoring, recycling grading, ZK commitments, Merkle trees | `src/core/compliance.ts`, `src/core/intelligence.ts`, `src/core/recycling.ts`, `src/core/zk.ts`, `src/core/ledger.ts` |
| **Output Layer** | Returns role-scoped Digital Battery Passports, Merkle proofs, recycling summaries, and Cloud Dynasty UI views | `src/core/passport.ts`, `src/components/PassportView.tsx`, `src/components/LedgerView.tsx`, `src/components/OverviewView.tsx` |

### System Workflow

```mermaid
flowchart TD
    A["⌨️ Input Layer (UI / BMS IoT / API)"] --> B["⚙️ Processing Layer (Validation, Nonce, Ed25519)"]
    B --> C["🧠 Logic Layer (Classification, SoH AI, ZK, Merkle)"]
    C --> D["📤 Output Layer (Passport, Recycling Summary, Ledger)"]
    D -. "Multi-hop handoff / next frame" .-> A

    style A fill:#080F1D,stroke:#C8A96B,color:#F4F3EF
    style B fill:#101827,stroke:#315D91,color:#F4F3EF
    style C fill:#101827,stroke:#6550A0,color:#F4F3EF
    style D fill:#080F1D,stroke:#AAB7C8,color:#F4F3EF
```

### Repository Structure

```text
celltrace-platform/
├── infra/
│   ├── besu/
│   │   ├── build/                    # Compiled CellTraceLedger ABI & bytecode
│   │   ├── CellTraceLedger.sol
│   │   ├── compile.mjs
│   │   ├── docker-compose.yml
│   │   └── qbft-genesis.json
│   ├── db/
│   │   └── schema.sql                # PostgreSQL 16+ multi-tenant RBAC + RLS schema
│   ├── nitro/
│   │   ├── Dockerfile.enclave
│   │   └── enclave-spec.json
│   ├── zk/
│   │   ├── setup_and_prove.sh
│   │   └── soh_range_v2.circom
│   └── DEPLOY.md                     # External infrastructure deployment runbook
├── src/
│   ├── assets/images/                # Bespoke Cloud Dynasty architectural visuals
│   ├── components/
│   │   ├── CloudDynastyEmblem.tsx    # Original geometric emblem
│   │   ├── Header.tsx                # Transparent midnight glass 3-zone top bar
│   │   ├── IotInfraPanel.tsx         # Live BMS gateway & external verifier checks
│   │   ├── LedgerView.tsx            # Block explorer & Merkle proof verifier
│   │   ├── OverviewView.tsx          # Seven Pillars & Eternal Ivory Light Realm
│   │   ├── PassportView.tsx          # Role-scoped passport & multi-hop handoff UI
│   │   ├── PilotView.tsx             # 1–500 battery interstate simulator
│   │   ├── ProofsView.tsx            # Chemistry-aware radar chart & ZK inspector
│   │   └── TestsView.tsx             # 21-check verification suite runner
│   ├── core/
│   │   ├── battery.ts                # SoH model & band/EOL/hazard thresholds
│   │   ├── besu.ts                   # JSON-RPC probe & compiled artifact metadata
│   │   ├── classification.ts         # Federal DOT & CA/NY/WA overrides
│   │   ├── compliance.ts             # Versioned regulatory screening catalog
│   │   ├── crypto.ts                 # Ed25519, canonical framing, replay nonces
│   │   ├── error.ts                  # Typed domain errors
│   │   ├── groth16.ts                # Live snarkjs BN128 pairing verifier
│   │   ├── intelligence.ts           # Multi-chemistry SoC, risk, RUL, forecast
│   │   ├── iot.ts                    # Live BMS ingestion & infra readiness map
│   │   ├── ledger.ts                 # RFC-6962-style Merkle ledger
│   │   ├── manifest.ts               # Canonical framed transport manifest
│   │   ├── nitro.ts                  # Fail-closed CBOR/PCR boundary validator
│   │   ├── passport.ts               # Digital Battery Passport & custody history
│   │   ├── pilot.ts                  # Pilot orchestrator & 21 integration tests
│   │   ├── recycling.ts              # Second-life grading & material estimates
│   │   └── zk.ts                     # Honest SHA-256 commitment simulation
│   ├── App.tsx                       # Workspace shell & monumental footer
│   ├── index.css                     # Permanent Cloud Dynasty design tokens
│   ├── main.tsx
│   ├── types.ts
│   └── vite-env.d.ts
├── .env.example
├── ARCHITECTURE.md                   # Architecture & audit remediation log
├── futureroadmap.md                  # External infrastructure roadmap
├── index.html
├── metadata.json
├── package.json
├── README.md
├── server.ts                         # Express API + Vite dev middleware
├── tsconfig.json
└── vite.config.ts
```

---

## 📊 Engineering Experiments & Benchmarks

Measured locally inside the Node.js `v22.24.0` Linux `x86_64` sandbox (in-memory ledger, SHA-256 commitment simulation):

| Experiment | Environment | Metric | Measured Result |
| :--- | :--- | :--- | :--- |
| **Integration Test Suite (`runIntegrationTests`)** | Node.js v22.24.0 / `tsx` | Pass rate & runtime | **21 / 21 passed** in **21.4 ms** |
| **500-Battery TX → CA Pilot (`runPilotDemo`)** | Node.js v22.24.0 / `tsx` | Throughput & overrides | **500 batteries** (Block 1, 501 entries, mean SoH **75.22%**, **53 stricter CA overrides**) in **668.0 ms** |
| **Solidity Contract Build (`infra/besu/compile.mjs`)** | `solc 0.9.0` (Emscripten) | Bytecode & ABI size | **3,601 bytes bytecode**, **19 ABI entries** |

**Reproducibility:** Run `npm run lint && npm run build`, start with `npm run dev`, and trigger `POST /api/tests` (or click **Run All Tests** in the **Tests** tab) and **Run 500-Battery Pilot**. Real Groth16 proving latency, 4-node Besu QBFT finality, AWS Nitro attestation latency, and PostgreSQL query throughput are **not yet benchmarked** because those external infrastructures are outside this sandbox.

---

## 💡 Why Use This Project?

- **Practical purpose:** Demonstrates end-to-end EV battery reverse logistics compliance — from BMS ingestion through interstate reclassification, multi-hop custody handoff, and second-life grading.
- **Honest verification boundaries:** Explicitly distinguishes live Ed25519 / Merkle / `snarkjs` verification from simulated commitments (`is_real_snark: false`) and external hardware blueprints.
- **Developer experience:** Zero external database or Docker daemon required to launch the full TypeScript interactive pilot; clean modular `src/core/` engines.
- **Extensibility:** Pre-built `infra/` specs for Circom 2.1.0, Hyperledger Besu QBFT, AWS Nitro Enclaves, and PostgreSQL 16+ RLS allow direct migration to production infrastructure.
- **Use-case fit:** Well suited for EV OEM compliance demos, recycling logistics workflow design, cryptographic ledger prototyping, and regulatory pilot evaluations.

---

## 🗺️ Roadmap

- [x] Full-stack TypeScript migration (`Express` + `React 18` + `Vite` + `Tailwind CSS v4`)
- [x] Ed25519 custody proofs, canonical framed manifests, and RFC-6962-style Merkle inclusion proofs
- [x] Multi-hop chain-of-custody transfers (`POST /api/custody/transfer`) & Digital Battery Passport history UI
- [x] Multi-chemistry intelligence (`NMC`, `LFP`, `NCA`, `LTO`), compliance catalog (`2026.1-draft`), and fleet recycling summary (`GET /api/recycling/summary`)
- [x] Live BMS IoT ingestion endpoint (`POST /api/iot/telemetry`), `snarkjs` Groth16 verifier endpoint, and compiled `CellTraceLedger.sol` artifact
- [x] Cloud Dynasty Architecture branding, 7-pillar Overview, Light Realm contrast section, and 21/21 passing tests
- [ ] Compile `infra/zk/soh_range_v2.circom` and run MPC trusted setup ceremony (`circom` CLI required)
- [ ] Deploy 4-validator Hyperledger Besu QBFT Docker cluster and anchor roots on-chain (`BESU_RPC_URL`)
- [ ] Build AWS EC2 Nitro `.eif` enclave image and verify Root CA `COSE_Sign1` attestations
- [ ] Provision external PostgreSQL 16+ database with `infra/db/schema.sql`, SSO/OIDC, and durable RBAC
- [ ] Complete qualified legal/hazmat counsel sign-off on all federal, state, and EU compliance rules

See [`futureroadmap.md`](futureroadmap.md) and [`infra/DEPLOY.md`](infra/DEPLOY.md) for full details.

---

## ❓ Frequently Asked Questions (FAQ)

**What is Cloud Dynasty · CellTrace?**  
An interactive EV battery intelligence, Digital Battery Passport, and reverse logistics compliance platform that tracks custody and hazardous transport classifications across North American borders using verifiable cryptography.

**Is this project free or open source?**  
`package.json` currently lists `"license": "Proprietary"` and `"private": true`, and no `LICENSE` file exists in the repository. Do not assume open-source reuse permissions unless an explicit license is published by the author.

**How can I run it locally?**  
Follow the [Installation](#-installation) steps: `npm install`, copy `.env.example` to `.env`, and run `npm run dev`.

**Are the default ZK proofs real Groth16 SNARKs?**  
No. Default pilot runs use clearly labeled SHA-256 commitment simulations (`is_real_snark: false`). A live `snarkjs` BN128 pairing verifier is mounted at `POST /api/zk/verify-groth16` and ready for real proofs once `infra/zk/soh_range_v2.circom` is compiled externally with the `circom` Rust CLI.

**Does it connect to a real database or blockchain right now?**  
Not by default inside the sandbox. Storage runs ephemerally in memory, and Hyperledger Besu / PostgreSQL / AWS Nitro blueprints are provided under `infra/` for external deployment.

**Can developers contribute?**  
Contributions and feedback are welcome via issues and pull requests on GitHub — please note repository licensing above.

---

## 🤝 Contributing

Contributions, suggestions, documentation improvements, and bug reports are welcome:

1. Search existing issues and discussions on GitHub.
2. Fork the repository.
3. Create a focused feature or fix branch.
4. Make changes and add or update verification tests in `src/core/pilot.ts`.
5. Run `npm run lint` and `npm run build` to confirm everything compiles cleanly.
6. Open a pull request with a clear explanation of the change.

---

## 🐛 Issues and Feedback

Found a bug or have a feature request?

- Search existing issues before opening a new one: <https://github.com/Vedrathod21/celltrace-platform/issues>
- Include steps to reproduce, expected behavior, actual behavior, Node.js version, and sanitized logs.
- Do not publish credentials, API keys, personal data, or security-sensitive details in public issues.

---

## 📄 License

This repository is currently marked **`Proprietary`** (`"private": true`) in `package.json`. No separate `LICENSE` file is present, so open-source reuse or redistribution permissions are not granted unless explicitly added by the author.

---

## ⭐ Support

If this project is useful:

- ⭐ Star the repository
- 🍴 Fork it and experiment
- 🐛 Report reproducible issues
- 💡 Suggest improvements
- 📣 Share it with developers exploring EV compliance and verifiable cryptography

<div align="center">

**BUILD · EXPERIMENT · ITERATE · SHARE**

<sub>Cloud Dynasty · CellTrace — Beyond Boundaries. Beyond Time.</sub>

<p>
<a href="#-cloud-dynasty--celltrace">⬆ Back to top</a>
</p>

</div>

---

## 👤 Author & Credits

**Rathod Ved Manishkumar**  
Independent technology enthusiast exploring AI, software development, automation, and open-source innovation.

- GitHub: <https://github.com/Vedrathod21>
- LinkedIn: <https://www.linkedin.com/in/ved-rathod-583b6b37a/>
- Email: `vedrathod2003@gmail.com`
- Blog: <https://vedrathod2003.blogspot.com>
- Instagram: <https://www.instagram.com/vx_dyncarch_21/>

### Acknowledgements

Built with Node.js, Express, React, Vite, Tailwind CSS, TypeScript, `snarkjs`, and `solc`. Regulatory blueprint references include `49 CFR § 173.185`, `UN 38.3`, `ADR SP376`, `EU 2023/1542`, and state-level hazmat guidance (`CA`, `NY`, `WA`) requiring qualified legal validation prior to production dispatch.

<!-- ========================= SEO & PUBLISHING CHECKLIST ========================= -->
<!--
Primary keyword: EV battery reverse logistics compliance
Secondary keywords: Digital Battery Passport, zero-knowledge custody proof, hazardous battery transport
Technology keywords: TypeScript, React, Express, Ed25519, Merkle tree, snarkjs, Circom, Hyperledger Besu
Use-case keywords: battery State of Health tracking, interstate hazmat classification, chain of custody verification
SEO note: GitHub repository descriptions, topics, README content, and social preview improve clarity and discoverability without guaranteeing search ranking.
-->
