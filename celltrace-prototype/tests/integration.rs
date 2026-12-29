use celltrace::battery::{simulate_telematics_reading, BatteryId, StateOfHealth};
use celltrace::classification::TransportClassification;
use celltrace::crypto::{commit_soh, CustodyProof, KeyPair};
use celltrace::ledger::Ledger;
use celltrace::manifest::TransportManifest;
use celltrace::zk::ZkProof;

#[test]
fn soh_validation_rejects_invalid_capacity() {
    let r = StateOfHealth::new(150.0, 1.0, 100, 30.0, 3.2);
    assert!(r.is_err());
}

#[test]
fn soh_marks_eol_correctly() {
    let soh = StateOfHealth::new(65.0, 1.2, 1200, 40.0, 3.0).unwrap();
    assert!(soh.is_eol);
    let soh2 = StateOfHealth::new(85.0, 1.1, 400, 35.0, 3.1).unwrap();
    assert!(!soh2.is_eol);
}

#[test]
fn custody_proof_roundtrip() {
    let keys = KeyPair::from_seed(42);
    let proof = CustodyProof::create(
        BatteryId::new("TEST-001"),
        "PartyA",
        "PartyB",
        "abc123commitment",
        None,
        &keys,
    );
    assert!(proof.verify().is_ok());
    let hash = proof.hash();
    assert_eq!(hash.len(), 64);
}

#[test]
fn custody_proof_tamper_fails() {
    let keys = KeyPair::from_seed(99);
    let mut proof = CustodyProof::create(
        BatteryId::new("TEST-002"),
        "PartyA",
        "PartyB",
        "commit",
        None,
        &keys,
    );
    proof.to_party = "Attacker".into();
    assert!(proof.verify().is_err());
}

#[test]
fn zk_proof_generation_and_verify() {
    let soh = StateOfHealth::new(58.0, 1.4, 1800, 48.0, 2.9).unwrap();
    let summary = soh.zk_summary();
    let mut proof = ZkProof::prove(&summary, "BAT-ZK-01", b"test-salt").unwrap();
    assert!(proof.verify("BAT-ZK-01").unwrap());
    assert!(proof.is_valid());
}

#[test]
fn ledger_integrity() {
    let mut ledger = Ledger::new("test-net");
    let keys = KeyPair::from_seed(7);
    for i in 0..3 {
        let proof = CustodyProof::create(
            BatteryId::new(format!("B-{}", i)),
            "A",
            "B",
            format!("c{}", i),
            None,
            &keys,
        );
        ledger.add_custody_proof(proof).unwrap();
    }
    let block = ledger.commit_block().unwrap();
    assert_eq!(block.height, 1);
    assert_eq!(block.entries.len(), 3);
    ledger.verify_integrity().unwrap();
}

#[test]
fn full_manifest_pilot() {
    let shipper = KeyPair::from_seed(123);
    let mut manifest = TransportManifest::new("ShipperCo", "CarrierCo", "TX", "CA");
    let soh = simulate_telematics_reading(&BatteryId::new("BAT-FULL-01"), 62.0);
    let summary = soh.zk_summary();
    let commitment = commit_soh(&serde_json::to_string(&summary).unwrap());
    let custody = CustodyProof::create(
        BatteryId::new("BAT-FULL-01"),
        "ShipperCo",
        "CarrierCo",
        &commitment,
        None,
        &shipper,
    );
    let mut zk = ZkProof::prove(&summary, "BAT-FULL-01", b"salt").unwrap();
    zk.verify("BAT-FULL-01").unwrap();
    let class = TransportClassification::classify(
        "BAT-FULL-01",
        "TX",
        "CA",
        summary.is_hazardous,
        summary.is_eol,
        summary.capacity_band,
    );
    manifest.add_battery("BAT-FULL-01", class, custody, Some(zk));
    assert!(manifest.verify_all().unwrap());
    assert_eq!(manifest.status, celltrace::manifest::ManifestStatus::Verified);
}

#[test]
fn classification_interstate_stricter() {
    let c = TransportClassification::classify(
        "X",
        "TX",
        "CA",
        true,
        false,
        celltrace::battery::CapacityBand::Medium,
    );
    assert!(c.is_interstate);
    assert!(c.requires_zk_proof());
}
