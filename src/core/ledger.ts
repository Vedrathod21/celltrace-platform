import { createHash } from 'node:crypto';
import { CustodyProof, type CustodyProofData } from './crypto.ts';
import { CellTraceError } from './error.ts';
import { TransportManifest, type TransportManifestData } from './manifest.ts';

export type EntryType =
  | { type: 'CustodyTransfer'; data: CustodyProof }
  | { type: 'ManifestRecord'; data: TransportManifest }
  | { type: 'ClassificationUpdate'; data: { battery_id: string; class: string } };

export type SerializedEntryType =
  | { type: 'CustodyTransfer'; data: CustodyProofData }
  | { type: 'ManifestRecord'; data: TransportManifestData }
  | { type: 'ClassificationUpdate'; data: { battery_id: string; class: string } };

export interface SerializedLedgerEntry {
  index: number;
  timestamp: string;
  entry_type: SerializedEntryType;
  data_hash: string;
  previous_hash: string;
  hash: string;
}

export class LedgerEntry {
  public index: number;
  public timestamp: string;
  public entry_type: EntryType;
  public data_hash: string;
  public previous_hash: string;

  constructor(
    index: number,
    timestamp: string,
    entry_type: EntryType,
    data_hash: string,
    previous_hash: string
  ) {
    this.index = index;
    this.timestamp = timestamp;
    this.entry_type = entry_type;
    this.data_hash = data_hash;
    this.previous_hash = previous_hash;
  }

  public serializedEntryType(): SerializedEntryType {
    if (this.entry_type.type === 'CustodyTransfer') {
      return { type: 'CustodyTransfer', data: this.entry_type.data.toJSON() };
    }
    if (this.entry_type.type === 'ManifestRecord') {
      return { type: 'ManifestRecord', data: this.entry_type.data.toJSON() };
    }
    return this.entry_type;
  }

  public hash(): string {
    const idxBuf = Buffer.alloc(8);
    idxBuf.writeBigUInt64LE(BigInt(this.index));
    return createHash('sha256')
      .update(idxBuf)
      .update(this.timestamp, 'utf8')
      .update(JSON.stringify(this.serializedEntryType()), 'utf8')
      .update(this.data_hash, 'utf8')
      .update(this.previous_hash, 'utf8')
      .digest('hex');
  }

  public toJSON(): SerializedLedgerEntry {
    return {
      index: this.index,
      timestamp: this.timestamp,
      entry_type: this.serializedEntryType(),
      data_hash: this.data_hash,
      previous_hash: this.previous_hash,
      hash: this.hash(),
    };
  }
}

export interface SerializedBlock {
  height: number;
  timestamp: string;
  entries: SerializedLedgerEntry[];
  previous_block_hash: string;
  merkle_root: string;
  hash: string;
}

export class Block {
  public height: number;
  public timestamp: string;
  public entries: LedgerEntry[];
  public previous_block_hash: string;
  public merkle_root: string;

  constructor(
    height: number,
    timestamp: string,
    entries: LedgerEntry[],
    previous_block_hash: string,
    merkle_root: string
  ) {
    this.height = height;
    this.timestamp = timestamp;
    this.entries = entries;
    this.previous_block_hash = previous_block_hash;
    this.merkle_root = merkle_root;
  }

  static computeMerkleRoot(entries: LedgerEntry[]): string {
    if (entries.length === 0) {
      return createHash('sha256').update('empty').digest('hex');
    }
    let hashes = entries.map((e) => e.hash());
    while (hashes.length > 1) {
      const next: string[] = [];
      for (let i = 0; i < hashes.length; i += 2) {
        const left = hashes[i];
        const right = i + 1 < hashes.length ? hashes[i + 1] : hashes[i];
        next.push(
          createHash('sha256')
            .update(left, 'utf8')
            .update(right, 'utf8')
            .digest('hex')
        );
      }
      hashes = next;
    }
    return hashes[0];
  }

  public hash(): string {
    const hBuf = Buffer.alloc(8);
    hBuf.writeBigUInt64LE(BigInt(this.height));
    return createHash('sha256')
      .update(hBuf)
      .update(this.timestamp, 'utf8')
      .update(this.merkle_root, 'utf8')
      .update(this.previous_block_hash, 'utf8')
      .digest('hex');
  }

