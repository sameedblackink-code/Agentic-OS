import { useEffect, useState } from 'react';

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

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

  useEffect(() => {
    fetchLogs();
  }, []);

  return (
    <div className="max-w-6xl mx-auto mt-10">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white">AI Governance Registry</h1>
          <p className="text-slate-400 mt-1">Immutable audit log of all system and AI actions.</p>
        </div>
        <button onClick={fetchLogs} className="btn-primary py-2 px-4 text-sm bg-slate-800 hover:bg-slate-700 border border-slate-700">
          Refresh Log
        </button>
      </div>

      <div className="glass-panel overflow-hidden border-slate-700">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-900/80 border-b border-slate-700 text-slate-300">
                <th className="p-4 font-semibold w-48">Timestamp</th>
                <th className="p-4 font-semibold">Actor</th>
                <th className="p-4 font-semibold">Action Type</th>
                <th className="p-4 font-semibold">Entity</th>
                <th className="p-4 font-semibold w-32">AI Model</th>
                <th className="p-4 font-semibold text-center">Payload Logged</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => {
                const isAI = log.action_type.includes('generation') || log.llm_model;
                return (
                  <tr key={log.id} className={`border-b border-slate-800 hover:bg-white/5 transition-colors ${isAI ? 'bg-indigo-900/10' : ''}`}>
                    <td className="p-4 text-slate-400 font-mono text-xs">{new Date(log.timestamp).toISOString().replace('T', ' ').slice(0, 19)}</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded text-xs ${log.actor === 'system' ? 'bg-slate-800 text-slate-300' : 'bg-blue-900/30 text-blue-300'}`}>
                        {log.actor}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`font-medium ${isAI ? 'text-indigo-300' : 'text-slate-200'}`}>
                        {log.action_type}
                      </span>
                    </td>
                    <td className="p-4 text-slate-400">
                      {log.entity_type} <span className="font-mono text-xs ml-1">({log.entity_id.substring(0, 8)})</span>
                    </td>
                    <td className="p-4">
                      {log.llm_model ? (
                        <span className="px-2 py-1 bg-purple-900/30 text-purple-300 rounded text-xs border border-purple-900/50">
                          {log.llm_model}
                        </span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>
                    <td className="p-4 text-center">
                      {log.metadata_json || log.prompt_snapshot ? (
                        <span className="text-emerald-500" title="Payload logged successfully">✓</span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {logs.length === 0 && !loading && (
                <tr><td colSpan="6" className="p-8 text-center text-slate-500">No events logged yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
