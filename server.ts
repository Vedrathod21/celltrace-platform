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
import { commitSoh, CustodyProof, KeyPair } from './src/core/crypto.ts';
import { ZkProof } from './src/core/zk.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function stripInternalLedger(run: PilotRunResult): Omit<PilotRunResult, '_ledger'> {
  const { _ledger: _ignored, ...publicRun } = run;
  return publicRun;
}

// In-memory store for pilot runs (mirrors the simulated in-memory ledger in the original Rust prototype)
const pilotHistory: PilotRunResult[] = [];
const initialRun = runPilotDemo({ batteries: 5, origin: 'TX', destination: 'CA' });
pilotHistory.push(initialRun);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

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

  app.post('/api/demo', (req, res) => {
    try {
      const batteries = Number(req.body?.batteries ?? 5);
      const origin = typeof req.body?.origin === 'string' ? req.body.origin : 'TX';
      const destination =
        typeof req.body?.destination === 'string' ? req.body.destination : 'CA';
      const shipper =
        typeof req.body?.shipper === 'string'
          ? req.body.shipper
          : 'EV-OEM-Recycling-TX';
      const carrier =
        typeof req.body?.carrier === 'string'
          ? req.body.carrier
          : 'GreenHaul Logistics';

      if (!Number.isFinite(batteries) || batteries < 1 || batteries > 500) {
        return res
          .status(400)
          .json({ error: 'batteries must be a number between 1 and 500' });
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

  app.post('/api/verify', (req, res) => {
    const latest = pilotHistory[pilotHistory.length - 1];
    const simulateTamper = Boolean(req.body?.simulate_tamper);
    const ledger = latest._ledger;

    if (!ledger) {
      return res.status(404).json({ error: 'No active ledger found' });
    }

    if (simulateTamper) {
      const keys = KeyPair.fromSeed(0xc10d0001n);
      const sample = latest.batteries[0];
      const proof = CustodyProof.create(
        sample?.serial ?? 'BAT-TEST-001',
        latest.shipper,
        latest.carrier,
        sample?.commitment ?? 'commit',
        null,
        keys
      );
      const originalParty = proof.to_party;
      proof.to_party = 'UnauthorizedCarrier';
      try {
        proof.verify();
        return res.json({
          verified: true,
          simulate_tamper: true,
          message: 'Unexpected: tampered proof passed',
        });
      } catch (err) {
        return res.json({
          verified: false,
          simulate_tamper: true,
          original_to_party: originalParty,
          tampered_to_party: proof.to_party,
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
        message: 'All block hashes, Merkle roots, and custody signatures verified',
      });
    } catch (err) {
      res.status(422).json({
        verified: false,
        error: err instanceof Error ? err.message : 'Ledger integrity check failed',
      });
    }
  });

  app.post('/api/classify', (req, res) => {
    try {
      const serial =
        typeof req.body?.serial === 'string' && req.body.serial.trim()
          ? req.body.serial.trim()
          : 'BAT-NMC-1000-TX';
      const baseCapacity = Number(req.body?.base_capacity ?? 65);
      const origin = (
        typeof req.body?.origin === 'string' ? req.body.origin : 'TX'
      )
        .toUpperCase()
        .slice(0, 10);
      const destination = (
        typeof req.body?.destination === 'string' ? req.body.destination : 'CA'
      )
        .toUpperCase()
        .slice(0, 10);
      const salt =
        typeof req.body?.salt === 'string' && req.body.salt
          ? req.body.salt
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

  app.post('/api/tests', (_req, res) => {
    res.json(runIntegrationTests());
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
