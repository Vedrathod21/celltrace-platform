use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

/// Unique battery identifier (typically serial number from OEM)
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct BatteryId(pub String);

impl BatteryId {
    pub fn new(serial: impl Into<String>) -> Self {
        Self(serial.into())
    }
}

impl std::fmt::Display for BatteryId {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}", self.0)
    }
}

/// State of Health metrics from BMS telematics
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StateOfHealth {
    pub capacity_pct: f64,
    pub resistance_factor: f64,
    pub cycle_count: u32,
    pub max_temp_c: f64,
    pub min_voltage: f64,
    pub measured_at: DateTime<Utc>,
    pub is_eol: bool,
}

impl StateOfHealth {
    pub fn new(
        capacity_pct: f64,
        resistance_factor: f64,
        cycle_count: u32,
        max_temp_c: f64,
        min_voltage: f64,
    ) -> crate::error::Result<Self> {
        if !(0.0..=100.0).contains(&capacity_pct) {
            return Err(crate::error::CellTraceError::InvalidSoH(
                format!("capacity_pct must be 0-100, got {}", capacity_pct),
            ));
        }
        Ok(Self {
            capacity_pct,
            resistance_factor,
            cycle_count,
            max_temp_c,
            min_voltage,
            measured_at: Utc::now(),
            is_eol: capacity_pct < 70.0 || resistance_factor > 1.5,
        })
    }

    pub fn zk_summary(&self) -> ZkSoHSummary {
        ZkSoHSummary {
            capacity_band: match self.capacity_pct {
                c if c >= 80.0 => CapacityBand::High,
                c if c >= 60.0 => CapacityBand::Medium,
                c if c >= 40.0 => CapacityBand::Low,
                _ => CapacityBand::Critical,
            },
            is_hazardous: self.is_hazardous(),
            is_eol: self.is_eol,
        }
    }

    pub fn is_hazardous(&self) -> bool {
        self.resistance_factor > 1.3 || self.capacity_pct < 50.0 || self.max_temp_c > 55.0
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum CapacityBand {
    High,
    Medium,
    Low,
    Critical,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ZkSoHSummary {
    pub capacity_band: CapacityBand,
    pub is_hazardous: bool,
    pub is_eol: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Battery {
    pub id: BatteryId,
    pub oem: String,
    pub model: String,
    pub chemistry: String,
    pub nominal_capacity_kwh: f64,
    pub soh: StateOfHealth,
    pub registered_at: DateTime<Utc>,
}

impl Battery {
    pub fn new(
        serial: impl Into<String>,
        oem: impl Into<String>,
        model: impl Into<String>,
        chemistry: impl Into<String>,
        nominal_kwh: f64,
        soh: StateOfHealth,
    ) -> Self {
        Self {
            id: BatteryId::new(serial),
            oem: oem.into(),
            model: model.into(),
            chemistry: chemistry.into(),
            nominal_capacity_kwh: nominal_kwh,
            soh,
            registered_at: Utc::now(),
        }
    }
}

/// Deterministic telematics simulation (no external RNG)
pub fn simulate_telematics_reading(battery_id: &BatteryId, base_capacity: f64) -> StateOfHealth {
    let seed = battery_id.0.bytes().map(|b| b as u32).sum::<u32>();
    let noise = ((seed % 40) as f64 / 10.0) - 2.0;
    let capacity = (base_capacity + noise).clamp(20.0, 100.0);
    let resistance = 1.0 + (100.0 - capacity) / 100.0 * 0.8 + (seed % 10) as f64 / 100.0;
    let cycles = 500 + (seed % 2500);
    let temp = 25.0 + (seed % 35) as f64;
    let voltage = 2.8 + (seed % 6) as f64 / 10.0;
    StateOfHealth::new(capacity, resistance, cycles, temp, voltage).expect("valid simulated SoH")
}
