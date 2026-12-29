import { useState } from 'react';
import {
  shortHash,
  type MerkleProofResponse,
  type PilotRun,
  type VerifyResponse,
} from '../types.ts';
import { IotInfraPanel } from './IotInfraPanel.tsx';

interface LedgerViewProps {
  run: PilotRun;
  verifyResult: VerifyResponse | null;
  verifying: boolean;
  onVerify: (simulateTamper: boolean) => Promise<void>;
}

export function LedgerView({
  run,
  verifyResult,
  verifying,
  onVerify,
}: LedgerViewProps) {
  const [subTab, setSubTab] = useState<'ledger' | 'iot'>('ledger');
  const [entrySearch, setEntrySearch] = useState('');
  const [merkleProof, setMerkleProof] = useState<MerkleProofResponse | null>(null);
  const [merkleError, setMerkleError] = useState<string | null>(null);

  async function handleFetchMerkleProof(entryIndex: number) {
    setMerkleError(null);
    try {
      const res = await fetch('/api/ledger/merkle-proof', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entry_index: entryIndex }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate Merkle proof');
      setMerkleProof(data);
    } catch (err) {
      setMerkleError(err instanceof Error ? err.message : 'Merkle proof error');
    }
  }

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#252F3D]/80 pb-6">
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] tracking-[0.2em] text-[#C8A96B]">
            Cryptographic Ledger
          </div>
          <h1 className="font-heading text-3xl font-medium tracking-tight text-[#F4F3EF] sm:text-4xl">
            Permissioned Ledger &amp; Custody Chain
          </h1>
          <p className="text-sm text-[#929CAB]">
            Network {run.ledger.network_id} · Shipper public key{' '}
            <span className="font-mono text-[#D9E0E8]">
              {shortHash(run.shipper_public_key, 20)}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {subTab === 'ledger' && (
            <>
              <button
                type="button"
                disabled={verifying}
                onClick={() => onVerify(false)}
                className="cd-btn-metallic whitespace-nowrap px-4 py-2 font-nav text-xs font-medium disabled:opacity-60"
              >
                Verify Integrity
              </button>
              <button
                type="button"
                disabled={verifying}
                onClick={() => onVerify(true)}
                className="cd-btn-platinum whitespace-nowrap px-4 py-2 font-nav text-xs font-medium text-[#E5C98B] disabled:opacity-60"
              >
                Simulate Custody Tamper
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex gap-8 border-b border-[#252F3D]/80">
        <button
          type="button"
          onClick={() => setSubTab('ledger')}
          className={`whitespace-nowrap border-b-2 pb-3 font-nav text-sm font-medium transition-colors ${
            subTab === 'ledger'
              ? 'border-[#C8A96B] text-[#F4F3EF]'
              : 'border-transparent text-[#929CAB] hover:text-[#D9E0E8]'
          }`}
        >
          Ledger Explorer
        </button>
        <button
          type="button"
          onClick={() => setSubTab('iot')}
          className={`whitespace-nowrap border-b-2 pb-3 font-nav text-sm font-medium transition-colors ${
            subTab === 'iot'
              ? 'border-[#C8A96B] text-[#F4F3EF]'
              : 'border-transparent text-[#929CAB] hover:text-[#D9E0E8]'
          }`}
        >
          Live IoT &amp; Infra
        </button>
      </div>

      {subTab === 'iot' ? (
        <IotInfraPanel />
      ) : (
        <>
          {verifyResult && (
            <div
              className={`rounded-[12px] border px-5 py-4 text-sm ${
                verifyResult.simulate_tamper
                  ? 'border-[#C8A96B]/50 bg-[#C8A96B]/10 text-[#F4F3EF]'
                  : verifyResult.verified
                    ? 'border-[#54B38A]/45 bg-[#54B38A]/10 text-[#E5F6EE]'
                    : 'border-[#D16B74]/50 bg-[#D16B74]/10 text-[#F2CFD3]'
              }`}
            >
              {verifyResult.simulate_tamper ? (
                <div className="space-y-1">
                  <div className="font-medium">
                    Tamper Simulation:{' '}
                    {verifyResult.verified
                      ? 'Accepted (unexpected)'
                      : 'Rejected as expected'}
                  </div>
                  <div className="font-mono text-xs opacity-90">
                    Mutated to_party from &quot;{verifyResult.original_to_party}&quot; to &quot;
                    {verifyResult.tampered_to_party}&quot; — {verifyResult.error}
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="font-medium">
                    {verifyResult.verified
                      ? 'Chain Integrity Verified'
                      : 'Chain Integrity Failed'}
                  </div>
                  <div className="text-xs opacity-90">
                    {verifyResult.message || verifyResult.error}
                  </div>
                  {verifyResult.latest_hash && (
                    <div className="break-all font-mono text-xs opacity-80">
                      Latest block hash: {verifyResult.latest_hash}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {merkleError && (
            <div className="rounded-[12px] border border-[#D16B74]/45 bg-[#D16B74]/10 px-4 py-3 text-xs text-[#F2CFD3]">
              {merkleError}
            </div>
          )}

          {merkleProof && (
            <div className="cd-panel space-y-2 border-[#C8A96B]/45 p-5 font-mono text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-heading text-lg font-medium text-[#F4F3EF]">
                  Merkle Inclusion Proof — Entry #{merkleProof.proof.entry_index} (Block{' '}
                  {merkleProof.block_height})
                </span>
                <span
                  className={
                    merkleProof.verified ? 'text-[#54B38A]' : 'text-[#D16B74]'
                  }
                >
                  {merkleProof.verified ? 'Inclusion Verified' : 'Verification Failed'}
                </span>
              </div>
              <div className="break-all text-[#D9E0E8]">
                Leaf: {merkleProof.proof.leaf_hash}
              </div>
              <div className="break-all text-[#C8A96B]">
                Root: {merkleProof.proof.merkle_root}
              </div>
              <div className="space-y-1 pt-1 text-[#929CAB]">
                {merkleProof.proof.steps.map((s, idx) => (
                  <div key={idx} className="truncate">
                    Step {idx + 1} ({s.position}): {s.sibling}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-6">
            {run.ledger.chain.map((block) => {
              const matchingEntries = block.entries.filter((e) => {
                if (!entrySearch.trim()) return true;
                const q = entrySearch.trim().toLowerCase();
                return (
                  e.entry_type.type.toLowerCase().includes(q) ||
                  e.hash.toLowerCase().includes(q) ||
                  e.data_hash.toLowerCase().includes(q) ||
                  JSON.stringify(e.entry_type.data).toLowerCase().includes(q)
                );
              });

              return (
                <section key={block.height} className="cd-panel overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252F3D] px-6 py-4">
                    <div>
                      <h2 className="font-heading text-2xl font-medium text-[#F4F3EF]">
                        Block {block.height}
                        {block.height === 0 ? ' · Genesis' : ''}
                      </h2>
                      <p className="mt-0.5 text-xs tabular-nums text-[#929CAB]">
                        {block.entries.length} entries ·{' '}
                        {new Date(block.timestamp).toLocaleString()}
                      </p>
                    </div>
                    {block.entries.length > 0 && (
                      <input
                        type="search"
                        value={entrySearch}
                        onChange={(e) => setEntrySearch(e.target.value)}
                        placeholder="Search block entries…"
                        className="w-full rounded-[10px] border border-[#252F3D] bg-[#030509] px-3.5 py-2 font-mono text-xs text-[#F4F3EF] placeholder:text-[#929CAB]/70 focus:border-[#C8A96B] focus:outline-none sm:w-60"
                      />
                    )}
                  </div>

                  <div className="grid gap-3 border-b border-[#252F3D]/80 bg-[#080F1D]/60 px-6 py-4 font-mono text-xs sm:grid-cols-3">
                    <div className="min-w-0">
                      <div className="font-sans text-[11px] text-[#929CAB]">Block Hash</div>
                      <div className="truncate text-[#F4F3EF]" title={block.hash}>
                        {block.hash}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="font-sans text-[11px] text-[#929CAB]">
                        Previous Block Hash
                      </div>
                      <div
                        className="truncate text-[#D9E0E8]"
                        title={block.previous_block_hash}
                      >
                        {block.previous_block_hash}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="font-sans text-[11px] text-[#929CAB]">Merkle Root</div>
                      <div className="truncate text-[#C8A96B]" title={block.merkle_root}>
                        {block.merkle_root}
                      </div>
                    </div>
                  </div>

                  {block.entries.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-[#252F3D]/80 text-left text-xs">
                        <thead className="bg-[#080F1D] font-mono text-[11px] tracking-[0.1em] text-[#929CAB]">
                          <tr>
                            <th className="px-6 py-3 font-medium">Index</th>
                            <th className="px-6 py-3 font-medium">Entry Type</th>
                            <th className="px-6 py-3 font-medium">Data Hash</th>
                            <th className="px-6 py-3 font-medium">Previous Entry Hash</th>
                            <th className="px-6 py-3 font-medium">Entry Hash</th>
                            <th className="px-6 py-3 text-right font-medium">Merkle</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#252F3D]/60 font-mono tabular-nums">
                          {matchingEntries.slice(0, 30).map((entry) => (
                            <tr key={entry.index} className="transition-colors hover:bg-[#162033]/50">
                              <td className="px-6 py-2.5 text-[#D9E0E8]">{entry.index}</td>
                              <td className="px-6 py-2.5 font-sans text-[#F4F3EF]">
                                {entry.entry_type.type}
                              </td>
                              <td className="px-6 py-2.5 text-[#929CAB]">
                                {shortHash(entry.data_hash, 18)}
                              </td>
                              <td className="px-6 py-2.5 text-[#929CAB]">
                                {shortHash(entry.previous_hash, 18)}
                              </td>
                              <td className="px-6 py-2.5 text-[#C8A96B]">
                                {shortHash(entry.hash, 18)}
                              </td>
                              <td className="px-6 py-2.5 text-right font-sans">
                                <button
                                  type="button"
                                  onClick={() => handleFetchMerkleProof(entry.index)}
                                  className="whitespace-nowrap text-xs font-medium text-[#AAB7C8] transition-colors hover:text-[#C8A96B]"
                                >
                                  Prove
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {matchingEntries.length > 30 && (
                        <div className="border-t border-[#252F3D]/80 px-6 py-3 text-xs text-[#929CAB]">
                          Showing first 30 of {matchingEntries.length} matching entries.
                        </div>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
