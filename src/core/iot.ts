import crypto from 'node:crypto';
import { StateOfHealth } from './battery.ts';
import { classifyTransport, type TransportClassificationData } from './classification.ts';
import { commitSoh, CustodyProof, Ed25519KeyPair } from './crypto.ts';
import { analyzeBatteryIntelligence, type BatteryIntelligenceReport } from './intelligence.ts';
import { Ledger } from './ledger.ts';
import { ZkProof, type ZkProofData } from './zk.ts';
import { getCompiledContractInfo } from './besu.ts';

export interface IotTelemetryInput {
  serial: string;
  device_id?: string;
  nonce?: string;
  capacity_pct: number;
  resistance_factor: number;
  cycle_count: number;
  max_temp_c: number;
  min_voltage: number;
  origin?: string;
  destination?: string;
  shipper?: string;
  carrier?: string;
  gps_lat?: number;
  gps_lng?: number;
}

export interface IotIngestedRecord {
  id: string;
  received_at: string;
  device_id: string;
  nonce: string;
  serial: string;
  origin: string;
  destination: string;
  gps: { lat: number; lng: number } | null;
  soh: ReturnType<StateOfHealth['toJSON']>;
  summary: ReturnType<StateOfHealth['zkSummary']>;
  commitment: string;
  intelligence: BatteryIntelligenceReport;
  classification: TransportClassificationData;
  custody_hash: string;
  signer_public_key: string;
  ledger_block_height: number;
  ledger_merkle_root: string;
  zk_proof: ZkProofData;
}

export interface InfraComponentStatus {
  id: string;
  name: string;
  mode: 'live_runtime' | 'external_deployment_ready';
  summary: string;
  artifact_path: string | null;
  endpoint: string | null;
}

const MAX_RETAINED_READINGS = 200;
const MAX_RETAINED_NONCES = 10_000;
const iotKeys = Ed25519KeyPair.fromSeed('celltrace-iot-gateway-ed25519-v1');
const iotLedger = new Ledger('celltrace-iot-live-v1');
const iotNonces = new Set<string>();
const iotNonceOrder: string[] = [];
const iotReadings: IotIngestedRecord[] = [];

export function verifyIotIngestKey(
  authHeader: string | undefined,
  apiKeyHeader: string | undefined
): { authorized: boolean; key_configured: boolean; reason?: string } {
  const configured = (process.env.CELLTRACE_IOT_INGEST_KEY ?? '').trim();
  if (!configured) {
    return { authorized: true, key_configured: false };
  }

  let supplied = '';
  if (typeof apiKeyHeader === 'string' && apiKeyHeader.trim()) {
    supplied = apiKeyHeader.trim();
  } else if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    supplied = authHeader.slice(7).trim();
  }

  if (!supplied) {
    return {
      authorized: false,
      key_configured: true,
      reason: 'Missing Authorization Bearer token or x-api-key header.',
    };
  }

  const a = Buffer.from(supplied, 'utf8');
  const b = Buffer.from(configured, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return {
      authorized: false,
      key_configured: true,
      reason: 'Invalid IoT ingest API key.',
    };
  }

  return { authorized: true, key_configured: true };
}

