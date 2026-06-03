import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';

export default function CreativeApproval() {
  const router = useRouter();
  const { id } = router.query;
  const [creative, setCreative] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [campaignResult, setCampaignResult] = useState(null);
  const [campaignLoading, setCampaignLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    const fetchCreative = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
        const res = await fetch(`${apiUrl}/creatives/${id}`);
        const data = await res.json();
        setCreative(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchCreative();
  }, [id]);

  const handleReview = async (action) => {
    setActionLoading(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/creatives/${id}/review`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reviewer: 'marketing_lead' }),
      });
      if (!res.ok) throw new Error('Review failed');
      const data = await res.json();
      setCreative(prev => ({ ...prev, status: data.status }));
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const launchCampaign = async () => {
    setCampaignLoading(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/campaigns/launch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creative_id: id, daily_budget_eur: 20.0 }),
      });
      if (!res.ok) throw new Error('Campaign launch failed');
      const data = await res.json();
      setCampaignResult(data);
    } catch (err) {
      alert(err.message);
    } finally {
      setCampaignLoading(false);
    }
  };

  if (loading) return <div className="text-center mt-20 text-slate-400">Loading creative...</div>;
  if (!creative) return <div className="text-center mt-20 text-red-400">Creative not found.</div>;

  return (
    <div className="max-w-2xl mx-auto mt-10 space-y-6">
      <div className="glass-panel p-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-white">Creative Approval Gate</h1>
          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
            creative.status === 'approved' ? 'bg-emerald-500/20 text-emerald-300' :
            creative.status === 'rejected' ? 'bg-red-500/20 text-red-300' :
            'bg-amber-500/20 text-amber-300'
          }`}>
            {creative.status.toUpperCase()}
          </span>
        </div>

        <div className="bg-slate-900/50 rounded-xl border border-slate-700/50 overflow-hidden mb-8">
          <div className="p-4 border-b border-slate-700/50 bg-slate-800/50">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Headline</span>
            <h3 className="text-lg font-bold text-white mt-1">{creative.headline}</h3>
          </div>
          <div className="p-4 border-b border-slate-700/50">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Primary Text</span>
            <p className="text-slate-200 mt-2">{creative.body_copy}</p>
          </div>
          <div className="p-4 bg-slate-800/30 flex justify-between items-center">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">CTA Button</span>
            <span className="px-4 py-2 bg-slate-700 rounded-md text-sm font-semibold">{creative.call_to_action}</span>
          </div>
        </div>

        {creative.status === 'pending_approval' && (
          <div className="flex gap-4">
            <button onClick={() => handleReview('reject')} disabled={actionLoading} className="flex-1 py-3 px-4 bg-slate-800 hover:bg-red-900/50 text-red-400 rounded-lg transition-colors border border-red-900/30 font-semibold">
              Reject
            </button>
            <button onClick={() => handleReview('approve')} disabled={actionLoading} className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg shadow-lg shadow-emerald-500/20 transition-all font-semibold">
              Approve Creative
            </button>
          </div>
        )}

        {creative.status === 'approved' && !campaignResult && (
          <button onClick={launchCampaign} disabled={campaignLoading} className="w-full btn-primary bg-gradient-to-r from-blue-600 to-indigo-600 py-4 text-lg">
            {campaignLoading ? 'Launching Campaign...' : 'Launch Meta Ads Campaign'}
          </button>
        )}
      </div>

      {campaignResult && (
        <div className="glass-panel p-8 border-blue-500/30">
          <h2 className="text-xl font-bold text-blue-400 mb-4">🚀 Campaign Launched (Stub Mode)</h2>
          <div className="bg-slate-900/50 p-4 rounded-lg text-sm text-slate-300 font-mono">
            <p className="mb-2"><span className="text-slate-500">ID:</span> {campaignResult.id}</p>
            <p className="mb-2"><span className="text-slate-500">Name:</span> {campaignResult.campaign_name}</p>
            <p className="mb-2"><span className="text-slate-500">Status:</span> {campaignResult.status}</p>
            <p className="text-emerald-400 mt-4 border-t border-slate-700/50 pt-4">
              {campaignResult.meta_response.note}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
