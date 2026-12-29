import { createHash, timingSafeEqual } from 'node:crypto';
import type { CapacityBand, ZkSoHSummary } from './battery.ts';
import { CellTraceError } from './error.ts';

export interface ZkCircuit {
  name: string;
  version: string;
  proving_system: string;
  status: 'template_only' | 'compiled';
}

export function sohRangeProofCircuit(): ZkCircuit {
  return {
    name: 'soh_range_and_hazard',
    version: '2.0.0-draft',
    proving_system: 'Groth16 (Circom 2.1.0 target; commitment simulation active in runtime)',
    status: 'template_only',
  };
}

export interface ZkPublicInputs {
  capacity_band: CapacityBand;
  is_hazardous: boolean;
  is_eol: boolean;
  battery_commitment: string;
}

export interface ZkProofData {
  circuit: string;
  circuit_version?: string;
  verification_mode?: 'simulated_commitment' | 'groth16_verified';
  is_real_snark?: boolean;
  public_inputs: ZkPublicInputs;
  proof_bytes: number[];
  proof_hex: string;
  commitment: string;
  /**
   * Honest verification semantics:
   * - `commitment_checked` means structural + battery-binding format checked in simulation.
   * - `verified` is retained for backward compatibility with existing UI/API consumers when
   *   simulation checks succeed, while `is_real_snark: false` explicitly discloses that no
   *   Groth16/PLONK pairing verification has occurred in this runtime.
   */
  verified: boolean;
  verification_note?: string;
}

/**
 * Privacy-preserving commitment + simulated proof layer for CellTrace.
 * IMPORTANT: SHA-256 commitments are NOT Zero-Knowledge SNARKs.
 * Full Groth16/PLONK verification requires compiling `soh_range.circom` with `circom`
 * and generating/verifying proofs via `snarkjs` against a trusted setup verification key.
 */
export class ZkProof implements ZkProofData {
  public circuit: string;
  public circuit_version: string;
  public verification_mode: 'simulated_commitment' | 'groth16_verified';
  public is_real_snark: boolean;
  public public_inputs: ZkPublicInputs;
  public proof_bytes: number[];
  public proof_hex: string;
  public commitment: string;
  public verified: boolean;
  public verification_note: string;
  private boundBatteryIdHash?: string;

  constructor(data: ZkProofData, boundBatteryIdHash?: string) {
    this.circuit = data.circuit;
    this.circuit_version = data.circuit_version ?? '1.0.0-sim';
    this.verification_mode = data.verification_mode ?? 'simulated_commitment';
    this.is_real_snark = data.is_real_snark ?? false;
    this.public_inputs = data.public_inputs;
    this.proof_bytes = data.proof_bytes;
    this.proof_hex = data.proof_hex;
    this.commitment = data.commitment;
    this.verified = data.verified;
    this.verification_note =
      data.verification_note ??
      'Simulated SHA-256 commitment (not a compiled Groth16/PLONK ZK-SNARK proof).';
    this.boundBatteryIdHash = boundBatteryIdHash;
  }

  static computeCommitment(
    summary: ZkSoHSummary,
    batteryId: string,
    privateSalt: Buffer
  ): string {
    return createHash('sha256')
      .update(batteryId, 'utf8')
      .update('|')
      .update(summary.capacity_band, 'utf8')
      .update(Buffer.from([summary.is_hazardous ? 1 : 0]))
      .update(Buffer.from([summary.is_eol ? 1 : 0]))
      .update('|')
      .update(privateSalt)
      .digest('hex');
  }