export function ingestIotTelemetry(raw: Partial<IotTelemetryInput>): IotIngestedRecord {
  const serial = String(raw.serial ?? '').trim().slice(0, 64);
  if (!/^[A-Za-z0-9._-]{3,64}$/.test(serial)) {
    throw new Error('serial must be 3–64 alphanumeric, dash, underscore, or dot characters');
  }

  const deviceId = String(raw.device_id ?? 'gw-cellular-01').trim().slice(0, 64);
  if (!/^[A-Za-z0-9._-]{2,64}$/.test(deviceId)) {
    throw new Error('device_id must be 2–64 alphanumeric, dash, underscore, or dot characters');
  }

  const nonce =
    typeof raw.nonce === 'string' && raw.nonce.trim()
      ? raw.nonce.trim().slice(0, 128)
      : crypto.randomBytes(16).toString('hex');

  if (iotNonces.has(nonce)) {
    throw new Error(`Replay rejected: nonce "${nonce}" has already been ingested`);
  }

  const capacityPct = Number(raw.capacity_pct);
  const resistanceFactor = Number(raw.resistance_factor);
  const cycleCount = Number(raw.cycle_count);
  const maxTempC = Number(raw.max_temp_c);
  const minVoltage = Number(raw.min_voltage);

  if (!Number.isFinite(capacityPct) || capacityPct < 0 || capacityPct > 100) {
    throw new Error('capacity_pct must be between 0 and 100');
  }
  if (!Number.isFinite(resistanceFactor) || resistanceFactor <= 0 || resistanceFactor > 20) {
    throw new Error('resistance_factor must be greater than 0 and at most 20');
  }
  if (!Number.isInteger(cycleCount) || cycleCount < 0 || cycleCount > 100_000) {
    throw new Error('cycle_count must be an integer between 0 and 100000');
  }
  if (!Number.isFinite(maxTempC) || maxTempC < -50 || maxTempC > 150) {
    throw new Error('max_temp_c must be between -50 and 150');
  }
  if (!Number.isFinite(minVoltage) || minVoltage < 0 || minVoltage > 10) {
    throw new Error('min_voltage must be between 0 and 10');
  }

  const origin = String(raw.origin ?? 'TX').trim().toUpperCase().slice(0, 10);
  const destination = String(raw.destination ?? 'CA').trim().toUpperCase().slice(0, 10);
  if (!/^[A-Z]{2,10}$/.test(origin) || !/^[A-Z]{2,10}$/.test(destination)) {
    throw new Error('origin and destination must be valid 2–10 letter region codes');
  }

  const shipper = String(raw.shipper ?? 'IoT-Field-Gateway').trim().slice(0, 80) || 'IoT-Field-Gateway';
  const carrier = String(raw.carrier ?? 'GreenHaul Logistics').trim().slice(0, 80) || 'GreenHaul Logistics';

  let gps: { lat: number; lng: number } | null = null;
  if (raw.gps_lat !== undefined && raw.gps_lng !== undefined) {
    const lat = Number(raw.gps_lat);
    const lng = Number(raw.gps_lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw new Error('gps_lat/gps_lng must be valid decimal coordinates');
    }
    gps = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
  }

  const soh = new StateOfHealth(capacityPct, resistanceFactor, cycleCount, maxTempC, minVoltage);
  const summary = soh.zkSummary();
  const commitment = commitSoh(JSON.stringify(summary));
  const zk = ZkProof.prove(summary, serial, crypto.randomBytes(16));
  zk.verify(serial);

  const classification = classifyTransport(
    serial,
    origin,
    destination,
    summary.is_hazardous,
    summary.is_eol,
    summary.capacity_band
  );
  const intelligence = analyzeBatteryIntelligence(serial, soh.toJSON());

  const prevHash = iotReadings.length > 0 ? iotReadings[0].custody_hash : null;
  const custody = CustodyProof.create(serial, shipper, carrier, commitment, prevHash, iotKeys, nonce);
  custody.verify();

  iotLedger.addCustodyProof(custody);
  const block = iotLedger.commitBlock();
  iotNonces.add(nonce);
  iotNonceOrder.push(nonce);
  if (iotNonceOrder.length > MAX_RETAINED_NONCES) {
    const evicted = iotNonceOrder.shift();
    if (evicted) iotNonces.delete(evicted);
  }

  const record: IotIngestedRecord = {
    id: `iot-${block.height}-${nonce.slice(0, 8)}`,
    received_at: new Date().toISOString(),
    device_id: deviceId,
    nonce,
    serial,
    origin,
    destination,
    gps,
    soh: soh.toJSON(),
    summary,
    commitment,
    intelligence,
    classification,
    custody_hash: custody.hash(),
    signer_public_key: iotKeys.publicKeyHex(),
    ledger_block_height: block.height,
    ledger_merkle_root: block.merkle_root,
    zk_proof: zk.toJSON(),
  };

  iotReadings.unshift(record);
  if (iotReadings.length > MAX_RETAINED_READINGS) {
    iotReadings.pop();
  }

  return record;
}

export function getIotReadingsSnapshot() {
  return {
    network_id: iotLedger.network_id,
    ledger_height: iotLedger.height(),
    total_ingested: iotLedger.entryCount(),
    auth_key_configured: Boolean((process.env.CELLTRACE_IOT_INGEST_KEY ?? '').trim()),
    gateway_public_key: iotKeys.publicKeyHex(),
    readings: iotReadings,
  };
}

