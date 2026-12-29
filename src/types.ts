export interface TechMappingItem {
  production_target: string;
  prototype_implementation: string;
}

export interface WorkflowStep {
  step: string;
  title: string;
  detail: string;
}

export interface MissionObjective {
  id: string;
  step: string;
  title: string;
  detail: string;
}

export interface RiskItem {
  title: string;
  mitigation: string;
}

export interface InfoResponse {
  brand: string;
  product_name: string;
  category: string;
  target_customers: string;
  tagline: string;
  version: string;
  description: string;
  problem: string;
  market_opportunity: string;
  market_detail: string;
  business_model: string;
  how_it_works: WorkflowStep[];
  mission: MissionObjective[];
  risks: RiskItem[];
  prototype_scope: string[];
  technology_mapping: TechMappingItem[];
  circom_template: string;
}

export interface PilotReport {
  brand: string;
  integrity: 'VERIFIED' | 'FAILED';
  ledger: {
    entries: number;
    height: number;
    latest_hash: string;
    network_id: string;
  };
  pilot: {
    batteries: number;
    destination: string;
    manifest_id: string;
    origin: string;
    status: string;
  };
  tagline: string;
  version: string;
}

export interface PilotSummaryStats {
  avg_soh_pct: number;
  avg_resistance: number;
  avg_temp_c: number;
  hazardous_count: number;
  eol_count: number;
  stricter_dest_count: number;
  band_counts: Record<string, number>;
  federal_class_counts: Record<string, number>;
  dest_class_counts: Record<string, number>;
}

export interface BatteryRecord {
  serial: string;
  soh: {
    capacity_pct: number;
    resistance_factor: number;
    cycle_count: number;
    max_temp_c: number;
    min_voltage: number;
    measured_at: string;
    is_eol: boolean;
    is_hazardous: boolean;
  };
  summary: {
    capacity_band: string;
    is_hazardous: boolean;
    is_eol: boolean;
  };
  commitment: string;
  classification: {
    battery_id: string;
    origin_state: string;
    destination_state: string;
    federal_class: string;
    federal_class_label: string;
    origin_state_class: string;
    origin_state_class_label: string;
    dest_state_class: string;
    dest_state_class_label: string;
    packaging_group: string;
    special_provisions: string[];
    is_interstate: boolean;
    requires_zk_proof: boolean;
  };
  custody: {
    battery_id: string;
    from_party: string;
    to_party: string;
    timestamp: string;
    soh_commitment: string;
    previous_proof_hash: string | null;
    hash: string;
    signature: {
      bytes_hex: string;
      public_key_hex: string;
    };
  };
  zk_proof: {
    circuit: string;
    public_inputs: {
      capacity_band: string;
      is_hazardous: boolean;
      is_eol: boolean;
      battery_commitment: string;
    };
    proof_hex: string;
    commitment: string;
    verified: boolean;
  };
}

export interface LedgerBlock {
  height: number;
  timestamp: string;
  previous_block_hash: string;
  merkle_root: string;
  hash: string;
  entries: Array<{
    index: number;
    timestamp: string;
    entry_type: { type: string; data: unknown };
    data_hash: string;
    previous_hash: string;
    hash: string;
  }>;
}

export interface PilotRun {
  id: string;
  created_at: string;
  shipper: string;
  shipper_public_key: string;
  carrier: string;
  report: PilotReport;
  summary_stats: PilotSummaryStats;
  batteries: BatteryRecord[];
  ledger: {
    network_id: string;
    height: number;
    entry_count: number;
    latest_hash: string;
    chain: LedgerBlock[];
  };
  console_output: string[];
}

export interface HistoryItem {
  id: string;
  created_at: string;
  manifest_id: string;
  origin: string;
  destination: string;
  batteries: number;
  integrity: string;
  ledger_height: number;
  entries: number;
}

export interface VerifyResponse {
  verified: boolean;
  simulate_tamper: boolean;
  message?: string;
  error?: string;
  original_to_party?: string;
  tampered_to_party?: string;
  network_id?: string;
  height?: number;
  entries?: number;
  latest_hash?: string;
}

export interface TestSuiteResponse {
  total: number;
  passed: number;
  failed: number;
  results: Array<{
    name: string;
    passed: boolean;
    duration_ms: number;
    detail: string;
  }>;
}

export type TabId = 'overview' | 'pilot' | 'passport' | 'ledger' | 'tests';

export type PassportRole = 'public' | 'regulator' | 'carrier' | 'recycler' | 'oem';

