import type { HistoryItem, TestSuiteResponse } from '../types.ts';

interface TestsViewProps {
  testResults: TestSuiteResponse | null;
  runningTests: boolean;
  onRunTests: () => Promise<void>;
  history: HistoryItem[];
}

export function TestsView({
  testResults,
  runningTests,
  onRunTests,
  history,
}: TestsViewProps) {
  return (
    <div className="space-y-10 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#252F3D]/80 pb-6">
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] tracking-[0.2em] text-[#C8A96B]">
            Verification &amp; Audit
          </div>
          <h1 className="font-heading text-3xl font-medium tracking-tight text-[#F4F3EF] sm:text-4xl">
            Verification Suite &amp; Run History
          </h1>
          <p className="max-w-3xl text-sm text-[#929CAB]">
            Executes all 21 verification checks covering SoH validation, Ed25519 public-key custody verification, multi-hop custody chains, replay-nonce rejection, ZK identity binding, RFC-6962-style Merkle inclusion proofs, canonical manifest hashing, Groth16/Nitro fail-closed boundaries, WA override normalization, chemistry-specific SoC, intelligence &amp; recycling engines, and ledger integrity.
          </p>
        </div>
        <button
          type="button"
          disabled={runningTests}
          onClick={onRunTests}
          className="cd-btn-metallic shrink-0 whitespace-nowrap px-5 py-2.5 font-nav text-xs font-medium tracking-[0.04em] disabled:opacity-60"
        >
          {runningTests ? 'Running Suite…' : 'Run All Tests'}
        </button>
      </div>

      {testResults ? (
        <section className="cd-panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252F3D] px-6 py-4 text-sm">
            <span className="font-heading text-lg font-medium text-[#F4F3EF]">
              Integration test results
            </span>
            <span className="font-mono text-xs tabular-nums text-[#D9E0E8]">
              <span className="text-[#54B38A]">{testResults.passed} passed</span> ·{' '}
              <span
                className={testResults.failed > 0 ? 'text-[#D16B74]' : 'text-[#929CAB]'}
              >
                {testResults.failed} failed
              </span>{' '}
              · {testResults.total} total
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#252F3D]/80 text-left text-xs">
              <thead className="bg-[#080F1D] font-mono text-[11px] tracking-[0.12em] text-[#929CAB]">
                <tr>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Test Case</th>
                  <th className="px-6 py-3 font-medium">Details</th>
                  <th className="px-6 py-3 text-right font-medium">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252F3D]/60">
                {testResults.results.map((r) => (
                  <tr key={r.name} className="transition-colors hover:bg-[#162033]/50">
                    <td
                      className={`whitespace-nowrap px-6 py-3 font-mono font-semibold ${
                        r.passed ? 'text-[#54B38A]' : 'text-[#D16B74]'
                      }`}
                    >
                      {r.passed ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 font-mono text-[#F4F3EF]">
                      {r.name}
                    </td>
                    <td className="px-6 py-3 text-[#D9E0E8]">{r.detail}</td>
                    <td className="whitespace-nowrap px-6 py-3 text-right font-mono tabular-nums text-[#929CAB]">
                      {r.duration_ms.toFixed(2)} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <div className="cd-panel px-6 py-12 text-center">
          <p className="text-sm text-[#929CAB]">
            Run the test suite to validate cryptographic signatures, tamper rejection, classification rules, and Merkle ledger integrity.
          </p>
        </div>
      )}

      <section className="space-y-4">
        <h2 className="font-heading text-2xl font-medium text-[#F4F3EF]">
          Session pilot history
        </h2>
        <div className="cd-panel overflow-x-auto">
          <table className="min-w-full divide-y divide-[#252F3D] text-left text-xs">
            <thead className="bg-[#080F1D] font-mono text-[11px] tracking-[0.12em] text-[#929CAB]">
              <tr>
                <th className="px-6 py-3 font-medium">Manifest</th>
                <th className="px-6 py-3 font-medium">Route</th>
                <th className="px-6 py-3 text-right font-medium">Batteries</th>
                <th className="px-6 py-3 text-right font-medium">Entries</th>
                <th className="px-6 py-3 font-medium">Integrity</th>
                <th className="px-6 py-3 text-right font-medium">Executed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#252F3D]/60 font-mono tabular-nums">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center font-sans text-[#929CAB]">
                    No pilot runs recorded in this session yet.
                  </td>
                </tr>
              ) : (
                history.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-[#162033]/50">
                    <td className="whitespace-nowrap px-6 py-3 text-[#F4F3EF]">
                      {item.manifest_id}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-[#D9E0E8]">
                      {item.origin} → {item.destination}
                    </td>
                    <td className="px-6 py-3 text-right text-[#D9E0E8]">
                      {item.batteries}
                    </td>
                    <td className="px-6 py-3 text-right text-[#929CAB]">
                      {item.entries}
                    </td>
                    <td className="px-6 py-3 font-sans text-[#54B38A]">
                      {item.integrity}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-right font-sans text-[#929CAB]">
                      {new Date(item.created_at).toLocaleTimeString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
