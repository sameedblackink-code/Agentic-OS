import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function LeadsList() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all'); // all, qualified, not_qualified

  useEffect(() => {
    const fetchLeads = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
        const res = await fetch(`${apiUrl}/leads/`);
        const data = await res.json();
        setLeads(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchLeads();
  }, []);

  // Compute metrics
  const totalLeads = leads.length;
  const qualifiedLeadsCount = leads.filter(l => l.qualification_status === 'qualified').length;
  const qualificationRate = totalLeads ? Math.round((qualifiedLeadsCount / totalLeads) * 100) : 0;
  const totalPipeline = leads
    .filter(l => l.qualification_status === 'qualified')
    .reduce((sum, l) => sum + (l.budget || 0), 0);

  // Filter logic
  const filteredLeads = leads.filter(lead => {
    if (statusFilter === 'qualified') return lead.qualification_status === 'qualified';
    if (statusFilter === 'not_qualified') return lead.qualification_status === 'not_qualified';
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto mt-6 px-4 space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">Leads Registry</h1>
          <p className="text-slate-400 mt-1 text-sm">Monitor, qualify, and execute automated AI campaigns for inbound buyers.</p>
        </div>
        <Link href="/" className="btn-primary text-sm py-2.5 px-5">
          + Ingest Lead
        </Link>
      </div>

      {/* KPI Dashboard Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-6 flex items-center justify-between">
          <div>
            <span className="text-slate-500 block text-xs font-bold uppercase tracking-wider mb-1">Total Submissions</span>
            <span className="text-3xl font-extrabold text-white">{totalLeads}</span>
          </div>
          <div className="p-3 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20 text-xl font-bold">
            📥
          </div>
        </div>

        <div className="glass-panel p-6 flex items-center justify-between">
          <div>
            <span className="text-slate-500 block text-xs font-bold uppercase tracking-wider mb-1">Qualification Rate</span>
            <span className="text-3xl font-extrabold text-emerald-400">{qualificationRate}%</span>
          </div>
          <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20 text-xl font-bold">
            🎯
          </div>
        </div>

        <div className="glass-panel p-6 flex items-center justify-between">
          <div>
            <span className="text-slate-500 block text-xs font-bold uppercase tracking-wider mb-1">Qualified Pipeline Value</span>
            <span className="text-3xl font-extrabold text-indigo-400">€{totalPipeline.toLocaleString()}</span>
          </div>
          <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20 text-xl font-bold">
            💎
          </div>
        </div>
      </div>

      {/* Filters bar */}
      <div className="flex justify-between items-center bg-slate-900/40 p-4 rounded-xl border border-white/5">
        <div className="flex gap-2">
          {[
            { id: 'all', label: 'All Submissions' },
            { id: 'qualified', label: 'Qualified Only' },
            { id: 'not_qualified', label: 'Disqualified' }
          ].map(filter => (
            <button
              key={filter.id}
              onClick={() => setStatusFilter(filter.id)}
              className={`px-4 py-2 rounded-lg text-xs font-bold border transition-all ${
                statusFilter === filter.id
                  ? 'bg-slate-800 text-white border-white/10 shadow-md'
                  : 'bg-transparent text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500 font-mono">Showing {filteredLeads.length} leads</span>
      </div>

      {/* Main Table */}
      <div className="glass-panel overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <span className="animate-spin h-8 w-8 border-2 border-indigo-500 border-t-transparent rounded-full block mx-auto mb-4"></span>
            Loading Lead Directory...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-950/60 border-b border-white/5 text-slate-300">
                  <th className="p-4 font-semibold">Lead Name</th>
                  <th className="p-4 font-semibold">Contact Email</th>
                  <th className="p-4 font-semibold">Budget</th>
                  <th className="p-4 font-semibold">Property Interest</th>
                  <th className="p-4 font-semibold">Location</th>
                  <th className="p-4 font-semibold">Status</th>
                  <th className="p-4 font-semibold text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredLeads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-white/5 transition-colors">
                    <td className="p-4 font-bold text-white flex items-center gap-2">
                      <div className="h-8 w-8 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center font-bold text-xs text-slate-300">
                        {lead.name[0]}
                      </div>
                      {lead.name}
                    </td>
                    <td className="p-4 text-slate-400">{lead.email}</td>
                    <td className="p-4 font-semibold text-indigo-400">€{lead.budget.toLocaleString()}</td>
                    <td className="p-4 capitalize text-slate-300">{lead.property_type}</td>
                    <td className="p-4 text-slate-450">{lead.location || 'N/A'}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-xxs font-extrabold tracking-wide ${
                        lead.qualification_status === 'qualified' 
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                          : 'bg-red-500/10 text-red-400 border border-red-500/20'
                      }`}>
                        {lead.qualification_status.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <Link 
                        href={`/leads/${lead.id}`} 
                        className="text-xs font-bold text-indigo-400 hover:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 py-1.5 px-3.5 rounded-lg border border-indigo-500/20 transition-all inline-block"
                      >
                        Launch Flow
                      </Link>
                    </td>
                  </tr>
                ))}
                {filteredLeads.length === 0 && (
                  <tr>
                    <td colSpan="7" className="p-12 text-center text-slate-500">
                      <svg className="mx-auto h-12 w-12 text-slate-600 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                      </svg>
                      No leads found matching the filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
