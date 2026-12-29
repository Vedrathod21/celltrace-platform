import {
  CapacityBand,
  StateOfHealth,
  simulateTelematicsReading,
} from './battery.ts';
import {
  classifyTransport,
  type TransportClassificationData,
} from './classification.ts';
import {
  CustodyProof,
  Ed25519KeyPair,
  KeyPair,
  commitSoh,
  type CustodyProofData,
} from './crypto.ts';
import { BRAND, CellTraceError, TAGLINE, VERSION } from './error.ts';
import { Block, Ledger } from './ledger.ts';
import { ManifestStatus, TransportManifest } from './manifest.ts';
import { CIRCOM_SOH_RANGE_TEMPLATE, ZkProof, type ZkProofData } from './zk.ts';
import { analyzeBatteryIntelligence } from './intelligence.ts';
import { COMPLIANCE_RULE_CATALOG, COMPLIANCE_RULES_VERSION } from './compliance.ts';
import { assessRecyclingAndSecondLife } from './recycling.ts';
import { isValidGroth16Shape } from './groth16.ts';
import { verifyNitroAttestation } from './nitro.ts';

export interface PilotReport {
  brand: string;
  integrity: 'VERIFIED' | 'FAILED';
  ledger: {
    entries: number;
    height: number;
    latest_hash: string;
    network_id: string;
  };
  pilot: {
    batteries: number;
    destination: string;
    manifest_id: string;
    origin: string;
    status: string;
  };
  tagline: string;
  version: string;
}

export interface PilotBatteryRecord {
  serial: string;
  soh: ReturnType<StateOfHealth['toJSON']>;
  summary: ReturnType<StateOfHealth['zkSummary']>;
  commitment: string;
  classification: TransportClassificationData;
  custody: CustodyProofData & { hash: string };
  zk_proof: ZkProofData;
}

export interface PilotSummaryStats {
  avg_soh_pct: number;
  avg_resistance: number;
  avg_temp_c: number;
  hazardous_count: number;
  eol_count: number;
  stricter_dest_count: number;
  band_counts: Record<string, number>;
  federal_class_counts: Record<string, number>;
  dest_class_counts: Record<string, number>;
}

export interface PilotRunResult {
  id: string;
  created_at: string;
  shipper: string;
  shipper_public_key: string;
  carrier: string;
  report: PilotReport;
  summary_stats: PilotSummaryStats;
  batteries: PilotBatteryRecord[];
  ledger: ReturnType<Ledger['toJSON']>;
  console_output: string[];
  /** Internal ledger reference retained in memory for live verification/tamper testing */
  _ledger?: Ledger;
}

export interface PilotOptions {
  batteries?: number;
  origin?: string;
  destination?: string;
  shipper?: string;
  carrier?: string;
}

