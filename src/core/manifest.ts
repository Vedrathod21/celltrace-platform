import { createHash } from 'node:crypto';
import type { TransportClassificationData } from './classification.ts';
import { CustodyProof, type CustodyProofData } from './crypto.ts';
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
    const idNum = Math.imul(ts, 0x9e3779b9) >>> 0;
    this.manifest_id = `CT-${idNum.toString(16).toUpperCase().padStart(8, '0')}`;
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
    const hasher = createHash('sha256');
    hasher.update(this.manifest_id, 'utf8');
    hasher.update(this.shipper, 'utf8');
    hasher.update(this.carrier, 'utf8');
    hasher.update(this.origin, 'utf8');
    hasher.update(this.destination, 'utf8');
    for (const s of this.battery_serials) {
      hasher.update(s, 'utf8');
    }
    return hasher.digest('hex');
  }

  public verifyAll(): boolean {
    for (const proof of this.custody_proofs) {
      proof.verify();
    }
    const bid = this.battery_serials[0] ?? '';
    for (const zk of this.zk_proofs) {
      zk.verify(bid);
    }
    if (this.custody_proofs.length !== this.battery_serials.length) {
      throw CellTraceError.invalidManifest('custody proof count mismatch');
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
