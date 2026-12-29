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

export interface MerkleProofStep {
  sibling: string;
  position: 'left' | 'right';
}

export interface MerkleProof {
  leaf_hash: string;
  entry_index: number;
  merkle_root: string;
  steps: MerkleProofStep[];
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

  private static hashLeaf(entryHashHex: string): string {
    return createHash('sha256')
      .update(Buffer.from([0x00]))
      .update(entryHashHex, 'utf8')
      .digest('hex');
  }

  private static hashNode(leftHex: string, rightHex: string): string {
    return createHash('sha256')
      .update(Buffer.from([0x01]))
      .update(leftHex, 'utf8')
      .update(rightHex, 'utf8')
      .digest('hex');
  }

  static computeMerkleRoot(entries: LedgerEntry[]): string {
    if (entries.length === 0) {
      return createHash('sha256').update('empty').digest('hex');
    }
    let hashes = entries.map((e) => Block.hashLeaf(e.hash()));
    while (hashes.length > 1) {
      const next: string[] = [];
      for (let i = 0; i < hashes.length; i += 2) {
        const left = hashes[i];
        const right = i + 1 < hashes.length ? hashes[i + 1] : hashes[i];
        next.push(Block.hashNode(left, right));
      }
      hashes = next;
    }
    return hashes[0];
  }

  public generateMerkleProof(entryIndexInBlock: number): MerkleProof {
    if (entryIndexInBlock < 0 || entryIndexInBlock >= this.entries.length) {
      throw CellTraceError.ledgerIntegrity(
        `entry index ${entryIndexInBlock} out of range for block ${this.height}`
      );
    }
    let level = this.entries.map((e) => Block.hashLeaf(e.hash()));
    const leafHash = level[entryIndexInBlock];
    let idx = entryIndexInBlock;
    const steps: MerkleProofStep[] = [];

    while (level.length > 1) {
      const isRight = idx % 2 === 1;
      const siblingIdx = isRight ? idx - 1 : idx + 1;
      const sibling = siblingIdx < level.length ? level[siblingIdx] : level[idx];
      steps.push({ sibling, position: isRight ? 'left' : 'right' });

      const next: string[] = [];
      for (let i = 0; i < level.length; i += 2) {
        const left = level[i];
        const right = i + 1 < level.length ? level[i + 1] : level[i];
        next.push(Block.hashNode(left, right));
      }
      level = next;
      idx = Math.floor(idx / 2);
    }

    return {
      leaf_hash: leafHash,
      entry_index: entryIndexInBlock,
      merkle_root: this.merkle_root,
      steps,
    };
  }