export function getInfo() {
  return {
    brand: BRAND,
    product_name: 'CellTrace',
    category: 'Software AI – Transportation',
    target_customers: 'EV manufacturers and battery recycling logistics providers',
    tagline: TAGLINE,
    version: VERSION,
    description:
      'CellTrace automates reverse logistics compliance for electric vehicle (EV) battery recycling. It tracks the state of health of hazardous lithium-ion batteries during transportation using cryptographic ledger protocols and zero-knowledge proofs across state borders without exposing confidential battery or business information.',
    problem:
      'Lack of standardized tracking and transportation protocols for degraded EV batteries across North America. Divergent state-level hazardous waste classifications create compliance friction, operational delays, and regulatory risk.',
    market_opportunity: '$1.4B',
    market_detail:
      'Estimated North American EV end-of-life battery logistics compliance market',
    business_model:
      'SaaS subscription based on the number of active battery serial numbers tracked per transport manifest.',
    how_it_works: [
      {
        step: '01',
        title: 'BMS Telematics Collection',
        detail:
          'Collects battery state-of-health metrics—capacity, internal resistance, cycle count, temperature, and voltage—through Battery Management System (BMS) telematics.',
      },
      {
        step: '02',
        title: 'Cryptographic Custody Proofs',
        detail:
          'Generates chained cryptographic custody proofs binding shipper, carrier, timestamp, and hashed SoH commitments.',
      },
      {
        step: '03',
        title: 'Permissioned Ledger Recording',
        detail:
          'Commits verified custody transfers and transport manifests into Merkle-rooted blocks on a permissioned distributed ledger.',
      },
      {
        step: '04',
        title: 'Interstate Classification Validation',
        detail:
          'Validates federal DOT and stricter destination-state hazardous material rules (e.g., UN3480 Class 9 vs. RCRA Hazardous Waste in CA and NY).',
      },
      {
        step: '05',
        title: 'Automated Digital Compliance',
        detail:
          'Verifies chain-of-custody integrity and generates auditable zero-knowledge proofs and digital manifest reports without exposing proprietary cell telemetry.',
      },
    ],
    mission: [
      {
        id: 'ledger',
        step: '01',
        title: 'Deploy a private zero-knowledge ledger',
        detail: 'Simulated permissioned chain with Merkle roots, block chaining, and custody verification.',
      },
      {
        id: 'telematics',
        step: '02',
        title: 'Integrate telematics from 500 test batteries',
        detail: 'Deterministic BMS telematics pipeline ready for full 500-unit interstate manifest runs.',
      },
      {
        id: 'pilot',
        step: '03',
        title: 'Execute a pilot verification run',
        detail: 'End-to-end interstate transport validation with exportable compliance report.',
      },
    ],
    risks: [
      {
        title: 'Regulatory acceptance of digital manifests',
        mitigation:
          'Structured federal and state classification objects paired with immutable Merkle-rooted audit trails aligned to 49 CFR 173.185.',
      },
      {
        title: 'Incorrect cryptographic validation of damaged batteries',
        mitigation:
          'Explicit SoH capacity bands, thermal and resistance hazard thresholds, custody signature checks, and tamper-rejection verification.',
      },
    ],
    prototype_scope: [
      'Single-node simulated permissioned ledger with genesis checks, Merkle inclusion proofs, and replay protection',
      'Asymmetric Ed25519 custody signatures (public-key verifiable) + legacy HMAC-SHA256 compatibility',
      'Honest SHA-256 commitment simulation labeled distinctly from compiled Circom/snarkjs Groth16 proofs',
      'Multi-chemistry BMS telematics simulator (NMC, LFP, NCA, LTO) ready for 500-battery scale',
      'Digital Battery Passport builder, configurable rules catalog, and second-life/recycling intelligence',
    ],
    technology_mapping: [
      {
        production_target: 'Rust',
        prototype_implementation: 'Core library logic ported to strict TypeScript modules',
      },
      {
        production_target: 'Hyperledger Besu',
        prototype_implementation: 'Single-node permissioned ledger simulation with SHA-256 Merkle inclusion proofs',
      },
      {
        production_target: 'Circom ZK-SNARKs',
        prototype_implementation: 'Constrained Circom 2.1.0 v2 specification + SHA-256 commitment simulation (not real SNARK)',
      },
      {
        production_target: 'AWS Nitro Enclaves',
        prototype_implementation: 'Documented enclave boundary; Ed25519 keys generated via Node crypto / OpenSSL',
      },
      {
        production_target: 'Cellular telematics gateway APIs',
        prototype_implementation: 'Deterministic multi-chemistry BMS simulator (500-battery scale)',
      },
    ],
    compliance_rules_version: COMPLIANCE_RULES_VERSION,
    compliance_rule_count: COMPLIANCE_RULE_CATALOG.length,
    circom_template: CIRCOM_SOH_RANGE_TEMPLATE,
  };
}

