use thiserror::Error;

#[derive(Error, Debug)]
pub enum CellTraceError {
    #[error("Invalid battery state of health: {0}")]
    InvalidSoH(String),
    #[error("Signature verification failed")]
    InvalidSignature,
    #[error("Ledger integrity check failed: {0}")]
    LedgerIntegrity(String),
    #[error("Classification mismatch: expected {expected}, got {actual}")]
    ClassificationMismatch { expected: String, actual: String },
    #[error("ZK proof verification failed: {0}")]
    ZkVerificationFailed(String),
    #[error("Custody chain broken at entry {0}")]
    BrokenCustody(String),
    #[error("Serialization error: {0}")]
    Serialization(String),
    #[error("Invalid manifest: {0}")]
    InvalidManifest(String),
}

pub type Result<T> = std::result::Result<T, CellTraceError>;
