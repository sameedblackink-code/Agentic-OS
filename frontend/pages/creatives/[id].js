import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';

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

  if (loading) return <div className="text-center mt-20 text-slate-400">Loading ad copy details...</div>;
  if (!creative) return <div className="text-center mt-20 text-red-400">Creative not found.</div>;

  return (
    <div className="max-w-6xl mx-auto mt-6 px-4 space-y-6">
      {/* Back navigation */}
      <div>
        <Link href={`/leads/${creative.lead_id}`} className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold uppercase tracking-wider">
          ← Back to Lead Details
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Side: Creative Review Form & Actions (Col span 5) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="glass-panel p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-white">Approval Gate</h2>
              <span className={`px-3 py-1 rounded-full text-xs font-extrabold tracking-wider ${
                creative.status === 'approved' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                creative.status === 'rejected' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                'bg-amber-500/10 text-amber-400 border border-amber-500/20'
              }`}>
                {creative.status.toUpperCase()}
              </span>
            </div>

            <div className="space-y-4 text-sm text-slate-355 mb-8">
              <p className="text-slate-400 leading-relaxed">
                This asset was generated autonomously by the real estate agent system. Verify copywriting constraints and visual elements prior to pushing to Meta Marketing APIs.
              </p>
              
              <div className="border-t border-white/5 pt-4 space-y-2">
                <div className="flex justify-between"><span className="text-slate-500">Asset UUID:</span><span className="font-mono text-slate-300 text-xs">{creative.id.substring(0, 16)}...</span></div>
                <div className="flex justify-between"><span className="text-slate-500">LLM Model:</span><span className="font-mono text-slate-300 text-xs">{creative.llm_model}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Associated Lead ID:</span><Link href={`/leads/${creative.lead_id}`} className="text-indigo-400 hover:underline font-mono text-xs">{creative.lead_id.substring(0, 16)}...</Link></div>
              </div>

              {creative.image_prompt && (
                <div className="border-t border-white/5 pt-4">
                  <span className="text-slate-500 block text-xs font-bold uppercase tracking-wider mb-2">AI Image Prompt Generation</span>
                  <p className="text-xs text-slate-300 bg-slate-950 p-3 rounded-lg border border-white/5 font-mono italic leading-relaxed">{creative.image_prompt}</p>
                </div>
              )}
            </div>

            {/* Approval Gate Decision Buttons */}
            {creative.status === 'pending_approval' && (
              <div className="flex gap-4">
                <button 
                  onClick={() => handleReview('reject')} 
                  disabled={actionLoading} 
                  className="flex-1 py-3 px-4 bg-slate-900 border border-red-500/30 hover:bg-red-950/20 text-red-400 rounded-lg transition-colors font-semibold text-sm"
                >
                  Reject Copy
                </button>
                <button 
                  onClick={() => handleReview('approve')} 
                  disabled={actionLoading} 
                  className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg shadow-lg shadow-emerald-500/20 transition-all font-semibold text-sm"
                >
                  Approve Asset
                </button>
              </div>
            )}

            {/* Launch Campaign */}
            {creative.status === 'approved' && !campaignResult && (
              <button 
                onClick={launchCampaign} 
                disabled={campaignLoading} 
                className="w-full btn-primary bg-gradient-to-r from-blue-600 to-indigo-600 shadow-blue-600/20 py-3.5 text-base font-bold"
              >
                {campaignLoading ? (
                  <>
                    <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full mr-2"></span>
                    Launching Campaign...
                  </>
                ) : (
                  'Launch Meta Ads Campaign'
                )}
              </button>
            )}

            {creative.status === 'rejected' && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-4 rounded-xl text-center">
                This creative was rejected by the supervisor and cannot be submitted.
              </div>
            )}
          </div>

          {/* Campaign Launch Result Log (Clean Terminal Mockup) */}
          {campaignResult && (
            <div className="glass-panel p-6 border-blue-500/20 animate-in fade-in slide-in-from-bottom-4">
              <h3 className="text-sm font-bold text-blue-400 mb-3 uppercase tracking-wider">🚀 Meta Ads Stub Response</h3>
              <div className="bg-slate-950 p-4 rounded-xl text-xs text-slate-300 font-mono space-y-2 border border-white/5 shadow-inner">
                <p><span className="text-slate-500">ID:</span> {campaignResult.id}</p>
                <p><span className="text-slate-500">Name:</span> {campaignResult.campaign_name}</p>
                <p><span className="text-slate-500">Mode:</span> STUB_SANDBOX</p>
                <p><span className="text-slate-500">Campaign ID:</span> {campaignResult.meta_response.mock_campaign_id}</p>
                <p><span className="text-slate-500">AdSet ID:</span> {campaignResult.meta_response.mock_adset_id}</p>
                <p className="text-emerald-400 border-t border-white/5 pt-2.5 mt-2">
                  {campaignResult.meta_response.note}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Pixel-Perfect Facebook Ad Preview (Col span 7) */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 align-self-start w-full">Facebook Feed Live Preview</span>
          
          {/* Ad Card mockup container */}
          <div className="w-full max-w-md fb-client-mock border fb-client-border rounded-xl shadow-2xl fb-client-text font-sans overflow-hidden">
            {/* Post Header */}
            <div className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                {/* Profile Circle Avatar */}
                <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-500 flex items-center justify-center font-bold text-white shadow-md text-sm border fb-client-border">
                  B
                </div>
                <div>
                  <h4 className="font-semibold text-sm hover:underline cursor-pointer">Boutique Property Advisors</h4>
                  <span className="fb-client-muted text-xs flex items-center gap-1">
                    Sponsored · 🌐
                  </span>
                </div>
              </div>
              <button className="fb-client-muted hover:bg-slate-800/10 h-8 w-8 rounded-full flex items-center justify-center font-bold text-lg transition-colors">
                ···
              </button>
            </div>

            {/* Post Text */}
            <div className="px-4 pb-3 text-sm leading-relaxed fb-client-text font-normal whitespace-pre-wrap">
              {creative.body_copy}
            </div>

            {/* Ad Image - Dynamic Property */}
            <div className="relative aspect-video bg-slate-900 border-y fb-client-border overflow-hidden">
              <img 
                src={creative.image_url || "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80"} 
                alt={creative.image_prompt || "Luxury Property in Portugal"}
                className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
              />
              <span className="absolute top-3 right-3 bg-black/60 backdrop-blur-md text-white text-xxs font-bold uppercase py-1 px-2.5 rounded border border-white/10 tracking-widest">
                {creative.lead_location || 'Property'} Exclusive
              </span>
            </div>

            {/* Ad Action Info Bar */}
            <div className="fb-client-bar p-3 flex justify-between items-center gap-4 border-b fb-client-border">
              <div className="flex-1 min-w-0">
                <span className="fb-client-muted text-xxs uppercase tracking-wider block font-semibold truncate">
                  BOUTIQUE-REAL-ESTATE-{(creative.lead_location || 'LISBON').toUpperCase()}.COM
                </span>
                <h4 className="text-sm font-bold fb-client-text mt-0.5 truncate leading-tight">
                  {creative.headline}
                </h4>
                <p className="fb-client-muted text-xs truncate mt-0.5">
                  Exclusive off-market viewings for qualified investors.
                </p>
              </div>
              {/* Ad Button */}
              <button className="fb-client-btn text-xs font-bold py-2 px-4 rounded-md transition-colors shrink-0">
                {creative.call_to_action}
              </button>
            </div>

            {/* Facebook Post Interactions mockup */}
            <div className="px-4 py-2 bg-transparent flex justify-between items-center text-xs fb-client-muted">
              <div className="flex items-center gap-1.5 hover:underline cursor-pointer">
                <span className="text-blue-500">👍</span>
                <span className="text-red-500">❤️</span>
                <span>42 Likes</span>
              </div>
              <div className="flex gap-4">
                <span className="hover:underline cursor-pointer">3 Comments</span>
                <span className="hover:underline cursor-pointer">5 Shares</span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

