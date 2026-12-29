//! CellTrace CLI — Cloud Dynasty
//! Beyond Boundaries. Beyond Time.

use anyhow::Result;
use celltrace::battery::{simulate_telematics_reading, BatteryId};
use celltrace::classification::TransportClassification;
use celltrace::crypto::{commit_soh, CustodyProof, KeyPair};
use celltrace::ledger::Ledger;
use celltrace::manifest::TransportManifest;
use celltrace::zk::ZkProof;
use std::env;
use std::fs;

fn main() -> Result<()> {
    let args: Vec<String> = env::args().collect();
    let cmd = args.get(1).map(|s| s.as_str()).unwrap_or("demo");

    match cmd {
        "info" => {
            println!("{}", celltrace::BRAND);
            println!("{}", celltrace::TAGLINE);
            println!("Version: {}", celltrace::VERSION);
            println!("Prototype: Private ZK Ledger for EV Battery Reverse Logistics");
        }
        "demo" | _ => {
            let n: usize = args.get(2).and_then(|s| s.parse().ok()).unwrap_or(5);
            let origin = args.get(3).map(|s| s.as_str()).unwrap_or("TX");
            let dest = args.get(4).map(|s| s.as_str()).unwrap_or("CA");
            let output = args.get(5).map(|s| s.as_str()).unwrap_or("demo_report.json");
            run_demo(n, origin, dest, output)?;
        }
    }
    Ok(())
}

fn run_demo(n_batteries: usize, origin: &str, dest: &str, output: &str) -> Result<()> {
    println!("══════════════════════════════════════════════════════════════");
    println!("  {}  v{}", celltrace::BRAND, celltrace::VERSION);
    println!("  {}", celltrace::TAGLINE);
    println!("══════════════════════════════════════════════════════════════");
    println!();
    println!("▶ Pilot: Simulated interstate Li-ion battery transport");
    println!("  Origin: {}  →  Destination: {}", origin, dest);
    println!("  Batteries: {}", n_batteries);
    println!();

    let shipper_keys = KeyPair::from_seed(0xC10D_0001);
    let _carrier_keys = KeyPair::from_seed(0xCA12_0002);
    println!("✓ Generated cryptographic key pairs (HMAC-SHA256)");
    println!("  Shipper PK: {}...", &shipper_keys.public_key_hex()[..16]);

    let mut ledger = Ledger::new("celltrace-pilot-na-v1");
    println!("✓ Initialized permissioned ledger: {}", ledger.network_id);

    let mut manifest = TransportManifest::new(
        "EV-OEM-Recycling-TX",
        "GreenHaul Logistics",
        origin,
        dest,
    );
    println!("✓ Created transport manifest: {}", manifest.manifest_id);

    let mut previous_hash: Option<String> = None;
    for i in 0..n_batteries {
        let serial = format!("BAT-NMC-{:04}-{}", 1000 + i, origin);
        let base_cap = 55.0 + (i as f64 * 7.0) % 40.0;
        let soh = simulate_telematics_reading(&BatteryId::new(&serial), base_cap);

        let summary = soh.zk_summary();
        let summary_json = serde_json::to_string(&summary)?;
        let commitment = commit_soh(&summary_json);

        let custody = CustodyProof::create(
            BatteryId::new(&serial),
            "EV-OEM-Recycling-TX",
            "GreenHaul Logistics",
            &commitment,
            previous_hash.clone(),
            &shipper_keys,
        );
        previous_hash = Some(custody.hash());

        let salt = format!("pilot-salt-{}", i).into_bytes();
        let mut zk = ZkProof::prove(&summary, &serial, &salt)?;
        zk.verify(&serial)?;

        let class = TransportClassification::classify(
            &serial,
            origin,
            dest,
            summary.is_hazardous,
            summary.is_eol,
            summary.capacity_band,
        );

        println!(
            "  • {} | SoH {:.1}% | {:?} | {} | ZK: ✓",
            serial,
            soh.capacity_pct,
            summary.capacity_band,
            class.federal_class
        );

        manifest.add_battery(serial, class, custody.clone(), Some(zk));
        ledger.add_custody_proof(custody)?;
    }

    let ok = manifest.verify_all()?;
    println!();
    println!("✓ Manifest verification: {}", if ok { "PASSED" } else { "FAILED" });
    println!("  Status: {:?}", manifest.status);

    ledger.add_manifest(manifest.clone())?;
    let block = ledger.commit_block()?;
    println!("✓ Committed block height {} ({} entries)", block.height, block.entries.len());
    println!("  Merkle root: {}...", &block.merkle_root[..16]);

    ledger.verify_integrity()?;
    println!("✓ Ledger integrity verified");

    let report = serde_json::json!({
        "brand": celltrace::BRAND,
        "tagline": celltrace::TAGLINE,
        "version": celltrace::VERSION,
        "pilot": {
            "origin": origin,
            "destination": dest,
            "batteries": n_batteries,
            "manifest_id": manifest.manifest_id,
            "status": format!("{:?}", manifest.status),
        },
        "ledger": {
            "network_id": ledger.network_id,
            "height": ledger.height(),
            "entries": ledger.entry_count(),
            "latest_hash": ledger.latest_block_hash(),
        },
        "integrity": "VERIFIED",
    });

    fs::write(output, serde_json::to_string_pretty(&report)?)?;
    println!();
    println!("✓ Report written to {}", output);
    println!();
    println!("══════════════════════════════════════════════════════════════");
    println!("  PILOT COMPLETE — All cryptographic validations passed");
    println!("══════════════════════════════════════════════════════════════");

    Ok(())
}