export function getInfraStatus(snarkjsInstalled = false): InfraComponentStatus[] {
  const iotKeySet = Boolean((process.env.CELLTRACE_IOT_INGEST_KEY ?? '').trim());
  const besuRpcSet = Boolean((process.env.BESU_RPC_URL ?? '').trim());
  const contractInfo = getCompiledContractInfo();
  return [
    {
      id: 'ed25519',
      name: 'Ed25519 Custody Signatures',
      mode: 'live_runtime',
      summary: 'Native Node OpenSSL asymmetric signing with public-key-only verification and replay nonce protection.',
      artifact_path: 'src/core/crypto.ts',
      endpoint: '/api/verify',
    },
    {
      id: 'merkle-ledger',
      name: 'Merkle-Rooted Ledger & Inclusion Proofs',
      mode: 'live_runtime',
      summary: 'Single-node integrity validation, block linking, data-hash verification, and per-entry Merkle proofs.',
      artifact_path: 'src/core/ledger.ts',
      endpoint: '/api/ledger/merkle-proof',
    },
    {
      id: 'iot-gateway',
      name: 'Cellular BMS IoT Ingestion API',
      mode: 'live_runtime',
      summary: iotKeySet
        ? 'Live POST endpoint accepting BMS frames with timing-safe API key authentication and replay protection.'
        : 'Live POST endpoint active (ephemeral memory). Set CELLTRACE_IOT_INGEST_KEY in .env to enforce API key auth.',
      artifact_path: 'src/core/iot.ts',
      endpoint: '/api/iot/telemetry',
    },
    {
      id: 'groth16',
      name: 'Groth16 BN128 Verifier (snarkjs + Circom v2)',
      mode: snarkjsInstalled ? 'live_runtime' : 'external_deployment_ready',
      summary: snarkjsInstalled
        ? 'snarkjs pairing verifier is installed and live at POST /api/zk/verify-groth16. Compiling soh_range_v2.circom and running the trusted setup ceremony require the external circom Rust CLI.'
        : 'Constrained Circom 2.1.0 v2 circuit and setup script ready. Verifier adapter fails closed until snarkjs and verification_key.json are installed.',
      artifact_path: 'infra/zk/soh_range_v2.circom',
      endpoint: '/api/zk/verify-groth16',
    },
    {
      id: 'besu-contract',
      name: 'CellTraceLedger Smart Contract (Solidity)',
      mode: contractInfo.compiled ? 'live_runtime' : 'external_deployment_ready',
      summary: contractInfo.compiled
        ? `Compiled with solc ${contractInfo.compiler ?? ''} (${contractInfo.bytecode_bytes} bytes bytecode, ${contractInfo.abi_entries} ABI entries). Ready to deploy onto Besu QBFT.`
        : 'Solidity anchoring contract ready to compile with node infra/besu/compile.mjs.',
      artifact_path: contractInfo.artifact_path,
      endpoint: '/api/besu/status',
    },
    {
      id: 'besu',
      name: 'Hyperledger Besu QBFT Multi-Node Consensus',
      mode: 'external_deployment_ready',
      summary: besuRpcSet
        ? 'BESU_RPC_URL is configured; use GET /api/besu/status to probe live chain ID, block height, and QBFT validator count.'
        : '4-validator Docker Compose and QBFT genesis template ready. Multi-node consensus requires an external Docker/Kubernetes host.',
      artifact_path: 'infra/besu/docker-compose.yml',
      endpoint: '/api/besu/status',
    },
    {
      id: 'nitro',
      name: 'AWS Nitro Enclave Attestation',
      mode: 'external_deployment_ready',
      summary: 'Enclave Dockerfile, PCR spec, and CBOR/PCR validator ready. COSE_Sign1 Root CA signature verification requires AWS EC2 Nitro hardware.',
      artifact_path: 'infra/nitro/enclave-spec.json',
      endpoint: '/api/nitro/verify-attestation',
    },
    {
      id: 'postgres-rbac',
      name: 'PostgreSQL Multi-Tenant RBAC Persistence',
      mode: 'external_deployment_ready',
      summary: 'Normalized schema with organizations, roles, memberships, telemetry, manifests, proofs, ledger anchors, and Row-Level Security policies ready for any external PostgreSQL 16+ host.',
      artifact_path: 'infra/db/schema.sql',
      endpoint: null,
    },
  ];
}
