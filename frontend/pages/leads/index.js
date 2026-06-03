import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function LeadsList() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="max-w-4xl mx-auto mt-10">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-white">All Leads</h1>
        <Link href="/" className="btn-primary text-sm py-2">Add New</Link>
      </div>
      
      <div className="glass-panel overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-400">Loading leads...</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-slate-300 text-sm">
                <th className="p-4">Name</th>
                <th className="p-4">Budget</th>
                <th className="p-4">Type</th>
                <th className="p-4">Status</th>
                <th className="p-4">Action</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr key={lead.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                  <td className="p-4 font-medium">{lead.name}</td>
                  <td className="p-4">€{lead.budget.toLocaleString()}</td>
                  <td className="p-4 capitalize">{lead.property_type}</td>
                  <td className="p-4">
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${lead.qualification_status === 'qualified' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>
                      {lead.qualification_status}
                    </span>
                  </td>
                  <td className="p-4">
                    <Link href={`/leads/${lead.id}`} className="text-blue-400 hover:text-blue-300 text-sm font-medium">View</Link>
                  </td>
                </tr>
              ))}
              {leads.length === 0 && (
                <tr><td colSpan="5" className="p-8 text-center text-slate-400">No leads found.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
