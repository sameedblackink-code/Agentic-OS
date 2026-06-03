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

  if (loading) return <div className="text-center mt-20 text-slate-400">Loading...</div>;
  if (!lead) return <div className="text-center mt-20 text-red-400">Lead not found.</div>;

  return (
    <div className="max-w-3xl mx-auto mt-10 space-y-6">
      <div className="glass-panel p-8">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">{lead.name}</h1>
            <p className="text-slate-400">{lead.email} | {lead.phone}</p>
          </div>
          <span className={`px-4 py-2 rounded-full text-sm font-semibold ${lead.qualification_status === 'qualified' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>
            {lead.qualification_status.toUpperCase()}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm bg-white/5 p-4 rounded-lg border border-white/10 mb-8">
          <div><span className="text-slate-400 block">Budget</span><span className="font-medium">€{lead.budget?.toLocaleString()}</span></div>
          <div><span className="text-slate-400 block">Property Type</span><span className="font-medium capitalize">{lead.property_type}</span></div>
          <div><span className="text-slate-400 block">Location</span><span className="font-medium">{lead.location || 'N/A'}</span></div>
          <div><span className="text-slate-400 block">Score</span><span className="font-medium">{lead.qualification_score}/4</span></div>
          <div className="col-span-2 mt-2"><span className="text-slate-400 block">Qualification Reason</span><span className="font-medium italic">{lead.qualification_reason}</span></div>
        </div>

        {lead.qualification_status === 'qualified' && (
          <div className="flex gap-4">
            <button onClick={generateEmail} disabled={emailLoading} className="btn-primary flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 shadow-emerald-500/30">
              {emailLoading ? 'Generating...' : 'Generate Outreach Email'}
            </button>
            <button onClick={generateCreative} disabled={creativeLoading} className="btn-primary flex-1 bg-gradient-to-r from-purple-500 to-pink-500 shadow-purple-500/30">
              {creativeLoading ? 'Generating...' : 'Generate Ad Creative'}
            </button>
          </div>
        )}
      </div>

      {generatedEmail && (
        <div className="glass-panel p-8 border-emerald-500/30 animate-in fade-in slide-in-from-bottom-4">
          <h2 className="text-xl font-semibold mb-4 text-emerald-400">Generated Email</h2>
          <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-700/50">
            <div className="mb-4 pb-4 border-b border-slate-700/50">
              <span className="text-slate-400 text-sm">Subject:</span>
              <p className="font-medium text-white">{generatedEmail.subject}</p>
            </div>
            <div className="whitespace-pre-wrap text-slate-300">{generatedEmail.body}</div>
          </div>
        </div>
      )}

      {creativeResult && (
        <div className="glass-panel p-8 border-purple-500/30 animate-in fade-in slide-in-from-bottom-4">
          <h2 className="text-xl font-semibold mb-4 text-purple-400">Creative Generated</h2>
          <p className="text-slate-300 mb-6">Creative #{creativeResult.id.substring(0, 8)} is pending human approval.</p>
          <Link href={`/creatives/${creativeResult.id}`} className="btn-primary bg-gradient-to-r from-purple-500 to-pink-500 inline-block">
            Review Creative
          </Link>
        </div>
      )}
    </div>
  );
}
