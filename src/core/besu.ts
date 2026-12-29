import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface BesuArtifactInfo {
  compiled: boolean;
  compiler: string | null;
  bytecode_bytes: number;
  abi_entries: number;
  artifact_path: string;
}

export interface BesuRpcStatus {
  configured: boolean;
  reachable: boolean;
  status: 'connected' | 'not_configured' | 'unreachable';
  chain_id: string | null;
  block_number: string | null;
  validator_count: number | null;
  contract_address: string | null;
  reason: string;
}

export function getCompiledContractInfo(): BesuArtifactInfo {
  const abiPath = path.resolve(__dirname, '../../infra/besu/build/CellTraceLedger.abi.json');
  const binPath = path.resolve(__dirname, '../../infra/besu/build/CellTraceLedger.bytecode.json');
  try {
    const abi = JSON.parse(fs.readFileSync(abiPath, 'utf8')) as unknown[];
    const bin = JSON.parse(fs.readFileSync(binPath, 'utf8')) as {
      compiler?: string;
      bytecodeBytes?: number;
    };
    return {
      compiled: true,
      compiler: bin.compiler ?? null,
      bytecode_bytes: Number(bin.bytecodeBytes ?? 0),
      abi_entries: Array.isArray(abi) ? abi.length : 0,
      artifact_path: 'infra/besu/build/CellTraceLedger.abi.json',
    };
  } catch {
    return {
      compiled: false,
      compiler: null,
      bytecode_bytes: 0,
      abi_entries: 0,
      artifact_path: 'infra/besu/CellTraceLedger.sol',
    };
  }
}

function isAllowedRpcUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function jsonRpcCall(rpcUrl: string, method: string, params: unknown[] = []): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const payload = (await res.json()) as { result?: unknown; error?: { message?: string } };
    if (payload.error) {
      throw new Error(payload.error.message || 'JSON-RPC error');
    }
    return payload.result;
  } finally {
    clearTimeout(timeout);
  }
}

export async function probeBesuRpc(): Promise<BesuRpcStatus> {
  const rpcUrl = (process.env.BESU_RPC_URL ?? '').trim();
  const contractAddress = (process.env.CELLTRACE_LEDGER_CONTRACT_ADDRESS ?? '').trim() || null;

  if (!rpcUrl) {
    return {
      configured: false,
      reachable: false,
      status: 'not_configured',
      chain_id: null,
      block_number: null,
      validator_count: null,
      contract_address: contractAddress,
      reason:
        'BESU_RPC_URL is not configured. Deploy infra/besu/docker-compose.yml externally and set BESU_RPC_URL to connect live QBFT anchoring.',
    };
  }

  if (!isAllowedRpcUrl(rpcUrl)) {
    return {
      configured: false,
      reachable: false,
      status: 'unreachable',
      chain_id: null,
      block_number: null,
      validator_count: null,
      contract_address: contractAddress,
      reason: 'BESU_RPC_URL must be a valid http(s) URL.',
    };
  }

  try {
    const [chainId, blockNumber] = await Promise.all([
      jsonRpcCall(rpcUrl, 'eth_chainId'),
      jsonRpcCall(rpcUrl, 'eth_blockNumber'),
    ]);
    let validatorCount: number | null = null;
    try {
      const validators = await jsonRpcCall(rpcUrl, 'qbft_getValidatorsByBlockNumber', ['latest']);
      if (Array.isArray(validators)) {
        validatorCount = validators.length;
      }
    } catch {
      validatorCount = null;
    }

    return {
      configured: true,
      reachable: true,
      status: 'connected',
      chain_id: typeof chainId === 'string' ? chainId : null,
      block_number: typeof blockNumber === 'string' ? blockNumber : null,
      validator_count: validatorCount,
      contract_address: contractAddress,
      reason: 'Connected to Hyperledger Besu JSON-RPC endpoint.',
    };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      status: 'unreachable',
      chain_id: null,
      block_number: null,
      validator_count: null,
      contract_address: contractAddress,
      reason: `Unable to reach configured Besu RPC (${err instanceof Error ? err.message : 'network error'}).`,
    };
  }
}
