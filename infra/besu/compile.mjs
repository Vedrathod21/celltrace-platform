import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import solc from 'solc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sourcePath = path.join(__dirname, 'CellTraceLedger.sol');
const outDir = path.join(__dirname, 'build');
const source = fs.readFileSync(sourcePath, 'utf8');

const input = {
  language: 'Solidity',
  sources: {
    'CellTraceLedger.sol': {
      content: source,
    },
  },
  settings: {
    optimizer: {
      enabled: true,
      runs: 200,
    },
    outputSelection: {
      '*': {
        '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'],
      },
    },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));

if (output.errors) {
  const fatal = output.errors.filter((e) => e.severity === 'error');
  for (const err of output.errors) {
    console.error(`[solc ${err.severity}] ${err.formattedMessage}`);
  }
  if (fatal.length > 0) {
    process.exit(1);
  }
}

const contract = output.contracts?.['CellTraceLedger.sol']?.CellTraceLedger;
if (!contract) {
  console.error('CellTraceLedger contract artifact missing from solc output.');
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, 'CellTraceLedger.abi.json'),
  JSON.stringify(contract.abi, null, 2) + '\n'
);
fs.writeFileSync(
  path.join(outDir, 'CellTraceLedger.bytecode.json'),
  JSON.stringify(
    {
      compiler: solc.version(),
      contractName: 'CellTraceLedger',
      bytecode: `0x${contract.evm.bytecode.object}`,
      deployedBytecodeBytes: contract.evm.deployedBytecode.object.length / 2,
      bytecodeBytes: contract.evm.bytecode.object.length / 2,
    },
    null,
    2
  ) + '\n'
);

console.log(
  `Compiled CellTraceLedger.sol with solc ${solc.version()} (${contract.evm.bytecode.object.length / 2} bytes bytecode, ${contract.abi.length} ABI entries).`
);
