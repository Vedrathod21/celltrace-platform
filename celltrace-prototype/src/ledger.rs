use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::crypto::CustodyProof;
use crate::error::{CellTraceError, Result};
use crate::manifest::TransportManifest;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LedgerEntry {
    pub index: u64,
    pub timestamp: DateTime<Utc>,
    pub entry_type: EntryType,
    pub data_hash: String,
    pub previous_hash: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum EntryType {
    CustodyTransfer(CustodyProof),
    ManifestRecord(TransportManifest),
    ClassificationUpdate { battery_id: String, class: String },
}

impl LedgerEntry {
    pub fn hash(&self) -> String {
        let mut hasher = Sha256::new();
        hasher.update(self.index.to_le_bytes());
        hasher.update(self.timestamp.to_rfc3339().as_bytes());
        hasher.update(serde_json::to_vec(&self.entry_type).unwrap_or_default());
        hasher.update(self.data_hash.as_bytes());
        hasher.update(self.previous_hash.as_bytes());
        hex::encode(hasher.finalize())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Block {
    pub height: u64,
    pub timestamp: DateTime<Utc>,
    pub entries: Vec<LedgerEntry>,
    pub previous_block_hash: String,
    pub merkle_root: String,
}

impl Block {
    pub fn compute_merkle_root(entries: &[LedgerEntry]) -> String {
        if entries.is_empty() {
            return hex::encode(Sha256::digest(b"empty"));
        }
        let mut hashes: Vec<String> = entries.iter().map(|e| e.hash()).collect();
        while hashes.len() > 1 {
            let mut next = Vec::new();
            for chunk in hashes.chunks(2) {
                let mut hasher = Sha256::new();
                hasher.update(chunk[0].as_bytes());
                if chunk.len() > 1 {
                    hasher.update(chunk[1].as_bytes());
                } else {
                    hasher.update(chunk[0].as_bytes());
                }
                next.push(hex::encode(hasher.finalize()));
            }
            hashes = next;
        }
        hashes[0].clone()
    }

    pub fn hash(&self) -> String {
        let mut hasher = Sha256::new();
        hasher.update(self.height.to_le_bytes());
        hasher.update(self.timestamp.to_rfc3339().as_bytes());
        hasher.update(self.merkle_root.as_bytes());
        hasher.update(self.previous_block_hash.as_bytes());
        hex::encode(hasher.finalize())
    }
}

/// Permissioned distributed ledger simulation (Hyperledger Besu-inspired)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Ledger {
    pub chain: Vec<Block>,
    pub pending: Vec<LedgerEntry>,
    pub network_id: String,
}

impl Ledger {
    pub fn new(network_id: impl Into<String>) -> Self {
        let genesis = Block {
            height: 0,
            timestamp: Utc::now(),
            entries: vec![],
            previous_block_hash: "0".repeat(64),
            merkle_root: hex::encode(Sha256::digest(b"celltrace-genesis")),
        };
        Self {
            chain: vec![genesis],
            pending: vec![],
            network_id: network_id.into(),
        }
    }

    pub fn add_custody_proof(&mut self, proof: CustodyProof) -> Result<()> {
        proof.verify()?;
        let data_hash = proof.hash();
        let prev_hash = self
            .pending
            .last()
            .map(|e| e.hash())
            .unwrap_or_else(|| self.latest_block_hash());

        let entry = LedgerEntry {
            index: self.next_index(),
            timestamp: Utc::now(),
            entry_type: EntryType::CustodyTransfer(proof),
            data_hash,
            previous_hash: prev_hash,
        };
        self.pending.push(entry);
        Ok(())
    }

    pub fn add_manifest(&mut self, manifest: TransportManifest) -> Result<()> {
        let data_hash = manifest.hash();
        let prev_hash = self
            .pending
            .last()
            .map(|e| e.hash())
            .unwrap_or_else(|| self.latest_block_hash());

        let entry = LedgerEntry {
            index: self.next_index(),
            timestamp: Utc::now(),
            entry_type: EntryType::ManifestRecord(manifest),
            data_hash,
            previous_hash: prev_hash,
        };
        self.pending.push(entry);
        Ok(())
    }

    pub fn commit_block(&mut self) -> Result<Block> {
        if self.pending.is_empty() {
            return Err(CellTraceError::LedgerIntegrity(
                "no pending entries to commit".into(),
            ));
        }
        let height = self.chain.len() as u64;
        let prev_hash = self.latest_block_hash();
        let merkle = Block::compute_merkle_root(&self.pending);
        let block = Block {
            height,
            timestamp: Utc::now(),
            entries: std::mem::take(&mut self.pending),
            previous_block_hash: prev_hash,
            merkle_root: merkle,
        };
        self.chain.push(block.clone());
        Ok(block)
    }

    pub fn latest_block_hash(&self) -> String {
        self.chain.last().map(|b| b.hash()).unwrap_or_default()
    }

    fn next_index(&self) -> u64 {
        let committed: u64 = self.chain.iter().map(|b| b.entries.len() as u64).sum();
        committed + self.pending.len() as u64
    }

    /// Verify entire chain integrity
    pub fn verify_integrity(&self) -> Result<()> {
        if self.chain.is_empty() {
            return Err(CellTraceError::LedgerIntegrity("empty chain".into()));
        }
        for i in 1..self.chain.len() {
            let prev = &self.chain[i - 1];
            let curr = &self.chain[i];
            if curr.previous_block_hash != prev.hash() {
                return Err(CellTraceError::LedgerIntegrity(format!(
                    "block {} previous hash mismatch",
                    i
                )));
            }
            let expected_merkle = Block::compute_merkle_root(&curr.entries);
            if curr.merkle_root != expected_merkle {
                return Err(CellTraceError::LedgerIntegrity(format!(
                    "block {} merkle root mismatch",
                    i
                )));
            }
            // Verify entry chain
            for (j, entry) in curr.entries.iter().enumerate() {
                if let EntryType::CustodyTransfer(ref proof) = entry.entry_type {
                    proof.verify()?;
                }
                if j > 0 {
                    let prev_entry = &curr.entries[j - 1];
                    if entry.previous_hash != prev_entry.hash() {
                        return Err(CellTraceError::LedgerIntegrity(format!(
                            "entry chain broken at block {} entry {}",
                            i, j
                        )));
                    }
                }
            }
        }
        Ok(())
    }

    pub fn height(&self) -> u64 {
        self.chain.len() as u64 - 1
    }

    pub fn entry_count(&self) -> usize {
        self.chain.iter().map(|b| b.entries.len()).sum::<usize>() + self.pending.len()
    }
}
