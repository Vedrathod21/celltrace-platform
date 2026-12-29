pragma circom 2.1.0;

// CellTrace SoH Range & Hazard Proof Circuit (v2.0.0)
// Cloud Dynasty · CellTrace — Beyond Boundaries. Beyond Time.
//
// Proves that private BMS telemetry satisfies the disclosed capacity_band,
// is_hazardous, and is_eol values AND matches the Poseidon commitment.

include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/poseidon.circom";

template SoHRangeProofV2() {
    signal input capacity_x100;       // 0..10000
    signal input resistance_x100;     // resistance factor * 100
    signal input max_temp_x10;        // temperature °C * 10
    signal input cycle_count;
    signal input salt;

    signal input capacity_band;       // 0=High, 1=Medium, 2=Low, 3=Critical
    signal input is_hazardous;        // 0 or 1
    signal input is_eol;              // 0 or 1
    signal input commitment;          // Poseidon(5)

    is_hazardous * (is_hazardous - 1) === 0;
    is_eol * (is_eol - 1) === 0;

    component cap_ge0 = GreaterEqThan(14);
    cap_ge0.in[0] <== capacity_x100;
    cap_ge0.in[1] <== 0;
    cap_ge0.out === 1;

    component cap_le100 = LessEqThan(14);
    cap_le100.in[0] <== capacity_x100;
    cap_le100.in[1] <== 10000;
    cap_le100.out === 1;

    component ge80 = GreaterEqThan(14); ge80.in[0] <== capacity_x100; ge80.in[1] <== 8000;
    component ge60 = GreaterEqThan(14); ge60.in[0] <== capacity_x100; ge60.in[1] <== 6000;
    component ge40 = GreaterEqThan(14); ge40.in[0] <== capacity_x100; ge40.in[1] <== 4000;
    capacity_band === 3 - (ge80.out + ge60.out + ge40.out);

    component eol_cap = LessThan(14); eol_cap.in[0] <== capacity_x100; eol_cap.in[1] <== 7000;
    component eol_res = GreaterThan(14); eol_res.in[0] <== resistance_x100; eol_res.in[1] <== 150;
    signal eol_or <== eol_cap.out + eol_res.out - eol_cap.out * eol_res.out;
    is_eol === eol_or;

    component haz_res = GreaterThan(14); haz_res.in[0] <== resistance_x100; haz_res.in[1] <== 130;
    component haz_cap = LessThan(14);    haz_cap.in[0] <== capacity_x100;   haz_cap.in[1] <== 5000;
    component haz_tmp = GreaterThan(14); haz_tmp.in[0] <== max_temp_x10;    haz_tmp.in[1] <== 550;
    signal h12 <== haz_res.out + haz_cap.out - haz_res.out * haz_cap.out;
    signal h123 <== h12 + haz_tmp.out - h12 * haz_tmp.out;
    is_hazardous === h123;

    component hasher = Poseidon(5);
    hasher.inputs[0] <== capacity_x100;
    hasher.inputs[1] <== resistance_x100;
    hasher.inputs[2] <== max_temp_x10;
    hasher.inputs[3] <== cycle_count;
    hasher.inputs[4] <== salt;
    commitment === hasher.out;
}

component main {public [capacity_band, is_hazardous, is_eol, commitment]} = SoHRangeProofV2();
