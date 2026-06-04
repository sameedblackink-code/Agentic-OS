import { useEffect, useState, Fragment } from 'react';
import Link from 'next/link';

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedLogId, setExpandedLogId] = useState(null);
  const [filterCategory, setFilterCategory] = useState('all'); // all, leads, ai, approvals, campaigns
  const [searchQuery, setSearchQuery] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifying, setVerifying] = useState(false);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/audit/`);
      const data = await res.json();
      setLogs(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const verifyChain = async () => {
    setVerifying(true);
    setVerifyResult(null);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/audit/verify`);
      const data = await res.json();
      setVerifyResult(data);
    } catch (err) {
      setVerifyResult({ valid: false, error: 'Verification request failed' });
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const toggleExpand = (id) => {
    setExpandedLogId(expandedLogId === id ? null : id);
  };

  // Filter & Search Logic
  const filteredLogs = logs.filter(log => {
    // Category Filter
    if (filterCategory === 'leads' && !log.action_type.startsWith('lead.')) return false;
    if (filterCategory === 'ai' && !log.action_type.includes('generation') && !log.llm_model) return false;
    if (filterCategory === 'approvals' && !log.action_type.includes('approved') && !log.action_type.includes('rejected')) return false;
    if (filterCategory === 'campaigns' && !log.action_type.startsWith('meta.')) return false;

    // Text Search Filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const entityIdMatch = log.entity_id.toLowerCase().includes(query);
      const actionMatch = log.action_type.toLowerCase().includes(query);
      const actorMatch = log.actor.toLowerCase().includes(query);
      const modelMatch = log.llm_model ? log.llm_model.toLowerCase().includes(query) : false;
      return entityIdMatch || actionMatch || actorMatch || modelMatch;
    }

    return true;
  });

  const getActionBadgeColor = (action) => {
    if (action.includes('failed') || action.includes('rejected')) return 'bg-red-500/10 text-red-400 border border-red-500/20';
    if (action === 'lead.qualified' || action.includes('completed') || action.includes('approved') || action.includes('submitted')) {
      return 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
    }
    if (action.includes('requested') || action.includes('payload_logged')) {
      return 'bg-blue-500/10 text-blue-400 border border-blue-500/20';
    }
    return 'bg-slate-800 text-slate-300 border border-slate-700';
  };

  const getFormattedMetadata = (metaStr) => {
    if (!metaStr) return null;
    try {
      const parsed = JSON.parse(metaStr);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return metaStr;
    }
  };

  return (
    <div className="max-w-7xl mx-auto mt-6 px-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-indigo-500 animate-pulse-slow"></span>
            AI Governance Registry
          </h1>
          <p className="text-slate-400 mt-1 text-sm md:text-base">
            Immutable, cryptographic-ready audit trail of all transactions and autonomous LLM executions.
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={fetchLogs} className="btn-primary py-2.5 px-5 text-sm bg-slate-900 border border-white/10 hover:border-white/20 hover:bg-slate-800">
            Refresh Register
          </button>
          <button onClick={verifyChain} disabled={verifying} className="btn-primary py-2.5 px-5 text-sm bg-gradient-to-r from-emerald-600 to-teal-600 border border-transparent shadow-lg shadow-emerald-500/20 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60">
            {verifying ? 'Verifying…' : 'Verify Chain Integrity'}
          </button>
        </div>
      </div>

      {/* Hash-chain verification result */}
      {verifyResult && (
        <div className={`glass-panel p-4 mb-6 border ${verifyResult.valid ? 'border-emerald-500/30' : 'border-red-500/40'}`}>
          {verifyResult.valid ? (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
              <span className="font-bold text-emerald-400 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400"></span>
                Chain intact — append-only verified
              </span>
              <span className="text-slate-400">{verifyResult.verified_entries} / {verifyResult.total_entries} entries verified</span>
              <span className="text-slate-500 font-mono text-xs">head: {verifyResult.head_hash?.slice(0, 24)}…</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
              <span className="font-bold text-red-400 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-red-400"></span>
                TAMPERING DETECTED — chain broken
              </span>
              {verifyResult.broken_at_seq != null && (
                <span className="text-slate-400">first broken entry: seq #{verifyResult.broken_at_seq} ({verifyResult.reason})</span>
              )}
              {verifyResult.error && <span className="text-slate-400">{verifyResult.error}</span>}
            </div>
          )}
        </div>
      )}

      {/* Control Panel */}
      <div className="glass-panel p-5 mb-6 flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            placeholder="Search by action, actor, model, or entity ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-glass pl-10 py-2.5 text-sm"
          />
          <svg className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { id: 'all', label: 'All Operations' },
            { id: 'leads', label: 'Leads' },
            { id: 'ai', label: 'AI Governance' },
            { id: 'approvals', label: 'Human Sign-offs' },
            { id: 'campaigns', label: 'Meta Campaigns' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setFilterCategory(tab.id)}
              className={`px-4 py-2 rounded-lg font-medium border transition-all ${
                filterCategory === tab.id
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-transparent shadow-lg shadow-indigo-500/20'
                  : 'bg-slate-900/60 text-slate-400 border-white/5 hover:border-white/10 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Log Table */}
      <div className="glass-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-950/60 border-b border-white/5 text-slate-300">
                <th className="p-4 font-semibold w-52">Timestamp</th>
                <th className="p-4 font-semibold w-36">Actor</th>
                <th className="p-4 font-semibold w-64">Action Type</th>
                <th className="p-4 font-semibold">Entity Reference</th>
                <th className="p-4 font-semibold w-40">AI Engine</th>
                <th className="p-4 font-semibold text-center w-24">Payload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredLogs.map((log) => {
                const isAI = log.action_type.includes('generation') || log.llm_model;
                const isExpanded = expandedLogId === log.id;
                
                return (
                  <Fragment key={log.id}>
                    <tr 
                      key={log.id} 
                      onClick={() => toggleExpand(log.id)}
                      className={`cursor-pointer transition-all hover:bg-white/5 ${
                        isExpanded ? 'bg-slate-900/60' : ''
                      } ${isAI ? 'bg-indigo-900/5' : ''}`}
                    >
                      {/* Timestamp */}
                      <td className="p-4 text-slate-400 font-mono text-xs">
                        {new Date(log.timestamp).toISOString().replace('T', ' ').slice(0, 19)}
                      </td>
                      
                      {/* Actor */}
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded text-xs font-semibold tracking-wide ${
                          log.actor === 'system' ? 'bg-slate-900/80 text-slate-300 border border-white/5' : 'bg-blue-950/40 text-blue-400 border border-blue-900/30'
                        }`}>
                          {log.actor}
                        </span>
                      </td>
                      
                      {/* Action Type */}
                      <td className="p-4">
                        <span className={`px-2.5 py-1 rounded-md text-xs font-bold font-mono tracking-tight ${getActionBadgeColor(log.action_type)}`}>
                          {log.action_type}
                        </span>
                      </td>
                      
                      {/* Entity */}
                      <td className="p-4">
                        <span className="text-slate-300 capitalize font-medium">{log.entity_type}</span>
                        <span className="text-slate-500 font-mono text-xs ml-1.5" title={log.entity_id}>
                          ({log.entity_id.substring(0, 8)})
                        </span>
                      </td>
                      
                      {/* AI Model */}
                      <td className="p-4">
                        {log.llm_model ? (
                          <span className="px-2.5 py-0.5 bg-violet-950/40 text-violet-300 rounded text-xs border border-violet-900/40 font-semibold font-mono">
                            {log.llm_model}
                          </span>
                        ) : (
                          <span className="text-slate-600">-</span>
                        )}
                      </td>
                      
                      {/* Payload Icon */}
                      <td className="p-4 text-center">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded transition-all ${
                          isExpanded ? 'bg-slate-800 text-slate-200' : 'text-slate-400 hover:text-slate-200'
                        }`}>
                          {isExpanded ? 'Collapse' : 'Inspect'}
                        </span>
                      </td>
                    </tr>

                    {/* Expanded Detail Panel */}
                    {isExpanded && (
                      <tr className="bg-slate-950/40">
                        <td colSpan="6" className="p-6">
                          <div className="grid grid-cols-1 gap-5 animate-in fade-in duration-200">
                            {/* General Context details */}
                            <div className="flex flex-wrap gap-8 text-xs text-slate-400 bg-slate-900/40 p-3 rounded-lg border border-white/5">
                              <div><span className="font-semibold text-slate-500 block">RECORD ID</span><span className="font-mono text-slate-300">{log.id}</span></div>
                              <div><span className="font-semibold text-slate-500 block">TIMESTAMP (UTC)</span><span className="font-mono text-slate-300">{log.timestamp}</span></div>
                              <div><span className="font-semibold text-slate-500 block">IP ADDRESS</span><span className="font-mono text-slate-300">{log.ip_address || '127.0.0.1 (Local)'}</span></div>
                              <div><span className="font-semibold text-slate-500 block">ENTITY TYPE</span><span className="font-mono text-slate-300 uppercase">{log.entity_type}</span></div>
                              <div><span className="font-semibold text-slate-500 block">ENTITY UUID</span><span className="font-mono text-slate-300">{log.entity_id}</span></div>
                            </div>

                            {/* Prompt and Output snap (AI Governance Registry) */}
                            {log.prompt_snapshot && (
                              <div className="space-y-2">
                                <h4 className="text-xs font-bold text-violet-400 uppercase tracking-wider flex items-center gap-1.5">
                                  <span className="h-1.5 w-1.5 rounded-full bg-violet-400"></span>
                                  Prompt Snapshot (Traceable Context)
                                </h4>
                                <pre className="bg-slate-950 p-4 rounded-xl border border-white/5 text-xs text-slate-300 font-mono whitespace-pre-wrap leading-relaxed shadow-inner max-h-60 overflow-y-auto">
                                  {log.prompt_snapshot}
                                </pre>
                              </div>
                            )}

                            {log.output_snapshot && (
                              <div className="space-y-2">
                                <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
                                  Output Snapshot
                                </h4>
                                <pre className="bg-slate-950 p-4 rounded-xl border border-white/5 text-xs text-slate-300 font-mono whitespace-pre-wrap leading-relaxed shadow-inner max-h-60 overflow-y-auto">
                                  {log.output_snapshot}
                                </pre>
                              </div>
                            )}

                            {/* Additional metadata json */}
                            {log.metadata_json && (
                              <div className="space-y-2">
                                <h4 className="text-xs font-bold text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
                                  <span className="h-1.5 w-1.5 rounded-full bg-blue-400"></span>
                                  Structured Payload Metadata (audit.json)
                                </h4>
                                <pre className="bg-slate-950 p-4 rounded-xl border border-white/5 text-xs text-blue-300/90 font-mono overflow-x-auto shadow-inner leading-relaxed">
                                  {getFormattedMetadata(log.metadata_json)}
                                </pre>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {filteredLogs.length === 0 && !loading && (
                <tr>
                  <td colSpan="6" className="p-12 text-center text-slate-500">
                    <svg className="mx-auto h-12 w-12 text-slate-600 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    No matching audit records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

