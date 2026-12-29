/**
 * AWS Nitro Enclave Attestation Boundary.
 *
 * Physical attestation documents are CBOR-encoded COSE_Sign1 envelopes signed by
 * the AWS Nitro Security Module (NSM) root certificate chain. They CANNOT be
 * produced or hardware-verified without real AWS Nitro EC2 hardware and root CA
 * verification. This module validates expected metadata shapes and fails closed.
 */

export interface NitroAttestationInput {
  attestation_document_b64: string;
  expected_pcr0_hex: string;
  expected_pcr1_hex?: string;
  expected_pcr2_hex?: string;
}

export interface NitroAttestationResult {
  verified: boolean;
  hardware_verified: boolean;
  cose_header_detected: boolean;
  status: 'requires_aws_nitro_hardware' | 'invalid_input';
  reason: string;
  decoded_length_bytes?: number;
}

export function verifyNitroAttestation(
  input: NitroAttestationInput
): NitroAttestationResult {
  const b64 = (input.attestation_document_b64 ?? '').trim();
  const pcr0 = (input.expected_pcr0_hex ?? '').trim();
  const pcr1 = input.expected_pcr1_hex?.trim();
  const pcr2 = input.expected_pcr2_hex?.trim();

  if (!b64 || !/^[A-Za-z0-9+/=]+$/.test(b64)) {
    return {
      verified: false,
      hardware_verified: false,
      cose_header_detected: false,
      status: 'invalid_input',
      reason: 'attestation_document_b64 must be a non-empty base64 string.',
    };
  }
  if (!/^[a-fA-F0-9]{96}$/.test(pcr0)) {
    return {
      verified: false,
      hardware_verified: false,
      cose_header_detected: false,
      status: 'invalid_input',
      reason: 'expected_pcr0_hex must be a 96-character SHA-384 hex digest.',
    };
  }
  if (pcr1 && !/^[a-fA-F0-9]{96}$/.test(pcr1)) {
    return {
      verified: false,
      hardware_verified: false,
      cose_header_detected: false,
      status: 'invalid_input',
      reason: 'expected_pcr1_hex must be a 96-character SHA-384 hex digest when provided.',
    };
  }
  if (pcr2 && !/^[a-fA-F0-9]{96}$/.test(pcr2)) {
    return {
      verified: false,
      hardware_verified: false,
      cose_header_detected: false,
      status: 'invalid_input',
      reason: 'expected_pcr2_hex must be a 96-character SHA-384 hex digest when provided.',
    };
  }

  const decoded = Buffer.from(b64, 'base64');
  if (decoded.length < 32) {
    return {
      verified: false,
      hardware_verified: false,
      cose_header_detected: false,
      status: 'invalid_input',
      reason: 'Decoded attestation envelope is too short to be a valid COSE_Sign1 document.',
    };
  }

  // CBOR Tag 18 (COSE_Sign1 tagged) starts with 0xD2; untagged 4-element array starts with 0x84.
  const coseHeaderDetected = decoded[0] === 0xd2 || decoded[0] === 0x84;

  return {
    verified: false,
    hardware_verified: false,
    cose_header_detected: coseHeaderDetected,
    status: 'requires_aws_nitro_hardware',
    decoded_length_bytes: decoded.length,
    reason: coseHeaderDetected
      ? 'COSE_Sign1 CBOR prefix and PCR digest lengths validated, but signature verification against the AWS Nitro Enclaves Root CA requires AWS EC2 Nitro hardware (see infra/nitro/).'
      : 'Envelope decoded and PCR digest lengths validated, but CBOR COSE_Sign1 prefix (0xD2/0x84) was not detected and AWS Nitro Root CA verification requires AWS EC2 Nitro hardware.',
  };
}
