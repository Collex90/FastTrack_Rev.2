import React, { useState, useEffect, useRef } from 'react';
import { 
  X, Database, ClipboardPaste, ArrowDown, CheckCircle2, Download, Upload, Loader2, RefreshCw, Mail, Lock, WifiOff, AlertCircle, ArrowRight
} from 'lucide-react';
import { Project, Task } from '../types';
import { FastTrackLogo } from './Shared';
import { isFirebaseConfigured, getStoredConfig, resetConfig, auth, db } from '../services/firebase';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, writeBatch } from 'firebase/firestore';

export const FirebaseConfigModal = ({ 
    isOpen, onClose, onSave, dataToBackup, userId
}: { 
    isOpen: boolean, onClose: () => void, onSave: (cfg: any) => void, dataToBackup: { projects: Project[], tasks: Task[] }, userId: string | undefined
}) => {
    const [config, setConfig] = useState({ apiKey: "", authDomain: "", projectId: "", storageBucket: "", messagingSenderId: "", appId: "" });
    const [pasteInput, setPasteInput] = useState("");
    const [parseSuccess, setParseSuccess] = useState(false);
    const [backupLoading, setBackupLoading] = useState(false);
    const [restoreStatus, setRestoreStatus] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => { if (isOpen) { const saved = getStoredConfig(); if (saved) setConfig(saved); } }, [isOpen]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => { setConfig({...config, [e.target.name]: e.target.value}); setParseSuccess(false); };
    const handlePasteParse = () => {
        if (!pasteInput.trim()) return;
        const newConfig = { ...config };
        let found = false;
        const keys = ["apiKey", "authDomain", "projectId", "storageBucket", "messagingSenderId", "appId"];
        keys.forEach(key => {
            const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
            const match = pasteInput.match(regex);
            if (match && match[1]) { (newConfig as any)[key] = match[1]; found = true; }
        });
        if (found) { setConfig(newConfig); setParseSuccess(true); setPasteInput(""); setTimeout(() => setParseSuccess(false), 3000); } 
        else alert("Nessuna configurazione valida trovata.");
    };

    const handleBackup = () => {
        if (!userId) return;
        const backupData = { timestamp: Date.now(), version: "1.0", userId: userId, source: isFirebaseConfigured ? "firebase" : "local", projects: dataToBackup.projects, tasks: dataToBackup.tasks };
        const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `fasttrack-backup-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]; if (!file || !userId) return;
        setBackupLoading(true); setRestoreStatus("Analisi file...");
        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const json = JSON.parse(event.target?.result as string);
                if (!Array.isArray(json.projects) || !Array.isArray(json.tasks)) throw new Error("Formato backup non valido");
                const projectsToRestore = json.projects as Project[]; const tasksToRestore = json.tasks as Task[];
                setRestoreStatus(`Ripristino di ${projectsToRestore.length} progetti e ${tasksToRestore.length} task...`);

                if (isFirebaseConfigured && db) {
                    const batchSize = 450; let batch = writeBatch(db); let count = 0;
                    const commitBatch = async () => { await batch.commit(); batch = writeBatch(db); count = 0; };
                    for (const p of projectsToRestore) { const ref = doc(db, "projects", p.id); batch.set(ref, { ...p, userId: userId }, { merge: true }); count++; if (count >= batchSize) await commitBatch(); }
                    for (const t of tasksToRestore) { const ref = doc(db, "tasks", t.id); batch.set(ref, { ...t, userId: userId }, { merge: true }); count++; if (count >= batchSize) await commitBatch(); }
                    if (count > 0) await commitBatch();
                } else {
                    const currentProjects = JSON.parse(localStorage.getItem('ft_projects_local') || '[]');
                    const currentTasks = JSON.parse(localStorage.getItem('ft_tasks_local') || '[]');
                    const mergedProjects = [...currentProjects];
                    projectsToRestore.forEach(p => { const idx = mergedProjects.findIndex(cp => cp.id === p.id); if (idx >= 0) mergedProjects[idx] = { ...p, userId }; else mergedProjects.push({ ...p, userId }); });
                    const mergedTasks = [...currentTasks];
                    tasksToRestore.forEach(t => { const idx = mergedTasks.findIndex(ct => ct.id === t.id); if (idx >= 0) mergedTasks[idx] = { ...t, userId }; else mergedTasks.push({ ...t, userId }); });
                    localStorage.setItem('ft_projects_local', JSON.stringify(mergedProjects)); localStorage.setItem('ft_tasks_local', JSON.stringify(mergedTasks)); window.location.reload();
                }
                setRestoreStatus("Ripristino completato con successo!"); setTimeout(() => setRestoreStatus(null), 3000);
            } catch (error) { setRestoreStatus("Errore: " + (error as any).message); } finally { setBackupLoading(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
        };
        reader.readAsText(file);
    };

    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
             <div className="w-full max-w-lg bg-surface border border-border rounded-2xl p-6 shadow-2xl relative animate-in fade-in zoom-in-95 flex flex-col max-h-[90vh]">
                <button onClick={onClose} className="absolute top-4 right-4 text-textMuted hover:text-textMain"><X size={20}/></button>
                <div className="flex items-center gap-3 mb-6 shrink-0">
                    <div className="w-10 h-10 bg-orange-500/20 text-orange-500 rounded-lg flex items-center justify-center"><Database size={24} /></div>
                    <div><h1 className="text-xl font-bold text-textMain">Configurazione & Dati</h1><p className="text-sm text-textMuted">Gestisci connessione cloud e backup</p></div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-8">
                    <div className="space-y-4">
                        <h3 className="text-xs font-bold text-textMuted uppercase tracking-wider border-b border-border pb-1">Connessione Firebase</h3>
                        <div className="bg-input p-4 rounded-xl border border-border">
                            <label className="text-xs font-bold text-textMuted uppercase tracking-wider mb-2 flex items-center gap-2"><ClipboardPaste size={14} /> Incolla Configurazione Rapida</label>
                            <textarea value={pasteInput} onChange={(e) => setPasteInput(e.target.value)} placeholder={`const firebaseConfig = {\n  apiKey: "...",\n  ... \n};`} className="w-full bg-surfaceHighlight border border-borderHighlight rounded-lg p-3 text-xs font-mono text-textMain focus:border-primary focus:outline-none h-20 resize-none mb-2"/>
                            <button onClick={handlePasteParse} disabled={!pasteInput.trim()} className="w-full py-1.5 bg-surfaceHighlight hover:bg-border text-textMuted text-xs font-medium rounded border border-borderHighlight transition-colors flex items-center justify-center gap-2 disabled:opacity-50"><ArrowDown size={12} /> Analizza ed Estrai Dati</button>
                            {parseSuccess && <div className="mt-2 text-xs text-green-400 flex items-center gap-1"><CheckCircle2 size={12} /> Campi compilati!</div>}
                        </div>
                        <div className="grid grid-cols-1 gap-3">
                            {Object.keys(config).map((key) => (
                                <div key={key}><label className="text-[10px] font-bold text-textMuted uppercase tracking-wider mb-1 block">{key}</label><input type="text" name={key} value={(config as any)[key]} onChange={handleChange} className="w-full bg-input border border-borderHighlight rounded p-2 text-sm text-textMain focus:border-primary focus:outline-none"/></div>
                            ))}
                        </div>
                    </div>
                    <div className="space-y-4">
                        <h3 className="text-xs font-bold text-textMuted uppercase tracking-wider border-b border-border pb-1">Backup e Ripristino</h3>
                        <div className="grid grid-cols-2 gap-3">
                            <button onClick={handleBackup} className="flex flex-col items-center justify-center gap-2 p-4 bg-input border border-border hover:border-primary/50 hover:bg-surfaceHighlight rounded-xl transition-all group"><div className="p-2 bg-surfaceHighlight group-hover:bg-primary/20 rounded-full text-textMuted group-hover:text-primary transition-colors"><Download size={20} /></div><span className="text-xs font-bold text-textMain">Scarica Backup</span></button>
                            <button onClick={() => fileInputRef.current?.click()} disabled={backupLoading} className="flex flex-col items-center justify-center gap-2 p-4 bg-input border border-border hover:border-orange-500/50 hover:bg-surfaceHighlight rounded-xl transition-all group disabled:opacity-50"><div className="p-2 bg-surfaceHighlight group-hover:bg-orange-500/20 rounded-full text-textMuted group-hover:text-orange-500 transition-colors">{backupLoading ? <Loader2 size={20} className="animate-spin" /> : <Upload size={20} />}</div><span className="text-xs font-bold text-textMain">Ripristina Dati</span></button>
                            <input type="file" accept=".json" ref={fileInputRef} className="hidden" onChange={handleFileChange} />
                        </div>
                        {restoreStatus && <div className={`text-xs p-2 rounded border flex items-center gap-2 ${restoreStatus.includes('Errore') ? 'bg-red-500/10 border-red-500/30 text-red-400' : 'bg-green-500/10 border-green-500/30 text-green-400'}`}><RefreshCw size={12} className={backupLoading ? "animate-spin" : ""} />{restoreStatus}</div>}
                    </div>
                </div>
                <div className="mt-6 flex gap-3 shrink-0 pt-4 border-t border-border">
                     {isFirebaseConfigured && <button onClick={resetConfig} className="px-4 py-2 border border-red-500/30 text-red-400 hover:bg-red-500/10 rounded-lg text-sm font-medium transition-colors">Reset</button>}
                     <button onClick={() => onSave(config)} disabled={!config.apiKey} className="flex-1 bg-primary hover:bg-blue-600 text-white font-bold py-2 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed">Salva e Riavvia</button>
                </div>
             </div>
        </div>
    );
};

export const LoginScreen = ({ onMockLogin }: { onMockLogin: () => void }) => {
    const [isRegister, setIsRegister] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault(); setLoading(true); setError(null);
        if (!isFirebaseConfigured) { setTimeout(() => { onMockLogin(); setLoading(false); }, 800); return; }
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
            setError(msg); setLoading(false);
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
          <p className="text-textMuted text-sm text-center">{isFirebaseConfigured ? (isRegister ? 'Crea un account Cloud' : 'Accedi al tuo account Cloud') : 'Modalità Locale: Accedi con qualsiasi credenziale'}</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1"><label className="text-xs font-semibold text-textMuted ml-1">USERNAME / EMAIL</label><div className="relative"><Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" size={18} /><input type={isFirebaseConfigured ? "email" : "text"} required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={isFirebaseConfigured ? "nome@esempio.com" : "Inserisci un nome a caso..."} className="w-full bg-input border border-border rounded-lg py-2.5 pl-10 pr-4 text-textMain placeholder-textMuted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"/></div></div>
          <div className="space-y-1"><label className="text-xs font-semibold text-textMuted ml-1">PASSWORD</label><div className="relative"><Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" size={18} /><input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full bg-input border border-border rounded-lg py-2.5 pl-10 pr-4 text-textMain placeholder-textMuted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"/></div></div>
          {!isFirebaseConfigured && (<div className="bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs p-3 rounded-lg flex items-start gap-2"><WifiOff size={14} className="shrink-0 mt-0.5" /><span>Firebase non è configurato. L'accesso avverrà in <strong>Modalità Locale</strong>.</span></div>)}
          {error && <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs p-3 rounded-lg flex items-center gap-2"><AlertCircle size={14} />{error}</div>}
          <button type="submit" disabled={loading} className="w-full bg-primary hover:bg-blue-600 text-white font-semibold py-2.5 rounded-lg transition-all shadow-lg shadow-blue-900/20 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed mt-2">{loading ? <Loader2 className="animate-spin" size={18} /> : (isRegister ? 'Registrati' : 'Accedi')}{!loading && <ArrowRight size={18} />}</button>
        </form>
        {isFirebaseConfigured && (<div className="mt-6 text-center"><button type="button" onClick={() => { setIsRegister(!isRegister); setError(null); }} className="text-sm text-textMuted hover:text-textMain transition-colors">{isRegister ? 'Hai già un account? Accedi' : 'Non hai un account? Registrati'}</button></div>)}
      </div>
    </div>
  );
};
