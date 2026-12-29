import { createHash } from 'node:crypto';
import type { PilotBatteryRecord, PilotRunResult } from './pilot.ts';
import {
  analyzeBatteryIntelligence,
  CHEMISTRY_SPECS,
  detectChemistry,
  type BatteryIntelligenceReport,
} from './intelligence.ts';
import { evaluateComplianceRules } from './compliance.ts';
import { assessRecyclingAndSecondLife, type RecyclingAssessment } from './recycling.ts';
import type { MerkleProof } from './ledger.ts';

export type PassportRole = 'public' | 'regulator' | 'carrier' | 'recycler' | 'oem';

export interface DigitalBatteryPassport {
  passport_id: string;
  schema_version: string;
  access_role: PassportRole;
  battery_id: string;
  identity: {
    manufacturer: string;
    chemistry: string;
    chemistry_name: string;
    nominal_capacity_kwh: number;
    origin_state: string;
    destination_state: string;
    manifest_id: string;
  };
  verification: {
    signature_algorithm: string;
    signer_public_key: string;
    custody_hash: string;
    zk_mode: string;
    is_real_snark: boolean;
    merkle_block_height: number | null;
    merkle_root: string | null;
    merkle_proof_verified: boolean;
    merkle_proof: MerkleProof | null;
  };
  health_summary: {
    capacity_band: string;
    is_hazardous: boolean;
    is_eol: boolean;
    /** Exact telemetry only visible to authorized roles */
    exact_metrics: PilotBatteryRecord['soh'] | null;
  };
  intelligence: Partial<BatteryIntelligenceReport> & {
    risk_level: string;
    recommendation: string;
    confidence: string;
    limitations: string;
  };
  compliance: ReturnType<typeof evaluateComplianceRules>;
  recycling: RecyclingAssessment;
  custody_history: Array<{
    event: string;
    from_party: string;
    to_party: string;
    timestamp: string;
    proof_hash: string;
  }>;
  redacted_fields: string[];
  qr_payload: string;
  qr_matrix: boolean[][];
}

/**
 * Generates a deterministic 21×21 visual verification matrix encoding the passport ID digest
 * (with standard finder patterns) for compact display. For ISO-18004 scanner-grade QR output,
 * use a dedicated QR library in production.
 */
function buildDeterministicMatrix(payload: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = border || inner;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  const digest = createHash('sha256').update(payload, 'utf8').digest();
  let bitIdx = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      const byte = digest[Math.floor(bitIdx / 8) % digest.length];
      grid[r][c] = ((byte >> (bitIdx % 8)) & 1) === 1;
      bitIdx++;
    }
  }
  return grid;
}

export function buildDigitalBatteryPassport(
  run: PilotRunResult,
  record: PilotBatteryRecord,
  role: PassportRole = 'regulator'
): DigitalBatteryPassport {
  const chemistry = detectChemistry(record.serial);
  const spec = CHEMISTRY_SPECS[chemistry];
  const fullIntel = analyzeBatteryIntelligence(record.serial, record.soh, chemistry);
  const recycling = assessRecyclingAndSecondLife(record.serial, record.soh, chemistry, 75);
  const compliance = evaluateComplianceRules(
    record.soh,
    record.classification,
    Boolean(record.custody.hash),
    Boolean(record.zk_proof.commitment)
  );

  const ledgerEntries = run._ledger?.findAllEntriesByBatteryId(record.serial) ?? [];
  const latestLedgerLookup =
    ledgerEntries.length > 0 ? ledgerEntries[ledgerEntries.length - 1] : null;

  const redactedFields: string[] = [];
  const allowExactTelemetry = role === 'oem' || role === 'regulator' || role === 'recycler';
  const allowFullForecast = role === 'oem' || role === 'regulator' || role === 'recycler';

  if (!allowExactTelemetry) {
    redactedFields.push('exact_metrics (SoH %, resistance, temperature, cycles, voltage)');
  }
  if (!allowFullForecast) {
    redactedFields.push('degradation_forecast_12m', 'estimated_rul_cycles', 'anomalies');
  }

  const passportId = `DBP-${createHash('sha256')
    .update(`${run.report.pilot.manifest_id}:${record.serial}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase()}`;

  const qrPayload = `celltrace://passport/${passportId}?serial=${encodeURIComponent(
    record.serial
  )}&manifest=${encodeURIComponent(run.report.pilot.manifest_id)}`;

  const custodyHistory =
    ledgerEntries.length > 0
      ? ledgerEntries.map((item, idx) => {
          const data = item.entry.entry_type.data as {
            from_party: string;
            to_party: string;
            timestamp: string;
            hash: () => string;
          };
          return {
            event:
              idx === 0
                ? `CustodyTransfer (${data.from_party} → ${data.to_party})`
                : `CustodyHandoff #${idx + 1} (${data.from_party} → ${data.to_party})`,
            from_party: data.from_party,
            to_party: data.to_party,
            timestamp: data.timestamp,
            proof_hash: data.hash(),
          };
        })
      : [
          {
            event: `CustodyTransfer (${record.custody.from_party} → ${record.custody.to_party})`,
            from_party: record.custody.from_party,
            to_party: record.custody.to_party,
            timestamp: record.custody.timestamp,
            proof_hash: record.custody.hash,
          },
        ];

  return {
    passport_id: passportId,
    schema_version: '1.0.0',
    access_role: role,
    battery_id: record.serial,
    identity: {
      manufacturer: run.shipper,
      chemistry,
      chemistry_name: spec.name,
      nominal_capacity_kwh: 75,
      origin_state: record.classification.origin_state,
      destination_state: record.classification.destination_state,
      manifest_id: run.report.pilot.manifest_id,
    },
    verification: {
      signature_algorithm: record.custody.signature.algorithm ?? 'ed25519',
      signer_public_key: record.custody.signature.public_key_hex,
      custody_hash: latestLedgerLookup
        ? (latestLedgerLookup.entry.entry_type.data as { hash: () => string }).hash()
        : record.custody.hash,
      zk_mode: record.zk_proof.verification_mode ?? 'simulated_commitment',
      is_real_snark: Boolean(record.zk_proof.is_real_snark),
      merkle_block_height: latestLedgerLookup?.block_height ?? null,
      merkle_root: latestLedgerLookup?.merkle_proof.merkle_root ?? null,
      merkle_proof_verified: latestLedgerLookup?.merkle_verified ?? false,
      merkle_proof: latestLedgerLookup?.merkle_proof ?? null,
    },
    health_summary: {
      capacity_band: record.summary.capacity_band,
      is_hazardous: record.summary.is_hazardous,
      is_eol: record.summary.is_eol,
      exact_metrics: allowExactTelemetry ? record.soh : null,
    },
    intelligence: allowFullForecast
      ? fullIntel
      : {
          risk_level: fullIntel.risk_level,
          recommendation: fullIntel.recommendation,
          confidence: fullIntel.confidence,
          limitations: fullIntel.limitations,
        },
    compliance,
    recycling,
    custody_history: custodyHistory,
    redacted_fields: redactedFields,
    qr_payload: qrPayload,
    qr_matrix: buildDeterministicMatrix(qrPayload),
  };
}
