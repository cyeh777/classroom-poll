'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { CheckCircle, AlertCircle } from 'lucide-react';

interface Option {
  id: string;
  name: string;
  votes: number;
}

export default function StudentView() {
  const [options, setOptions] = useState<Option[]>([]);
  const [isVotingOpen, setIsVotingOpen] = useState(true);
  const [hasVoted, setHasVoted] = useState(false);
  const [votedOptionId, setVotedOptionId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    // Check local storage for previous votes
    const cachedVote = localStorage.getItem('classroom_poll_voted');
    if (cachedVote) {
      setHasVoted(true);
      setVotedOptionId(cachedVote);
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

  // When data clears on admin side, we should clear local storage so students can vote in the new poll
  useEffect(() => {
    if (options.length > 0 && hasVoted && votedOptionId) {
      const optionExists = options.find(o => o.id === votedOptionId);
      if (!optionExists) {
        localStorage.removeItem('classroom_poll_voted');
        setHasVoted(false);
        setVotedOptionId(null);
      }
    }
  }, [options, hasVoted, votedOptionId]);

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

  const submitVote = async (option: Option) => {
    if (!isVotingOpen || hasVoted) return;
    
    setIsSubmitting(true);
    
    // Optimistic UI update
    setHasVoted(true);
    setVotedOptionId(option.id);
    localStorage.setItem('classroom_poll_voted', option.id);
    
    // DB Update
    try {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL.includes('abcdefghijklmnopqr')) {
         setOptions(options.map(o => o.id === option.id ? { ...o, votes: o.votes + 1 } : o));
         setIsSubmitting(false);
         return;
      }
      
      const { error } = await supabase
        .from('options')
        .update({ votes: option.votes + 1 })
        .eq('id', option.id);
        
      if (error) throw error;
    } catch (error) {
      console.error('Error voting:', error);
      alert('Failed to cast vote. Please try again.');
      setHasVoted(false);
      setVotedOptionId(null);
      localStorage.removeItem('classroom_poll_voted');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '80vh' }}>
        <div className="title-gradient" style={{ fontSize: '1.5rem', animation: 'pulse 2s infinite' }}>
          Loading Poll...
        </div>
      </div>
    );
  }

  if (options.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '80vh', textAlign: 'center' }}>
        <AlertCircle size={64} style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }} />
        <h1 style={{ fontSize: '2rem', marginBottom: '1rem', color: 'var(--text-muted)' }}>No Active Poll</h1>
        <p style={{ color: 'var(--text-muted)', maxWidth: '80%', margin: '0 auto' }}>
          Waiting for the instructor to create a new poll. This page will update automatically.
        </p>
      </div>
    );
  }

  if (hasVoted) {
    return (
      <div className="glass-panel" style={{ 
        maxWidth: '500px', width: '100%', margin: 'auto', padding: '3rem 2rem', 
        display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
        background: 'linear-gradient(180deg, rgba(30,41,59,0.9) 0%, rgba(15,23,42,0.95) 100%)'
      }}>
        <div style={{ 
          background: 'rgba(16, 185, 129, 0.2)', 
          borderRadius: '50%', 
          padding: '1.5rem', 
          marginBottom: '2rem',
          boxShadow: '0 0 30px rgba(16, 185, 129, 0.3)'
        }}>
          <CheckCircle size={64} color="var(--success)" />
        </div>
        <h1 className="title-gradient" style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>Vote Recorded!</h1>
        <p style={{ fontSize: '1.125rem', color: 'var(--text-muted)', marginBottom: '2rem' }}>
          Thank you for participating.<br/>Your vote has been counted.
        </p>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', opacity: 0.7 }}>
          Watch the screen to see live results!
        </p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '600px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <header style={{ textAlign: 'center', marginBottom: '3rem', marginTop: '2rem' }}>
        <h1 className="title-gradient" style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>
          CJ's Classroom Poll
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '1.125rem' }}>
          {isVotingOpen ? 'Select an option to cast your vote.' : 'Voting is currently closed.'}
        </p>
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
        {options.map((option, index) => {
          // Use dynamic gradients based on index for variety
          const gradients = [
            'linear-gradient(135deg, #3b82f6, #2563eb)',
            'linear-gradient(135deg, #8b5cf6, #7c3aed)',
            'linear-gradient(135deg, #10b981, #059669)',
            'linear-gradient(135deg, #f59e0b, #d97706)',
            'linear-gradient(135deg, #ef4444, #dc2626)'
          ];
          
          return (
            <button
              key={option.id}
              disabled={!isVotingOpen || isSubmitting}
              onClick={() => submitVote(option)}
              style={{
                width: '100%',
                padding: '1.5rem 2rem',
                borderRadius: '16px',
                fontSize: '1.25rem',
                fontWeight: 600,
                color: 'white',
                background: gradients[index % gradients.length],
                border: 'none',
                cursor: !isVotingOpen ? 'not-allowed' : 'pointer',
                opacity: !isVotingOpen ? 0.6 : 1,
                boxShadow: '0 8px 16px rgba(0,0,0,0.2)',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                transform: 'scale(1)'
              }}
              onMouseDown={(e) => {
                if (isVotingOpen) e.currentTarget.style.transform = 'scale(0.98)';
              }}
              onMouseUp={(e) => {
                if (isVotingOpen) e.currentTarget.style.transform = 'scale(1)';
              }}
              onMouseLeave={(e) => {
                if (isVotingOpen) e.currentTarget.style.transform = 'scale(1)';
              }}
            >
              <span>{option.name}</span>
              <span style={{ 
                background: 'rgba(255,255,255,0.2)', 
                width: '32px', 
                height: '32px', 
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 'bold'
              }}>
                {String.fromCharCode(65 + index)}
              </span>
            </button>
          )
        })}
      </div>
      
      {!isVotingOpen && (
        <div style={{ marginTop: '3rem', padding: '1rem 2rem', background: 'rgba(239, 68, 68, 0.1)', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.3)', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <AlertCircle size={20} />
          <span>The instructor has paused voting.</span>
        </div>
      )}
    </div>
  );
}