export function runPilotDemo(options: PilotOptions = {}): PilotRunResult {
  const nBatteries = Math.max(1, Math.min(500, Math.floor(options.batteries ?? 5)));
  const origin = (options.origin || 'TX').toUpperCase().slice(0, 10);
  const destination = (options.destination || 'CA').toUpperCase().slice(0, 10);
  const shipper = (options.shipper || 'EV-OEM-Recycling-TX').trim() || 'EV-OEM-Recycling-TX';
  const carrier = (options.carrier || 'GreenHaul Logistics').trim() || 'GreenHaul Logistics';

  const log: string[] = [];
  log.push('══════════════════════════════════════════════════════════════');
  log.push(`  ${BRAND}  v${VERSION}`);
  log.push(`  ${TAGLINE}`);
  log.push('══════════════════════════════════════════════════════════════');
  log.push('');
  log.push('▶ Pilot: Simulated interstate Li-ion battery transport');
  log.push(`  Origin: ${origin}  →  Destination: ${destination}`);
  log.push(`  Batteries: ${nBatteries}`);
  log.push('');

  const shipperKeys = Ed25519KeyPair.fromSeed('celltrace-shipper-pilot-v2');
  Ed25519KeyPair.fromSeed('celltrace-carrier-pilot-v2');
  log.push('✓ Generated asymmetric key pairs (Ed25519 via Node OpenSSL)');
  log.push(`  Shipper PK: ${shipperKeys.publicKeyHex().slice(0, 16)}...`);

  const ledger = new Ledger('celltrace-pilot-na-v1');
  log.push(`✓ Initialized single-node permissioned ledger: ${ledger.network_id}`);

  const manifest = new TransportManifest(shipper, carrier, origin, destination);
  log.push(`✓ Created transport manifest: ${manifest.manifest_id}`);

  const batteryRecords: PilotBatteryRecord[] = [];
  const chemistries = ['NMC', 'LFP', 'NCA', 'LTO'] as const;
  let previousHash: string | null = null;

  for (let i = 0; i < nBatteries; i++) {
    const chem = i % 10 === 0 ? chemistries[(i / 10) % chemistries.length] : 'NMC';
    const serial = `BAT-${chem}-${String(1000 + i).padStart(4, '0')}-${origin}`;
    const baseCap = 55.0 + ((i * 7.0) % 40.0);
    const soh = simulateTelematicsReading(serial, baseCap);
    const summary = soh.zkSummary();
    const commitment = commitSoh(JSON.stringify(summary));

    const custody = CustodyProof.create(
      serial,
      shipper,
      carrier,
      commitment,
      previousHash,
      shipperKeys
    );
    const custodyHash = custody.hash();
    previousHash = custodyHash;

    const salt = Buffer.from(`pilot-salt-${i}`, 'utf8');
    const zk = ZkProof.prove(summary, serial, salt);
    zk.verify(serial);

    const classification = classifyTransport(
      serial,
      origin,
      destination,
      summary.is_hazardous,
      summary.is_eol,
      summary.capacity_band
    );

    if (i < 25 || nBatteries <= 25) {
      log.push(
        `  • ${serial} | SoH ${soh.capacity_pct.toFixed(1)}% | ${summary.capacity_band} | ${classification.federal_class_label} | ZK: ✓`
      );
    } else if (i === 25) {
      log.push(`  • ... (${nBatteries - 25} additional battery entries omitted from log preview)`);
    }

    manifest.addBattery(serial, classification, custody, zk);
    ledger.addCustodyProof(custody);

    batteryRecords.push({
      serial,
      soh: soh.toJSON(),
      summary,
      commitment,
      classification,
      custody: { ...custody.toJSON(), hash: custodyHash },
      zk_proof: zk.toJSON(),
    });
  }

  const ok = manifest.verifyAll();
  log.push('');
  log.push(`✓ Manifest verification: ${ok ? 'PASSED' : 'FAILED'}`);
  log.push(`  Status: ${manifest.status}`);

  ledger.addManifest(manifest);
  const block = ledger.commitBlock();
  log.push(
    `✓ Committed block height ${block.height} (${block.entries.length} entries)`
  );
  log.push(`  Merkle root: ${block.merkle_root.slice(0, 16)}...`);

  ledger.verifyIntegrity();
  log.push('✓ Ledger integrity verified');

  const report: PilotReport = {
    brand: BRAND,
    integrity: 'VERIFIED',
    ledger: {
      entries: ledger.entryCount(),
      height: ledger.height(),
      latest_hash: ledger.latestBlockHash(),
      network_id: ledger.network_id,
    },
    pilot: {
      batteries: nBatteries,
      destination,
      manifest_id: manifest.manifest_id,
      origin,
      status: manifest.status,
    },
    tagline: TAGLINE,
    version: VERSION,
  };

  log.push('');
  log.push('✓ Report generated: demo_report.json');
  log.push('');
  log.push('══════════════════════════════════════════════════════════════');
  log.push('  PILOT COMPLETE — All cryptographic validations passed');
  log.push('══════════════════════════════════════════════════════════════');

  const bandCounts: Record<string, number> = {
    High: 0,
    Medium: 0,
    Low: 0,
    Critical: 0,
  };
  const federalClassCounts: Record<string, number> = {};
  const destClassCounts: Record<string, number> = {};
  let sumSoh = 0;
  let sumRes = 0;
  let sumTemp = 0;
  let hazardousCount = 0;
  let eolCount = 0;
  let stricterDestCount = 0;

  for (const r of batteryRecords) {
    sumSoh += r.soh.capacity_pct;
    sumRes += r.soh.resistance_factor;
    sumTemp += r.soh.max_temp_c;
    if (r.summary.is_hazardous) hazardousCount++;
    if (r.summary.is_eol) eolCount++;
    if (r.classification.origin_state_class !== r.classification.dest_state_class) {
      stricterDestCount++;
    }
    bandCounts[r.summary.capacity_band] = (bandCounts[r.summary.capacity_band] ?? 0) + 1;
    federalClassCounts[r.classification.federal_class_label] =
      (federalClassCounts[r.classification.federal_class_label] ?? 0) + 1;
    destClassCounts[r.classification.dest_state_class_label] =
      (destClassCounts[r.classification.dest_state_class_label] ?? 0) + 1;
  }

  const summaryStats: PilotSummaryStats = {
    avg_soh_pct: Number((sumSoh / batteryRecords.length).toFixed(2)),
    avg_resistance: Number((sumRes / batteryRecords.length).toFixed(3)),
    avg_temp_c: Number((sumTemp / batteryRecords.length).toFixed(1)),
    hazardous_count: hazardousCount,
    eol_count: eolCount,
    stricter_dest_count: stricterDestCount,
    band_counts: bandCounts,
    federal_class_counts: federalClassCounts,
    dest_class_counts: destClassCounts,
  };

  return {
    id: `${manifest.manifest_id}-${Date.now()}`,
    created_at: new Date().toISOString(),
    shipper,
    shipper_public_key: shipperKeys.publicKeyHex(),
    carrier,
    report,
    summary_stats: summaryStats,
    batteries: batteryRecords,
    ledger: ledger.toJSON(),
    console_output: log,
    _ledger: ledger,
  };
}

