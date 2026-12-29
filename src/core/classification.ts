import { CapacityBand } from './battery.ts';

export enum HazardClass {
  Class9 = 'Class9',
  NonHazardous = 'NonHazardous',
  DamagedDefective = 'DamagedDefective',
  HazardousWaste = 'HazardousWaste',
}

export function formatHazardClass(hc: HazardClass): string {
  switch (hc) {
    case HazardClass.Class9:
      return 'UN3480 Class 9';
    case HazardClass.NonHazardous:
      return 'Non-Hazardous';
    case HazardClass.DamagedDefective:
      return 'Damaged/Defective Li-ion';
    case HazardClass.HazardousWaste:
      return 'Hazardous Waste (RCRA)';
  }
}

export interface TransportClassificationData {
  battery_id: string;
  origin_state: string;
  destination_state: string;
  federal_class: HazardClass;
  federal_class_label: string;
  origin_state_class: HazardClass;
  origin_state_class_label: string;
  dest_state_class: HazardClass;
  dest_state_class_label: string;
  packaging_group: string;
  special_provisions: string[];
  is_interstate: boolean;
  requires_zk_proof: boolean;
}

export function classifyTransport(
  batteryId: string,
  origin: string,
  dest: string,
  isHazardous: boolean,
  isEol: boolean,
  capacityBand: CapacityBand
): TransportClassificationData {
  let federal: HazardClass;
  if (isEol && isHazardous) {
    federal = HazardClass.HazardousWaste;
  } else if (capacityBand === CapacityBand.Critical) {
    federal = HazardClass.DamagedDefective;
  } else if (isHazardous) {
    federal = HazardClass.Class9;
  } else {
    federal = HazardClass.NonHazardous;
  }

  const normOrigin = origin.trim().toUpperCase();
  const normDest = dest.trim().toUpperCase();

  const originClass = federal;
  const stricterStates = new Set(['CA', 'NY', 'WA']);
  const destClass =
    stricterStates.has(normDest) && federal === HazardClass.Class9
      ? HazardClass.HazardousWaste
      : federal;

  const isInterstate = normOrigin !== normDest;
  const specialProvisions = isInterstate
    ? ['Interstate transport', '49 CFR 173.185 compliance required']
    : ['Intrastate'];

  const requiresZkProof =
    isInterstate &&
    (originClass !== destClass ||
      federal === HazardClass.DamagedDefective ||
      federal === HazardClass.HazardousWaste);

  return {
    battery_id: batteryId,
    origin_state: normOrigin,
    destination_state: normDest,
    federal_class: federal,
    federal_class_label: formatHazardClass(federal),
    origin_state_class: originClass,
    origin_state_class_label: formatHazardClass(originClass),
    dest_state_class: destClass,
    dest_state_class_label: formatHazardClass(destClass),
    packaging_group: 'II',
    special_provisions: specialProvisions,
    is_interstate: isInterstate,
    requires_zk_proof: requiresZkProof,
  };
}
