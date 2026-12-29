use serde::{Deserialize, Serialize};

/// US DOT / state-level hazardous material classification for Li-ion batteries
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum HazardClass {
    /// Class 9 — Miscellaneous hazardous materials (most common for Li-ion)
    Class9,
    /// Non-hazardous (rare, high SoH new batteries under certain conditions)
    NonHazardous,
    /// Damaged / defective — special packaging and routing required
    DamagedDefective,
    /// Waste — end-of-life for recycling under RCRA
    HazardousWaste,
}

impl std::fmt::Display for HazardClass {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            HazardClass::Class9 => write!(f, "UN3480 Class 9"),
            HazardClass::NonHazardous => write!(f, "Non-Hazardous"),
            HazardClass::DamagedDefective => write!(f, "Damaged/Defective Li-ion"),
            HazardClass::HazardousWaste => write!(f, "Hazardous Waste (RCRA)"),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TransportClassification {
    pub battery_id: String,
    pub origin_state: String,
    pub destination_state: String,
    pub federal_class: HazardClass,
    pub origin_state_class: HazardClass,
    pub dest_state_class: HazardClass,
    pub packaging_group: String,
    pub special_provisions: Vec<String>,
    pub is_interstate: bool,
}

impl TransportClassification {
    /// Determine classification based on SoH and route
    pub fn classify(
        battery_id: &str,
        origin: &str,
        dest: &str,
        is_hazardous: bool,
        is_eol: bool,
        capacity_band: crate::battery::CapacityBand,
    ) -> Self {
        let federal = if is_eol && is_hazardous {
            HazardClass::HazardousWaste
        } else if matches!(capacity_band, crate::battery::CapacityBand::Critical) {
            HazardClass::DamagedDefective
        } else if is_hazardous {
            HazardClass::Class9
        } else {
            HazardClass::NonHazardous
        };

        // Simplified state variance simulation (real rules are complex)
        let origin_class = federal.clone();
        let dest_class = if dest == "CA" || dest == "NY" {
            // Stricter states
            if matches!(federal, HazardClass::Class9) {
                HazardClass::HazardousWaste
            } else {
                federal.clone()
            }
        } else {
            federal.clone()
        };

        let special = if origin != dest {
            vec![
                "Interstate transport".into(),
                "49 CFR 173.185 compliance required".into(),
            ]
        } else {
            vec!["Intrastate".into()]
        };

        Self {
            battery_id: battery_id.to_string(),
            origin_state: origin.to_string(),
            destination_state: dest.to_string(),
            federal_class: federal,
            origin_state_class: origin_class,
            dest_state_class: dest_class,
            packaging_group: "II".into(),
            special_provisions: special,
            is_interstate: origin != dest,
        }
    }

    pub fn requires_zk_proof(&self) -> bool {
        self.is_interstate
            && (self.origin_state_class != self.dest_state_class
                || matches!(
                    self.federal_class,
                    HazardClass::DamagedDefective | HazardClass::HazardousWaste
                ))
    }
}
