import { CellTraceError } from './error.ts';

export enum CapacityBand {
  High = 'High',
  Medium = 'Medium',
  Low = 'Low',
  Critical = 'Critical',
}

export interface ZkSoHSummary {
  capacity_band: CapacityBand;
  is_hazardous: boolean;
  is_eol: boolean;
}

export interface StateOfHealthData {
  capacity_pct: number;
  resistance_factor: number;
  cycle_count: number;
  max_temp_c: number;
  min_voltage: number;
  measured_at: string;
  is_eol: boolean;
}

export class StateOfHealth implements StateOfHealthData {
  public capacity_pct: number;
  public resistance_factor: number;
  public cycle_count: number;
  public max_temp_c: number;
  public min_voltage: number;
  public measured_at: string;
  public is_eol: boolean;

  constructor(
    capacity_pct: number,
    resistance_factor: number,
    cycle_count: number,
    max_temp_c: number,
    min_voltage: number,
    measured_at?: string
  ) {
    if (capacity_pct < 0.0 || capacity_pct > 100.0 || Number.isNaN(capacity_pct)) {
      throw CellTraceError.invalidSoH(
        `capacity_pct must be 0-100, got ${capacity_pct}`
      );
    }
    this.capacity_pct = capacity_pct;
    this.resistance_factor = resistance_factor;
    this.cycle_count = cycle_count;
    this.max_temp_c = max_temp_c;
    this.min_voltage = min_voltage;
    this.measured_at = measured_at ?? new Date().toISOString();
    this.is_eol = capacity_pct < 70.0 || resistance_factor > 1.5;
  }

  public isHazardous(): boolean {
    return (
      this.resistance_factor > 1.3 ||
      this.capacity_pct < 50.0 ||
      this.max_temp_c > 55.0
    );
  }

  public zkSummary(): ZkSoHSummary {
    let capacity_band: CapacityBand;
    if (this.capacity_pct >= 80.0) {
      capacity_band = CapacityBand.High;
    } else if (this.capacity_pct >= 60.0) {
      capacity_band = CapacityBand.Medium;
    } else if (this.capacity_pct >= 40.0) {
      capacity_band = CapacityBand.Low;
    } else {
      capacity_band = CapacityBand.Critical;
    }

    return {
      capacity_band,
      is_hazardous: this.isHazardous(),
      is_eol: this.is_eol,
    };
  }

  public toJSON(): StateOfHealthData & { is_hazardous: boolean } {
    return {
      capacity_pct: this.capacity_pct,
      resistance_factor: this.resistance_factor,
      cycle_count: this.cycle_count,
      max_temp_c: this.max_temp_c,
      min_voltage: this.min_voltage,
      measured_at: this.measured_at,
      is_eol: this.is_eol,
      is_hazardous: this.isHazardous(),
    };
  }
}

export interface Battery {
  id: string;
  oem: string;
  model: string;
  chemistry: string;
  nominal_capacity_kwh: number;
  soh: StateOfHealthData;
  registered_at: string;
}

/**
 * Deterministic telematics simulation (exact port of Rust battery::simulate_telematics_reading).
 */
export function simulateTelematicsReading(
  batteryId: string,
  baseCapacity: number
): StateOfHealth {
  const bytes = Buffer.from(batteryId, 'utf8');
  let seed = 0;
  for (const b of bytes) {
    seed += b;
  }
  const noise = (seed % 40) / 10.0 - 2.0;
  const capacity = Math.min(100.0, Math.max(20.0, baseCapacity + noise));
  const resistance =
    1.0 + ((100.0 - capacity) / 100.0) * 0.8 + (seed % 10) / 100.0;
  const cycles = 500 + (seed % 2500);
  const temp = 25.0 + (seed % 35);
  const voltage = 2.8 + (seed % 6) / 10.0;

  return new StateOfHealth(capacity, resistance, cycles, temp, voltage);
}
