import { useState } from 'react';
import { useRouter } from 'next/router';
import { FileText, Inbox, ClipboardList, CheckCircle } from 'lucide-react';

export default function Home() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('manual'); // 'manual' or 'email'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Email Parser State
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');

  // Sample templates for quick testing
  const templates = {
    qualified: {
      title: 'Idealista Notification (Qualified - Score: 10)',
      subject: 'Novo interesse em Apartamento - Alfama (Idealista)',
      body: `Olá,
Você recebeu um novo contacto de Idealista para o imóvel com ID 1294819.

Nome: Carlos Silva
Email: carlos.silva@outlook.com
Telefone: 912384729

Mensagem: Olá, tenho muito interesse em comprar este apartamento na zona de Alfama. O meu orçamento máximo é de 480.000€ e quero avançar nos próximos 2 meses (timeline urgente). Não preciso de vender nenhuma casa antes de comprar esta. Vou precisar de financiamento bancário parcial. É mais fácil falar comigo ao final da tarde.

Com os melhores cumprimentos,
A equipa do Idealista.`,
    },
    disqualified: {
      title: 'Imovirtual Contact (Disqualified - Score: 3)',
      subject: 'Contacto de Imovirtual - Moradia em Sintra',
      body: `Caro consultor,
Um utilizador enviou uma mensagem sobre o seu anúncio no Imovirtual.

Nome: Ana Rodrigues
Email: ana.rodriguez@gmail.com
Telefone: 938471822

Mensagem: Olá, vi o anúncio e gostei do imóvel. Tenho de vender o meu apartamento atual primeiro para obter fundos. O meu orçamento estimado é de 250.000€.`,
    },
  };

  const loadTemplate = (type) => {
    setEmailSubject(templates[type].subject);
    setEmailBody(templates[type].body);
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.target);
    
    // Parse boolean selections correctly
    const needsToSellVal = formData.get('needs_to_sell');
    const needsToSell = needsToSellVal === 'true' ? true : needsToSellVal === 'false' ? false : null;
    
    const needsFinancingVal = formData.get('needs_financing');
    const needsFinancing = needsFinancingVal === 'true' ? true : needsFinancingVal === 'false' ? false : null;

    const data = {
      name: formData.get('name'),
      email: formData.get('email'),
      phone: formData.get('phone') || null,
      budget: parseFloat(formData.get('budget')),
      property_type: formData.get('property_type'),
      location: formData.get('location') || null,
      timeline_months: parseInt(formData.get('timeline_months')) || null,
      needs_to_sell: needsToSell,
      purpose: formData.get('purpose') || null,
      needs_financing: needsFinancing,
      contact_time: formData.get('contact_time') || null,
    };

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/leads/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!res.ok) throw new Error('Failed to submit lead');
      const result = await res.json();
      router.push(`/leads/${result.id}`);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    if (!emailSubject || !emailBody) {
      setError('Subject and Body are required.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/leads/parse-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: emailSubject,
          body: emailBody,
        }),
      });

      if (!res.ok) throw new Error('Failed to parse email notification');
      const result = await res.json();
      router.push(`/leads/${result.id}`);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto mt-4 px-4 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Ingest Inbound Lead</h1>
        <p className="text-slate-400 mt-1 text-sm">
          Simulate lead ingestion via either portal notification email parser or manual advisor input.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left/Middle Column: Forms */}
        <div className="lg:col-span-2 space-y-6">
          {/* Tab Switcher */}
          <div className="flex bg-slate-900/60 p-1.5 rounded-xl border border-white/5 shadow-inner">
            <button
              onClick={() => { setActiveTab('manual'); setError(null); }}
              className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'manual'
                  ? 'bg-slate-800 text-white border border-white/10 shadow-md'
                  : 'bg-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              Manual Advisor Form
            </button>
            <button
              onClick={() => { setActiveTab('email'); setError(null); }}
              className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'email'
                  ? 'bg-slate-800 text-white border border-white/10 shadow-md'
                  : 'bg-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Inbox className="w-4 h-4" />
              Portal Email Parser Demo
            </button>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-300 p-4 rounded-xl text-sm">
              {error}
            </div>
          )}

          {activeTab === 'manual' ? (
            /* Manual Form Panel */
            <div className="glass-panel p-8">
              <h2 className="text-xl font-bold text-white mb-6">Manual Lead Ingestion</h2>
              <form onSubmit={handleManualSubmit} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Full Name *</label>
                    <input required name="name" type="text" className="input-glass" placeholder="Maria Santos" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Email Address *</label>
                    <input required name="email" type="email" className="input-glass" placeholder="maria@example.com" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Phone Number</label>
                    <input name="phone" type="text" className="input-glass" placeholder="+351 912 345 678" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Budget (€) *</label>
                    <input required name="budget" type="number" step="1000" className="input-glass" placeholder="350000" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Property Type *</label>
                    <select required name="property_type" className="input-glass">
                      <option value="" className="text-slate-900">Select Type...</option>
                      <option value="apartment" className="text-slate-900">Apartment</option>
                      <option value="villa" className="text-slate-900">Villa</option>
                      <option value="commercial" className="text-slate-900">Commercial</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Preferred Location</label>
                    <input name="location" type="text" className="input-glass" placeholder="Lisbon — Alfama" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Timeline to Purchase</label>
                    <select name="timeline_months" className="input-glass">
                      <option value="" className="text-slate-900">Flexible / Not Specified</option>
                      <option value="2" className="text-slate-900">&lt; 3 Months (Urgent)</option>
                      <option value="5" className="text-slate-900">3 - 6 Months (Active)</option>
                      <option value="12" className="text-slate-900">6+ Months (Long term)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Need to sell another property first?</label>
                    <select name="needs_to_sell" className="input-glass">
                      <option value="" className="text-slate-900">Not Specified</option>
                      <option value="false" className="text-slate-900">No (Ready to purchase)</option>
                      <option value="true" className="text-slate-900">Yes (Must liquidate asset first)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Purpose of Purchase</label>
                    <select name="purpose" className="input-glass">
                      <option value="" className="text-slate-900">Not Specified</option>
                      <option value="own use" className="text-slate-900">Own Use</option>
                      <option value="investment" className="text-slate-900">Investment</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Need bank financing?</label>
                    <select name="needs_financing" className="input-glass">
                      <option value="" className="text-slate-900">Not Specified</option>
                      <option value="true" className="text-slate-900">Yes (Requires bank loan)</option>
                      <option value="false" className="text-slate-900">No (Cash buyer)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Best Contact Time</label>
                    <select name="contact_time" className="input-glass">
                      <option value="" className="text-slate-900">Not Specified</option>
                      <option value="morning" className="text-slate-900">Morning</option>
                      <option value="afternoon" className="text-slate-900">Afternoon</option>
                      <option value="evening" className="text-slate-900">Evening</option>
                    </select>
                  </div>
                </div>

                <div className="pt-4">
                  <button type="submit" disabled={loading} className="btn-primary w-full py-3.5">
                    {loading ? (
                      <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span>
                    ) : (
                      'Qualify & Register Lead'
                    )}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            /* Email Parser Panel */
            <div className="glass-panel p-8 space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-white">Idealista / Imovirtual Email Parser</h2>
                <div className="flex gap-2">
                  <button
                    onClick={() => loadTemplate('qualified')}
                    className="text-xs font-bold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 py-1.5 px-3 rounded-lg transition-all"
                  >
                    Load Idealista (Qualified)
                  </button>
                  <button
                    onClick={() => loadTemplate('disqualified')}
                    className="text-xs font-bold bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 py-1.5 px-3 rounded-lg transition-all"
                  >
                    Load Imovirtual (Disqualified)
                  </button>
                </div>
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Email Subject Line</label>
                  <input
                    required
                    type="text"
                    className="input-glass"
                    placeholder="Novo contacto de Idealista..."
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Raw Email Body</label>
                  <textarea
                    required
                    rows="8"
                    className="input-glass font-mono text-sm leading-relaxed"
                    placeholder="Paste the raw notification email body text here..."
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                  ></textarea>
                </div>

                <div className="pt-2">
                  <button type="submit" disabled={loading} className="btn-primary w-full py-3.5">
                    {loading ? (
                      <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span>
                    ) : (
                      'Extract & Parse Lead via AI'
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Right Column: Scoring Model Breakdown */}
        <div className="space-y-6">
          <div className="glass-panel p-6">
            <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-indigo-400" />
              Scoring Model Reference
            </h3>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Leads are qualified through a scoring engine mapping responses to weights. 
              <strong> A total score &ge; 6</strong> triggers automated qualification and outreach capabilities.
            </p>

            <div className="space-y-3.5">
              {[
                { label: 'Location area preferred', rule: 'Any input provided', pts: '+1' },
                { label: 'Property type preference', rule: 'Any input provided', pts: '+1' },
                { label: 'Selling current home first', rule: 'No = +2 pts | Yes = +1 pt', pts: 'Up to +2' },
                { label: 'Purpose (investment / own use)', rule: 'Any option selected', pts: '+1' },
                { label: 'Target purchase budget', rule: 'Any amount entered', pts: '+1' },
                { label: 'Timeline urgency', rule: '< 3m = +3 | 3-6m = +2 | 6m+ = +1', pts: 'Up to +3' },
                { label: 'Bank financing info', rule: 'Any option selected', pts: '+1' },
                { label: 'Best contact time', rule: 'Any option selected', pts: '+1' },
              ].map((item, idx) => (
                <div key={idx} className="flex justify-between items-start text-xs border-b border-white/5 pb-2.5 last:border-0 last:pb-0">
                  <div>
                    <span className="font-semibold text-slate-200 block">{item.label}</span>
                    <span className="text-slate-500 font-medium block mt-0.5">{item.rule}</span>
                  </div>
                  <span className="bg-indigo-500/10 text-indigo-400 font-bold px-2 py-0.5 rounded border border-indigo-500/20 text-xxs">
                    {item.pts}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-white/5 text-xxs text-slate-500 text-center leading-relaxed">
              Note: Qualification parameters are configured via real-time market thresholds in compliance with CRM governance settings.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
