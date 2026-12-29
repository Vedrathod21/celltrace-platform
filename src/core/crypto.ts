import {
  createHash,
  createHmac,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
  sign as cryptoSign,
  timingSafeEqual,
  verify as cryptoVerify,
  type KeyObject,
} from 'node:crypto';
import { CellTraceError } from './error.ts';

export type SignatureAlgorithm = 'ed25519' | 'hmac-sha256';

export interface SignatureData {
  algorithm?: SignatureAlgorithm;
  bytes: number[];
  bytes_hex: string;
  public_key: number[];
  public_key_hex: string;
}

/**
 * Canonical length-prefixed framing prevents concatenation collisions
 * (e.g., ["AB", "C"] vs ["A", "BC"]).
 */
export function canonicalFrame(fields: Array<string | Buffer>): Buffer {
  const chunks: Buffer[] = [];
  for (const field of fields) {
    const buf = typeof field === 'string' ? Buffer.from(field, 'utf8') : field;
    const len = Buffer.alloc(4);
    len.writeUInt32BE(buf.length, 0);
    chunks.push(len, buf);
  }
  return Buffer.concat(chunks);
}

/**
 * Legacy-compatible signature verification.
 * - For Ed25519: verifies asymmetrically using ONLY the public key (no secret required).
 * - For HMAC-SHA256: requires secretHint and uses constant-time comparison.
 */
export function verifySignature(
  signature: SignatureData,
  message: Buffer,
  secretHint?: Buffer
): void {
  const algo: SignatureAlgorithm = signature.algorithm ?? 'hmac-sha256';

  if (algo === 'ed25519') {
    if (signature.bytes.length !== 64 || signature.public_key.length !== 32) {
      throw CellTraceError.invalidSignature();
    }
    try {
      const spkiPrefix = Buffer.from('302a300506032b6570032100', 'hex');
      const keyObj = createPublicKey({
        key: Buffer.concat([spkiPrefix, Buffer.from(signature.public_key)]),
        format: 'der',
        type: 'spki',
      });
      const ok = cryptoVerify(
        null,
        message,
        keyObj,
        Buffer.from(signature.bytes)
      );
      if (!ok) {
        throw CellTraceError.invalidSignature();
      }
      return;
    } catch {
      throw CellTraceError.invalidSignature();
    }
  }

  // Legacy HMAC-SHA256 mode: fail closed when no secret key is available
  if (signature.bytes.length !== 32 || signature.public_key.length !== 32) {
    throw CellTraceError.invalidSignature();
  }
  if (!secretHint) {
    throw CellTraceError.invalidSignature();
  }
  const expected = createHmac('sha256', secretHint).update(message).digest();
  const actual = Buffer.from(signature.bytes);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw CellTraceError.invalidSignature();
  }
}

/**
 * Asymmetric Ed25519 key pair using Node.js native OpenSSL cryptography.
 * Allows any third party (carrier, regulator, recycler) to verify signatures
 * using ONLY the public key without holding a shared secret.
 */
export class Ed25519KeyPair {
  private readonly privateKeyObj: KeyObject;
  private readonly publicKeyObj: KeyObject;
  public readonly publicKeyRaw: Buffer;

  constructor(privateKeyObj: KeyObject, publicKeyObj: KeyObject) {
    this.privateKeyObj = privateKeyObj;
    this.publicKeyObj = publicKeyObj;
    const spki = publicKeyObj.export({ type: 'spki', format: 'der' }) as Buffer;
    // Last 32 bytes of Ed25519 SPKI DER are the raw public key
    this.publicKeyRaw = spki.subarray(spki.length - 32);
  }

  static generate(): Ed25519KeyPair {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    return new Ed25519KeyPair(privateKey, publicKey);
  }

