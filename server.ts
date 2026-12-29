import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  getInfo,
  runIntegrationTests,
  runPilotDemo,
  type PilotRunResult,
} from './src/core/pilot.ts';
import { simulateTelematicsReading } from './src/core/battery.ts';
import { classifyTransport } from './src/core/classification.ts';
import { commitSoh, CustodyProof, Ed25519KeyPair } from './src/core/crypto.ts';
import { ZkProof } from './src/core/zk.ts';
import {
  buildDigitalBatteryPassport,
  type PassportRole,
} from './src/core/passport.ts';
import {
  COMPLIANCE_RULE_CATALOG,
  COMPLIANCE_RULES_VERSION,
} from './src/core/compliance.ts';
import { isSnarkjsInstalled, verifyGroth16Proof } from './src/core/groth16.ts';
import { verifyNitroAttestation } from './src/core/nitro.ts';
import { getCompiledContractInfo, probeBesuRpc } from './src/core/besu.ts';
import {
  getInfraStatus,
  getIotReadingsSnapshot,
  ingestIotTelemetry,
  verifyIotIngestKey,
} from './src/core/iot.ts';
import { detectChemistry } from './src/core/intelligence.ts';
import { assessRecyclingAndSecondLife } from './src/core/recycling.ts';
import { Block } from './src/core/ledger.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_ROLES = new Set<PassportRole>([
  'public',
  'regulator',
  'carrier',
  'recycler',
  'oem',
]);