  static prove(
    summary: ZkSoHSummary,
    batteryId: string,
    privateSalt: Buffer
  ): ZkProof {
    if (!batteryId.trim()) {
      throw CellTraceError.zkVerificationFailed('batteryId must not be empty');
    }
    const commitment = ZkProof.computeCommitment(summary, batteryId, privateSalt);

    const proofBuf = createHash('sha256')
      .update('celltrace-zk-sim-commitment-v2')
      .update(commitment, 'utf8')
      .update(privateSalt)
      .digest();

    const batteryHash = createHash('sha256')
      .update(batteryId, 'utf8')
      .digest('hex');

    return new ZkProof(
      {
        circuit: 'soh_range_and_hazard',
        circuit_version: '1.0.0-sim',
        verification_mode: 'simulated_commitment',
        is_real_snark: false,
        public_inputs: {
          capacity_band: summary.capacity_band,
          is_hazardous: summary.is_hazardous,
          is_eol: summary.is_eol,
          battery_commitment: commitment,
        },
        proof_bytes: Array.from(proofBuf),
        proof_hex: proofBuf.toString('hex'),
        commitment,
        verified: false,
        verification_note:
          'Simulated SHA-256 commitment pending Circom/snarkjs Groth16 circuit compilation.',
      },
      batteryHash
    );
  }

  /**
   * Verifies structural integrity, hex-commitment consistency, and battery ID binding
   * in the simulated commitment mode. Rejects mismatched battery IDs or tampered proof bytes.
   */
  public verify(expectedBatteryId: string): boolean {
    if (this.proof_bytes.length !== 32) {
      throw CellTraceError.zkVerificationFailed('invalid proof length');
    }
    if (!/^[a-f0-9]{64}$/i.test(this.commitment)) {
      throw CellTraceError.zkVerificationFailed('invalid commitment format');
    }
    if (this.public_inputs.battery_commitment !== this.commitment) {
      throw CellTraceError.zkVerificationFailed('public input commitment mismatch');
    }
    if (this.proof_hex !== Buffer.from(this.proof_bytes).toString('hex')) {
      throw CellTraceError.zkVerificationFailed('proof hex/bytes mismatch');
    }
    if (this.boundBatteryIdHash) {
      const actualHash = createHash('sha256')
        .update(expectedBatteryId, 'utf8')
        .digest('hex');
      const a = Buffer.from(actualHash, 'hex');
      const b = Buffer.from(this.boundBatteryIdHash, 'hex');
      if (a.length !== b.length || !timingSafeEqual(a, b)) {
        throw CellTraceError.zkVerificationFailed(
          `battery identity binding mismatch for ${expectedBatteryId}`
        );
      }
    }
    this.verified = true;
    return true;
  }

  /**
   * Cryptographically verifies that the commitment opens to the claimed summary + salt.
   */
  public verifyOpening(
    summary: ZkSoHSummary,
    batteryId: string,
    privateSalt: Buffer
  ): boolean {
    if (!/^[a-f0-9]{64}$/i.test(this.commitment) || this.proof_bytes.length !== 32) {
      return false;
    }
    const recomputed = ZkProof.computeCommitment(summary, batteryId, privateSalt);
    const recomputedProof = createHash('sha256')
      .update('celltrace-zk-sim-commitment-v2')
      .update(recomputed, 'utf8')
      .update(privateSalt)
      .digest();

    const aCommit = Buffer.from(recomputed, 'hex');
    const bCommit = Buffer.from(this.commitment, 'hex');
    const bProof = Buffer.from(this.proof_bytes);
    if (aCommit.length !== bCommit.length || recomputedProof.length !== bProof.length) {
      return false;
    }

    const commitMatch = timingSafeEqual(aCommit, bCommit);
    const proofMatch = timingSafeEqual(recomputedProof, bProof);
    return commitMatch && proofMatch;
  }

  public isValid(): boolean {
    return this.verified;
  }

  public toJSON(): ZkProofData {
    return {
      circuit: this.circuit,
      circuit_version: this.circuit_version,
      verification_mode: this.verification_mode,
      is_real_snark: this.is_real_snark,
      public_inputs: this.public_inputs,
      proof_bytes: this.proof_bytes,
      proof_hex: this.proof_hex,
      commitment: this.commitment,
      verified: this.verified,
      verification_note: this.verification_note,
    };
  }
}

/**
 * Upgraded Circom 2.1.0 circuit specification with enforced range, band, hazard, and Poseidon constraints.
 * Ready for external compilation via: `circom soh_range.circom --r1cs --wasm --sym` + `snarkjs groth16 setup`.
 */