  /**
   * Deterministic Ed25519 key generation strictly for reproducible pilot demos and test vectors.
   * Production deployments must use Ed25519KeyPair.generate() or KMS/HSM/Nitro Enclave keys.
   */
  static fromSeed(seedHexOrLabel: string): Ed25519KeyPair {
    const seed = createHash('sha256')
      .update('celltrace-ed25519-demo-seed-v1')
      .update(seedHexOrLabel, 'utf8')
      .digest();
    const pkcs8Prefix = Buffer.from('302e020100300506032b657004220420', 'hex');
    const privateKey = createPrivateKey({
      key: Buffer.concat([pkcs8Prefix, seed]),
      format: 'der',
      type: 'pkcs8',
    });
    const publicKey = createPublicKey(privateKey);
    return new Ed25519KeyPair(privateKey, publicKey);
  }

  public publicKeyBytes(): Buffer {
    return Buffer.from(this.publicKeyRaw);
  }

  public publicKeyHex(): string {
    return this.publicKeyRaw.toString('hex');
  }

  public sign(message: Buffer): SignatureData {
    const sig = cryptoSign(null, message, this.privateKeyObj);
    return {
      algorithm: 'ed25519',
      bytes: Array.from(sig),
      bytes_hex: sig.toString('hex'),
      public_key: Array.from(this.publicKeyRaw),
      public_key_hex: this.publicKeyRaw.toString('hex'),
    };
  }
}

/**
 * Legacy-compatible HMAC-SHA256 key pair preserved for backward compatibility with existing tests.
 * Upgraded KeyPair.generate() to use CSPRNG (crypto.randomBytes).
 * For new asymmetric custody proofs, prefer Ed25519KeyPair.
 */
export class KeyPair {
  public readonly secret: Buffer;
  private readonly publicKey: Buffer;

  constructor(secret: Buffer, publicKey: Buffer) {
    this.secret = secret;
    this.publicKey = publicKey;
  }

  static generate(): KeyPair {
    const secret = randomBytes(32);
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
      algorithm: 'hmac-sha256',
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
  nonce?: string;
}

export class CustodyProof implements CustodyProofData {
  public battery_id: string;
  public from_party: string;
  public to_party: string;
  public timestamp: string;
  public soh_commitment: string;
  public signature: SignatureData;
  public previous_proof_hash: string | null;
  public nonce?: string;
  private secretForVerify?: Buffer;

  constructor(data: CustodyProofData, secretForVerify?: Buffer) {
    this.battery_id = data.battery_id;
    this.from_party = data.from_party;
    this.to_party = data.to_party;
    this.timestamp = data.timestamp;
    this.soh_commitment = data.soh_commitment;
    this.signature = data.signature;
    this.previous_proof_hash = data.previous_proof_hash;
    this.nonce = data.nonce;
    this.secretForVerify = secretForVerify ? Buffer.from(secretForVerify) : undefined;
  }

  static messageBytes(
    batteryId: string,
    fromParty: string,
    toParty: string,
    timestamp: string,
    sohCommitment: string,
    previousHash: string | null,
    nonce?: string
  ): Buffer {
    return canonicalFrame([
      'celltrace-custody-v2',
      batteryId,
      fromParty,
      toParty,
      timestamp,
      sohCommitment,
      previousHash ?? '',
      nonce ?? '',
    ]);
  }

  static create(
    batteryId: string,
    fromParty: string,
    toParty: string,
    sohCommitment: string,
    previousHash: string | null,
    signer: KeyPair | Ed25519KeyPair,
    nonce?: string
  ): CustodyProof {
    const timestamp = new Date().toISOString();
    const resolvedNonce = nonce ?? randomBytes(16).toString('hex');
    const message = CustodyProof.messageBytes(
      batteryId,
      fromParty,
      toParty,
      timestamp,
      sohCommitment,
      previousHash,
      resolvedNonce
    );
    const signature = signer.sign(message);
    const secretHint = signer instanceof KeyPair ? signer.secret : undefined;
    return new CustodyProof(
      {
        battery_id: batteryId,
        from_party: fromParty,
        to_party: toParty,
        timestamp,
        soh_commitment: sohCommitment,
        signature,
        previous_proof_hash: previousHash,
        nonce: resolvedNonce,
      },
      secretHint
    );
  }

  public verify(): void {
    const message = CustodyProof.messageBytes(
      this.battery_id,
      this.from_party,
      this.to_party,
      this.timestamp,
      this.soh_commitment,
      this.previous_proof_hash,
      this.nonce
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
      nonce: this.nonce,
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
