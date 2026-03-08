'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell 
} from 'recharts';
import { QRCodeSVG } from 'qrcode.react';
import { Trash2, Settings, BarChart2, CheckCircle, Smartphone, X } from 'lucide-react';

interface Option {
  id: string;
  name: string;
  votes: number;
}

const COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444'];

export default function AdminDashboard() {
  const [options, setOptions] = useState<Option[]>([]);
  const [isVotingOpen, setIsVotingOpen] = useState(true);
  const [newOptions, setNewOptions] = useState<string[]>(['', '']);
  const [deployUrl, setDeployUrl] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setDeployUrl(window.location.origin);
    }
    fetchData();
    
    const optionsSubscription = supabase
      .channel('public:options')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'options' }, () => {
        fetchOptions();
      })
      .subscribe();

    const settingsSubscription = supabase
      .channel('public:settings')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, () => {
        fetchSettings();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(optionsSubscription);
      supabase.removeChannel(settingsSubscription);
    };
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL.includes('abcdefghijklmnopqr')) {
        throw new Error('Mock URL in use');
      }
      await Promise.all([fetchOptions(), fetchSettings()]);
    } catch (err) {
      console.log('Using mock data for preview...');
      setOptions([
        { id: '1', name: 'Standing Desks', votes: 24 },
        { id: '2', name: 'Bean Bag Chairs', votes: 15 },
        { id: '3', name: 'Whiteboard Tables', votes: 32 },
        { id: '4', name: 'Reading Nook', votes: 8 }
      ]);
      setIsVotingOpen(true);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchOptions = async () => {
    const { data } = await supabase.from('options').select('*').order('created_at', { ascending: true });
    if (data) setOptions(data);
  };

  const fetchSettings = async () => {
    const { data } = await supabase.from('settings').select('*').eq('id', 'global').single();
    if (data) setIsVotingOpen(data.is_voting_open);
  };

  const handleCreatePoll = async () => {
    const validOptions = newOptions.map((o, i) => o.trim() || `Option ${i + 1}`);
    if (validOptions.length < 2) return alert('Please provide at least 2 options.');

    await clearData(); // Clear old poll
    
    for (const name of validOptions) {
      await supabase.from('options').insert([{ name, votes: 0 }]);
    }
    
    await supabase.from('settings').upsert({ id: 'global', is_voting_open: true });
    setNewOptions(['', '']);
  };

  const clearData = async () => {
    await supabase.from('options').delete().neq('id', '00000000-0000-0000-0000-000000000000'); // delete all
  };

  const toggleVoting = async () => {
    await supabase.from('settings').upsert({ id: 'global', is_voting_open: !isVotingOpen });
  };

  const removeNewOption = (indexToRemove: number) => {
    if (newOptions.length <= 2) return;
    setNewOptions(newOptions.filter((_, i) => i !== indexToRemove));
  };

  const deleteActiveOption = async (optionId: string) => {
    if (confirm('Are you sure you want to delete this option?')) {
      await supabase.from('options').delete().eq('id', optionId);
    }
  };

  const totalVotes = options.reduce((sum, opt) => sum + opt.votes, 0);

  const chartData = options.map(opt => ({
    name: opt.name,
    votes: opt.votes,
    percentage: totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0
  }));

  if (isLoading) return <div className="title-gradient">Loading Admin Dashboard...</div>;

  return (
    <div style={{ width: '100%', maxWidth: '1200px' }}>
      <header className="mb-8 text-center">
        <h1 className="title-gradient" style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>
          Admin Dashboard
        </h1>
        <p style={{ color: 'var(--text-muted)' }}>Manage your Classroom Design Poll</p>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
        
        {/* Setup Panel */}
        <section className="glass-panel" style={{ padding: '2rem' }}>
          <div className="flex items-center gap-2 mb-4">
            <Settings size={24} color="var(--accent-primary)" />
            <h2 style={{ fontSize: '1.5rem' }}>Poll Setup</h2>
          </div>
          
          <div className="mb-4">
            <p className="input-label mb-4">Enter 2-25 options for the new poll:</p>
            {newOptions.map((opt, i) => (
              <div key={i} className="input-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <input
                  type="text"
                  className="input-field"
                  placeholder={`Option ${i + 1}`}
                  value={opt}
                  onChange={(e) => {
                    const updated = [...newOptions];
                    updated[i] = e.target.value;
                    setNewOptions(updated);
                  }}
                  style={{ flex: 1 }}
                />
                {newOptions.length > 2 && (
                  <button 
                    className="btn btn-outline" 
                    onClick={() => removeNewOption(i)}
                    style={{ padding: '0.5rem', minWidth: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger)', borderColor: 'var(--danger)' }}
                    title="Remove Option"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
            ))}
            
            {newOptions.length < 25 && (
              <button 
                className="btn btn-outline w-full mb-4"
                onClick={() => setNewOptions([...newOptions, ''])}
              >
                + Add Option
              </button>
            )}
            
            <button className="btn btn-primary w-full" onClick={handleCreatePoll}>
              Create New Poll
            </button>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--card-border)', margin: '2rem 0' }} />

          <div className="flex flex-col gap-4">
            <button 
              className={`btn w-full ${isVotingOpen ? 'btn-danger' : 'btn-success'}`}
              onClick={toggleVoting}
            >
              <CheckCircle size={18} style={{ marginRight: '8px' }} />
              {isVotingOpen ? 'Close Voting' : 'Open Voting'}
            </button>
            
            <button className="btn btn-outline w-full" onClick={clearData} style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}>
              <Trash2 size={18} style={{ marginRight: '8px' }} />
              Reset & Clear Data
            </button>
          </div>
        </section>

        {/* Live Results Panel */}
        <section className="glass-panel" style={{ padding: '2rem', display: 'flex', flexDirection: 'column' }}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BarChart2 size={24} color="var(--accent-secondary)" />
              <h2 style={{ fontSize: '1.5rem' }}>Live Results</h2>
            </div>
            <div style={{ 
              padding: '0.25rem 0.75rem', 
              borderRadius: '999px', 
              fontSize: '0.875rem',
              backgroundColor: isVotingOpen ? 'var(--success)' : 'var(--danger)',
              color: 'white',
              fontWeight: 600
            }}>
              {isVotingOpen ? 'Active' : 'Closed'}
            </div>
          </div>
          
          <div style={{ flex: 1, minHeight: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {options.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis dataKey="name" type="category" stroke="var(--foreground)" width={100} tick={{ fill: 'var(--foreground)' }} />
                  <Tooltip 
                    cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                    contentStyle={{ backgroundColor: 'var(--background)', border: '1px solid var(--card-border)', borderRadius: '8px' }}
                    formatter={(value: any, name: any, props: any) => [`${value} votes (${props.payload.percentage}%)`, 'Votes']}
                  />
                  <Bar dataKey="votes" radius={[0, 4, 4, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p style={{ color: 'var(--text-muted)' }}>No active poll. Create one to see results.</p>
            )}
          </div>
          <div className="text-center mt-4">
            <p style={{ fontSize: '1.125rem', fontWeight: 600 }}>Total Votes: {totalVotes}</p>
          </div>

          {/* Manage Active Options List */}
          {options.length > 0 && (
            <div style={{ marginTop: '2rem' }}>
              <div className="flex items-center gap-2 mb-4">
                <Settings size={20} color="var(--text-muted)" />
                <h3 style={{ fontSize: '1.25rem', color: 'var(--text-muted)' }}>Manage Active Options</h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {options.map((opt) => (
                  <div key={opt.id} style={{ 
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                    padding: '0.75rem 1rem', background: 'var(--card-bg)', 
                    border: '1px solid var(--card-border)', borderRadius: '8px'
                  }}>
                    <span style={{ fontWeight: 500 }}>{opt.name} <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>({opt.votes} votes)</span></span>
                    <button 
                      className="btn btn-outline" 
                      onClick={() => deleteActiveOption(opt.id)}
                      style={{ padding: '0.4rem', border: 'none', color: 'var(--danger)' }}
                      title="Delete Option"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Share Panel */}
        <section className="glass-panel" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div className="flex items-center gap-2 w-full" style={{ marginBottom: '32px' }}>
            <Smartphone size={24} color="var(--success)" />
            <h2 style={{ fontSize: '1.5rem' }}>Student Access</h2>
          </div>
          
          <div style={{ background: 'white', padding: '1.5rem', borderRadius: '16px', marginBottom: '1.5rem' }}>
            {deployUrl ? (
              <QRCodeSVG 
                value={deployUrl} 
                size={200}
                level="H"
                includeMargin={false}
              />
            ) : (
              <div style={{ width: 200, height: 200, background: '#eee' }}></div>
            )}
          </div>
          
          <p className="text-center mb-4" style={{ color: 'var(--text-muted)' }}>
            Scan the QR code or visit:
          </p>
          <a 
            href={deployUrl} 
            target="_blank" 
            rel="noreferrer"
            style={{ 
              color: 'var(--accent-primary)', 
              fontWeight: 600, 
              wordBreak: 'break-all', 
              textAlign: 'center',
              textDecoration: 'underline'
            }}
          >
            {deployUrl}
          </a>
        </section>
      </div>
    </div>
  );
}
