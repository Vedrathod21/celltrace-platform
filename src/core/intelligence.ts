import type { StateOfHealthData } from './battery.ts';

export type BatteryChemistry = 'NMC' | 'LFP' | 'NCA' | 'LTO';

export interface ChemistrySpec {
  code: BatteryChemistry;
  name: string;
  rated_cycles: number;
  nominal_cell_voltage: number;
  max_safe_temp_c: number;
  energy_density_wh_kg: number;
  composition_pct: Record<string, number>;
}

export const CHEMISTRY_SPECS: Record<BatteryChemistry, ChemistrySpec> = {
  NMC: {
    code: 'NMC',
    name: 'Nickel Manganese Cobalt (NMC 811)',
    rated_cycles: 2000,
    nominal_cell_voltage: 3.7,
    max_safe_temp_c: 55,
    energy_density_wh_kg: 260,
    composition_pct: { Lithium: 6, Nickel: 42, Cobalt: 9, Manganese: 8, Copper: 11, Aluminum: 16 },
  },
  LFP: {
    code: 'LFP',
    name: 'Lithium Iron Phosphate (LiFePO4)',
    rated_cycles: 3500,
    nominal_cell_voltage: 3.2,
    max_safe_temp_c: 60,
    energy_density_wh_kg: 170,
    composition_pct: { Lithium: 4, Iron: 34, Phosphate: 22, Copper: 12, Aluminum: 18 },
  },
  NCA: {
    code: 'NCA',
    name: 'Nickel Cobalt Aluminum (NCA)',
    rated_cycles: 1800,
    nominal_cell_voltage: 3.6,
    max_safe_temp_c: 52,
    energy_density_wh_kg: 270,
    composition_pct: { Lithium: 7, Nickel: 44, Cobalt: 8, Aluminum: 19, Copper: 12 },
  },
  LTO: {
    code: 'LTO',
    name: 'Lithium Titanate (LTO)',
    rated_cycles: 8000,
    nominal_cell_voltage: 2.4,
    max_safe_temp_c: 65,
    energy_density_wh_kg: 100,
    composition_pct: { Lithium: 5, Titanium: 28, Copper: 14, Aluminum: 22 },
  },
};

export type RiskLevel = 'Low' | 'Moderate' | 'Elevated' | 'Critical';

export interface BatteryIntelligenceReport {
  chemistry: BatteryChemistry;
  chemistry_name: string;
  estimated_soc_pct: number;
  health_score: number;
  risk_score: number;
  risk_level: RiskLevel;
  estimated_rul_cycles: number;
  estimated_rul_months: number;
  anomalies: string[];
  degradation_forecast_12m: Array<{ month: number; projected_soh_pct: number }>;
  recommendation: string;
  confidence: 'High' | 'Medium' | 'Low';
  supporting_signals: string[];
  limitations: string;
  methodology: 'physics_informed_heuristic';
}

export function detectChemistry(serial: string): BatteryChemistry {
  const upper = serial.toUpperCase();
  if (upper.includes('-LFP-')) return 'LFP';
  if (upper.includes('-NCA-')) return 'NCA';
  if (upper.includes('-LTO-')) return 'LTO';
  return 'NMC';
}

