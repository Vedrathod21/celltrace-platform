import { createHash } from 'node:crypto';
import type { StateOfHealthData } from './battery.ts';
import { CHEMISTRY_SPECS, type BatteryChemistry } from './intelligence.ts';

export type SecondLifeGrade =
  | 'Grade A — Stationary ESS'
  | 'Grade B — Light Mobility / Backup'
  | 'Grade C — Component Harvest'
  | 'Recycle Only — Material Recovery';

export interface RecyclingAssessment {
  grade: SecondLifeGrade;
  reuse_eligible: boolean;
  recommended_pathway: string;
  nominal_pack_kwh: number;
  estimated_pack_mass_kg: number;
  recoverable_materials_kg: Record<string, number>;
  recovery_efficiency_pct: number;
  certificate_id: string;
  circularity_note: string;
}

export function assessRecyclingAndSecondLife(
  serial: string,
  soh: StateOfHealthData & { is_hazardous?: boolean },
  chemistry: BatteryChemistry,
  nominalPackKwh = 75
): RecyclingAssessment {
  const spec = CHEMISTRY_SPECS[chemistry];
  const estimatedPackMassKg = Number(
    ((nominalPackKwh * 1000) / spec.energy_density_wh_kg).toFixed(1)
  );

  const isThermalOrHighRisk = soh.max_temp_c > spec.max_safe_temp_c || soh.resistance_factor > 1.5;

  let grade: SecondLifeGrade;
  let reuseEligible = false;
  let pathway: string;

  if (!isThermalOrHighRisk && soh.capacity_pct >= 75 && soh.resistance_factor <= 1.25) {
    grade = 'Grade A — Stationary ESS';
    reuseEligible = true;
    pathway =
      'Route to remanufacturing partner for grid-scale or commercial stationary energy storage deployment.';
  } else if (!isThermalOrHighRisk && soh.capacity_pct >= 60) {
    grade = 'Grade B — Light Mobility / Backup';
    reuseEligible = true;
    pathway =
      'Screen modules for low-C-rate backup power, telecom towers, or light utility vehicles.';
  } else if (!isThermalOrHighRisk && soh.capacity_pct >= 45) {
    grade = 'Grade C — Component Harvest';
    reuseEligible = false;
    pathway =
      'Disassemble intact BMS, enclosure, and thermal assemblies; send degraded cells to shredding/hydrometallurgy.';
  } else {
    grade = 'Recycle Only — Material Recovery';
    reuseEligible = false;
    pathway =
      'Direct routing to certified hazardous-battery recycling facility for black-mass extraction and closed-loop refining.';
  }

  const recoveryEfficiencyPct = chemistry === 'LTO' ? 88 : 92;
  const recoverableMaterialsKg: Record<string, number> = {};
  for (const [material, pct] of Object.entries(spec.composition_pct)) {
    recoverableMaterialsKg[material] = Number(
      (((estimatedPackMassKg * pct) / 100) * (recoveryEfficiencyPct / 100)).toFixed(2)
    );
  }

  const certHash = createHash('sha256')
    .update(`${serial}|${grade}|${chemistry}|${nominalPackKwh}`)
    .digest('hex')
    .slice(0, 10)
    .toUpperCase();

  return {
    grade,
    reuse_eligible: reuseEligible,
    recommended_pathway: pathway,
    nominal_pack_kwh: nominalPackKwh,
    estimated_pack_mass_kg: estimatedPackMassKg,
    recoverable_materials_kg: recoverableMaterialsKg,
    recovery_efficiency_pct: recoveryEfficiencyPct,
    certificate_id: `CT-REC-${certHash}`,
    circularity_note:
      'Material recovery quantities are illustrative mass estimates derived from nominal chemistry ratios; actual yields require certified recycler assay.',
  };
}
