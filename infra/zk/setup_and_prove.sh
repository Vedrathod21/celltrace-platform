#!/usr/bin/env bash
# CellTrace Circom 2.1.0 + snarkjs Groth16 Compilation & Trusted Setup Pipeline
# Run externally where `circom` (Rust CLI), `node`, and `snarkjs` are installed.
set -euo pipefail

CIRCUIT_DIR="$(cd "$(dirname "$0")" && pwd)"
BUILD_DIR="${CIRCUIT_DIR}/build"
mkdir -p "${BUILD_DIR}"

echo "1) Checking dependencies..."
command -v circom >/dev/null 2>&1 || { echo "Install circom: https://docs.circom.io/getting-started/installation/"; exit 1; }
command -v snarkjs >/dev/null 2>&1 || { echo "Install snarkjs: npm install -g snarkjs"; exit 1; }

echo "2) Compiling soh_range_v2.circom..."
circom "${CIRCUIT_DIR}/soh_range_v2.circom" \
  --r1cs --wasm --sym \
  -l "${CIRCUIT_DIR}/node_modules" \
  -o "${BUILD_DIR}"

echo "3) Starting Powers of Tau ceremony (bn128, power 14)..."
snarkjs powersoftau new bn128 14 "${BUILD_DIR}/pot14_0000.ptau" -v
snarkjs powersoftau contribute "${BUILD_DIR}/pot14_0000.ptau" "${BUILD_DIR}/pot14_0001.ptau" \
  --name="CellTrace Local Test Contribution" -v -e="$(head -c 32 /dev/urandom | base64)"
snarkjs powersoftau prepare phase2 "${BUILD_DIR}/pot14_0001.ptau" "${BUILD_DIR}/pot14_final.ptau" -v

echo "4) Running Groth16 Phase 2 setup (use MPC ceremony in production)..."
snarkjs groth16 setup "${BUILD_DIR}/soh_range_v2.r1cs" "${BUILD_DIR}/pot14_final.ptau" "${BUILD_DIR}/soh_0000.zkey"
snarkjs zkey contribute "${BUILD_DIR}/soh_0000.zkey" "${BUILD_DIR}/soh_final.zkey" \
  --name="CellTrace Phase 2 Contribution" -v -e="$(head -c 32 /dev/urandom | base64)"
snarkjs zkey export verificationkey "${BUILD_DIR}/soh_final.zkey" "${BUILD_DIR}/verification_key.json"

echo "5) Done! Artifacts generated in ${BUILD_DIR}/:"
ls -lh "${BUILD_DIR}"
echo "Next: install snarkjs in the CellTrace Node runtime and verify proofs via verifyGroth16Proof()."