export interface MerkleProofResponse {
  block_height: number;
  entry_index_in_block: number;
  verified: boolean;
  proof: {
    leaf_hash: string;
    entry_index: number;
    merkle_root: string;
    steps: Array<{ sibling: string; position: 'left' | 'right' }>;
  };
}

export interface DigitalBatteryPassportResponse {
  passport_id: string;
  schema_version: string;
  access_role: PassportRole;
  battery_id: string;
  identity: {
    manufacturer: string;
    chemistry: string;
    chemistry_name: string;
    nominal_capacity_kwh: number;
    origin_state: string;
    destination_state: string;
    manifest_id: string;
  };
  verification: {
    signature_algorithm: string;
    signer_public_key: string;
    custody_hash: string;
    zk_mode: string;
    is_real_snark: boolean;
    merkle_block_height: number | null;
    merkle_root: string | null;
    merkle_proof_verified: boolean;
    merkle_proof: MerkleProofResponse['proof'] | null;
  };
  health_summary: {
    capacity_band: string;
    is_hazardous: boolean;
    is_eol: boolean;
    exact_metrics: BatteryRecord['soh'] | null;
  };
  intelligence: {
    chemistry?: string;
    estimated_soc_pct?: number;
    health_score?: number;
    risk_score?: number;
    risk_level: string;
    estimated_rul_cycles?: number;
    estimated_rul_months?: number;
    anomalies?: string[];
    degradation_forecast_12m?: Array<{ month: number; projected_soh_pct: number }>;
    recommendation: string;
    confidence: string;
    supporting_signals?: string[];
    limitations: string;
  };
  compliance: {
    rules_version: string;
    disclaimer: string;
    evaluations: Array<{
      rule_id: string;
      framework: string;
      jurisdiction: string;
      status: 'Pass' | 'Action Required' | 'Review Required';
      finding: string;
      source_reference: string;
      requires_legal_validation: boolean;
    }>;
  };
  recycling: {
    grade: string;
    reuse_eligible: boolean;
    recommended_pathway: string;
    nominal_pack_kwh: number;
    estimated_pack_mass_kg: number;
    recoverable_materials_kg: Record<string, number>;
    recovery_efficiency_pct: number;
    certificate_id: string;
    circularity_note: string;
  };
  custody_history: Array<{
    event: string;
    from_party: string;
    to_party: string;
    timestamp: string;
    proof_hash: string;
  }>;
  redacted_fields: string[];
  qr_payload: string;
  qr_matrix: boolean[][];
}

export interface IotIngestedRecord {
  id: string;
  received_at: string;
  device_id: string;
  nonce: string;
  serial: string;
  origin: string;
  destination: string;
  gps: { lat: number; lng: number } | null;
  soh: BatteryRecord['soh'];
  summary: BatteryRecord['summary'];
  commitment: string;
  intelligence: {
    chemistry: string;
    health_score: number;
    risk_score: number;
    risk_level: string;
    recommendation: string;
    confidence: string;
    limitations: string;
  };
  classification: BatteryRecord['classification'];
  custody_hash: string;
  signer_public_key: string;
  ledger_block_height: number;
  ledger_merkle_root: string;
  zk_proof: BatteryRecord['zk_proof'];
}

export interface IotReadingsSnapshot {
  network_id: string;
  ledger_height: number;
  total_ingested: number;
  auth_key_configured: boolean;
  gateway_public_key: string;
  readings: IotIngestedRecord[];
}

export interface InfraComponentStatus {
  id: string;
  name: string;
  mode: 'live_runtime' | 'external_deployment_ready';
  summary: string;
  artifact_path: string | null;
  endpoint: string | null;
}

export interface AdapterCheckResponse {
  verified: boolean;
  is_real_snark?: boolean;
  verifier_installed?: boolean;
  hardware_verified?: boolean;
  cose_header_detected?: boolean;
  status: string;
  reason: string;
  decoded_length_bytes?: number;
}

export interface BesuStatusResponse {
  artifact: {
    compiled: boolean;
    compiler: string | null;
    bytecode_bytes: number;
    abi_entries: number;
    artifact_path: string;
  };
  rpc: {
    configured: boolean;
    reachable: boolean;
    status: 'connected' | 'not_configured' | 'unreachable';
    chain_id: string | null;
    block_number: string | null;
    validator_count: number | null;
    contract_address: string | null;
    reason: string;
  };
}

export function shortHash(h: string | null | undefined, len = 16): string {
  if (!h) return 'Genesis';
  if (h.length <= len) return h;
  return `${h.slice(0, len)}…`;
}
