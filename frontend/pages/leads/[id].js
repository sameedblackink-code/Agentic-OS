import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';

export default function LeadDetail() {
  const router = useRouter();
  const { id } = router.query;
  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const [emailLoading, setEmailLoading] = useState(false);
  const [generatedEmail, setGeneratedEmail] = useState(null);
  
  const [creativeLoading, setCreativeLoading] = useState(false);
  const [creativeResult, setCreativeResult] = useState(null);

  useEffect(() => {
    if (!id) return;
    const fetchLead = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
        const res = await fetch(`${apiUrl}/leads/${id}`);
        const data = await res.json();
        setLead(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchLead();
  }, [id]);

  const generateEmail = async () => {
    setEmailLoading(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/leads/${id}/generate-email`, { method: 'POST' });
      if (!res.ok) throw new Error('Email generation failed');
      const data = await res.json();
      setGeneratedEmail(data);
    } catch (err) {
      alert(err.message);
    } finally {
      setEmailLoading(false);
    }
  };

  const generateCreative = async () => {
    setCreativeLoading(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/creatives/generate/${id}`, { method: 'POST' });
      if (!res.ok) throw new Error('Creative generation failed');
      const data = await res.json();
      setCreativeResult(data);
    } catch (err) {
      alert(err.message);
    } finally {
      setCreativeLoading(false);
    }
  };

  if (loading) return <div className="text-center mt-20 text-slate-400">Loading lead details...</div>;
  if (!lead) return <div className="text-center mt-20 text-red-400">Lead not found.</div>;

  // Score SVG calculation
  const maxScore = 11;
  const scorePct = (lead.qualification_score / maxScore) * 100;
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (scorePct / 100) * circumference;

  return (
    <div className="max-w-5xl mx-auto mt-6 px-4 space-y-8">
      {/* Back to Leads */}
      <div>
        <Link href="/leads" className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold uppercase tracking-wider flex items-center gap-1">
          ← Back to All Leads
        </Link>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Profile Card & Qualification Score */}
        <div className="lg:col-span-1 space-y-6">
          <div className="glass-panel p-6 text-center flex flex-col items-center">
            {/* Initial Circle */}
            <div className="h-16 w-16 rounded-full bg-gradient-to-tr from-indigo-500 to-violet-600 flex items-center justify-center text-2xl font-bold text-white shadow-lg shadow-indigo-500/20 mb-4">
              {lead.name.split(' ').map(n => n[0]).join('').substring(0, 2)}
            </div>
            
            <h2 className="text-xl font-bold text-white mb-1">{lead.name}</h2>
            <p className="text-xs text-slate-400 font-mono mb-4">{lead.id.substring(0, 18)}...</p>

            <span className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold tracking-wider ${
              lead.qualification_status === 'qualified' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'
            }`}>
              {lead.qualification_status.toUpperCase()}
            </span>

            <div className="w-full border-t border-white/5 my-6"></div>

            {/* Score Ring Gauge */}
            <div className="relative h-32 w-32 mb-2 flex items-center justify-center">
              <svg className="h-full w-full transform -rotate-90">
                <circle 
                  cx="64" cy="64" r={radius} 
                  className="stroke-slate-800" 
                  strokeWidth="8" fill="transparent" 
                />
                <circle 
                  cx="64" cy="64" r={radius} 
                  className={`transition-all duration-1000 ${
                    lead.qualification_status === 'qualified' ? 'stroke-emerald-500' : 'stroke-amber-500'
                  }`} 
                  strokeWidth="8" 
                  fill="transparent"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute text-center">
                <span className="text-3xl font-extrabold text-white">{lead.qualification_score}</span>
                <span className="text-slate-500 block text-xs">Score / {maxScore}</span>
              </div>
            </div>

            <p className="text-xs text-slate-400 font-medium px-4 mt-2">
              Lead met {lead.qualification_score} out of {maxScore} scoring directives.
            </p>
          </div>
        </div>

        {/* Right Column: Lead Metadata & Actions */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel p-8">
            <h3 className="text-lg font-bold text-white mb-6">Lead Parameters & Evaluation</h3>
            
            <div className="grid grid-cols-2 gap-4 text-sm mb-6">
              <div className="bg-slate-950/40 p-4 rounded-xl border border-white/5">
                <span className="text-slate-500 block text-xs font-semibold uppercase tracking-wider mb-1">Email Address</span>
                <span className="font-medium text-slate-200 block truncate">{lead.email}</span>
              </div>
              <div className="bg-slate-950/40 p-4 rounded-xl border border-white/5">
                <span className="text-slate-500 block text-xs font-semibold uppercase tracking-wider mb-1">Phone Number</span>
                <span className="font-medium text-slate-200 block">{lead.phone || 'Not Provided'}</span>
              </div>
              <div className="bg-slate-950/40 p-4 rounded-xl border border-white/5">
                <span className="text-slate-500 block text-xs font-semibold uppercase tracking-wider mb-1">Target Budget</span>
                <span className="font-bold text-indigo-400 block">€{lead.budget?.toLocaleString()}</span>
              </div>
              <div className="bg-slate-950/40 p-4 rounded-xl border border-white/5">
                <span className="text-slate-500 block text-xs font-semibold uppercase tracking-wider mb-1">Property Type</span>
                <span className="font-medium text-slate-200 block capitalize">{lead.property_type}</span>
              </div>
              <div className="bg-slate-950/40 p-4 rounded-xl border border-white/5">
                <span className="text-slate-500 block text-xs font-semibold uppercase tracking-wider mb-1">Preferred Location</span>
                <span className="font-medium text-slate-200 block">{lead.location || 'Not Provided'}</span>
              </div>
              <div className="bg-slate-950/40 p-4 rounded-xl border border-white/5">
                <span className="text-slate-500 block text-xs font-semibold uppercase tracking-wider mb-1">Timeline Urgency</span>
                <span className="font-medium text-slate-200 block">
                  {lead.timeline_months ? `${lead.timeline_months} Months` : 'Flexible / Unknown'}
                </span>
              </div>
              <div className="bg-slate-950/40 p-4 rounded-xl border border-white/5">
                <span className="text-slate-500 block text-xs font-semibold uppercase tracking-wider mb-1">Needs to Sell First?</span>
                <span className="font-medium text-slate-200 block">
                  {lead.needs_to_sell === true ? 'Yes' : lead.needs_to_sell === false ? 'No' : 'Not Specified'}
                </span>
              </div>
              <div className="bg-slate-950/40 p-4 rounded-xl border border-white/5">
                <span className="text-slate-500 block text-xs font-semibold uppercase tracking-wider mb-1">Purpose of Purchase</span>
                <span className="font-medium text-slate-200 block capitalize">{lead.purpose || 'Not Specified'}</span>
              </div>
              <div className="bg-slate-950/40 p-4 rounded-xl border border-white/5">
                <span className="text-slate-500 block text-xs font-semibold uppercase tracking-wider mb-1">Bank Financing?</span>
                <span className="font-medium text-slate-200 block">
                  {lead.needs_financing === true ? 'Yes' : lead.needs_financing === false ? 'No' : 'Not Specified'}
                </span>
              </div>
              <div className="bg-slate-950/40 p-4 rounded-xl border border-white/5">
                <span className="text-slate-500 block text-xs font-semibold uppercase tracking-wider mb-1">Best Contact Time</span>
                <span className="font-medium text-slate-200 block capitalize">{lead.contact_time || 'Not Specified'}</span>
              </div>
            </div>

            <div className="bg-slate-950/50 p-5 rounded-xl border border-white/5 mb-8">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-400 block mb-2">Automated Audit Assessment</span>
              <p className="text-sm text-slate-300 italic leading-relaxed">"{lead.qualification_reason}"</p>
            </div>

            {/* Lifecycle Pipeline */}
            <div className="mb-8">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-4">Lead Progress Pipeline</span>
              <div className="flex items-center justify-between relative">
                {/* Horizontal progress bar background */}
                <div className="absolute left-0 right-0 h-1 bg-slate-800 top-4 -z-1"></div>
                <div className={`absolute left-0 h-1 bg-gradient-to-r from-emerald-500 to-indigo-500 top-4 -z-1 transition-all duration-1000`} style={{
                  width: generatedEmail && creativeResult ? '100%' : (generatedEmail || creativeResult) ? '66%' : '33%'
                }}></div>

                <div className="flex flex-col items-center">
                  <div className="h-8 w-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs shadow-lg shadow-emerald-500/20 z-1">✓</div>
                  <span className="text-xxs text-slate-400 font-bold mt-2">Ingested</span>
                </div>
                
                <div className="flex flex-col items-center">
                  <div className="h-8 w-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs shadow-lg shadow-emerald-500/20 z-1">✓</div>
                  <span className="text-xxs text-slate-400 font-bold mt-2">Qualified</span>
                </div>

                <div className="flex flex-col items-center">
                  <div className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs z-1 transition-all duration-300 ${
                    generatedEmail ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'bg-slate-850 text-slate-400 border border-slate-700'
                  }`}>3</div>
                  <span className="text-xxs text-slate-400 font-bold mt-2">Outreach</span>
                </div>

                <div className="flex flex-col items-center">
                  <div className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs z-1 transition-all duration-300 ${
                    creativeResult ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20' : 'bg-slate-850 text-slate-400 border border-slate-700'
                  }`}>4</div>
                  <span className="text-xxs text-slate-400 font-bold mt-2">Ad Creative</span>
                </div>
              </div>
            </div>

            {/* Actions Panel */}
            {lead.qualification_status === 'qualified' && (
              <div className="flex flex-col sm:flex-row gap-4">
                <button 
                  onClick={generateEmail} 
                  disabled={emailLoading} 
                  className="btn-primary flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 shadow-emerald-600/20 py-3"
                >
                  {emailLoading ? (
                    <>
                      <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>
                      Generating Email...
                    </>
                  ) : (
                    'Generate Outreach Email'
                  )}
                </button>
                <button 
                  onClick={generateCreative} 
                  disabled={creativeLoading} 
                  className="btn-primary flex-1 bg-gradient-to-r from-indigo-600 to-violet-600 shadow-indigo-600/20 py-3"
                >
                  {creativeLoading ? (
                    <>
                      <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>
                      Generating Ad Creative...
                    </>
                  ) : (
                    'Generate Ad Creative'
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Generated Email Inbox View mockup */}
      {generatedEmail && (
        <div className="glass-panel p-8 border-emerald-500/20 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
            Outreach Dispatch Preview
          </h3>
          
          {/* Email Client Mockup */}
          <div className="email-client-mock bg-[#0b0f19] rounded-xl border border-white/5 overflow-hidden shadow-2xl">
            {/* Header bar */}
            <div className="email-client-header bg-[#111625] px-4 py-3 flex items-center gap-2 border-b border-white/5 text-xs text-slate-400">
              <span className="h-3 w-3 rounded-full bg-red-500/70"></span>
              <span className="h-3 w-3 rounded-full bg-yellow-500/70"></span>
              <span className="h-3 w-3 rounded-full bg-green-500/70"></span>
              <span className="ml-4 font-mono font-medium text-slate-300">Outreach Email Client</span>
            </div>
            
            {/* Metadata Fields */}
            <div className="p-4 border-b border-white/5 space-y-2 text-xs">
              <div className="flex"><span className="w-16 text-slate-500 font-semibold">From:</span><span className="text-indigo-400 font-medium">realestate.consultant@boutique.lisbon</span></div>
              <div className="flex"><span className="w-16 text-slate-500 font-semibold">To:</span><span className="text-slate-300 font-medium">{lead.email}</span></div>
              <div className="flex"><span className="w-16 text-slate-500 font-semibold">Subject:</span><span className="text-white font-bold">{generatedEmail.subject}</span></div>
            </div>

            {/* Email Body Content */}
            <div className="p-6 whitespace-pre-wrap text-sm text-slate-300 leading-relaxed max-h-96 overflow-y-auto font-sans">
              {generatedEmail.body}
            </div>
          </div>
        </div>
      )}

      {/* Generated Creative Result Trigger */}
      {creativeResult && (
        <div className="glass-panel p-8 border-indigo-500/20 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-indigo-500 animate-pulse"></span>
                Marketing Ad Copy Generated
              </h3>
              <p className="text-sm text-slate-400">
                Ad copy creative #<span className="font-mono text-slate-300">{creativeResult.id.substring(0, 8)}</span> has been saved under <span className="font-semibold text-slate-300">pending_approval</span>.
              </p>
            </div>
            <Link href={`/creatives/${creativeResult.id}`} className="btn-primary bg-gradient-to-r from-indigo-600 to-violet-600 py-3.5 px-6 font-semibold flex items-center gap-2 shrink-0">
              Go to Approval Gate →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

