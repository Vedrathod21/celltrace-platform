import { createHash, randomBytes } from 'node:crypto';
import type { TransportClassificationData } from './classification.ts';
import { canonicalFrame, CustodyProof, type CustodyProofData } from './crypto.ts';
import { CellTraceError } from './error.ts';
import { ZkProof, type ZkProofData } from './zk.ts';

export enum ManifestStatus {
  Draft = 'Draft',
  Verified = 'Verified',
  InTransit = 'InTransit',
  Delivered = 'Delivered',
  Rejected = 'Rejected',
}

export interface TransportManifestData {
  manifest_id: string;
  created_at: string;
  shipper: string;
  carrier: string;
  origin: string;
  destination: string;
  battery_serials: string[];
  classifications: TransportClassificationData[];
  custody_proofs: CustodyProofData[];
  zk_proofs: ZkProofData[];
  status: ManifestStatus;
}

export class TransportManifest {
  public manifest_id: string;
  public created_at: string;
  public shipper: string;
  public carrier: string;
  public origin: string;
  public destination: string;
  public battery_serials: string[] = [];
  public classifications: TransportClassificationData[] = [];
  public custody_proofs: CustodyProof[] = [];
  public zk_proofs: ZkProof[] = [];
  public status: ManifestStatus = ManifestStatus.Draft;

  constructor(
    shipper: string,
    carrier: string,
    origin: string,
    destination: string
  ) {
    const ts = Math.floor(Date.now() / 1000) >>> 0;
    const entropy = randomBytes(2).toString('hex').toUpperCase();
    const idNum = Math.imul(ts, 0x9e3779b9) >>> 0;
    this.manifest_id = `CT-${idNum.toString(16).toUpperCase().padStart(8, '0')}-${entropy}`;
    this.created_at = new Date().toISOString();
    this.shipper = shipper;
    this.carrier = carrier;
    this.origin = origin;
    this.destination = destination;
  }

  public addBattery(
    serial: string,
    classification: TransportClassificationData,
    custody: CustodyProof,
    zk: ZkProof | null
  ): void {
    this.battery_serials.push(serial);
    this.classifications.push(classification);
    this.custody_proofs.push(custody);
    if (zk) {
      this.zk_proofs.push(zk);
    }
  }

  public hash(): string {
    const fields: Array<string | Buffer> = [
      'celltrace-manifest-v2',
      this.manifest_id,
      this.shipper,
      this.carrier,
      this.origin,
      this.destination,
      this.status,
      String(this.battery_serials.length),
    ];
    for (let i = 0; i < this.battery_serials.length; i++) {
      fields.push(this.battery_serials[i]);
      const cls = this.classifications[i];
      fields.push(
        cls
          ? `${cls.federal_class}|${cls.origin_state_class}|${cls.dest_state_class}|${cls.requires_zk_proof ? 1 : 0}`
          : ''
      );
      const custody = this.custody_proofs[i];
      fields.push(custody ? custody.hash() : '');
      const zk = this.zk_proofs[i];
      fields.push(zk ? `${zk.commitment}|${zk.proof_hex}` : '');
    }
    return createHash('sha256').update(canonicalFrame(fields)).digest('hex');
  }

  public verifyAll(): boolean {
    if (this.custody_proofs.length !== this.battery_serials.length) {
      throw CellTraceError.invalidManifest('custody proof count mismatch');
    }
    if (
      this.zk_proofs.length > 0 &&
      this.zk_proofs.length !== this.battery_serials.length
    ) {
      throw CellTraceError.invalidManifest('ZK proof count mismatch');
    }
    const seen = new Set<string>();
    for (let i = 0; i < this.battery_serials.length; i++) {
      const serial = this.battery_serials[i];
      if (seen.has(serial)) {
        throw CellTraceError.invalidManifest(`duplicate battery serial ${serial}`);
      }
      seen.add(serial);
      this.custody_proofs[i].verify();
      if (this.zk_proofs[i]) {
        this.zk_proofs[i].verify(serial);
      }
    }
    this.status = ManifestStatus.Verified;
    return true;
  }

  public toJSON(): TransportManifestData {
    return {
      manifest_id: this.manifest_id,
      created_at: this.created_at,
      shipper: this.shipper,
      carrier: this.carrier,
      origin: this.origin,
      destination: this.destination,
      battery_serials: [...this.battery_serials],
      classifications: [...this.classifications],
      custody_proofs: this.custody_proofs.map((p) => p.toJSON()),
      zk_proofs: this.zk_proofs.map((z) => z.toJSON()),
      status: this.status,
    };
  }
}