  static verifyMerkleProof(proof: MerkleProof): boolean {
    if (!/^[a-f0-9]{64}$/i.test(proof.leaf_hash) || !/^[a-f0-9]{64}$/i.test(proof.merkle_root)) {
      return false;
    }
    let current = proof.leaf_hash;
    for (const step of proof.steps) {
      if (!/^[a-f0-9]{64}$/i.test(step.sibling)) return false;
      const left = step.position === 'left' ? step.sibling : current;
      const right = step.position === 'right' ? step.sibling : current;
      current = Block.hashNode(left, right);
    }
    return current === proof.merkle_root;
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
  private seenNonces: Set<string>;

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
    this.seenNonces = new Set();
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
    if (proof.nonce) {
      if (this.seenNonces.has(proof.nonce)) {
        throw CellTraceError.ledgerIntegrity(
          `replay detected: duplicate custody proof nonce ${proof.nonce}`
        );
      }
      this.seenNonces.add(proof.nonce);
    }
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
    manifest.verifyAll();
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

  public getMerkleProofForGlobalIndex(globalIndex: number): {
    block_height: number;
    entry_index_in_block: number;
    proof: MerkleProof;
    verified: boolean;
  } {
    for (const block of this.chain) {
      const idx = block.entries.findIndex((e) => e.index === globalIndex);
      if (idx !== -1) {
        const proof = block.generateMerkleProof(idx);
        return {
          block_height: block.height,
          entry_index_in_block: idx,
          proof,
          verified: Block.verifyMerkleProof(proof),
        };
      }
    }
    throw CellTraceError.ledgerIntegrity(
      `committed entry index ${globalIndex} not found`
    );
  }

  public findAllEntriesByBatteryId(batteryId: string): Array<{
    block_height: number;
    entry: LedgerEntry;
    merkle_proof: MerkleProof;
    merkle_verified: boolean;
  }> {
    const matches: Array<{
      block_height: number;
      entry: LedgerEntry;
      merkle_proof: MerkleProof;
      merkle_verified: boolean;
    }> = [];
    for (const block of this.chain) {
      for (let idx = 0; idx < block.entries.length; idx++) {
        const entry = block.entries[idx];
        if (
          entry.entry_type.type === 'CustodyTransfer' &&
          entry.entry_type.data.battery_id === batteryId
        ) {
          const proof = block.generateMerkleProof(idx);
          matches.push({
            block_height: block.height,
            entry,
            merkle_proof: proof,
            merkle_verified: Block.verifyMerkleProof(proof),
          });
        }
      }
    }
    return matches;
  }

  public findEntryByBatteryId(batteryId: string): {
    block_height: number;
    entry: LedgerEntry;
    merkle_proof: MerkleProof;
    merkle_verified: boolean;
  } | null {
    const all = this.findAllEntriesByBatteryId(batteryId);
    return all.length > 0 ? all[0] : null;
  }

  public verifyIntegrity(): void {
    if (this.chain.length === 0) {
      throw CellTraceError.ledgerIntegrity('empty chain');
    }
    const genesis = this.chain[0];
    const expectedGenesisMerkle = createHash('sha256')
      .update('celltrace-genesis')
      .digest('hex');
    if (
      genesis.height !== 0 ||
      genesis.previous_block_hash !== '0'.repeat(64) ||
      genesis.entries.length !== 0 ||
      genesis.merkle_root !== expectedGenesisMerkle
    ) {
      throw CellTraceError.ledgerIntegrity('invalid genesis block');
    }

    let expectedEntryIndex = 0;
    const seenNoncesCheck = new Set<string>();

    for (let i = 1; i < this.chain.length; i++) {
      const prev = this.chain[i - 1];
      const curr = this.chain[i];
      if (curr.height !== i) {
        throw CellTraceError.ledgerIntegrity(`block height mismatch at index ${i}`);
      }
      if (curr.previous_block_hash !== prev.hash()) {
        throw CellTraceError.ledgerIntegrity(`block ${i} previous hash mismatch`);
      }
      const expectedMerkle = Block.computeMerkleRoot(curr.entries);
      if (curr.merkle_root !== expectedMerkle) {
        throw CellTraceError.ledgerIntegrity(`block ${i} merkle root mismatch`);
      }
      for (let j = 0; j < curr.entries.length; j++) {
        const entry = curr.entries[j];
        if (entry.index !== expectedEntryIndex) {
          throw CellTraceError.ledgerIntegrity(
            `entry index continuity broken at block ${i} entry ${j}`
          );
        }
        expectedEntryIndex++;

        if (entry.entry_type.type === 'CustodyTransfer') {
          const proof = entry.entry_type.data;
          proof.verify();
          if (entry.data_hash !== proof.hash()) {
            throw CellTraceError.ledgerIntegrity(
              `custody data_hash mismatch at block ${i} entry ${j}`
            );
          }
          if (proof.nonce) {
            if (seenNoncesCheck.has(proof.nonce)) {
              throw CellTraceError.ledgerIntegrity(
                `duplicate nonce detected at block ${i} entry ${j}`
              );
            }
            seenNoncesCheck.add(proof.nonce);
          }
        } else if (entry.entry_type.type === 'ManifestRecord') {
          const manifest = entry.entry_type.data;
          manifest.verifyAll();
          if (entry.data_hash !== manifest.hash()) {
            throw CellTraceError.ledgerIntegrity(
              `manifest data_hash mismatch at block ${i} entry ${j}`
            );
          }
        }

        if (j > 0) {
          const prevEntry = curr.entries[j - 1];
          if (entry.previous_hash !== prevEntry.hash()) {
            throw CellTraceError.ledgerIntegrity(
              `entry chain broken at block ${i} entry ${j}`
            );
          }
        } else {
          if (entry.previous_hash !== prev.hash()) {
            throw CellTraceError.ledgerIntegrity(
              `cross-block entry link broken at block ${i}`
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
      architecture_note:
        'Single-node simulated permissioned ledger (Hyperledger Besu IBFT/QBFT target in production).',
      height: this.height(),
      entry_count: this.entryCount(),
      latest_hash: this.latestBlockHash(),
      chain: this.chain.map((b) => b.toJSON()),
      pending: this.pending.map((e) => e.toJSON()),
    };
  }
}
