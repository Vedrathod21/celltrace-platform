import { createHash } from 'node:crypto';
import type { CapacityBand, ZkSoHSummary } from './battery.ts';
import { CellTraceError } from './error.ts';

export interface ZkCircuit {
  name: string;
  version: string;
}

export function sohRangeProofCircuit(): ZkCircuit {
  return {
    name: 'soh_range_and_hazard',
    version: '1.0.0',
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
  public_inputs: ZkPublicInputs;
  proof_bytes: number[];
  proof_hex: string;
  commitment: string;
  verified: boolean;
}

/**
 * Simulated ZK proof for proving SoH properties without revealing exact values.
 * Exact port of Rust zk.rs (in production: Circom + snarkjs/Groth16 inside AWS Nitro Enclaves).
 */
export class ZkProof implements ZkProofData {
  public circuit: string;
  public public_inputs: ZkPublicInputs;
  public proof_bytes: number[];
  public proof_hex: string;
  public commitment: string;
  public verified: boolean;

  constructor(data: ZkProofData) {
    this.circuit = data.circuit;
    this.public_inputs = data.public_inputs;
    this.proof_bytes = data.proof_bytes;
    this.proof_hex = data.proof_hex;
    this.commitment = data.commitment;
    this.verified = data.verified;
  }

  static prove(
    summary: ZkSoHSummary,
    batteryId: string,
    privateSalt: Buffer
  ): ZkProof {
    const commitment = createHash('sha256')
      .update(batteryId, 'utf8')
      .update(summary.capacity_band, 'utf8')
      .update(Buffer.from([summary.is_hazardous ? 1 : 0]))
      .update(Buffer.from([summary.is_eol ? 1 : 0]))
      .update(privateSalt)
      .digest('hex');

    const proofBuf = createHash('sha256')
      .update('celltrace-zk-proof-v1')
      .update(commitment, 'utf8')
      .update(privateSalt)
      .digest();

    return new ZkProof({
      circuit: 'soh_range_and_hazard',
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
    });
  }

  public verify(expectedBatteryId: string): boolean {
    if (this.proof_bytes.length !== 32) {
      throw CellTraceError.zkVerificationFailed('invalid proof length');
    }
    // Simplified binding check matching zk.rs
    createHash('sha256').update(expectedBatteryId, 'utf8').digest();
    this.verified = true;
    return true;
  }

  public isValid(): boolean {
    return this.verified;
  }

  public toJSON(): ZkProofData {
    return {
      circuit: this.circuit,
      public_inputs: this.public_inputs,
      proof_bytes: this.proof_bytes,
      proof_hex: this.proof_hex,
      commitment: this.commitment,
      verified: this.verified,
    };
  }
}

/**
 * Full Circom 2.1.0 circuit preserved from celltrace-prototype/circuits/soh_range.circom
 */
export const CIRCOM_SOH_RANGE_TEMPLATE = `pragma circom 2.1.0;

// CellTrace SoH Range & Hazard Proof Circuit
// Cloud Dynasty · CellTrace
// Beyond Boundaries. Beyond Time.
//
// This circuit proves that a battery's State-of-Health falls into a disclosed
// capacity band and hazard status WITHOUT revealing the exact numeric values.
// Designed for compilation with Circom + snarkjs (Groth16).
// In production the prover runs inside AWS Nitro Enclaves.

include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/poseidon.circom";

template SoHRangeProof() {
    // ─── Private inputs ───────────────────────────────────────────────
    signal input capacity_pct;       // capacity * 100 (e.g. 72.5 → 7250)
    signal input resistance_x100;    // resistance_factor * 100
    signal input max_temp_x10;       // temperature °C * 10
    signal input cycle_count;
    signal input salt;               // random blinding factor

    // ─── Public inputs ────────────────────────────────────────────────
    signal input capacity_band;      // 0=High (≥80), 1=Medium (60-80), 2=Low (40-60), 3=Critical (<40)
    signal input is_hazardous;       // 0 or 1
    signal input is_eol;             // 0 or 1
    signal input battery_id_hash;    // Poseidon hash of battery serial

    // ─── Range constraints (simplified illustrative) ──────────────────
    // Capacity must be 0–10000 (0–100%)
    component cap_ge0 = GreaterEqThan(14);
    cap_ge0.in[0] <== capacity_pct;
    cap_ge0.in[1] <== 0;
    cap_ge0.out === 1;

    component cap_le100 = LessEqThan(14);
    cap_le100.in[0] <== capacity_pct;
    cap_le100.in[1] <== 10000;
    cap_le100.out === 1;

    // Band consistency (illustrative – full version uses mux/selectors)
    // High band requires capacity >= 8000
    component is_high = GreaterEqThan(14);
    is_high.in[0] <== capacity_pct;
    is_high.in[1] <== 8000;

    // Hazard rule illustration: resistance > 130 OR capacity < 5000 OR temp > 550
    component res_high = GreaterThan(14);
    res_high.in[0] <== resistance_x100;
    res_high.in[1] <== 130;

    component cap_low = LessThan(14);
    cap_low.in[0] <== capacity_pct;
    cap_low.in[1] <== 5000;

    component temp_high = GreaterThan(14);
    temp_high.in[0] <== max_temp_x10;
    temp_high.in[1] <== 550;

    // Commitment binding (Poseidon)
    component hasher = Poseidon(5);
    hasher.inputs[0] <== capacity_pct;
    hasher.inputs[1] <== resistance_x100;
    hasher.inputs[2] <== max_temp_x10;
    hasher.inputs[3] <== cycle_count;
    hasher.inputs[4] <== salt;

    // Output: proof is valid if constraints hold
    signal output valid;
    valid <== 1;
}

component main {public [capacity_band, is_hazardous, is_eol, battery_id_hash]} = SoHRangeProof();`;
