
import React, { useState } from 'react';
import { Mail, Lock, WifiOff, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../services/firebase';
import { FastTrackLogo } from './Shared';

export const LoginScreen = ({ onMockLogin }: { onMockLogin: () => void }) => {
    const [isRegister, setIsRegister] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        if (!isFirebaseConfigured) {
            setTimeout(() => { onMockLogin(); setLoading(false); }, 800);
            return;
        }
        if (!auth) { setError("Errore configurazione auth."); setLoading(false); return; }
        try {
            if (isRegister) await createUserWithEmailAndPassword(auth, email, password);
            else await signInWithEmailAndPassword(auth, email, password);
        } catch (err: any) {
            console.error(err);
            let msg = "Si è verificato un errore.";
            if (err.code === 'auth/invalid-email') msg = "Indirizzo email non valido.";
            if (err.code === 'auth/wrong-password') msg = "Password non corretta.";
            if (err.code === 'auth/email-already-in-use') msg = "Email già registrata.";
            setError(msg);
            setLoading(false);
        }
    };

    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4 relative overflow-hidden transition-colors duration-300">
            <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-600/10 rounded-full blur-[100px]"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-600/10 rounded-full blur-[100px]"></div>

            <div className="w-full max-w-md bg-surface border border-border rounded-2xl shadow-2xl p-8 relative z-10 animate-fade-in">
                <div className="flex flex-col items-center mb-8">
                    <FastTrackLogo className="w-16 h-16 mb-4" iconSize={32} />
                    <h1 className="text-2xl font-bold text-textMain mb-1">FastTrack</h1>
                    <p className="text-textMuted text-sm text-center">
                        {isFirebaseConfigured 
                            ? (isRegister ? 'Crea un account Cloud' : 'Accedi al tuo account Cloud')
                            : 'Modalità Locale: Accedi con qualsiasi credenziale'
                        }
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1">
                        <label className="text-xs font-semibold text-textMuted ml-1">USERNAME / EMAIL</label>
                        <div className="relative">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" size={18} />
                            <input 
                                type={isFirebaseConfigured ? "email" : "text"}
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder={isFirebaseConfigured ? "nome@esempio.com" : "Inserisci un nome a caso..."}
                                className="w-full bg-input border border-border rounded-lg py-2.5 pl-10 pr-4 text-textMain placeholder-textMuted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                            />
                        </div>
                    </div>
                    
                    <div className="space-y-1">
                        <label className="text-xs font-semibold text-textMuted ml-1">PASSWORD</label>
                        <div className="relative">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" size={18} />
                            <input 
                                type="password" 
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full bg-input border border-border rounded-lg py-2.5 pl-10 pr-4 text-textMain placeholder-textMuted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                            />
                        </div>
                    </div>

                    {!isFirebaseConfigured && (
                        <div className="bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs p-3 rounded-lg flex items-start gap-2">
                            <WifiOff size={14} className="shrink-0 mt-0.5" />
                            <span>Firebase non è configurato. L'accesso avverrà in <strong>Modalità Locale</strong>.</span>
                        </div>
                    )}

                    {error && <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs p-3 rounded-lg flex items-center gap-2"><AlertCircle size={14} />{error}</div>}

                    <button 
                        type="submit" 
                        disabled={loading}
                        className="w-full bg-primary hover:bg-blue-600 text-white font-semibold py-2.5 rounded-lg transition-all shadow-lg shadow-blue-900/20 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
                    >
                        {loading ? <Loader2 className="animate-spin" size={18} /> : (isRegister ? 'Registrati' : 'Accedi')}
                        {!loading && <ArrowRight size={18} />}
                    </button>
                </form>

                {isFirebaseConfigured && (
                    <div className="mt-6 text-center">
                        <button type="button" onClick={() => { setIsRegister(!isRegister); setError(null); }} className="text-sm text-textMuted hover:text-textMain transition-colors">{isRegister ? 'Hai già un account? Accedi' : 'Non hai un account? Registrati'}</button>
                    </div>
                )}
            </div>
        </div>
    );
};
