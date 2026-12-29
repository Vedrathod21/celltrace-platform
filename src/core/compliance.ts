import type { TransportClassificationData } from './classification.ts';
import type { StateOfHealthData } from './battery.ts';

export interface ComplianceRuleDefinition {
  id: string;
  framework: string;
  jurisdiction: string;
  version: string;
  summary: string;
  source_reference: string;
  requires_legal_validation: boolean;
}

export interface ComplianceRuleEvaluation {
  rule_id: string;
  framework: string;
  jurisdiction: string;
  status: 'Pass' | 'Action Required' | 'Review Required';
  finding: string;
  source_reference: string;
  requires_legal_validation: boolean;
}

export const COMPLIANCE_RULES_VERSION = '2026.1-draft';

export const COMPLIANCE_RULE_CATALOG: ComplianceRuleDefinition[] = [
  {
    id: 'US-DOT-49CFR-173-185',
    framework: 'US DOT / PHMSA Hazardous Materials',
    jurisdiction: 'US-Federal',
    version: COMPLIANCE_RULES_VERSION,
    summary:
      'Packaging, labeling, and damaged/defective lithium-ion cell shipment controls for interstate ground transport.',
    source_reference: '49 CFR § 173.185 (UN3480 / UN3481)',
    requires_legal_validation: true,
  },
  {
    id: 'UN-38-3-TEST',
    framework: 'UN Manual of Tests and Criteria',
    jurisdiction: 'Global',
    version: COMPLIANCE_RULES_VERSION,
    summary:
      'Design-type transport safety verification summary (altitude, thermal, vibration, shock, external short circuit).',
    source_reference: 'UN 38.3 / Section 38.3.5 Test Summary',
    requires_legal_validation: true,
  },
  {
    id: 'US-STATE-CA-NY-RCRA',
    framework: 'State Hazardous Waste Override',
    jurisdiction: 'US-CA / US-NY / US-WA',
    version: COMPLIANCE_RULES_VERSION,
    summary:
      'Elevated state-level handling and manifest requirements that can reclassify Class 9 packs as hazardous waste.',
    source_reference: 'Cal. Code Regs. tit. 22 / 6 NYCRR Part 371',
    requires_legal_validation: true,
  },
  {
    id: 'EU-ADR-SP376',
    framework: 'ADR Dangerous Goods by Road',
    jurisdiction: 'EU-ADR',
    version: COMPLIANCE_RULES_VERSION,
    summary:
      'Special provision requirements for damaged or defective lithium batteries transported by road.',
    source_reference: 'ADR Special Provision 376 / P908 / P911',
    requires_legal_validation: true,
  },
  {
    id: 'EU-BATT-REG-2023-1542',
    framework: 'EU Battery Regulation Passport',
    jurisdiction: 'EU',
    version: COMPLIANCE_RULES_VERSION,
    summary:
      'Digital Battery Passport schema alignment covering identity, chemistry, SoH, custody, and end-of-life data.',
    source_reference: 'Regulation (EU) 2023/1542 Art. 77–78',
    requires_legal_validation: true,
  },
];

export function evaluateComplianceRules(
  soh: StateOfHealthData & { is_hazardous?: boolean },
  classification: TransportClassificationData,
  hasCustodyProof: boolean,
  hasZkCommitment: boolean
): {
  rules_version: string;
  disclaimer: string;
  evaluations: ComplianceRuleEvaluation[];
} {
  const isDamagedRisk = soh.capacity_pct < 50 || soh.max_temp_c > 55 || soh.resistance_factor > 1.45;
  const stricterState =
    classification.origin_state_class !== classification.dest_state_class;

  const evaluations: ComplianceRuleEvaluation[] = [
    {
      rule_id: 'US-DOT-49CFR-173-185',
      framework: 'US DOT / PHMSA',
      jurisdiction: 'US-Federal',
      status: isDamagedRisk ? 'Action Required' : 'Pass',
      finding: isDamagedRisk
        ? `Classified as ${classification.federal_class_label}; damaged/defective packaging review recommended before shipment.`
        : `Pack satisfies prototype screening for ${classification.federal_class_label} (PG ${classification.packaging_group}).`,
      source_reference: '49 CFR § 173.185',
      requires_legal_validation: true,
    },
    {
      rule_id: 'UN-38-3-TEST',
      framework: 'UN 38.3',
      jurisdiction: 'Global',
      status: 'Review Required',
      finding:
        'Design-type UN 38.3 test summary certificate is not yet attached in this prototype; attach OEM PDF hash before live dispatch.',
      source_reference: 'UN 38.3.5',
      requires_legal_validation: true,
    },
    {
      rule_id: 'US-STATE-CA-NY-RCRA',
      framework: 'State Override',
      jurisdiction: `${classification.origin_state} → ${classification.destination_state}`,
      status: stricterState ? 'Action Required' : 'Pass',
      finding: stricterState
        ? `Destination (${classification.destination_state}) elevates classification from ${classification.origin_state_class_label} to ${classification.dest_state_class_label}.`
        : `No stricter reclassification triggered for ${classification.destination_state} under current prototype rules.`,
      source_reference: 'Cal. Code Regs. tit. 22 / 6 NYCRR Part 371',
      requires_legal_validation: true,
    },
    {
      rule_id: 'EU-ADR-SP376',
      framework: 'ADR Road Transport',
      jurisdiction: 'EU-ADR',
      status: isDamagedRisk ? 'Review Required' : 'Pass',
      finding: isDamagedRisk
        ? 'Reference check: thermal/impedance threshold may trigger SP376 damaged-cell packaging rules if transported in EU/ADR zones.'
        : 'Reference check: no SP376 trigger flags observed from snapshot telemetry.',
      source_reference: 'ADR SP376',
      requires_legal_validation: true,
    },
    {
      rule_id: 'EU-BATT-REG-2023-1542',
      framework: 'EU Battery Passport',
      jurisdiction: 'EU',
      status: hasCustodyProof && hasZkCommitment ? 'Pass' : 'Action Required',
      finding:
        hasCustodyProof && hasZkCommitment
          ? 'Core passport fields, custody signature, and privacy commitment are present (prototype schema aligned).'
          : 'Missing required custody proof or SoH commitment for passport issuance.',
      source_reference: 'Regulation (EU) 2023/1542',
      requires_legal_validation: true,
    },
  ];

  return {
    rules_version: COMPLIANCE_RULES_VERSION,
    disclaimer:
      'Configurable compliance screening only. Not legal advice; verify applicable rules with qualified regulatory counsel before transporting hazardous batteries.',
    evaluations,
  };
}
