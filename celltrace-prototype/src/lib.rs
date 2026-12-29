//! CellTrace Core Library
//! Cloud Dynasty — Beyond Boundaries. Beyond Time.
//!
//! Zero-Knowledge Cryptographic Ledger for EV Battery Reverse Logistics Compliance.
//! Tracks state-of-health of hazardous lithium-ion batteries during transportation
//! using cryptographic custody proofs and a permissioned distributed ledger.

pub mod battery;
pub mod crypto;
pub mod ledger;
pub mod classification;
pub mod zk;
pub mod error;
pub mod manifest;

pub use battery::{Battery, BatteryId, StateOfHealth};
pub use crypto::{KeyPair, Signature, CustodyProof};
pub use ledger::{Ledger, Block, LedgerEntry};
pub use classification::{HazardClass, TransportClassification};
pub use zk::{ZkProof, ZkCircuit};
pub use error::CellTraceError;
pub use manifest::TransportManifest;

/// CellTrace version and branding
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
pub const BRAND: &str = "Cloud Dynasty · CellTrace";
pub const TAGLINE: &str = "Beyond Boundaries. Beyond Time.";
