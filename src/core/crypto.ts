import { createHash, createHmac } from 'node:crypto';
import { CellTraceError } from './error.ts';

export interface SignatureData {
  bytes: number[];
  bytes_hex: string;
  public_key: number[];
  public_key_hex: string;
}

export function verifySignature(
  signature: SignatureData,
  message: Buffer,
  secretHint?: Buffer
): void {
  if (signature.bytes.length !== 32 || signature.public_key.length !== 32) {
    throw CellTraceError.invalidSignature();
  }
  if (secretHint) {
    const expected = createHmac('sha256', secretHint).update(message).digest();
    const actual = Buffer.from(signature.bytes);
    if (!expected.equals(actual)) {
      throw CellTraceError.invalidSignature();
    }
  }
}

/**
 * Deterministic key pair simulation (exact port of Rust crypto::KeyPair using HMAC-SHA256).
 */
export class KeyPair {
  public readonly secret: Buffer;
  private readonly publicKey: Buffer;

  constructor(secret: Buffer, publicKey: Buffer) {
    this.secret = secret;
    this.publicKey = publicKey;
  }

  static generate(): KeyPair {
    const secret = Buffer.alloc(32);
    const seed = BigInt(Date.now()) * 1_000_000n;
    for (let i = 0; i < 32; i++) {
      const val = BigInt.asUintN(64, seed * BigInt(i + 1));
      secret[i] = Number(((val >> 8n) ^ 0xa5n) & 0xffn);
    }
    const pub = createHash('sha256')
      .update(secret)
      .update('celltrace-pubkey')
      .digest();
    return new KeyPair(secret, pub);
  }

  static fromSeed(seed: bigint): KeyPair {
    const secret = Buffer.alloc(32);
    for (let i = 0; i < 32; i++) {
      const val = BigInt.asUintN(64, seed * BigInt(i + 17));
      secret[i] = Number(((val >> 4n) ^ 0x5an) & 0xffn);
    }
    const pub = createHash('sha256')
      .update(secret)
      .update('celltrace-pubkey')
      .digest();
    return new KeyPair(secret, pub);
  }

  public publicKeyBytes(): Buffer {
    return Buffer.from(this.publicKey);
  }

  public publicKeyHex(): string {
    return this.publicKey.toString('hex');
  }

  public sign(message: Buffer): SignatureData {
    const digest = createHmac('sha256', this.secret).update(message).digest();
    return {
      bytes: Array.from(digest),
      bytes_hex: digest.toString('hex'),
      public_key: Array.from(this.publicKey),
      public_key_hex: this.publicKey.toString('hex'),
    };
  }
}

export interface CustodyProofData {
  battery_id: string;
  from_party: string;
  to_party: string;
  timestamp: string;
  soh_commitment: string;
  signature: SignatureData;
  previous_proof_hash: string | null;
}

export class CustodyProof implements CustodyProofData {
  public battery_id: string;
  public from_party: string;
  public to_party: string;
  public timestamp: string;
  public soh_commitment: string;
  public signature: SignatureData;
  public previous_proof_hash: string | null;
  private secretForVerify?: Buffer;

  constructor(data: CustodyProofData, secretForVerify?: Buffer) {
    this.battery_id = data.battery_id;
    this.from_party = data.from_party;
    this.to_party = data.to_party;
    this.timestamp = data.timestamp;
    this.soh_commitment = data.soh_commitment;
    this.signature = data.signature;
    this.previous_proof_hash = data.previous_proof_hash;
    this.secretForVerify = secretForVerify ? Buffer.from(secretForVerify) : undefined;
  }

  static messageBytes(
    batteryId: string,
    fromParty: string,
    toParty: string,
    timestamp: string,
    sohCommitment: string,
    previousHash: string | null
  ): Buffer {
    const parts: Buffer[] = [
      Buffer.from(batteryId, 'utf8'),
      Buffer.from(fromParty, 'utf8'),
      Buffer.from(toParty, 'utf8'),
      Buffer.from(timestamp, 'utf8'),
      Buffer.from(sohCommitment, 'utf8'),
    ];
    if (previousHash !== null) {
      parts.push(Buffer.from(previousHash, 'utf8'));
    }
    return Buffer.concat(parts);
  }

  static create(
    batteryId: string,
    fromParty: string,
    toParty: string,
    sohCommitment: string,
    previousHash: string | null,
    signer: KeyPair
  ): CustodyProof {
    const timestamp = new Date().toISOString();
    const message = CustodyProof.messageBytes(
      batteryId,
      fromParty,
      toParty,
      timestamp,
      sohCommitment,
      previousHash
    );
    const signature = signer.sign(message);
    return new CustodyProof(
      {
        battery_id: batteryId,
        from_party: fromParty,
        to_party: toParty,
        timestamp,
        soh_commitment: sohCommitment,
        signature,
        previous_proof_hash: previousHash,
      },
      signer.secret
    );
  }

  public verify(): void {
    const message = CustodyProof.messageBytes(
      this.battery_id,
      this.from_party,
      this.to_party,
      this.timestamp,
      this.soh_commitment,
      this.previous_proof_hash
    );
    verifySignature(this.signature, message, this.secretForVerify);
  }

  public toJSON(): CustodyProofData {
    return {
      battery_id: this.battery_id,
      from_party: this.from_party,
      to_party: this.to_party,
      timestamp: this.timestamp,
      soh_commitment: this.soh_commitment,
      signature: this.signature,
      previous_proof_hash: this.previous_proof_hash,
    };
  }

  public hash(): string {
    return createHash('sha256')
      .update(JSON.stringify(this.toJSON()))
      .digest('hex');
  }

  public clone(): CustodyProof {
    return new CustodyProof(
      {
        ...this.toJSON(),
        signature: {
          ...this.signature,
          bytes: [...this.signature.bytes],
          public_key: [...this.signature.public_key],
        },
      },
      this.secretForVerify
    );
  }
}

export function commitSoh(summaryJson: string): string {
  return createHash('sha256')
    .update(summaryJson, 'utf8')
    .update('celltrace-soh-commitment-v1')
    .digest('hex');
}
