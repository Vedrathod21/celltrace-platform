-- Production PostgreSQL 16+ Multi-Tenant RBAC & Compliance Schema for CellTrace
-- Deployment target: Managed PostgreSQL (e.g., AWS RDS, Cloud SQL, or self-hosted).
-- Enforce Row-Level Security (RLS) by setting app.current_tenant_id per transaction.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  CREATE TYPE celltrace_role AS ENUM ('oem', 'carrier', 'recycler', 'regulator', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE hazard_class AS ENUM ('Class 9A (DDR / Damaged)', 'Class 9 (Fully Regulated)', 'Excepted Lithium-Ion');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS organizations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            TEXT NOT NULL UNIQUE CHECK (length(slug) BETWEEN 2 AND 64),
  legal_name      TEXT NOT NULL CHECK (length(legal_name) BETWEEN 2 AND 200),
  org_type        celltrace_role NOT NULL,
  jurisdiction    TEXT NOT NULL CHECK (length(jurisdiction) BETWEEN 2 AND 16),
  ed25519_pub_hex CHAR(64),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email           TEXT NOT NULL UNIQUE CHECK (length(email) BETWEEN 5 AND 254),
  display_name    TEXT NOT NULL CHECK (length(display_name) BETWEEN 1 AND 120),
  idp_subject     TEXT NOT NULL UNIQUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  disabled_at     TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS org_memberships (
  org_id          UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role            celltrace_role NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, user_id)
);

CREATE TABLE IF NOT EXISTS batteries (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_org_id   UUID NOT NULL REFERENCES organizations(id),
  serial          TEXT NOT NULL UNIQUE CHECK (length(serial) BETWEEN 3 AND 64),
  chemistry       TEXT NOT NULL CHECK (chemistry IN ('NMC', 'LFP', 'NCA', 'LTO')),
  nominal_kwh     NUMERIC(8,2) NOT NULL CHECK (nominal_kwh > 0),
  manufactured_at DATE,
  passport_status TEXT NOT NULL DEFAULT 'active',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_batteries_tenant ON batteries (tenant_org_id);

CREATE TABLE IF NOT EXISTS telemetry_readings (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_org_id     UUID NOT NULL REFERENCES organizations(id),
  battery_id        UUID NOT NULL REFERENCES batteries(id) ON DELETE CASCADE,
  device_id         TEXT NOT NULL CHECK (length(device_id) BETWEEN 1 AND 64),
  nonce             TEXT NOT NULL UNIQUE CHECK (length(nonce) BETWEEN 8 AND 128),
  capacity_pct      NUMERIC(5,2) NOT NULL CHECK (capacity_pct BETWEEN 0 AND 100),
  resistance_factor NUMERIC(6,3) NOT NULL CHECK (resistance_factor > 0),
  cycle_count       INTEGER NOT NULL CHECK (cycle_count >= 0),
  max_temp_c        NUMERIC(5,2) NOT NULL,
  min_voltage       NUMERIC(5,2) NOT NULL CHECK (min_voltage >= 0),
  gps_lat           NUMERIC(9,6),
  gps_lng           NUMERIC(9,6),
  origin_state      TEXT NOT NULL CHECK (length(origin_state) BETWEEN 2 AND 16),
  dest_state        TEXT NOT NULL CHECK (length(dest_state) BETWEEN 2 AND 16),
  hazard_class      TEXT NOT NULL,
  health_score      SMALLINT NOT NULL CHECK (health_score BETWEEN 0 AND 100),
  risk_score        SMALLINT NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
  recorded_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_telemetry_battery_time ON telemetry_readings (battery_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_telemetry_tenant ON telemetry_readings (tenant_org_id);

CREATE TABLE IF NOT EXISTS manifests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_org_id   UUID NOT NULL REFERENCES organizations(id),
  manifest_code   TEXT NOT NULL UNIQUE,
  origin_state    TEXT NOT NULL,
  dest_state      TEXT NOT NULL,
  battery_count   INTEGER NOT NULL CHECK (battery_count > 0),
  status          TEXT NOT NULL DEFAULT 'verified',
  merkle_root_hex CHAR(64) NOT NULL,
  besu_tx_hash    TEXT,
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS custody_proofs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_org_id   UUID NOT NULL REFERENCES organizations(id),
  manifest_id     UUID NOT NULL REFERENCES manifests(id) ON DELETE CASCADE,
  battery_id      UUID NOT NULL REFERENCES batteries(id),
  nonce           TEXT NOT NULL UNIQUE,
  event_hash_hex  CHAR(64) NOT NULL,
  signature_hex   TEXT NOT NULL,
  signer_pub_hex  TEXT NOT NULL,
  algorithm       TEXT NOT NULL CHECK (algorithm IN ('ed25519', 'hmac-sha256-legacy')),
  verified        BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS zk_proofs (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_org_id     UUID NOT NULL REFERENCES organizations(id),
  battery_id        UUID NOT NULL REFERENCES batteries(id),
  circuit_version   TEXT NOT NULL,
  proof_system      TEXT NOT NULL CHECK (proof_system IN ('groth16', 'plonk', 'simulated_commitment')),
  is_real_snark     BOOLEAN NOT NULL DEFAULT false,
  battery_id_hash   CHAR(64) NOT NULL,
  commitment_hex    CHAR(64) NOT NULL,
  proof_payload     JSONB,
  public_signals    JSONB,
  verified          BOOLEAN NOT NULL DEFAULT false,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ledger_anchors (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  manifest_id     UUID NOT NULL REFERENCES manifests(id),
  chain_id        INTEGER NOT NULL,
  block_number    BIGINT,
  tx_hash         TEXT,
  merkle_root_hex CHAR(64) NOT NULL,
  anchored_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_events (
  id              BIGSERIAL PRIMARY KEY,
  tenant_org_id   UUID REFERENCES organizations(id),
  actor_user_id   UUID REFERENCES users(id),
  action          TEXT NOT NULL,
  resource_type   TEXT NOT NULL,
  resource_id     TEXT,
  metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row-Level Security on tenant-scoped tables.
ALTER TABLE batteries ENABLE ROW LEVEL SECURITY;
ALTER TABLE telemetry_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE manifests ENABLE ROW LEVEL SECURITY;
ALTER TABLE custody_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE zk_proofs ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_batteries ON batteries
  USING (tenant_org_id = current_setting('app.current_tenant_id', true)::uuid);
CREATE POLICY tenant_isolation_telemetry ON telemetry_readings
  USING (tenant_org_id = current_setting('app.current_tenant_id', true)::uuid);
CREATE POLICY tenant_isolation_manifests ON manifests
  USING (tenant_org_id = current_setting('app.current_tenant_id', true)::uuid);
CREATE POLICY tenant_isolation_custody ON custody_proofs
  USING (tenant_org_id = current_setting('app.current_tenant_id', true)::uuid);
CREATE POLICY tenant_isolation_zk ON zk_proofs
  USING (tenant_org_id = current_setting('app.current_tenant_id', true)::uuid);
