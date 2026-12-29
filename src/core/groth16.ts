/**
 * Groth16 / PLONK Verifier Adapter for CellTrace.
 *
 * IMPORTANT: Never marks a proof verified unless a real cryptographic verifier
 * (snarkjs with a compiled circuit verification_key.json) executes and succeeds.
 * Without `snarkjs` + trusted-setup artifacts installed, verification fails closed
 * with an explicit status explaining what external step is required.
 */

export interface Groth16ProofPayload {
  pi_a: [string, string, string];
  pi_b: [[string, string], [string, string], [string, string]];
  pi_c: [string, string, string];
  protocol: 'groth16';
  curve: 'bn128';
}

export interface Groth16VerifyResult {
  verified: boolean;
  is_real_snark: boolean;
  verifier_installed: boolean;
  status: 'verified' | 'rejected' | 'verifier_unavailable' | 'invalid_payload';
  reason: string;
}

export function isValidGroth16Shape(proof: unknown): proof is Groth16ProofPayload {
  if (!proof || typeof proof !== 'object') return false;
  const p = proof as Record<string, unknown>;
  if (p.protocol !== 'groth16' || p.curve !== 'bn128') return false;
  if (!Array.isArray(p.pi_a) || p.pi_a.length !== 3) return false;
  if (!Array.isArray(p.pi_b) || p.pi_b.length !== 3) return false;
  if (!Array.isArray(p.pi_c) || p.pi_c.length !== 3) return false;
  return true;
}

export async function isSnarkjsInstalled(): Promise<boolean> {
  try {
    const moduleName = 'snarkjs';
    const snarkjs = (await import(/* @vite-ignore */ moduleName)) as {
      groth16?: { verify?: unknown };
    };
    return typeof snarkjs.groth16?.verify === 'function';
  } catch {
    return false;
  }
}

function hasCompleteVerificationKey(vk: Record<string, unknown>): boolean {
  return (
    vk.protocol === 'groth16' &&
    vk.curve === 'bn128' &&
    Array.isArray(vk.IC) &&
    Array.isArray(vk.vk_alpha_1) &&
    Array.isArray(vk.vk_beta_2) &&
    Array.isArray(vk.vk_gamma_2) &&
    Array.isArray(vk.vk_delta_2)
  );
}

export async function verifyGroth16Proof(
  verificationKey: Record<string, unknown> | null,
  publicSignals: string[],
  proof: unknown
): Promise<Groth16VerifyResult> {
  let snarkjs: {
    groth16?: {
      verify: (
        vk: Record<string, unknown>,
        signals: string[],
        prf: Groth16ProofPayload
      ) => Promise<boolean>;
    };
  };

  try {
    const moduleName = 'snarkjs';
    snarkjs = (await import(/* @vite-ignore */ moduleName)) as typeof snarkjs;
  } catch {
    return {
      verified: false,
      is_real_snark: false,
      verifier_installed: false,
      status: 'verifier_unavailable',
      reason:
        'snarkjs is not installed in this runtime. Install snarkjs and supply a compiled verification_key.json from infra/zk/setup_and_prove.sh.',
    };
  }

  if (typeof snarkjs.groth16?.verify !== 'function') {
    return {
      verified: false,
      is_real_snark: false,
      verifier_installed: false,
      status: 'verifier_unavailable',
      reason: 'snarkjs loaded without groth16.verify export.',
    };
  }

  if (
    !verificationKey ||
    !hasCompleteVerificationKey(verificationKey) ||
    !Array.isArray(publicSignals) ||
    publicSignals.length === 0 ||
    !isValidGroth16Shape(proof)
  ) {
    return {
      verified: false,
      is_real_snark: false,
      verifier_installed: true,
      status: 'invalid_payload',
      reason:
        'snarkjs is installed and ready, but the payload is missing a full BN128 verification_key.json (vk_alpha_1, vk_beta_2, vk_gamma_2, vk_delta_2, IC), public signals, or valid Groth16 proof shape.',
    };
  }

  try {
    const ok = await snarkjs.groth16.verify(verificationKey, publicSignals, proof);
    return {
      verified: Boolean(ok),
      is_real_snark: true,
      verifier_installed: true,
      status: ok ? 'verified' : 'rejected',
      reason: ok
        ? 'Groth16 BN128 pairing verification succeeded via live snarkjs.'
        : 'Live snarkjs Groth16 pairing verification rejected the proof.',
    };
  } catch (err) {
    return {
      verified: false,
      is_real_snark: false,
      verifier_installed: true,
      status: 'rejected',
      reason: `Live snarkjs rejected malformed proof or verification key inputs (${err instanceof Error ? err.message : 'verification error'}).`,
    };
  }
}
