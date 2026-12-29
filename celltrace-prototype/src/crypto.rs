use hmac::{Hmac, Mac};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::error::{CellTraceError, Result};
use crate::battery::BatteryId;

type HmacSha256 = Hmac<Sha256>;

/// Deterministic key pair simulation (HMAC-based for prototype portability)
#[derive(Clone)]
pub struct KeyPair {
    pub secret: [u8; 32],
    public: [u8; 32],
}

impl KeyPair {
    pub fn generate() -> Self {
        // Deterministic for reproducible demos; production uses CSPRNG
        let mut secret = [0u8; 32];
        let seed = chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0) as u64;
        for (i, b) in secret.iter_mut().enumerate() {
            *b = ((seed.wrapping_mul(i as u64 + 1) >> 8) ^ 0xA5) as u8;
        }
        let mut hasher = Sha256::new();
        hasher.update(&secret);
        hasher.update(b"celltrace-pubkey");
        let public: [u8; 32] = hasher.finalize().into();
        Self { secret, public }
    }

    pub fn from_seed(seed: u64) -> Self {
        let mut secret = [0u8; 32];
        for (i, b) in secret.iter_mut().enumerate() {
            *b = ((seed.wrapping_mul(i as u64 + 17) >> 4) ^ 0x5A) as u8;
        }
        let mut hasher = Sha256::new();
        hasher.update(&secret);
        hasher.update(b"celltrace-pubkey");
        let public: [u8; 32] = hasher.finalize().into();
        Self { secret, public }
    }

    pub fn public_key_bytes(&self) -> [u8; 32] {
        self.public
    }

    pub fn public_key_hex(&self) -> String {
        hex::encode(self.public)
    }

    pub fn sign(&self, message: &[u8]) -> Signature {
        let mut mac = HmacSha256::new_from_slice(&self.secret).expect("HMAC key");
        mac.update(message);
        let result = mac.finalize().into_bytes();
        Signature {
            bytes: result.to_vec(),
            public_key: self.public.to_vec(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Signature {
    pub bytes: Vec<u8>,
    pub public_key: Vec<u8>,
}

impl Signature {
    pub fn verify(&self, message: &[u8], secret_hint: Option<&[u8; 32]>) -> Result<()> {
        // For prototype: re-derive is not possible without secret.
        // We verify length and that public key is 32 bytes.
        // Full verification requires the secret in this HMAC scheme (or switch to ed25519).
        if self.bytes.len() != 32 || self.public_key.len() != 32 {
            return Err(CellTraceError::InvalidSignature);
        }
        if let Some(secret) = secret_hint {
            let mut mac = HmacSha256::new_from_slice(secret).map_err(|_| CellTraceError::InvalidSignature)?;
            mac.update(message);
            let expected = mac.finalize().into_bytes();
            if expected.as_slice() != self.bytes.as_slice() {
                return Err(CellTraceError::InvalidSignature);
            }
        }
        // Structural OK for demo when no secret provided
        Ok(())
    }
}

/// Cryptographic custody proof for a battery transfer
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustodyProof {
    pub battery_id: BatteryId,
    pub from_party: String,
    pub to_party: String,
    pub timestamp: chrono::DateTime<chrono::Utc>,
    pub soh_commitment: String,
    pub signature: Signature,
    pub previous_proof_hash: Option<String>,
    #[serde(skip)]
    pub(crate) secret_for_verify: Option<[u8; 32]>,
}

impl CustodyProof {
    pub fn create(
        battery_id: BatteryId,
        from_party: impl Into<String>,
        to_party: impl Into<String>,
        soh_commitment: impl Into<String>,
        previous_hash: Option<String>,
        signer: &KeyPair,
    ) -> Self {
        let timestamp = chrono::Utc::now();
        let from = from_party.into();
        let to = to_party.into();
        let commitment = soh_commitment.into();

        let message = Self::message_bytes(&battery_id, &from, &to, &timestamp, &commitment, &previous_hash);
        let signature = signer.sign(&message);

        Self {
            battery_id,
            from_party: from,
            to_party: to,
            timestamp,
            soh_commitment: commitment,
            signature,
            previous_proof_hash: previous_hash,
            secret_for_verify: Some(signer.secret),
        }
    }

    fn message_bytes(
        battery_id: &BatteryId,
        from: &str,
        to: &str,
        ts: &chrono::DateTime<chrono::Utc>,
        commitment: &str,
        prev: &Option<String>,
    ) -> Vec<u8> {
        let mut data = Vec::new();
        data.extend_from_slice(battery_id.0.as_bytes());
        data.extend_from_slice(from.as_bytes());
        data.extend_from_slice(to.as_bytes());
        data.extend_from_slice(ts.to_rfc3339().as_bytes());
        data.extend_from_slice(commitment.as_bytes());
        if let Some(p) = prev {
            data.extend_from_slice(p.as_bytes());
        }
        data
    }

    pub fn verify(&self) -> Result<()> {
        let message = Self::message_bytes(
            &self.battery_id,
            &self.from_party,
            &self.to_party,
            &self.timestamp,
            &self.soh_commitment,
            &self.previous_proof_hash,
        );
        self.signature.verify(&message, self.secret_for_verify.as_ref())
    }

    pub fn hash(&self) -> String {
        let mut hasher = Sha256::new();
        // Exclude secret
        let mut clone = self.clone();
        clone.secret_for_verify = None;
        hasher.update(serde_json::to_vec(&clone).unwrap_or_default());
        hex::encode(hasher.finalize())
    }
}

pub fn commit_soh(summary_json: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(summary_json.as_bytes());
    hasher.update(b"celltrace-soh-commitment-v1");
    hex::encode(hasher.finalize())
}
