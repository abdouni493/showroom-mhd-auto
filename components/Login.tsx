
import React, { useState } from 'react';
import { CustomButton } from './CustomButton';
import { Role, Language } from '../types';
import { translations } from '../translations';
import { supabase } from '../supabase';

interface LoginProps {
  onLogin: (role: Role) => void;
  lang: Language;
  showroomLogo?: string;
  showroomName?: string;
  showroomSlogan?: string;
}

export const Login: React.FC<LoginProps> = ({ onLogin, lang, showroomLogo, showroomName, showroomSlogan }) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = translations[lang];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      // Resolve identifier locally first (may be numeric username or phone)
      let resolvedIdentifier = identifier;
      // First attempt: resolve identifier against Neon (workers/profiles)
      const lookup = await fetch('/api/auth/lookup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier }) });
      if (lookup.ok) {
        const json = await lookup.json();
        if (json.type === 'worker') {
          const w = json.data;
          // simple password check (matches existing app behavior)
          if (w.password === password) {
            const userRole = (w.role || w.type || 'worker').toLowerCase();
            localStorage.setItem('autolux_role', userRole);
            localStorage.setItem('autolux_user_name', w.fullname || w.username);
            onLogin(userRole as Role);
            return;
          }
        }
        if (json.type === 'profile') {
          // fall through to Supabase auth below using profile email
          resolvedIdentifier = json.data.email || resolvedIdentifier;
          setIdentifier(resolvedIdentifier);
        }
      }

      // Default: use Supabase Auth with email/password
      let loginEmail = resolvedIdentifier;
      if (!loginEmail.includes('@')) throw new Error('Identifiants invalides.');
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email: loginEmail, password: password });
      if (authError) throw new Error('Identifiants invalides.');
      if (data.user) {
          let profileDataLocal: any = null;
          try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;
            const res = await fetch(`/api/db/profiles?id=${data.user.id}`, { headers: { Authorization: `Bearer ${token}` } });
            if (res.ok) profileDataLocal = await res.json();
          } catch (e) {
            console.error('profile lookup failed', e);
          }
          const role = (profileDataLocal?.role as Role) || 'admin';
          localStorage.setItem('autolux_role', role);
          localStorage.setItem('autolux_user_name', profileDataLocal?.username || identifier);
          onLogin(role);
      }
    } catch (err: any) {
      setError(err.message || "Erreur de connexion.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#fdfdfd] relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-50 rounded-full blur-[120px] opacity-60"></div>
      <div className="w-full max-w-[440px] z-10 p-4">
        <div className="bg-white/80 backdrop-blur-xl border border-white rounded-[3rem] shadow-2xl p-12 space-y-10 animate-in zoom-in-95 duration-700">
          <div className="text-center">
            <div className="h-24 w-24 rounded-[2.5rem] bg-slate-900 mx-auto mb-6 flex items-center justify-center shadow-xl overflow-hidden">
              {showroomLogo ? <img src={showroomLogo} className="w-full h-full object-cover" /> : <span className="text-4xl">🏎️</span>}
            </div>
            <h1 className="text-4xl font-black tracking-tighter text-slate-900">{showroomName || 'AutoLux'}</h1>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] mt-2">{showroomSlogan || 'Management Cloud'}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {error && <div className="p-4 rounded-2xl text-[10px] font-black uppercase text-center bg-red-50 text-red-600">⚠️ {error}</div>}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">{t.username}</label>
              <input type="text" value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="w-full bg-slate-50 px-8 py-5 rounded-[2rem] border border-slate-100 outline-none focus:border-blue-500 transition-all font-bold" required />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">{t.password}</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-slate-50 px-8 py-5 rounded-[2rem] border border-slate-100 outline-none focus:border-blue-500 transition-all font-bold" required />
            </div>
            <button disabled={isLoading} className="w-full custom-gradient-btn py-6 rounded-[2rem] text-white font-black uppercase text-xs tracking-widest shadow-xl active:scale-95 transition-all mt-4">{isLoading ? "Ouverture de session..." : t.loginBtn}</button>
          </form>
        </div>
      </div>
    </div>
  );
};
