
import React, { useState, useEffect, useRef } from 'react';
import { X, Database, ClipboardPaste, ArrowDown, CheckCircle2, Download, Upload, Loader2, RefreshCw } from 'lucide-react';
import { Project, Task } from '../types';
import { isFirebaseConfigured, getStoredConfig, resetConfig, db } from '../services/firebase';
import { doc, writeBatch } from 'firebase/firestore';

export const SettingsModal = ({ 
    isOpen, 
    onClose, 
    onSave, 
    dataToBackup,
    userId
}: { 
    isOpen: boolean, 
    onClose: () => void, 
    onSave: (cfg: any) => void,
    dataToBackup: { projects: Project[], tasks: Task[] },
    userId: string | undefined
}) => {
    
    const [config, setConfig] = useState({
        apiKey: "",
        authDomain: "",
        projectId: "",
        storageBucket: "",
        messagingSenderId: "",
        appId: ""
    });
    const [pasteInput, setPasteInput] = useState("");
    const [parseSuccess, setParseSuccess] = useState(false);
    const [backupLoading, setBackupLoading] = useState(false);
    const [restoreStatus, setRestoreStatus] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isOpen) {
            const saved = getStoredConfig();
            if (saved) setConfig(saved);
        }
    }, [isOpen]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setConfig({...config, [e.target.name]: e.target.value});
        setParseSuccess(false);
    };

    const handlePasteParse = () => {
        if (!pasteInput.trim()) return;

        const newConfig = { ...config };
        let found = false;
        const keys = ["apiKey", "authDomain", "projectId", "storageBucket", "messagingSenderId", "appId"];

        keys.forEach(key => {
            const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
            const match = pasteInput.match(regex);
            if (match && match[1]) {
                (newConfig as any)[key] = match[1];
                found = true;
            }
        });

        if (found) {
            setConfig(newConfig);
            setParseSuccess(true);
            setPasteInput("");
            setTimeout(() => setParseSuccess(false), 3000);
        } else {
            alert("Nessuna configurazione valida trovata nel testo incollato.");
        }
    };

    const handleBackup = () => {
        if (!userId) return;
        
        const backupData = {
            timestamp: Date.now(),
            version: "1.0",
            userId: userId,
            source: isFirebaseConfigured ? "firebase" : "local",
            projects: dataToBackup.projects,
            tasks: dataToBackup.tasks
        };

        const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `fasttrack-backup-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleRestoreClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !userId) return;

        setBackupLoading(true);
        setRestoreStatus("Analisi file...");

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const json = JSON.parse(event.target?.result as string);
                
                if (!Array.isArray(json.projects) || !Array.isArray(json.tasks)) {
                    throw new Error("Formato backup non valido");
                }

                const projectsToRestore = json.projects as Project[];
                const tasksToRestore = json.tasks as Task[];

                setRestoreStatus(`Ripristino di ${projectsToRestore.length} progetti e ${tasksToRestore.length} task...`);

                if (isFirebaseConfigured && db) {
                    const batchSize = 450; 
                    let batch = writeBatch(db);
                    let count = 0;

                    const commitBatch = async () => {
                        await batch.commit();
                        batch = writeBatch(db);
                        count = 0;
                    };

                    for (const p of projectsToRestore) {
                        const ref = doc(db, "projects", p.id);
                        batch.set(ref, { ...p, userId: userId }, { merge: true });
                        count++;
                        if (count >= batchSize) await commitBatch();
                    }

                    for (const t of tasksToRestore) {
                        const ref = doc(db, "tasks", t.id);
                        batch.set(ref, { ...t, userId: userId }, { merge: true });
                        count++;
                        if (count >= batchSize) await commitBatch();
                    }

                    if (count > 0) await commitBatch();

                } else {
                    const currentProjects = JSON.parse(localStorage.getItem('ft_projects_local') || '[]');
                    const currentTasks = JSON.parse(localStorage.getItem('ft_tasks_local') || '[]');
                    
                    const mergedProjects = [...currentProjects];
                    projectsToRestore.forEach(p => {
                        const idx = mergedProjects.findIndex(cp => cp.id === p.id);
                        if (idx >= 0) mergedProjects[idx] = { ...p, userId };
                        else mergedProjects.push({ ...p, userId });
                    });

                    const mergedTasks = [...currentTasks];
                    tasksToRestore.forEach(t => {
                        const idx = mergedTasks.findIndex(ct => ct.id === t.id);
                        if (idx >= 0) mergedTasks[idx] = { ...t, userId };
                        else mergedTasks.push({ ...t, userId });
                    });

                    localStorage.setItem('ft_projects_local', JSON.stringify(mergedProjects));
                    localStorage.setItem('ft_tasks_local', JSON.stringify(mergedTasks));
                    
                    window.location.reload();
                }

                setRestoreStatus("Ripristino completato con successo!");
                setTimeout(() => setRestoreStatus(null), 3000);

            } catch (error) {
                console.error(error);
                setRestoreStatus("Errore durante il ripristino: " + (error as any).message);
            } finally {
                setBackupLoading(false);
                if (fileInputRef.current) fileInputRef.current.value = '';
            }
        };
        reader.readAsText(file);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
             <div className="w-full max-w-lg bg-surface border border-border rounded-2xl p-6 shadow-2xl relative animate-in fade-in zoom-in-95 flex flex-col max-h-[90vh]">
                <button onClick={onClose} className="absolute top-4 right-4 text-textMuted hover:text-textMain"><X size={20}/></button>
                <div className="flex items-center gap-3 mb-6 shrink-0">
                    <div className="w-10 h-10 bg-orange-500/20 text-orange-500 rounded-lg flex items-center justify-center">
                        <Database size={24} />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-textMain">Configurazione & Dati</h1>
                        <p className="text-sm text-textMuted">Gestisci connessione cloud e backup</p>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-8">
                    <div className="space-y-4">
                        <h3 className="text-xs font-bold text-textMuted uppercase tracking-wider border-b border-border pb-1">Connessione Firebase</h3>
                        <div className="bg-input p-4 rounded-xl border border-border">
                            <label className="text-xs font-bold text-textMuted uppercase tracking-wider mb-2 flex items-center gap-2">
                                <ClipboardPaste size={14} /> Incolla Configurazione Rapida
                            </label>
                            <textarea
                                value={pasteInput}
                                onChange={(e) => setPasteInput(e.target.value)}
                                placeholder={`const firebaseConfig = {\n  apiKey: "...",\n  ... \n};`}
                                className="w-full bg-surfaceHighlight border border-borderHighlight rounded-lg p-3 text-xs font-mono text-textMain focus:border-primary focus:outline-none h-20 resize-none mb-2"
                            />
                            <button
                                onClick={handlePasteParse}
                                disabled={!pasteInput.trim()}
                                className="w-full py-1.5 bg-surfaceHighlight hover:bg-border text-textMuted text-xs font-medium rounded border border-borderHighlight transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                <ArrowDown size={12} /> Analizza ed Estrai Dati
                            </button>
                            {parseSuccess && <div className="mt-2 text-xs text-green-400 flex items-center gap-1"><CheckCircle2 size={12} /> Campi compilati!</div>}
                        </div>
                        <div className="grid grid-cols-1 gap-3">
                            {Object.keys(config).map((key) => (
                                <div key={key}>
                                    <label className="text-[10px] font-bold text-textMuted uppercase tracking-wider mb-1 block">{key}</label>
                                    <input type="text" name={key} value={(config as any)[key]} onChange={handleChange} className="w-full bg-input border border-borderHighlight rounded p-2 text-sm text-textMain focus:border-primary focus:outline-none"/>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="space-y-4">
                        <h3 className="text-xs font-bold text-textMuted uppercase tracking-wider border-b border-border pb-1">Backup e Ripristino</h3>
                        <div className="grid grid-cols-2 gap-3">
                            <button onClick={handleBackup} className="flex flex-col items-center justify-center gap-2 p-4 bg-input border border-border hover:border-primary/50 hover:bg-surfaceHighlight rounded-xl transition-all group">
                                <div className="p-2 bg-surfaceHighlight group-hover:bg-primary/20 rounded-full text-textMuted group-hover:text-primary transition-colors"><Download size={20} /></div>
                                <span className="text-xs font-bold text-textMain">Scarica Backup</span>
                            </button>
                            <button onClick={handleRestoreClick} disabled={backupLoading} className="flex flex-col items-center justify-center gap-2 p-4 bg-input border border-border hover:border-orange-500/50 hover:bg-surfaceHighlight rounded-xl transition-all group disabled:opacity-50">
                                <div className="p-2 bg-surfaceHighlight group-hover:bg-orange-500/20 rounded-full text-textMuted group-hover:text-orange-500 transition-colors">{backupLoading ? <Loader2 size={20} className="animate-spin" /> : <Upload size={20} />}</div>
                                <span className="text-xs font-bold text-textMain">Ripristina Dati</span>
                            </button>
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
