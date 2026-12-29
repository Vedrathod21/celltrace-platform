# CellTrace Future Roadmap

Items below are **remaining external infrastructure and production milestones** that could not run inside this single AI Studio sandbox (no `circom`/`rustc`, Docker/Podman, Java, PostgreSQL, or AWS EC2 Nitro hardware; Cloud SQL and Firebase setup were declined).

For step-by-step deployment commands, see [`infra/DEPLOY.md`](infra/DEPLOY.md).

---

## 1. Real Compiled Groth16 ZK-SNARKs (Circom + Trusted Setup)

- **Current status**: `snarkjs` BN128 pairing verifier is installed and live at `POST /api/zk/verify-groth16`; constrained circuit `infra/zk/soh_range_v2.circom` and setup script `infra/zk/setup_and_prove.sh` are ready. Default pilot runs still use clearly labeled SHA-256 commitment simulation (`is_real_snark: false`).
- **Remaining work**:
  - Install `circom` (Rust CLI) and `circomlib` on an external build host.
  - Compile `infra/zk/soh_range_v2.circom` into `.r1cs`, `.wasm`, and `.sym`.
  - Run a multi-party Powers of Tau and Groth16 Phase 2 trusted setup ceremony to produce `soh_final.zkey` and `verification_key.json`.
  - Wire prover execution into the manifest/passport pipeline and replace simulated commitments with verified Groth16 proofs (`is_real_snark: true`).
  - Add circuit versioning, verification-key rotation, and official cryptographic test vectors.

## 2. Multi-Node Hyperledger Besu QBFT Consensus & On-Chain Anchoring

- **Current status**: `CellTraceLedger.sol` is compiled via `solc` (`infra/besu/build/CellTraceLedger.abi.json` and `CellTraceLedger.bytecode.json`, 3,601 bytes, 19 ABI entries). Live JSON-RPC probe endpoint `GET /api/besu/status` and 4-validator configs (`infra/besu/qbft-genesis.json`, `infra/besu/docker-compose.yml`) are ready. Ledger currently runs as a single-node in-memory simulation.
- **Remaining work**:
  - Generate real validator keys and RLP-encoded `extraData` via `besu operator generate-blockchain-config`.
  - Deploy the 4-validator QBFT cluster on a Docker/Kubernetes host with restricted P2P/RPC networking.
  - Deploy `CellTraceLedger` onto the cluster and configure `BESU_RPC_URL` and `CELLTRACE_LEDGER_CONTRACT_ADDRESS`.
  - Anchor pilot/IoT manifest Merkle roots and custody events on-chain, and add transaction indexing and recovery jobs.

## 3. AWS Nitro Enclave Hardware Attestation

- **Current status**: Enclave blueprint (`infra/nitro/Dockerfile.enclave`, `infra/nitro/enclave-spec.json`) and fail-closed CBOR/PCR validator (`POST /api/nitro/verify-attestation`) are ready. Hardware verification cannot run outside AWS EC2 Nitro.
- **Remaining work**:
  - Build the enclave image (`.eif`) using `nitro-cli` on an AWS EC2 Nitro-enabled instance.
  - Record real `PCR0`, `PCR1`, and `PCR2` SHA-384 measurements into `infra/nitro/enclave-spec.json`.
  - Implement a `vsock` signing harness inside the enclave that isolates Ed25519 custody signing keys and private ZK witness inputs.
  - Configure AWS KMS key policies with `kms:RecipientAttestation:PCR0`.
  - Verify `COSE_Sign1` attestation documents against the AWS Nitro Enclaves Root CA certificate chain.

## 4. Persistent PostgreSQL 16+ Multi-Tenant RBAC Database

- **Current status**: Production schema with Row-Level Security (`infra/db/schema.sql`) is ready for organizations, users, memberships (`oem`, `carrier`, `recycler`, `regulator`, `admin`), batteries, telemetry readings, manifests, custody proofs, ZK proofs, ledger anchors, and audit events. Runtime storage is currently ephemeral in-memory.
- **Remaining work**:
  - Provision an external PostgreSQL 16+ database (e.g., AWS RDS, managed Postgres, or self-hosted).
  - Apply `infra/db/schema.sql` and wire parameterized queries enforcing `app.current_tenant_id` per transaction.
  - Add production SSO/OIDC authentication, session management, and server-side RBAC enforcement across all endpoints and Digital Battery Passport roles.
  - Add migrations, automated backups, and retention policies.

## 5. Production Cellular BMS IoT Ingestion

- **Current status**: Live `POST /api/iot/telemetry` and `GET /api/iot/readings` endpoints are running with input validation, Ed25519 signing, replay-nonce rejection (`409`), and optional constant-time API key auth (`CELLTRACE_IOT_INGEST_KEY`).
- **Remaining work**:
  - Enforce a strong `CELLTRACE_IOT_INGEST_KEY` or upgrade to per-device mTLS certificates / signed JWTs.
  - Put an API gateway, TLS termination, and durable message queue (e.g., Kafka/SQS/MQTT broker) in front of ingestion.
  - Persist ingested telemetry and nonces durably in PostgreSQL instead of in-memory buffers.
  - Integrate live cellular BMS hardware gateways and GPS route-deviation alerting.

## 6. Regulatory Validation, AI Governance & Operations

- **Regulatory sign-off**: Have qualified legal/hazmat counsel validate the configurable rules catalog (`49 CFR § 173.185`, `UN 38.3`, CA/NY/WA overrides, `ADR SP376`, `EU 2023/1542`) and digital manifest acceptance per jurisdiction.
- **Predictive analytics calibration**: Validate multi-chemistry RUL, degradation, and thermal-risk heuristics against real historical EV battery cycling datasets before treating outputs as operational guarantees.
- **Production observability**: Add structured logging, metrics, alerting, distributed tracing, and periodic external security audits/penetration tests.
- **Scale & SaaS billing**: Load-test high-throughput manifest verification (thousands of serials per shipment) and add subscription metering per active tracked battery serial number.