export const CIRCOM_SOH_RANGE_TEMPLATE = `pragma circom 2.1.0;

// CellTrace SoH Range & Hazard Proof Circuit (v2.0.0 — Constrained Draft)
// Cloud Dynasty · CellTrace — Beyond Boundaries. Beyond Time.
//
// Proves that a battery's private State-of-Health metrics yield the disclosed
// capacity_band, is_hazardous, and is_eol flags WITHOUT revealing exact values.
// Requires external compilation with circom + snarkjs (Groth16/PLONK) and a trusted setup.

include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/poseidon.circom";

template SoHRangeProofV2() {
    // ─── Private witness inputs ───────────────────────────────────────
    signal input capacity_x100;       // capacity % * 100 (0..10000)
    signal input resistance_x100;     // resistance factor * 100
    signal input max_temp_x10;        // temperature °C * 10
    signal input cycle_count;
    signal input salt;                // random blinding factor

    // ─── Public inputs ────────────────────────────────────────────────
    signal input capacity_band;       // 0=High (>=80), 1=Medium (60-79.99), 2=Low (40-59.99), 3=Critical (<40)
    signal input is_hazardous;        // 0 or 1
    signal input is_eol;              // 0 or 1
    signal input commitment;          // Poseidon(capacity, resistance, temp, cycles, salt)

    // 1. Boolean enforcement on public flags
    is_hazardous * (is_hazardous - 1) === 0;
    is_eol * (is_eol - 1) === 0;

    // 2. Range enforcement: 0 <= capacity_x100 <= 10000
    component cap_ge0 = GreaterEqThan(14);
    cap_ge0.in[0] <== capacity_x100;
    cap_ge0.in[1] <== 0;
    cap_ge0.out === 1;

    component cap_le100 = LessEqThan(14);
    cap_le100.in[0] <== capacity_x100;
    cap_le100.in[1] <== 10000;
    cap_le100.out === 1;

    // 3. Capacity band derivation & equality check
    component ge80 = GreaterEqThan(14); ge80.in[0] <== capacity_x100; ge80.in[1] <== 8000;
    component ge60 = GreaterEqThan(14); ge60.in[0] <== capacity_x100; ge60.in[1] <== 6000;
    component ge40 = GreaterEqThan(14); ge40.in[0] <== capacity_x100; ge40.in[1] <== 4000;
    // band = 3 - (ge80 + ge60 + ge40)
    capacity_band === 3 - (ge80.out + ge60.out + ge40.out);

    // 4. EOL enforcement: capacity < 7000 OR resistance > 150
    component eol_cap = LessThan(14); eol_cap.in[0] <== capacity_x100; eol_cap.in[1] <== 7000;
    component eol_res = GreaterThan(14); eol_res.in[0] <== resistance_x100; eol_res.in[1] <== 150;
    signal eol_or <== eol_cap.out + eol_res.out - eol_cap.out * eol_res.out;
    is_eol === eol_or;

    // 5. Hazard enforcement: resistance > 130 OR capacity < 5000 OR temp > 550
    component haz_res = GreaterThan(14); haz_res.in[0] <== resistance_x100; haz_res.in[1] <== 130;
    component haz_cap = LessThan(14);    haz_cap.in[0] <== capacity_x100;   haz_cap.in[1] <== 5000;
    component haz_tmp = GreaterThan(14); haz_tmp.in[0] <== max_temp_x10;    haz_tmp.in[1] <== 550;
    signal h12 <== haz_res.out + haz_cap.out - haz_res.out * haz_cap.out;
    signal h123 <== h12 + haz_tmp.out - h12 * haz_tmp.out;
    is_hazardous === h123;

    // 6. Commitment binding (Poseidon)
    component hasher = Poseidon(5);
    hasher.inputs[0] <== capacity_x100;
    hasher.inputs[1] <== resistance_x100;
    hasher.inputs[2] <== max_temp_x10;
    hasher.inputs[3] <== cycle_count;
    hasher.inputs[4] <== salt;
    commitment === hasher.out;
}

component main {public [capacity_band, is_hazardous, is_eol, commitment]} = SoHRangeProofV2();`;