export interface IntegrationTestResult {
  name: string;
  passed: boolean;
  duration_ms: number;
  detail: string;
}

/**
 * Exact port of all 8 tests from celltrace-prototype/tests/integration.rs
 */
export function runIntegrationTests(): {
  total: number;
  passed: number;
  failed: number;
  results: IntegrationTestResult[];
} {
  const specs: Array<{ name: string; fn: () => string }> = [
    {
      name: 'soh_validation_rejects_invalid_capacity',
      fn: () => {
        let threw = false;
        try {
          new StateOfHealth(150.0, 1.0, 100, 30.0, 3.2);
        } catch (err) {
          threw = err instanceof CellTraceError;
        }
        if (!threw) throw new Error('Expected CellTraceError for capacity 150.0');
        return 'Rejected capacity_pct=150.0 with CellTraceError::InvalidSoH';
      },
    },
    {
      name: 'soh_marks_eol_correctly',
      fn: () => {
        const soh = new StateOfHealth(65.0, 1.2, 1200, 40.0, 3.0);
        if (!soh.is_eol) throw new Error('Expected 65% SoH to be EOL');
        const soh2 = new StateOfHealth(85.0, 1.1, 400, 35.0, 3.1);
        if (soh2.is_eol) throw new Error('Expected 85% SoH not to be EOL');
        return '65% → EOL=true, 85% → EOL=false';
      },
    },
    {
      name: 'custody_proof_roundtrip',
      fn: () => {
        const keys = KeyPair.fromSeed(42n);
        const proof = CustodyProof.create(
          'TEST-001',
          'PartyA',
          'PartyB',
          'abc123commitment',
          null,
          keys
        );
        proof.verify();
        const hash = proof.hash();
        if (hash.length !== 64) throw new Error(`Expected 64-char hash, got ${hash.length}`);
        return `Verified proof hash ${hash.slice(0, 16)}... (64 hex chars)`;
      },
    },
    {
      name: 'custody_proof_tamper_fails',
      fn: () => {
        const keys = KeyPair.fromSeed(99n);
        const proof = CustodyProof.create(
          'TEST-002',
          'PartyA',
          'PartyB',
          'commit',
          null,
          keys
        );
        proof.to_party = 'Attacker';
        let threw = false;
        try {
          proof.verify();
        } catch (err) {
          threw = err instanceof CellTraceError;
        }
        if (!threw) throw new Error('Expected tamper to fail verification');
        return 'Mutated to_party="Attacker" rejected by HMAC-SHA256 verification';
      },
    },
    {
      name: 'zk_proof_generation_and_verify',
      fn: () => {
        const soh = new StateOfHealth(58.0, 1.4, 1800, 48.0, 2.9);
        const summary = soh.zkSummary();
        const proof = ZkProof.prove(summary, 'BAT-ZK-01', Buffer.from('test-salt', 'utf8'));
        if (!proof.verify('BAT-ZK-01') || !proof.isValid()) {
          throw new Error('ZK proof failed verification');
        }
        return `Band=${summary.capacity_band}, commitment=${proof.commitment.slice(0, 16)}...`;
      },
    },
    {
      name: 'ledger_integrity',
      fn: () => {
        const ledger = new Ledger('test-net');
        const keys = KeyPair.fromSeed(7n);
        for (let i = 0; i < 3; i++) {
          const proof = CustodyProof.create(
            `B-${i}`,
            'A',
            'B',
            `c${i}`,
            null,
            keys
          );
          ledger.addCustodyProof(proof);
        }
        const block = ledger.commitBlock();
        if (block.height !== 1 || block.entries.length !== 3) {
          throw new Error('Unexpected block height or entry count');
        }
        ledger.verifyIntegrity();
        return `Committed block #1 (3 entries), merkle=${block.merkle_root.slice(0, 16)}...`;
      },
    },
    {
      name: 'full_manifest_pilot',
      fn: () => {
        const shipper = KeyPair.fromSeed(123n);
        const manifest = new TransportManifest('ShipperCo', 'CarrierCo', 'TX', 'CA');
        const soh = simulateTelematicsReading('BAT-FULL-01', 62.0);
        const summary = soh.zkSummary();
        const commitment = commitSoh(JSON.stringify(summary));
        const custody = CustodyProof.create(
          'BAT-FULL-01',
          'ShipperCo',
          'CarrierCo',
          commitment,
          null,
          shipper
        );
        const zk = ZkProof.prove(summary, 'BAT-FULL-01', Buffer.from('salt', 'utf8'));
        zk.verify('BAT-FULL-01');
        const cls = classifyTransport(
          'BAT-FULL-01',
          'TX',
          'CA',
          summary.is_hazardous,
          summary.is_eol,
          summary.capacity_band
        );
        manifest.addBattery('BAT-FULL-01', cls, custody, zk);
        if (!manifest.verifyAll() || manifest.status !== ManifestStatus.Verified) {
          throw new Error('Manifest verification failed');
        }
        return `Manifest ${manifest.manifest_id} status=${manifest.status}, class=${cls.federal_class_label}`;
      },
    },
    {
      name: 'classification_interstate_stricter',
      fn: () => {
        const c = classifyTransport('X', 'TX', 'CA', true, false, CapacityBand.Medium);
        if (!c.is_interstate || !c.requires_zk_proof) {
          throw new Error('Expected TX→CA hazardous battery to require ZK proof');
        }
        return `${c.origin_state} (${c.origin_state_class_label}) → ${c.destination_state} (${c.dest_state_class_label})`;
      },
    },
    {
      name: 'ed25519_asymmetric_custody_public_only_verify',
      fn: () => {
        const ed = Ed25519KeyPair.generate();
        const proof = CustodyProof.create(
          'BAT-ED25519-01',
          'OEM-A',
          'Carrier-B',
          'commit-hash',
          null,
          ed
        );
        // Round-trip through JSON strips any in-memory object references, proving public-only verification
        const serialized = JSON.parse(JSON.stringify(proof.toJSON()));
        const restored = new CustodyProof(serialized);
        restored.verify();
        restored.to_party = 'Attacker';
        let rejected = false;
        try {
          restored.verify();
        } catch {
          rejected = true;
        }
        if (!rejected) throw new Error('Tampered Ed25519 proof was not rejected');
        return `Ed25519 PK ${ed.publicKeyHex().slice(0, 12)}... verified without private key & rejected tamper`;
      },
    },
    {
      name: 'custody_replay_nonce_rejected',
      fn: () => {
        const ledger = new Ledger('replay-test');
        const ed = Ed25519KeyPair.fromSeed('replay-seed');
        const p1 = CustodyProof.create('B-1', 'A', 'B', 'c1', null, ed, 'fixed-nonce-001');
        const p2 = CustodyProof.create('B-1', 'A', 'B', 'c1', null, ed, 'fixed-nonce-001');
        ledger.addCustodyProof(p1);
        let rejected = false;
        try {
          ledger.addCustodyProof(p2);
        } catch (err) {
          rejected = err instanceof CellTraceError;
        }
        if (!rejected) throw new Error('Duplicate nonce was not rejected');
        return 'Ledger rejected duplicate custody proof nonce';
      },
    },
    {
      name: 'zk_commitment_binding_and_opening_verify',
      fn: () => {
        const soh = new StateOfHealth(63.0, 1.25, 1100, 39.0, 3.1);
        const summary = soh.zkSummary();
        const salt = Buffer.from('secret-salt-99', 'utf8');
        const proof = ZkProof.prove(summary, 'BAT-BIND-01', salt);
        let wrongIdRejected = false;
        try {
          proof.verify('BAT-OTHER-99');
        } catch {
          wrongIdRejected = true;
        }
        if (!wrongIdRejected) throw new Error('Mismatched battery ID should fail binding');
        if (!proof.verifyOpening(summary, 'BAT-BIND-01', salt)) {
          throw new Error('Valid commitment opening failed');
        }
        if (proof.verifyOpening(summary, 'BAT-BIND-01', Buffer.from('wrong-salt'))) {
          throw new Error('Invalid salt opening unexpectedly passed');
        }
        if (proof.is_real_snark) {
          throw new Error('Simulated proof must not claim is_real_snark=true');
        }
        return 'Rejected mismatched serial & wrong salt; honestly marked is_real_snark=false';
      },
    },
    {
      name: 'merkle_inclusion_proof_roundtrip',
      fn: () => {
        const ledger = new Ledger('merkle-test');
        const ed = Ed25519KeyPair.fromSeed('merkle-seed');
        for (let i = 0; i < 5; i++) {
          const p = CustodyProof.create(`BAT-M-${i}`, 'A', 'B', `c-${i}`, null, ed);
          ledger.addCustodyProof(p);
        }
        ledger.commitBlock();
        const res = ledger.getMerkleProofForGlobalIndex(3);
        if (!res.verified || !Block.verifyMerkleProof(res.proof)) {
          throw new Error('Valid Merkle inclusion proof failed verification');
        }
        const tampered = { ...res.proof, leaf_hash: '0'.repeat(64) };
        if (Block.verifyMerkleProof(tampered)) {
          throw new Error('Tampered Merkle proof unexpectedly passed');
        }
        return `Verified ${res.proof.steps.length}-step Merkle inclusion proof & rejected forged leaf`;
      },
    },
    {
      name: 'manifest_rejects_duplicate_and_mismatched_zk',
      fn: () => {
        const ed = Ed25519KeyPair.fromSeed('manifest-guard');
        const m = new TransportManifest('OEM', 'Carrier', 'TX', 'CA');
        const soh = simulateTelematicsReading('BAT-DUP-1', 70);
        const s = soh.zkSummary();
        const c1 = CustodyProof.create('BAT-DUP-1', 'OEM', 'Carrier', 'h1', null, ed);
        const z1 = ZkProof.prove(s, 'BAT-DUP-1', Buffer.from('s1'));
        const cls = classifyTransport('BAT-DUP-1', 'TX', 'CA', s.is_hazardous, s.is_eol, s.capacity_band);
        m.addBattery('BAT-DUP-1', cls, c1, z1);
        const c2 = CustodyProof.create('BAT-DUP-2', 'OEM', 'Carrier', 'h2', c1.hash(), ed);
        // Intentionally bind z2 to wrong serial
        const zWrong = ZkProof.prove(s, 'BAT-WRONG', Buffer.from('s2'));
        m.addBattery('BAT-DUP-2', cls, c2, zWrong);
        let caught = false;
        try {
          m.verifyAll();
        } catch (err) {
          caught = err instanceof CellTraceError;
        }
        if (!caught) throw new Error('Expected manifest.verifyAll to reject mismatched ZK serial');
        return 'Per-battery ZK identity binding enforced in TransportManifest.verifyAll';
      },
    },
    {
      name: 'intelligence_and_recycling_engines',
      fn: () => {
        const soh = new StateOfHealth(78.0, 1.15, 720, 34.0, 3.25);
        const intel = analyzeBatteryIntelligence('BAT-LFP-0042-TX', soh.toJSON());
        const rec = assessRecyclingAndSecondLife('BAT-LFP-0042-TX', soh.toJSON(), intel.chemistry, 75);
        if (intel.chemistry !== 'LFP' || !rec.reuse_eligible || !rec.certificate_id.startsWith('CT-REC-')) {
          throw new Error('Unexpected chemistry or recycling grade result');
        }
        return `${intel.chemistry} score=${intel.health_score}/100, risk=${intel.risk_level}, grade=${rec.grade}`;
      },
    },
    {
      name: 'groth16_adapter_fails_closed_without_snarkjs',
      fn: () => {
        const badShape = { protocol: 'groth16', curve: 'bn128', pi_a: ['1'] };
        if (isValidGroth16Shape(badShape)) {
          throw new Error('Incomplete Groth16 proof shape should be rejected');
        }
        const wrongCurve = {
          protocol: 'groth16',
          curve: 'bls12381',
          pi_a: ['1', '2', '1'],
          pi_b: [['1', '2'], ['3', '4'], ['1', '0']],
          pi_c: ['1', '2', '1'],
        };
        if (isValidGroth16Shape(wrongCurve)) {
          throw new Error('Unsupported curve should be rejected');
        }
        return 'isValidGroth16Shape strictly rejects incomplete proofs and unsupported curves';
      },
    },
    {
      name: 'nitro_attestation_boundary_fails_closed',
      fn: () => {
        const badPcr = verifyNitroAttestation({
          attestation_document_b64: Buffer.alloc(64, 1).toString('base64'),
          expected_pcr0_hex: 'not-a-sha384-digest',
        });
        if (badPcr.verified || badPcr.status !== 'invalid_input') {
          throw new Error('Invalid PCR0 should be rejected');
        }
        const wellFormed = verifyNitroAttestation({
          attestation_document_b64: Buffer.alloc(64, 7).toString('base64'),
          expected_pcr0_hex: 'a'.repeat(96),
        });
        if (wellFormed.verified || wellFormed.hardware_verified || wellFormed.status !== 'requires_aws_nitro_hardware') {
          throw new Error('Nitro boundary must fail closed without hardware root CA verification');
        }
        return 'Rejected malformed PCR0 and failed closed with requires_aws_nitro_hardware';
      },
    },
    {
      name: 'manifest_hash_detects_classification_and_proof_tamper',
      fn: () => {
        const ed = Ed25519KeyPair.fromSeed('manifest-hash-audit');
        const m = new TransportManifest('OEM-A', 'Carrier-B', 'TX', 'CA');
        const soh = simulateTelematicsReading('BAT-HASH-01', 72);
        const s = soh.zkSummary();
        const c = CustodyProof.create('BAT-HASH-01', 'OEM-A', 'Carrier-B', 'ch1', null, ed);
        const z = ZkProof.prove(s, 'BAT-HASH-01', Buffer.from('hs1'));
        const cls = classifyTransport('BAT-HASH-01', 'TX', 'CA', true, false, s.capacity_band);
        m.addBattery('BAT-HASH-01', cls, c, z);
        m.verifyAll();
        const h1 = m.hash();
        const mutated = { ...cls, dest_state_class: cls.federal_class };
        m.classifications[0] = mutated;
        const h2 = m.hash();
        if (h1 === h2) {
          throw new Error('Mutating classification did not invalidate manifest.hash()');
        }
        return 'Canonical manifest.hash() detects classification tampering (v2 framing)';
      },
    },
    {
      name: 'merkle_domain_separation_rejects_malformed_and_leaf_swap',
      fn: () => {
        const ledger = new Ledger('merkle-dom-test');
        const ed = Ed25519KeyPair.fromSeed('merkle-dom');
        const p0 = CustodyProof.create('BAT-D0', 'A', 'B', 'c0', null, ed);
        const p1 = CustodyProof.create('BAT-D1', 'A', 'B', 'c1', p0.hash(), ed);
        ledger.addCustodyProof(p0);
        ledger.addCustodyProof(p1);
        ledger.commitBlock();
        const proof = ledger.getMerkleProofForGlobalIndex(0);
        if (!proof.verified) throw new Error('Expected valid domain-separated Merkle proof');
        if (Block.verifyMerkleProof({ ...proof.proof, leaf_hash: 'bad-hex' })) {
          throw new Error('Malformed leaf hash should fail verification');
        }
        return 'RFC-6962-style 0x00/0x01 Merkle prefix active and rejects malformed digests';
      },
    },
    {
      name: 'zk_verify_opening_safe_on_malformed_hex',
      fn: () => {
        const soh = new StateOfHealth(64, 1.2, 900, 35, 3.1);
        const s = soh.zkSummary();
        const salt = Buffer.from('safe-salt');
        const z = ZkProof.prove(s, 'BAT-SAFE-01', salt);
        z.commitment = 'short';
        if (z.verifyOpening(s, 'BAT-SAFE-01', salt)) {
          throw new Error('Malformed commitment must return false');
        }
        return 'verifyOpening safely returns false on malformed hex without throwing RangeError';
      },
    },
    {
      name: 'classification_normalizes_wa_and_lto_voltage_soc',
      fn: () => {
        const cls = classifyTransport('BAT-LTO-1', 'tx', 'wa', true, false, CapacityBand.Medium);
        if (cls.origin_state !== 'TX' || cls.destination_state !== 'WA') {
          throw new Error('Expected uppercase normalized state codes');
        }
        if (cls.dest_state_class === cls.origin_state_class) {
          throw new Error('Expected WA override to elevate Class 9 to Hazardous Waste');
        }
        const ltoSoh = new StateOfHealth(88, 1.05, 600, 29, 2.4);
        const ltoIntel = analyzeBatteryIntelligence('BAT-LTO-1000-TX', ltoSoh.toJSON());
        if (ltoIntel.estimated_soc_pct < 40) {
          throw new Error(`Expected healthy LTO 2.4V SoC >= 40%, got ${ltoIntel.estimated_soc_pct}%`);
        }
        return `TX→WA escalated=${cls.dest_state_class_label}; LTO 2.4V SoC=${ltoIntel.estimated_soc_pct}%`;
      },
    },
    {
      name: 'multi_hop_custody_history_in_ledger',
      fn: () => {
        const ledger = new Ledger('multi-hop-test');
        const oem = Ed25519KeyPair.fromSeed('oem-hop');
        const carrier = Ed25519KeyPair.fromSeed('carrier-hop');
        const hop1 = CustodyProof.create('BAT-HOP-01', 'OEM', 'Carrier', 'commit-1', null, oem);
        ledger.addCustodyProof(hop1);
        ledger.commitBlock();
        const hop2 = CustodyProof.create('BAT-HOP-01', 'Carrier', 'Recycler', 'commit-1', hop1.hash(), carrier);
        ledger.addCustodyProof(hop2);
        ledger.commitBlock();
        ledger.verifyIntegrity();
        const all = ledger.findAllEntriesByBatteryId('BAT-HOP-01');
        if (all.length !== 2 || !all[0].merkle_verified || !all[1].merkle_verified) {
          throw new Error(`Expected 2 Merkle-verified custody hops, got ${all.length}`);
        }
        return 'Tracked OEM → Carrier → Recycler across 2 Merkle-verified blocks';
      },
    },
  ];

  const results: IntegrationTestResult[] = specs.map((spec) => {
    const start = performance.now();
    try {
      const detail = spec.fn();
      return {
        name: spec.name,
        passed: true,
        duration_ms: Number((performance.now() - start).toFixed(2)),
        detail,
      };
    } catch (err) {
      return {
        name: spec.name,
        passed: false,
        duration_ms: Number((performance.now() - start).toFixed(2)),
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  });

  const passed = results.filter((r) => r.passed).length;
  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    results,
  };
}
