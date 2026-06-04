import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function CreativesList() {
  const [creatives, setCreatives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all'); // all, pending_approval, approved, rejected
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const fetchCreatives = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
        const res = await fetch(`${apiUrl}/creatives/`);
        if (res.ok) {
          const data = await res.json();
          setCreatives(data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchCreatives();
  }, []);

  // Compute metrics
  const total = creatives.length;
  const pending = creatives.filter(c => c.status === 'pending_approval').length;
  const approved = creatives.filter(c => c.status === 'approved').length;

  // Filter and search logic
  const filtered = creatives.filter(c => {
    const statusMatch = statusFilter === 'all' || c.status === statusFilter;
    const searchMatch = !searchQuery || 
      c.headline.toLowerCase().includes(searchQuery.toLowerCase()) || 
      c.body_copy.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.lead_name.toLowerCase().includes(searchQuery.toLowerCase());
    return statusMatch && searchMatch;
  });

  return (
    <div className="max-w-6xl mx-auto mt-6 px-4 space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">Ad Creatives Registry</h1>
          <p className="text-slate-400 mt-1 text-sm">Review, approve, and launch generated AI ad campaigns for real estate buyers.</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-6 flex items-center justify-between">
          <div>
            <span className="text-slate-500 block text-xs font-bold uppercase tracking-wider mb-1">Total Generated</span>
            <span className="text-3xl font-extrabold text-white">{total}</span>
          </div>
          <div className="p-3 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20 text-xl font-bold">
            📢
          </div>
        </div>

        <div className="glass-panel p-6 flex items-center justify-between">
          <div>
            <span className="text-slate-500 block text-xs font-bold uppercase tracking-wider mb-1">Pending Sign-off</span>
            <span className="text-3xl font-extrabold text-amber-400">{pending}</span>
          </div>
          <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20 text-xl font-bold">
            ⏳
          </div>
        </div>

        <div className="glass-panel p-6 flex items-center justify-between">
          <div>
            <span className="text-slate-500 block text-xs font-bold uppercase tracking-wider mb-1">Approved & Deployed</span>
            <span className="text-3xl font-extrabold text-emerald-400">{approved}</span>
          </div>
          <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20 text-xl font-bold">
            🚀
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="glass-panel p-4 flex flex-col md:flex-row justify-between items-center gap-4">
        {/* Search */}
        <div className="relative w-full md:max-w-xs">
          <input
            type="text"
            placeholder="Search ad copy or lead..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-glass pl-9 py-2 text-xs animate-in fade-in"
          />
          <span className="absolute left-3 top-2.5 text-slate-500 text-xs">🔍</span>
        </div>

        {/* Filters */}
        <div className="flex gap-1.5 w-full md:w-auto overflow-x-auto">
          {[
            { id: 'all', label: 'All Assets' },
            { id: 'pending_approval', label: 'Pending Review' },
            { id: 'approved', label: 'Approved' },
            { id: 'rejected', label: 'Rejected' }
          ].map(filter => (
            <button
              key={filter.id}
              onClick={() => setStatusFilter(filter.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all shrink-0 ${
                statusFilter === filter.id
                  ? 'bg-slate-800 text-white border-white/10 shadow-md'
                  : 'bg-transparent text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {/* Creatives Grid */}
      {loading ? (
        <div className="p-12 text-center text-slate-400">
          <span className="animate-spin h-8 w-8 border-2 border-indigo-500 border-t-transparent rounded-full block mx-auto mb-4"></span>
          Loading Creatives Registry...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((creative) => (
            <div key={creative.id} className="glass-panel overflow-hidden flex flex-col group h-full">
              {/* Image Preview with Badge */}
              <div className="relative aspect-video w-full bg-slate-955 overflow-hidden">
                <img
                  src={creative.image_url || "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80"}
                  alt={creative.headline}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                
                {/* Status Badge overlay */}
                <div className="absolute top-3 left-3">
                  <span className={`px-2.5 py-1 rounded-full text-xxs font-extrabold tracking-wider border shadow-md ${
                    creative.status === 'approved' ? 'bg-emerald-500 text-white border-emerald-400' :
                    creative.status === 'rejected' ? 'bg-red-500 text-white border-red-400' :
                    'bg-amber-500 text-white border-amber-400'
                  }`}>
                    {creative.status === 'pending_approval' ? 'PENDING' : creative.status.toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <span className="text-xxs font-semibold uppercase tracking-wider text-slate-500 block">
                    Lead: <Link href={`/leads/${creative.lead_id}`} className="text-indigo-400 hover:underline">{creative.lead_name}</Link>
                  </span>
                  <h3 className="font-bold text-base text-white line-clamp-1 group-hover:text-indigo-400 transition-colors">
                    {creative.headline}
                  </h3>
                  <p className="text-slate-400 text-xs leading-relaxed line-clamp-2">
                    {creative.body_copy}
                  </p>
                </div>

                <div className="pt-4 border-t border-white/5 flex items-center justify-between">
                  <span className="text-xxs font-mono text-slate-500">
                    CTA: <span className="font-bold text-slate-300">{creative.call_to_action || "Learn More"}</span>
                  </span>
                  
                  <Link 
                    href={`/creatives/${creative.id}`}
                    className="text-xs font-bold text-indigo-400 hover:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 py-1.5 px-3 rounded-lg border border-indigo-500/20 transition-all"
                  >
                    {creative.status === 'pending_approval' ? 'Sign-off' : 'Inspect'}
                  </Link>
                </div>
              </div>
            </div>
          ))}

          {filtered.length === 0 && (
            <div className="col-span-full p-12 text-center text-slate-500 glass-panel">
              <svg className="mx-auto h-12 w-12 text-slate-600 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              No creatives found matching the filters.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
