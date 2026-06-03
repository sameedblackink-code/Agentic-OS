import { useState } from 'react';
import { useRouter } from 'next/router';

export default function Home() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.target);
    const data = {
      name: formData.get('name'),
      email: formData.get('email'),
      phone: formData.get('phone'),
      budget: parseFloat(formData.get('budget')),
      property_type: formData.get('property_type'),
      location: formData.get('location'),
      timeline_months: parseInt(formData.get('timeline_months')) || null,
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

  return (
    <div className="max-w-2xl mx-auto mt-10">
      <div className="glass-panel p-8">
        <h1 className="text-3xl font-bold mb-2 text-white">Ingest New Lead</h1>
        <p className="text-slate-400 mb-8">Submit a prospective buyer for automatic qualification.</p>

        {error && <div className="bg-red-500/20 border border-red-500 text-red-300 p-4 rounded-lg mb-6">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Full Name *</label>
              <input required name="name" type="text" className="input-glass" placeholder="Maria Santos" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Email *</label>
              <input required name="email" type="email" className="input-glass" placeholder="maria@example.com" />
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Phone</label>
              <input name="phone" type="text" className="input-glass" placeholder="+351 912 345 678" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Budget (€) *</label>
              <input required name="budget" type="number" step="1000" className="input-glass" placeholder="350000" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Property Type *</label>
              <select required name="property_type" className="input-glass">
                <option value="" className="text-slate-900">Select...</option>
                <option value="apartment" className="text-slate-900">Apartment</option>
                <option value="villa" className="text-slate-900">Villa</option>
                <option value="commercial" className="text-slate-900">Commercial</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Location</label>
              <input name="location" type="text" className="input-glass" placeholder="Lisbon — Alfama" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Timeline (Months)</label>
            <input name="timeline_months" type="number" min="1" max="60" className="input-glass" placeholder="3" />
          </div>

          <div className="pt-4">
            <button type="submit" disabled={loading} className="btn-primary w-full flex justify-center items-center">
              {loading ? (
                <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full mr-2"></span>
              ) : null}
              {loading ? 'Processing...' : 'Submit & Qualify Lead'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