  public toJSON(): SerializedBlock {
    return {
      height: this.height,
      timestamp: this.timestamp,
      entries: this.entries.map((e) => e.toJSON()),
      previous_block_hash: this.previous_block_hash,
      merkle_root: this.merkle_root,
      hash: this.hash(),
    };
  }
}

export class Ledger {
  public chain: Block[];
  public pending: LedgerEntry[];
  public network_id: string;

  constructor(networkId: string) {
    const genesis = new Block(
      0,
      new Date().toISOString(),
      [],
      '0'.repeat(64),
      createHash('sha256').update('celltrace-genesis').digest('hex')
    );
    this.chain = [genesis];
    this.pending = [];
    this.network_id = networkId;
  }

  private nextIndex(): number {
    const committed = this.chain.reduce((acc, b) => acc + b.entries.length, 0);
    return committed + this.pending.length;
  }

  public latestBlockHash(): string {
    if (this.chain.length === 0) return '';
    return this.chain[this.chain.length - 1].hash();
  }

  public addCustodyProof(proof: CustodyProof): void {
    proof.verify();
    const dataHash = proof.hash();
    const prevHash =
      this.pending.length > 0
        ? this.pending[this.pending.length - 1].hash()
        : this.latestBlockHash();

    this.pending.push(
      new LedgerEntry(
        this.nextIndex(),
        new Date().toISOString(),
        { type: 'CustodyTransfer', data: proof },
        dataHash,
        prevHash
      )
    );
  }

  public addManifest(manifest: TransportManifest): void {
    const dataHash = manifest.hash();
    const prevHash =
      this.pending.length > 0
        ? this.pending[this.pending.length - 1].hash()
        : this.latestBlockHash();

    this.pending.push(
      new LedgerEntry(
        this.nextIndex(),
        new Date().toISOString(),
        { type: 'ManifestRecord', data: manifest },
        dataHash,
        prevHash
      )
    );
  }

  public commitBlock(): Block {
    if (this.pending.length === 0) {
      throw CellTraceError.ledgerIntegrity('no pending entries to commit');
    }
    const height = this.chain.length;
    const prevHash = this.latestBlockHash();
    const merkle = Block.computeMerkleRoot(this.pending);
    const entries = this.pending;
    this.pending = [];
    const block = new Block(height, new Date().toISOString(), entries, prevHash, merkle);
    this.chain.push(block);
    return block;
  }

  public verifyIntegrity(): void {
    if (this.chain.length === 0) {
      throw CellTraceError.ledgerIntegrity('empty chain');
    }
    for (let i = 1; i < this.chain.length; i++) {
      const prev = this.chain[i - 1];
      const curr = this.chain[i];
      if (curr.previous_block_hash !== prev.hash()) {
        throw CellTraceError.ledgerIntegrity(`block ${i} previous hash mismatch`);
      }
      const expectedMerkle = Block.computeMerkleRoot(curr.entries);
      if (curr.merkle_root !== expectedMerkle) {
        throw CellTraceError.ledgerIntegrity(`block ${i} merkle root mismatch`);
      }
      for (let j = 0; j < curr.entries.length; j++) {
        const entry = curr.entries[j];
        if (entry.entry_type.type === 'CustodyTransfer') {
          entry.entry_type.data.verify();
        }
        if (j > 0) {
          const prevEntry = curr.entries[j - 1];
          if (entry.previous_hash !== prevEntry.hash()) {
            throw CellTraceError.ledgerIntegrity(
              `entry chain broken at block ${i} entry ${j}`
            );
          }
        }
      }
    }
  }

  public height(): number {
    return this.chain.length - 1;
  }

  public entryCount(): number {
    return (
      this.chain.reduce((acc, b) => acc + b.entries.length, 0) +
      this.pending.length
    );
  }

  public toJSON() {
    return {
      network_id: this.network_id,
      height: this.height(),
      entry_count: this.entryCount(),
      latest_hash: this.latestBlockHash(),
      chain: this.chain.map((b) => b.toJSON()),
      pending: this.pending.map((e) => e.toJSON()),
    };
  }
}
