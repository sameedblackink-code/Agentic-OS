import { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Users, CheckCircle, FileText, Activity } from 'lucide-react';

const COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b'];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState('dark');

  useEffect(() => {
    const isLight = document.documentElement.classList.contains('light');
    setTheme(isLight ? 'light' : 'dark');

    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.attributeName === 'class') {
          const nextIsLight = document.documentElement.classList.contains('light');
          setTheme(nextIsLight ? 'light' : 'dark');
        }
      });
    });

    observer.observe(document.documentElement, { attributes: true });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    async function fetchAnalytics() {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
        const res = await fetch(`${apiUrl}/analytics/dashboard`);
        if (res.ok) {
          const json = await res.json();
          setData(json);
        }
      } catch (e) {
        console.error('Failed to fetch analytics', e);
      } finally {
        setLoading(false);
      }
    }
    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full min-h-[60vh]">
        <div className="animate-spin h-8 w-8 border-4 border-indigo-500 border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (!data) {
    return <div className="text-center text-red-400 mt-10">Failed to load dashboard data. Ensure the backend is running.</div>;
  }

  const { metrics, charts, recent_activity } = data;

  const isLight = theme === 'light';
  const gridStroke = isLight ? '#cbd5e1' : '#1e293b';
  const axisStroke = isLight ? '#475569' : '#64748b';
  const tooltipBg = isLight ? '#ffffff' : '#0f172a';
  const tooltipBorder = isLight ? '#cbd5e1' : '#1e293b';
  const tooltipTextColor = isLight ? '#0f172a' : '#e2e8f0';

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">Executive Dashboard</h1>
        <p className="text-slate-400 mt-1">Platform activity and AI performance metrics at a glance.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-panel p-6 flex items-center justify-between group">
          <div>
            <p className="text-sm font-medium text-slate-400">Total Leads Ingested</p>
            <p className="text-3xl font-bold text-white mt-1 group-hover:text-indigo-400 transition-colors">{metrics.total_leads}</p>
          </div>
          <div className="p-3 bg-indigo-500/10 rounded-full">
            <Users className="w-6 h-6 text-indigo-400" />
          </div>
        </div>

        <div className="glass-panel p-6 flex items-center justify-between group">
          <div>
            <p className="text-sm font-medium text-slate-400">Qualified by AI</p>
            <p className="text-3xl font-bold text-white mt-1 group-hover:text-emerald-400 transition-colors">{metrics.qualified_leads}</p>
          </div>
          <div className="p-3 bg-emerald-500/10 rounded-full">
            <CheckCircle className="w-6 h-6 text-emerald-400" />
          </div>
        </div>

        <div className="glass-panel p-6 flex items-center justify-between group">
          <div>
            <p className="text-sm font-medium text-slate-400">Creatives Pending Review</p>
            <p className="text-3xl font-bold text-white mt-1 group-hover:text-amber-400 transition-colors">{metrics.pending_creatives}</p>
          </div>
          <div className="p-3 bg-amber-500/10 rounded-full">
            <Activity className="w-6 h-6 text-amber-400" />
          </div>
        </div>

        <div className="glass-panel p-6 flex items-center justify-between group">
          <div>
            <p className="text-sm font-medium text-slate-400">Approved Campaigns</p>
            <p className="text-3xl font-bold text-white mt-1 group-hover:text-blue-400 transition-colors">{metrics.approved_creatives}</p>
          </div>
          <div className="p-3 bg-blue-500/10 rounded-full">
            <FileText className="w-6 h-6 text-blue-400" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Lead Volume Chart */}
        <div className="glass-panel p-6 lg:col-span-2">
          <h3 className="text-lg font-medium text-white mb-4">Lead Ingestion Volume (7 Days)</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.leads_trend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorLeads" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="date" stroke={axisStroke} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={axisStroke} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: tooltipBg, border: `1px solid ${tooltipBorder}`, borderRadius: '0.5rem' }}
                  itemStyle={{ color: tooltipTextColor }}
                />
                <Area type="monotone" dataKey="Leads" stroke="#8b5cf6" strokeWidth={3} fillOpacity={1} fill="url(#colorLeads)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Property Type Pie Chart */}
        <div className="glass-panel p-6 flex flex-col">
          <h3 className="text-lg font-medium text-white mb-4">Leads by Property Type</h3>
          <div className="flex-1 flex items-center justify-center -mt-4">
            {charts.property_types.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={charts.property_types}
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                  >
                    {charts.property_types.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: tooltipBg, border: `1px solid ${tooltipBorder}`, borderRadius: '0.5rem' }}
                    itemStyle={{ color: tooltipTextColor }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-slate-500">No property data yet</p>
            )}
          </div>
          {charts.property_types.length > 0 && (
            <div className="grid grid-cols-2 gap-2 mt-2">
              {charts.property_types.map((entry, index) => (
                <div key={entry.name} className="flex items-center text-sm">
                  <span className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                  <span className="text-slate-300 capitalize">{entry.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="glass-panel p-6">
        <h3 className="text-lg font-medium text-white mb-4">Live System Activity</h3>
        <div className="space-y-4">
          {recent_activity.map((activity, i) => (
            <div key={i} className="flex items-start p-4 rounded-xl bg-slate-800/50 border border-slate-700/50">
              <div className="h-2 w-2 rounded-full bg-emerald-400 mt-2 mr-4 animate-pulse"></div>
              <div className="flex-1">
                <p className="text-sm font-medium text-slate-200 capitalize">
                  {activity.action.replace('_', ' ')}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Actor: <span className="text-indigo-400">{activity.actor}</span> • Entity: {activity.entity}
                </p>
              </div>
              <div className="text-xs text-slate-500">
                {new Date(activity.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          ))}
          {recent_activity.length === 0 && (
            <p className="text-slate-500 text-center py-4">No recent activity</p>
          )}
        </div>
      </div>
    </div>
  );
}
