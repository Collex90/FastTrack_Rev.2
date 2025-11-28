
import React from 'react';
import { PanelLeftClose, Plus, Trash2, User as UserIcon, Sun, Moon, Settings as SettingsIcon, LogOut } from 'lucide-react';
import { Project } from '../types';
import { FastTrackLogo } from './Shared';
import { User } from 'firebase/auth';

interface SidebarProps {
    isSidebarOpen: boolean;
    setIsSidebarOpen: (v: boolean) => void;
    projects: Project[];
    activeProjectId: string | null;
    setActiveProjectId: (id: string) => void;
    onAddProject: () => void;
    newProjectInput: string;
    setNewProjectInput: (v: string) => void;
    onDeleteProject: (id: string, e: React.MouseEvent) => void;
    user: User | null;
    isFirebaseConfigured: boolean;
    theme: 'dark' | 'light';
    toggleTheme: () => void;
    onOpenSettings: () => void;
    onLogout: () => void;
    onDragStart: (e: React.DragEvent, id: string) => void;
    onDrop: (e: React.DragEvent, id: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
    isSidebarOpen, setIsSidebarOpen, projects, activeProjectId, setActiveProjectId,
    onAddProject, newProjectInput, setNewProjectInput, onDeleteProject,
    user, isFirebaseConfigured, theme, toggleTheme, onOpenSettings, onLogout,
    onDragStart, onDrop
}) => {
    return (
      <aside className={`${isSidebarOpen ? 'w-64' : 'w-0'} bg-sidebar border-r border-border transition-all duration-300 flex flex-col overflow-hidden whitespace-nowrap z-20 absolute md:relative h-full shadow-xl`}>
        <div className="p-4 border-b border-border flex items-center justify-between bg-sidebar shrink-0">
           <div className="font-bold text-lg tracking-tight text-textMain flex items-center gap-2">
             <FastTrackLogo className="w-6 h-6 rounded-md" iconSize={16} />
             FastTrack
           </div>
           <button onClick={() => setIsSidebarOpen(false)} className="text-textMuted hover:text-textMain transition-colors">
              <PanelLeftClose size={20}/>
           </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-3">
          <div className="text-xs font-semibold text-textMuted mb-2 px-2 flex justify-between items-center">
            <span>PROGETTI</span>
            {projects.length === 0 && <span className="text-[10px] text-blue-400">Crea il primo!</span>}
          </div>
          <div className="space-y-1">
            {projects.map(p => (
              <div 
                key={p.id}
                draggable
                onDragStart={(e) => onDragStart(e, p.id)}
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
                onDrop={(e) => onDrop(e, p.id)}
                onClick={() => { setActiveProjectId(p.id); if(window.innerWidth < 768) setIsSidebarOpen(false); }}
                className={`group flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer text-sm transition-colors ${activeProjectId === p.id ? 'bg-primary/10 text-primary border border-primary/20' : 'text-textMuted hover:bg-surfaceHighlight hover:text-textMain border border-transparent'}`}
              >
                <span className="truncate flex-1 select-none">{p.name}</span>
                <button 
                  onClick={(e) => onDeleteProject(p.id, e)} 
                  className="opacity-0 group-hover:opacity-100 hover:bg-red-500/20 hover:text-red-400 p-1.5 rounded transition-all z-20"
                  title="Elimina progetto"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="p-3 border-t border-border bg-surfaceHighlight/30 shrink-0 space-y-3">
           <form onSubmit={(e) => { e.preventDefault(); onAddProject(); }} className="flex gap-2">
             <input 
               type="text" 
               placeholder="Nuovo Progetto..." 
               value={newProjectInput}
               onChange={(e) => setNewProjectInput(e.target.value)}
               className="w-full bg-input border border-borderHighlight rounded-md px-2 py-1.5 text-xs text-textMain placeholder-textMuted focus:outline-none focus:border-primary"
             />
             <button type="submit" disabled={!newProjectInput.trim()} className="bg-surfaceHighlight hover:bg-primary hover:text-white text-textMuted p-1.5 rounded-md transition-colors disabled:opacity-50">
               <Plus size={16} />
             </button>
           </form>
           
           <div className="flex items-center justify-between pt-2 border-t border-border/50">
             <div className="flex items-center gap-2 overflow-hidden">
                <div className="w-6 h-6 rounded-full bg-surfaceHighlight flex items-center justify-center text-[10px] font-bold text-textMain border border-border">
                  {user?.email ? user.email[0].toUpperCase() : <UserIcon size={12} />}
                </div>
                <div className="flex flex-col min-w-0">
                    <span className="text-xs text-textMuted truncate max-w-[100px]" title={user?.email || ''}>{user?.email}</span>
                    {!isFirebaseConfigured && <span className="text-[9px] text-orange-400 font-bold uppercase">Modalità Locale</span>}
                </div>
             </div>
             <div className="flex items-center gap-1">
                 <button 
                    onClick={toggleTheme}
                    className="text-textMuted hover:text-textMain p-1.5 rounded hover:bg-surfaceHighlight transition-colors" 
                    title={theme === 'dark' ? 'Passa a tema Chiaro' : 'Passa a tema Scuro'}
                 >
                    {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
                 </button>
                 <button 
                    onClick={onOpenSettings}
                    className="text-textMuted hover:text-textMain p-1.5 rounded hover:bg-surfaceHighlight transition-colors" 
                    title="Impostazioni"
                 >
                    <SettingsIcon size={14} />
                 </button>
                 <button 
                    onClick={onLogout} 
                    className="text-textMuted hover:text-textMain p-1.5 rounded hover:bg-surfaceHighlight transition-colors" 
                    title="Logout"
                 >
                    <LogOut size={14} />
                 </button>
             </div>
           </div>
        </div>
      </aside>
    );
}
