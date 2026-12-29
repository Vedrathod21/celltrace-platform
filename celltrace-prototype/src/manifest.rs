use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::classification::TransportClassification;
use crate::crypto::CustodyProof;
use crate::zk::ZkProof;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TransportManifest {
    pub manifest_id: String,
    pub created_at: DateTime<Utc>,
    pub shipper: String,
    pub carrier: String,
    pub origin: String,
    pub destination: String,
    pub battery_serials: Vec<String>,
    pub classifications: Vec<TransportClassification>,
    pub custody_proofs: Vec<CustodyProof>,
    pub zk_proofs: Vec<ZkProof>,
    pub status: ManifestStatus,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum ManifestStatus {
    Draft,
    Verified,
    InTransit,
    Delivered,
    Rejected,
}

impl TransportManifest {
    pub fn new(
        shipper: impl Into<String>,
        carrier: impl Into<String>,
        origin: impl Into<String>,
        destination: impl Into<String>,
    ) -> Self {
        let ts = Utc::now().timestamp();
        Self {
            manifest_id: format!("CT-{:08X}", (ts as u32).wrapping_mul(0x9E3779B9)),
            created_at: Utc::now(),
            shipper: shipper.into(),
            carrier: carrier.into(),
            origin: origin.into(),
            destination: destination.into(),
            battery_serials: vec![],
            classifications: vec![],
            custody_proofs: vec![],
            zk_proofs: vec![],
            status: ManifestStatus::Draft,
        }
    }

    pub fn add_battery(
        &mut self,
        serial: impl Into<String>,
        classification: TransportClassification,
        custody: CustodyProof,
        zk: Option<ZkProof>,
    ) {
        self.battery_serials.push(serial.into());
        self.classifications.push(classification);
        self.custody_proofs.push(custody);
        if let Some(p) = zk {
            self.zk_proofs.push(p);
        }
    }

    pub fn hash(&self) -> String {
        let mut hasher = Sha256::new();
        hasher.update(self.manifest_id.as_bytes());
        hasher.update(self.shipper.as_bytes());
        hasher.update(self.carrier.as_bytes());
        hasher.update(self.origin.as_bytes());
        hasher.update(self.destination.as_bytes());
        for s in &self.battery_serials {
            hasher.update(s.as_bytes());
        }
        hex::encode(hasher.finalize())
    }

    pub fn verify_all(&mut self) -> crate::error::Result<bool> {
        for proof in &self.custody_proofs {
            proof.verify()?;
        }
        for zk in &mut self.zk_proofs {
            let bid = self.battery_serials.first().map(|s| s.as_str()).unwrap_or("");
            zk.verify(bid)?;
        }
        if self.custody_proofs.len() != self.battery_serials.len() {
            return Err(crate::error::CellTraceError::InvalidManifest(
                "custody proof count mismatch".into(),
            ));
        }
        self.status = ManifestStatus::Verified;
        Ok(true)
    }
}