export function analyzeBatteryIntelligence(
  serial: string,
  soh: StateOfHealthData & { is_hazardous?: boolean },
  chemistryOverride?: BatteryChemistry
): BatteryIntelligenceReport {
  const chemistry = chemistryOverride ?? detectChemistry(serial);
  const spec = CHEMISTRY_SPECS[chemistry];

  // Estimate SoC from minimum cell voltage using chemistry-specific operating windows
  const voltageBounds: Record<BatteryChemistry, { min: number; max: number }> = {
    NMC: { min: 2.8, max: 4.15 },
    NCA: { min: 2.8, max: 4.1 },
    LFP: { min: 2.5, max: 3.6 },
    LTO: { min: 1.8, max: 2.8 },
  };
  const vb = voltageBounds[chemistry];
  const vNorm = (soh.min_voltage - vb.min) / (vb.max - vb.min);
  const estimatedSoc = Number(
    Math.min(100, Math.max(5, vNorm * 95 + 5)).toFixed(1)
  );

  // Health score (0–100) weighted across capacity retention, internal resistance, cycles, and thermal headroom
  const capTerm = soh.capacity_pct * 0.55;
  const resTerm = Math.max(0, Math.min(100, (2.0 - soh.resistance_factor) * 100)) * 0.25;
  const cycTerm =
    Math.max(0, Math.min(100, (1 - soh.cycle_count / (spec.rated_cycles * 1.4)) * 100)) *
    0.1;
  const tmpTerm =
    Math.max(0, Math.min(100, ((spec.max_safe_temp_c + 10 - soh.max_temp_c) / 45) * 100)) *
    0.1;
  const healthScore = Number(
    Math.min(100, Math.max(0, capTerm + resTerm + cycTerm + tmpTerm)).toFixed(1)
  );

  // Anomaly detection & supporting signals
  const anomalies: string[] = [];
  const signals: string[] = [
    `Capacity retention ${soh.capacity_pct.toFixed(1)}% (${chemistry})`,
    `Internal resistance factor ${soh.resistance_factor.toFixed(2)}×`,
    `Peak temperature ${soh.max_temp_c.toFixed(1)} °C vs ${spec.max_safe_temp_c} °C threshold`,
  ];

  if (soh.max_temp_c > spec.max_safe_temp_c) {
    anomalies.push(
      `Thermal exceedance: ${soh.max_temp_c.toFixed(1)} °C exceeds ${chemistry} limit (${spec.max_safe_temp_c} °C).`
    );
  }
  if (soh.resistance_factor > 1.35) {
    anomalies.push(
      `Elevated internal impedance (${soh.resistance_factor.toFixed(2)}× baseline) indicating cell aging or lithium plating risk.`
    );
  }
  if (soh.capacity_pct < 50) {
    anomalies.push('Severe capacity fade below 50% threshold.');
  }
  if (soh.min_voltage < 2.85) {
    anomalies.push(
      `Low minimum cell voltage (${soh.min_voltage.toFixed(2)} V) suggesting deep-discharge stress.`
    );
  }
  if (soh.cycle_count > spec.rated_cycles) {
    anomalies.push(
      `Cycle count (${soh.cycle_count}) exceeds nominal ${chemistry} cycle rating (${spec.rated_cycles}).`
    );
  }

  // Risk score (0–100, higher = riskier)
  let riskScore = 100 - healthScore;
  if (soh.max_temp_c > spec.max_safe_temp_c) riskScore += 18;
  if (soh.resistance_factor > 1.4) riskScore += 12;
  if (soh.capacity_pct < 50) riskScore += 15;
  riskScore = Number(Math.min(100, Math.max(0, riskScore)).toFixed(1));

  let riskLevel: RiskLevel;
  if (riskScore >= 70) riskLevel = 'Critical';
  else if (riskScore >= 48) riskLevel = 'Elevated';
  else if (riskScore >= 26) riskLevel = 'Moderate';
  else riskLevel = 'Low';

  // Remaining Useful Life (RUL) projection above 40% usable floor
  const monthlyDecayPct = 0.25 + (soh.resistance_factor - 1.0) * 0.8 + (soh.max_temp_c > 45 ? 0.2 : 0);
  const usableMargin = Math.max(0, soh.capacity_pct - 40);
  const rulMonths = Math.round(usableMargin / Math.max(0.15, monthlyDecayPct));
  const rulCycles = Math.max(
    0,
    Math.round(Math.min(spec.rated_cycles * 1.2 - soh.cycle_count, rulMonths * 18))
  );

  const forecast: Array<{ month: number; projected_soh_pct: number }> = [];
  for (let m = 0; m <= 12; m += 3) {
    forecast.push({
      month: m,
      projected_soh_pct: Number(Math.max(20, soh.capacity_pct - m * monthlyDecayPct).toFixed(1)),
    });
  }

  let recommendation: string;
  if (riskLevel === 'Critical' || soh.max_temp_c > spec.max_safe_temp_c) {
    recommendation =
      'Quarantine pack for thermal inspection and route directly to certified hazardous-battery recycling.';
  } else if (soh.capacity_pct >= 75 && soh.resistance_factor <= 1.25) {
    recommendation =
      'Eligible for continued EV service or direct refurbishment into Tier-1 second-life stationary storage.';
  } else if (soh.capacity_pct >= 60) {
    recommendation =
      'Evaluate for second-life stationary energy storage or light-mobility derated deployment after impedance screening.';
  } else {
    recommendation =
      'End-of-life trajectory detected; prioritize controlled collection and hydrometallurgical material recovery.';
  }

  const confidence: 'High' | 'Medium' | 'Low' =
    soh.cycle_count > 100 && soh.max_temp_c > 0 && anomalies.length <= 2
      ? 'Medium'
      : 'Low';

  return {
    chemistry,
    chemistry_name: spec.name,
    estimated_soc_pct: estimatedSoc,
    health_score: healthScore,
    risk_score: riskScore,
    risk_level: riskLevel,
    estimated_rul_cycles: rulCycles,
    estimated_rul_months: rulMonths,
    anomalies,
    degradation_forecast_12m: forecast,
    recommendation,
    confidence,
    supporting_signals: signals,
    limitations:
      'Physics-informed heuristic estimate from snapshot BMS readings; not a lab-certified electrochemical diagnostic or trained ML forecast.',
    methodology: 'physics_informed_heuristic',
  };
}
