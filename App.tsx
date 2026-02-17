
import React, { useState, useEffect, useMemo } from 'react';
import { UserInput, EmotionalState, EnergyLevel, FocusArea, WeeklyReportInput, UserStats, Badge, HistoryItem } from './types';
import { generateDailyDirection, generateWeeklyReport } from './services/geminiService';
import StepIndicator from './components/StepIndicator';
import { supabase } from './lib/supabase';

const ALL_BADGES: Badge[] = [
  { id: 'first_step', name: 'Semente', description: 'Recebeu sua primeira direção.', icon: '🌱', condition: (s) => s.totalDirections >= 1 },
  { id: 'streak_3', name: 'Broto', description: '3 dias seguidos de alinhamento.', icon: '🌿', condition: (s) => s.streak >= 3 },
  { id: 'streak_7', name: 'Árvore', description: 'Uma semana inteira de constância.', icon: '🌳', condition: (s) => s.streak >= 7 },
  { id: 'coherence_80', name: 'Mestra do Fluxo', description: 'Alcançou 80% de coerência semanal.', icon: '🌊', condition: (s) => s.weeklyCoherence >= 80 },
];

const App: React.FC = () => {
  const [session, setSession] = useState<any>(null);
  const [view, setView] = useState<'dashboard' | 'daily' | 'weekly' | 'history' | 'profile' | 'paywall'>('dashboard');
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [newBadge, setNewBadge] = useState<Badge | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  
  const [stats, setStats] = useState<UserStats>({
    streak: 0,
    lastCompletionDate: null,
    totalDirections: 0,
    weeklyCoherence: 0,
    badges: [],
    focusCounts: {},
    isSubscribed: false
  });

  // Auth Listener
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) fetchUserData(session.user.id);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) fetchUserData(session.user.id);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserData = async (userId: string) => {
    setLoading(true);
    // Fetch profile/stats
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', userId).single();
    if (profile) {
      setStats(profile.stats);
    } else {
      // Create initial profile if not exists
      const initialStats = { ...stats };
      await supabase.from('profiles').insert({ id: userId, stats: initialStats });
    }

    // Fetch history
    const { data: hist } = await supabase.from('history').select('*').eq('user_id', userId).order('created_at', { ascending: false });
    if (hist) setHistory(hist);
    setLoading(false);
  };

  const saveToCloud = async (newStats: UserStats, newHistoryItem?: Partial<HistoryItem>) => {
    if (!session) return;
    
    await supabase.from('profiles').update({ stats: newStats }).eq('id', session.user.id);
    
    if (newHistoryItem) {
      const { data } = await supabase.from('history').insert({
        user_id: session.user.id,
        ...newHistoryItem
      }).select().single();
      if (data) setHistory([data, ...history]);
    }
    setStats(newStats);
  };

  const loginWithGitHub = async () => {
    await supabase.auth.signInWithOAuth({ provider: 'github' });
  };

  const handleDailyCompletion = () => {
    if (!stats.isSubscribed && stats.totalDirections >= 3) {
      setView('paywall');
      return;
    }

    const today = new Date().toDateString();
    let newStreak = stats.streak;
    
    if (stats.lastCompletionDate !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      newStreak = stats.lastCompletionDate === yesterday.toDateString() ? newStreak + 1 : 1;
    }

    const currentFocus = dailyInput.focusArea;
    const newFocusCounts = { ...stats.focusCounts };
    newFocusCounts[currentFocus] = (newFocusCounts[currentFocus] || 0) + 1;

    let updatedStats: UserStats = {
      ...stats,
      streak: newStreak,
      lastCompletionDate: today,
      totalDirections: stats.totalDirections + 1,
      weeklyCoherence: Math.min(100, stats.weeklyCoherence + 15),
      focusCounts: newFocusCounts
    };

    const earnedBadges = ALL_BADGES.filter(b => b.condition(updatedStats) && !stats.badges.includes(b.id));
    if (earnedBadges.length > 0) {
      updatedStats.badges = [...stats.badges, ...earnedBadges.map(b => b.id)];
      setNewBadge(earnedBadges[0]);
    }

    saveToCloud(updatedStats, { type: 'daily', content: result || '' });
    setView('dashboard');
    setStep(0);
    setResult(null);
  };

  const [dailyInput, setDailyInput] = useState<UserInput>({
    emotionalState: 'Neutra', energyLevel: 'Média', availableTime: '30 minutos', focusArea: 'Organização da vida',
    completedRecently: true, mostAvoidedArea: '',
  });

  const [weeklyInput, setWeeklyInput] = useState<WeeklyReportInput>({
    daysCompleted: stats.streak, topAreas: '', avoidedAreas: '', emotionalStatePredominant: 'Neutra', energyLevelAvg: 'Média',
    maxStreak: stats.streak, observations: '',
  });

  const handleDailySubmit = async () => {
    setLoading(true);
    try {
      const response = await generateDailyDirection(dailyInput);
      setResult(response);
      setStep(6);
    } finally { setLoading(false); }
  };

  if (!session) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 bg-sage-50">
        <div className="text-center space-y-4 mb-12">
          <h1 className="font-serif text-4xl text-sage-900">Vida Pilot</h1>
          <p className="text-sage-600 font-light italic">Seu copiloto de coerência diária.</p>
        </div>
        <button 
          onClick={loginWithGitHub}
          className="w-full max-w-xs bg-sage-900 text-white p-5 rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-4 active:scale-95 transition-all"
        >
          <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
          Entrar com GitHub
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto min-h-screen flex flex-col p-6 font-sans relative">
      {/* BADGE EARNED POPUP */}
      {newBadge && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-sage-900/60 backdrop-blur-md">
          <div className="glass-card bg-white p-8 rounded-[3rem] text-center shadow-2xl animate-in zoom-in duration-500">
            <div className="text-6xl mb-4">{newBadge.icon}</div>
            <h3 className="text-2xl font-serif text-sage-900 mb-2">Conquista desbloqueada!</h3>
            <p className="text-sage-600 mb-6">{newBadge.name}: {newBadge.description}</p>
            <button onClick={() => setNewBadge(null)} className="w-full bg-sage-800 text-white py-4 rounded-full font-bold">Incrível!</button>
          </div>
        </div>
      )}

      {/* HEADER */}
      <header className="flex justify-between items-center mb-8 pt-4">
        <div onClick={() => setView('dashboard')} className="cursor-pointer">
          <h1 className="font-serif text-2xl text-sage-800">Vida Pilot</h1>
          <p className="text-terracotta-500 text-[10px] tracking-widest uppercase font-bold">Premium Experience</p>
        </div>
        <button onClick={() => setView('profile')} className="w-10 h-10 rounded-full overflow-hidden border-2 border-white shadow-sm">
          <img src={session.user.user_metadata.avatar_url} alt="Profile" />
        </button>
      </header>

      <main className="flex-1 flex flex-col pb-24">
        {view === 'paywall' && (
          <div className="step-enter space-y-8 text-center pt-8">
            <h2 className="text-3xl font-serif text-sage-900 leading-tight">Você encontrou seu limite de clareza gratuita.</h2>
            <div className="glass-card p-8 rounded-[3rem] space-y-6">
              <div className="space-y-4">
                <div className="flex items-center gap-4 text-left">
                  <span className="text-2xl">🗝️</span>
                  <p className="text-sage-700 text-sm">Direções diárias ilimitadas baseadas em IA.</p>
                </div>
                <div className="flex items-center gap-4 text-left">
                  <span className="text-2xl">📜</span>
                  <p className="text-sage-700 text-sm">Histórico eterno para acompanhar sua evolução.</p>
                </div>
                <div className="flex items-center gap-4 text-left">
                  <span className="text-2xl">💎</span>
                  <p className="text-sage-700 text-sm">Medalhas e conquistas exclusivas.</p>
                </div>
              </div>
              <div className="pt-4">
                <p className="text-3xl font-serif text-sage-800">R$ 29,90<span className="text-sm font-sans text-sage-400">/mês</span></p>
                <button 
                  onClick={() => saveToCloud({ ...stats, isSubscribed: true })}
                  className="w-full bg-terracotta-500 text-white py-5 rounded-full font-bold mt-4 shadow-xl active:scale-95 transition-all"
                >
                  Liberar Acesso Premium
                </button>
              </div>
            </div>
            <button onClick={() => setView('dashboard')} className="text-sage-400 text-sm underline">Voltar para o início</button>
          </div>
        )}

        {view === 'dashboard' && (
          <div className="space-y-6 animate-fade-in-up">
            <div className="glass-card p-6 rounded-[2.5rem] relative overflow-hidden shadow-xl">
               <h2 className="text-3xl font-serif text-sage-900 mb-4">Olá, {session.user.user_metadata.full_name.split(' ')[0]}.</h2>
               <div className="flex gap-4">
                 <div className="flex-1 bg-white/40 p-4 rounded-3xl text-center">
                    <p className="text-[10px] font-bold text-sage-400 uppercase mb-1">Streak</p>
                    <p className="text-xl font-serif text-sage-800">{stats.streak} 🔥</p>
                 </div>
                 <div className="flex-1 bg-white/40 p-4 rounded-3xl text-center">
                    <p className="text-[10px] font-bold text-sage-400 uppercase mb-1">Coerência</p>
                    <p className="text-xl font-serif text-sage-800">{stats.weeklyCoherence}%</p>
                 </div>
               </div>
            </div>

            <button onClick={() => { setView('daily'); setStep(0); }} className="w-full bg-sage-800 text-white p-7 rounded-[2.5rem] shadow-2xl flex items-center justify-between group">
              <span className="text-xl font-serif">Direção Diária</span>
              <span className="text-2xl group-hover:translate-x-1 transition-transform">🌿</span>
            </button>

            <button onClick={() => { setView('weekly'); setStep(0); }} className="w-full bg-terracotta-600 text-white p-7 rounded-[2.5rem] shadow-2xl flex items-center justify-between group">
              <span className="text-xl font-serif">Relatório Semanal</span>
              <span className="text-2xl group-hover:scale-110 transition-transform">📊</span>
            </button>

            <section className="bg-white/30 rounded-[2.5rem] p-6 border border-white/50">
               <h3 className="font-serif text-sage-800 mb-4 px-2">Suas Conquistas</h3>
               <div className="grid grid-cols-4 gap-4">
                  {ALL_BADGES.map(b => (
                    <div key={b.id} title={b.description} className={`flex flex-col items-center opacity-${stats.badges.includes(b.id) ? '100 scale-110' : '20 grayscale'}`}>
                       <span className="text-3xl">{b.icon}</span>
                       <span className="text-[7px] uppercase font-bold mt-1 text-center leading-tight">{b.name}</span>
                    </div>
                  ))}
               </div>
            </section>
          </div>
        )}

        {view === 'daily' && (
           <div className="flex-1 flex flex-col animate-fade-in-up">
              {step < 6 && <StepIndicator currentStep={step} totalSteps={6} />}
              <div className="glass-card rounded-[3rem] p-8 flex-1 flex flex-col">
                {step < 6 ? (
                  <div className="flex-1 flex flex-col justify-center">
                    <h2 className="text-2xl font-serif text-center mb-8">Como você está agora?</h2>
                    <div className="grid grid-cols-2 gap-4 mb-8">
                       {['Exausta', 'Confusa', 'Neutra', 'Motivada'].map(s => (
                         <button key={s} onClick={() => { setDailyInput({...dailyInput, emotionalState: s as EmotionalState}); setStep(6); handleDailySubmit(); }} className="bg-white p-6 rounded-3xl shadow-sm border border-sage-50 text-sage-800 font-medium">{s}</button>
                       ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col">
                    {loading ? (
                       <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
                          <div className="w-12 h-12 border-4 border-sage-200 border-t-sage-600 rounded-full animate-spin"></div>
                          <p className="text-sage-600 font-serif italic">Sintonizando clareza...</p>
                       </div>
                    ) : (
                      <div className="flex-1 flex flex-col space-y-6">
                        <div className="bg-white/80 p-8 rounded-[2.5rem] shadow-inner flex-1 overflow-y-auto font-sans leading-relaxed text-sage-800">
                           {result?.split('\n').map((l, i) => <p key={i} className="mb-2">{l}</p>)}
                        </div>
                        <button onClick={handleDailyCompletion} className="w-full bg-sage-900 text-white py-5 rounded-full font-bold shadow-xl">Firma Compromisso</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
           </div>
        )}

        {view === 'history' && (
           <div className="space-y-4 animate-fade-in-up">
              <h2 className="text-2xl font-serif text-sage-900 px-2">Suas Trilhas</h2>
              {history.length > 0 ? history.map(item => (
                <div key={item.id} className="glass-card p-6 rounded-[2rem] space-y-2">
                   <div className="flex justify-between items-center text-[10px] font-bold text-sage-400 uppercase">
                      <span>{item.type === 'daily' ? '🌿 Direção Diária' : '📈 Relatório'}</span>
                      <span>{new Date(item.created_at).toLocaleDateString()}</span>
                   </div>
                   <p className="text-xs text-sage-700 line-clamp-3 italic leading-relaxed">{item.content}</p>
                </div>
              )) : <p className="text-center text-sage-400 italic py-12">Nenhuma história escrita ainda...</p>}
           </div>
        )}

        {view === 'profile' && (
           <div className="space-y-6 text-center pt-8 animate-fade-in-up">
              <div className="w-32 h-32 rounded-full overflow-hidden mx-auto border-4 border-white shadow-xl">
                 <img src={session.user.user_metadata.avatar_url} alt="Profile" />
              </div>
              <div>
                 <h2 className="text-2xl font-serif text-sage-900">{session.user.user_metadata.full_name}</h2>
                 <p className="text-sage-500 text-sm">{session.user.email}</p>
                 <div className={`mt-2 inline-block px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${stats.isSubscribed ? 'bg-sage-100 text-sage-700' : 'bg-terracotta-100 text-terracotta-700'}`}>
                    {stats.isSubscribed ? 'Assinante Premium' : 'Plano Gratuito'}
                 </div>
              </div>
              <div className="space-y-3 pt-8">
                 <button onClick={() => supabase.auth.signOut()} className="w-full border-2 border-sage-200 py-4 rounded-full font-bold text-sage-600">Sair da Conta</button>
              </div>
           </div>
        )}
      </main>

      {/* BOTTOM NAV */}
      <nav className="fixed bottom-6 left-6 right-6 h-18 glass-card rounded-full flex items-center justify-around px-6 border border-white/40 shadow-2xl z-40">
        <button onClick={() => setView('dashboard')} className={`flex flex-col items-center transition-all ${view === 'dashboard' ? 'scale-110' : 'opacity-40'}`}>
          <span className="text-2xl">🏠</span>
          <span className="text-[8px] font-bold uppercase tracking-tighter text-sage-800">Início</span>
        </button>
        <button onClick={() => setView('history')} className={`flex flex-col items-center transition-all ${view === 'history' ? 'scale-110' : 'opacity-40'}`}>
          <span className="text-2xl">📜</span>
          <span className="text-[8px] font-bold uppercase tracking-tighter text-sage-800">Histórico</span>
        </button>
        <button onClick={() => setView('profile')} className={`flex flex-col items-center transition-all ${view === 'profile' ? 'scale-110' : 'opacity-40'}`}>
          <span className="text-2xl">👤</span>
          <span className="text-[8px] font-bold uppercase tracking-tighter text-sage-800">Perfil</span>
        </button>
      </nav>
    </div>
  );
};

export default App;