// Simple in-memory fixed-window rate limiter for mutation routes
const rateWindows = new Map<string, { count: number; resetAt: number }>();
function mutationRateLimit(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const key = req.ip || 'local';
  const now = Date.now();
  if (rateWindows.size > 1000) {
    for (const [k, v] of rateWindows) {
      if (now > v.resetAt) rateWindows.delete(k);
    }
  }
  const entry = rateWindows.get(key);
  if (!entry || now > entry.resetAt) {
    rateWindows.set(key, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  entry.count++;
  if (entry.count > 60) {
    return res
      .status(429)
      .json({ error: 'Too many requests. Please wait a minute and retry.' });
  }
  return next();
}

function stripInternalLedger(run: PilotRunResult): Omit<PilotRunResult, '_ledger'> {
  const { _ledger: _ignored, ...publicRun } = run;
  return publicRun;
}

// In-memory store for pilot runs (single-node simulation; production target: PostgreSQL / Hyperledger Besu)
const pilotHistory: PilotRunResult[] = [];
const initialRun = runPilotDemo({ batteries: 25, origin: 'TX', destination: 'CA' });
pilotHistory.push(initialRun);

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/info', (_req, res) => {
    res.json(getInfo());
  });

  app.get('/api/report', (_req, res) => {
    const latest = pilotHistory[pilotHistory.length - 1];
    res.json(stripInternalLedger(latest));
  });

  app.get('/api/history', (_req, res) => {
    res.json(
      pilotHistory
        .slice()
        .reverse()
        .map((r) => ({
          id: r.id,
          created_at: r.created_at,
          manifest_id: r.report.pilot.manifest_id,
          origin: r.report.pilot.origin,
          destination: r.report.pilot.destination,
          batteries: r.report.pilot.batteries,
          integrity: r.report.integrity,
          ledger_height: r.report.ledger.height,
          entries: r.report.ledger.entries,
        }))
    );
  });

  app.get('/api/compliance/rules', (_req, res) => {
    res.json({
      version: COMPLIANCE_RULES_VERSION,
      disclaimer:
        'Configurable compliance screening rules. Verify requirements with qualified regulatory counsel before transporting hazardous batteries.',
      rules: COMPLIANCE_RULE_CATALOG,
    });
  });

  app.get('/api/passports/:serial', (req, res) => {
    const serial = String(req.params.serial ?? '').trim().slice(0, 64);
    const roleParam = String(req.query.role ?? 'regulator').toLowerCase() as PassportRole;
    const role: PassportRole = ALLOWED_ROLES.has(roleParam) ? roleParam : 'public';

    const latest = pilotHistory[pilotHistory.length - 1];
    const record = latest.batteries.find((b) => b.serial === serial);
    if (!record) {
      return res.status(404).json({ error: `Battery serial ${serial} not found in active manifest` });
    }
    res.json(buildDigitalBatteryPassport(latest, record, role));
  });

  app.get('/api/recycling/summary', (_req, res) => {
    const latest = pilotHistory[pilotHistory.length - 1];
    const gradeCounts: Record<string, number> = {};
    const totalMaterialsKg: Record<string, number> = {};
    let reuseEligibleCount = 0;

    for (const record of latest.batteries) {
      const chem = detectChemistry(record.serial);
      const assessment = assessRecyclingAndSecondLife(record.serial, record.soh, chem, 75);
      gradeCounts[assessment.grade] = (gradeCounts[assessment.grade] ?? 0) + 1;
      if (assessment.reuse_eligible) reuseEligibleCount++;
      for (const [mat, kg] of Object.entries(assessment.recoverable_materials_kg)) {
        totalMaterialsKg[mat] = Number(((totalMaterialsKg[mat] ?? 0) + kg).toFixed(2));
      }
    }

    res.json({
      manifest_id: latest.report.pilot.manifest_id,
      total_batteries: latest.batteries.length,
      reuse_eligible_count: reuseEligibleCount,
      recycle_only_count: latest.batteries.length - reuseEligibleCount,
      grade_counts: gradeCounts,
      estimated_recoverable_materials_kg: totalMaterialsKg,
      note: 'Estimated totals derived from nominal chemistry ratios; actual material yields require certified recycler assay.',
    });
  });

  app.post('/api/custody/transfer', mutationRateLimit, (req, res) => {
    const latest = pilotHistory[pilotHistory.length - 1];
    const ledger = latest._ledger;
    if (!ledger) {
      return res.status(404).json({ error: 'No active ledger found' });
    }
    const serial = String(req.body?.serial ?? '').trim().slice(0, 64);
    const toParty = String(req.body?.to_party ?? '').trim().slice(0, 80);
    if (!serial || !toParty || toParty.length < 2) {
      return res.status(400).json({ error: 'serial and to_party (min 2 chars) are required' });
    }
    const record = latest.batteries.find((b) => b.serial === serial);
    if (!record) {
      return res.status(404).json({ error: `Battery serial ${serial} not found in active manifest` });
    }

    try {
      const existingHops = ledger.findAllEntriesByBatteryId(serial);
      const latestHop =
        existingHops.length > 0 ? existingHops[existingHops.length - 1] : null;
      const latestProofData = latestHop
        ? (latestHop.entry.entry_type.data as CustodyProof)
        : null;
      const fromParty = latestProofData?.to_party ?? record.custody.to_party;
      const previousHash = latestProofData?.hash() ?? record.custody.hash;

      if (fromParty.toLowerCase() === toParty.toLowerCase()) {
        return res.status(400).json({ error: 'to_party must differ from current custodian' });
      }

      const handoffSigner = Ed25519KeyPair.fromSeed(`celltrace-custodian:${fromParty}`);
      const proof = CustodyProof.create(
        serial,
        fromParty,
        toParty,
        record.commitment,
        previousHash,
        handoffSigner
      );
      proof.verify();

      ledger.addCustodyProof(proof);
      const block = ledger.commitBlock();
      ledger.verifyIntegrity();

      latest.ledger = ledger.toJSON();
      latest.report.ledger.height = ledger.height();
      latest.report.ledger.entries = ledger.entryCount();
      latest.report.ledger.latest_hash = ledger.latestBlockHash();

      const merkleProof = block.generateMerkleProof(0);
      res.status(201).json({
        transferred: true,
        serial,
        from_party: fromParty,
        to_party: toParty,
        proof_hash: proof.hash(),
        previous_proof_hash: previousHash,
        signer_public_key: handoffSigner.publicKeyHex(),
        block_height: block.height,
        merkle_root: block.merkle_root,
        merkle_verified: Block.verifyMerkleProof(merkleProof),
        total_hops: existingHops.length + 1,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Custody transfer failed',
      });
    }
  });

  app.post('/api/ledger/merkle-proof', mutationRateLimit, (req, res) => {
    const latest = pilotHistory[pilotHistory.length - 1];
    const ledger = latest._ledger;
    if (!ledger) {
      return res.status(404).json({ error: 'No active ledger found' });
    }
    const index = Number(req.body?.entry_index ?? 0);
    if (!Number.isInteger(index) || index < 0) {
      return res.status(400).json({ error: 'entry_index must be a non-negative integer' });
    }
    try {
      res.json(ledger.getMerkleProofForGlobalIndex(index));
    } catch (err) {
      res.status(404).json({
        error: err instanceof Error ? err.message : 'Entry not found',
      });
    }
  });

  app.post('/api/demo', mutationRateLimit, (req, res) => {
    try {
      const batteries = Number(req.body?.batteries ?? 5);
      const origin =
        typeof req.body?.origin === 'string'
          ? req.body.origin.trim().slice(0, 10)
          : 'TX';
      const destination =
        typeof req.body?.destination === 'string'
          ? req.body.destination.trim().slice(0, 10)
          : 'CA';
      const shipper =
        typeof req.body?.shipper === 'string'
          ? req.body.shipper.trim().slice(0, 80)
          : 'EV-OEM-Recycling-TX';
      const carrier =
        typeof req.body?.carrier === 'string'
          ? req.body.carrier.trim().slice(0, 80)
          : 'GreenHaul Logistics';

      if (!Number.isFinite(batteries) || batteries < 1 || batteries > 500) {
        return res
          .status(400)
          .json({ error: 'batteries must be a number between 1 and 500' });
      }
      if (!/^[A-Za-z]{2,10}$/.test(origin) || !/^[A-Za-z]{2,10}$/.test(destination)) {
        return res
          .status(400)
          .json({ error: 'origin and destination must be valid state/region codes' });
      }

      const result = runPilotDemo({
        batteries,
        origin,
        destination,
        shipper,
        carrier,
      });
      pilotHistory.push(result);
      if (pilotHistory.length > 20) {
        pilotHistory.shift();
      }
      res.json(stripInternalLedger(result));
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to run pilot demo',
      });
    }
  });

  app.post('/api/verify', mutationRateLimit, (req, res) => {
    const latest = pilotHistory[pilotHistory.length - 1];
    const simulateTamper = Boolean(req.body?.simulate_tamper);
    const ledger = latest._ledger;

    if (!ledger) {
      return res.status(404).json({ error: 'No active ledger found' });
    }

    if (simulateTamper) {
      const keys = Ed25519KeyPair.fromSeed('celltrace-shipper-pilot-v2');
      const sample = latest.batteries[0];
      const proof = CustodyProof.create(
        sample?.serial ?? 'BAT-TEST-001',
        latest.shipper,
        latest.carrier,
        sample?.commitment ?? 'commit',
        null,
        keys
      );
      // Round-trip through JSON to verify asymmetrically using ONLY the public key
      const restored = new CustodyProof(JSON.parse(JSON.stringify(proof.toJSON())));
      const originalParty = restored.to_party;
      restored.to_party = 'UnauthorizedCarrier';
      try {
        restored.verify();
        return res.json({
          verified: true,
          simulate_tamper: true,
          message: 'Unexpected: tampered proof passed',
        });
      } catch (err) {
        return res.json({
          verified: false,
          simulate_tamper: true,
          algorithm: 'ed25519',
          original_to_party: originalParty,
          tampered_to_party: restored.to_party,
          error: err instanceof Error ? err.message : 'Signature verification failed',
        });
      }
    }

    try {
      ledger.verifyIntegrity();
      res.json({
        verified: true,
        simulate_tamper: false,
        network_id: ledger.network_id,
        height: ledger.height(),
        entries: ledger.entryCount(),
        latest_hash: ledger.latestBlockHash(),
        message:
          'Genesis block, block hashes, Merkle roots, index continuity, data hashes, nonces, and Ed25519 custody signatures verified',
      });
    } catch (err) {
      res.status(422).json({
        verified: false,
        error: err instanceof Error ? err.message : 'Ledger integrity check failed',
      });
    }
  });

  app.post('/api/classify', mutationRateLimit, (req, res) => {
    try {
      const serial =
        typeof req.body?.serial === 'string' && req.body.serial.trim()
          ? req.body.serial.trim().slice(0, 64)
          : 'BAT-NMC-1000-TX';
      const baseCapacity = Number(req.body?.base_capacity ?? 65);
      const origin = (
        typeof req.body?.origin === 'string' ? req.body.origin.trim() : 'TX'
      )
        .toUpperCase()
        .slice(0, 10);
      const destination = (
        typeof req.body?.destination === 'string' ? req.body.destination.trim() : 'CA'
      )
        .toUpperCase()
        .slice(0, 10);
      const salt =
        typeof req.body?.salt === 'string' && req.body.salt
          ? req.body.salt.slice(0, 128)
          : 'pilot-salt-0';

      if (!Number.isFinite(baseCapacity) || baseCapacity < 0 || baseCapacity > 100) {
        return res
          .status(400)
          .json({ error: 'base_capacity must be between 0 and 100' });
      }

      const soh = simulateTelematicsReading(serial, baseCapacity);
      const summary = soh.zkSummary();
      const commitment = commitSoh(JSON.stringify(summary));
      const zk = ZkProof.prove(summary, serial, Buffer.from(salt, 'utf8'));
      zk.verify(serial);
      const classification = classifyTransport(
        serial,
        origin,
        destination,
        summary.is_hazardous,
        summary.is_eol,
        summary.capacity_band
      );

      res.json({
        serial,
        soh: soh.toJSON(),
        summary,
        commitment,
        classification,
        zk_proof: zk.toJSON(),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Classification failed',
      });
    }
  });

  app.post('/api/tests', mutationRateLimit, (_req, res) => {
    res.json(runIntegrationTests());
  });

  app.get('/api/infra/status', async (_req, res) => {
    const snarkjsInstalled = await isSnarkjsInstalled();
    res.json({
      components: getInfraStatus(snarkjsInstalled),
      iot_auth_key_configured: Boolean((process.env.CELLTRACE_IOT_INGEST_KEY ?? '').trim()),
      snarkjs_installed: snarkjsInstalled,
      contract_artifact: getCompiledContractInfo(),
    });
  });

  app.get('/api/besu/status', async (_req, res) => {
    const [artifact, rpc] = await Promise.all([
      Promise.resolve(getCompiledContractInfo()),
      probeBesuRpc(),
    ]);
    res.json({ artifact, rpc });
  });

  app.get('/api/iot/readings', (_req, res) => {
    res.json(getIotReadingsSnapshot());
  });

  app.post('/api/iot/telemetry', mutationRateLimit, (req, res) => {
    const auth = verifyIotIngestKey(
      req.header('authorization'),
      req.header('x-api-key')
    );
    if (!auth.authorized) {
      return res.status(401).json({
        error: auth.reason || 'Unauthorized',
        auth_key_configured: auth.key_configured,
      });
    }
    try {
      const record = ingestIotTelemetry(req.body ?? {});
      res.status(201).json({
        ingested: true,
        auth_key_configured: auth.key_configured,
        record,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Telemetry ingestion failed';
      const status = msg.startsWith('Replay rejected:') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/zk/verify-groth16', mutationRateLimit, async (req, res) => {
    const vk =
      req.body?.verification_key && typeof req.body.verification_key === 'object'
        ? (req.body.verification_key as Record<string, unknown>)
        : null;
    const publicSignals = Array.isArray(req.body?.public_signals)
      ? req.body.public_signals.map((s: unknown) => String(s)).slice(0, 64)
      : [];
    const result = await verifyGroth16Proof(vk, publicSignals, req.body?.proof);
    res.status(result.verified ? 200 : 422).json(result);
  });

  app.post('/api/nitro/verify-attestation', mutationRateLimit, (req, res) => {
    const result = verifyNitroAttestation({
      attestation_document_b64: String(req.body?.attestation_document_b64 ?? '').slice(0, 16384),
      expected_pcr0_hex: String(req.body?.expected_pcr0_hex ?? '').slice(0, 128),
      expected_pcr1_hex:
        typeof req.body?.expected_pcr1_hex === 'string'
          ? req.body.expected_pcr1_hex.slice(0, 128)
          : undefined,
      expected_pcr2_hex:
        typeof req.body?.expected_pcr2_hex === 'string'
          ? req.body.expected_pcr2_hex.slice(0, 128)
          : undefined,
    });
    res.status(result.verified ? 200 : 422).json(result);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`CellTrace server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CellTrace server:', err);
  process.exit(1);
});
