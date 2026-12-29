export const VERSION = '0.1.0';
export const BRAND = 'Cloud Dynasty · CellTrace';
export const TAGLINE = 'Beyond Boundaries. Beyond Time.';

export enum CellTraceErrorKind {
  InvalidSoH = 'InvalidSoH',
  InvalidSignature = 'InvalidSignature',
  LedgerIntegrity = 'LedgerIntegrity',
  ClassificationMismatch = 'ClassificationMismatch',
  ZkVerificationFailed = 'ZkVerificationFailed',
  BrokenCustody = 'BrokenCustody',
  Serialization = 'Serialization',
  InvalidManifest = 'InvalidManifest',
}

export class CellTraceError extends Error {
  public readonly kind: CellTraceErrorKind;

  constructor(kind: CellTraceErrorKind, message: string) {
    super(message);
    this.name = 'CellTraceError';
    this.kind = kind;
  }

  static invalidSoH(detail: string): CellTraceError {
    return new CellTraceError(
      CellTraceErrorKind.InvalidSoH,
      `Invalid battery state of health: ${detail}`
    );
  }

  static invalidSignature(): CellTraceError {
    return new CellTraceError(
      CellTraceErrorKind.InvalidSignature,
      'Signature verification failed'
    );
  }

  static ledgerIntegrity(detail: string): CellTraceError {
    return new CellTraceError(
      CellTraceErrorKind.LedgerIntegrity,
      `Ledger integrity check failed: ${detail}`
    );
  }

  static classificationMismatch(expected: string, actual: string): CellTraceError {
    return new CellTraceError(
      CellTraceErrorKind.ClassificationMismatch,
      `Classification mismatch: expected ${expected}, got ${actual}`
    );
  }

  static zkVerificationFailed(detail: string): CellTraceError {
    return new CellTraceError(
      CellTraceErrorKind.ZkVerificationFailed,
      `ZK proof verification failed: ${detail}`
    );
  }

  static brokenCustody(entry: string): CellTraceError {
    return new CellTraceError(
      CellTraceErrorKind.BrokenCustody,
      `Custody chain broken at entry ${entry}`
    );
  }

  static serialization(detail: string): CellTraceError {
    return new CellTraceError(
      CellTraceErrorKind.Serialization,
      `Serialization error: ${detail}`
    );
  }

  static invalidManifest(detail: string): CellTraceError {
    return new CellTraceError(
      CellTraceErrorKind.InvalidManifest,
      `Invalid manifest: ${detail}`
    );
  }
}
