# CellTrace External Infrastructure Runbook

This runtime container does not include `circom`/`rustc`, Docker/Podman, Java, PostgreSQL, or AWS EC2 Nitro hardware. All blueprints are ready in `infra/` to deploy in your own infrastructure and wire back into CellTrace via environment variables.

## 1. Circom + snarkjs Groth16 Circuit & Trusted Setup (`infra/zk/`)

Run on a machine with `circom` (Rust CLI), `node`, and `snarkjs`:

```bash
cd infra/zk
npm init -y && npm install circomlib
chmod +x setup_and_prove.sh
./setup_and_prove.sh
```

Outputs `infra/zk/build/soh_range_v2.wasm`, `soh_final.zkey`, and `verification_key.json`.
Once generated, submit proofs directly to CellTrace's live `snarkjs` verifier:

- `POST /api/zk/verify-groth16` with `{ "verification_key": <verification_key.json>, "public_signals": <public.json>, "proof": <proof.json> }`.

For production, replace the single-party local contribution with a multi-party Powers of Tau and Phase 2 ceremony.

## 2. 4-Validator Hyperledger Besu QBFT Cluster (`infra/besu/`)

Run on a Docker-enabled host:

1. Generate validator keys and RLP `extraData` with `besu operator generate-blockchain-config`.
2. Replace `extraData` and placeholder account in `infra/besu/qbft-genesis.json`, and place node keys under `infra/besu/keys/node1..node4/key`.
3. Export `BESU_BOOTNODE_ENODE` and launch:
   ```bash
   cd infra/besu
   docker compose up -d
   ```
4. Deploy the pre-compiled contract (`infra/besu/build/CellTraceLedger.abi.json` and `CellTraceLedger.bytecode.json`) — recompile anytime with `node infra/besu/compile.mjs`.
5. Point CellTrace to the cluster:
   ```bash
   BESU_RPC_URL=http://<besu-host>:8545
   CELLTRACE_LEDGER_CONTRACT_ADDRESS=0x<deployed-address>
   ```
   Verify connectivity via `GET /api/besu/status`.

## 3. AWS Nitro Enclave Hardware Attestation (`infra/nitro/`)

Run on an AWS EC2 Nitro-enabled instance with `nitro-cli`:

1. Build the enclave image:
   ```bash
   docker build -f infra/nitro/Dockerfile.enclave -t celltrace-enclave:latest .
   nitro-cli build-enclave --docker-uri celltrace-enclave:latest --output-file celltrace.eif
   ```
2. Record the returned `PCR0`, `PCR1`, and `PCR2` SHA-384 hex digests into `infra/nitro/enclave-spec.json` and bind your AWS KMS key policy to `kms:RecipientAttestation:PCR0`.
3. Terminate the enclave's `COSE_Sign1` attestation document inside a verifier holding the AWS Nitro Enclaves Root CA certificate (not reproducible outside AWS Nitro hardware).

## 4. External PostgreSQL 16+ Multi-Tenant RBAC (`infra/db/`)

Run against any managed or self-hosted PostgreSQL 16+ instance:

```bash
psql "$DATABASE_URL" -f infra/db/schema.sql
```

Always set `app.current_tenant_id` per transaction so Row-Level Security policies isolate OEM, carrier, recycler, and regulator tenant rows.

## 5. Cellular BMS IoT Gateway Authentication

Set a strong secret in the server environment before exposing `POST /api/iot/telemetry` externally:

```bash
CELLTRACE_IOT_INGEST_KEY=<strong-random-secret>
```
