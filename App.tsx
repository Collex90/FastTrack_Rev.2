
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Plus, LayoutList, Kanban as KanbanIcon, CheckCircle2, Circle, Clock, Trash2, 
  Sparkles, Menu, X, ChevronDown, ChevronRight, Pencil, Save, ShieldAlert,
  Search, Copy, ListTodo, Layers, FolderPlus, LayoutTemplate, Check, Filter, 
  Square, CheckSquare, FileText, Eraser, ChevronUp, Loader2
} from 'lucide-react';
import { Project, Task, TaskStatus, TaskPriority, ViewMode, Section } from './types';
import { generateTasksFromInput } from './services/geminiService';
import { auth, db, saveConfig, isFirebaseConfigured, getStoredConfig, resetConfig } from './services/firebase';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, doc, writeBatch } from 'firebase/firestore';

// Component Imports
import { Sidebar } from './components/Sidebar';
import { LoginScreen } from './components/LoginScreen';
import { SettingsModal } from './components/SettingsModal';
import { TaskViews } from './components/TaskViews';

// --- Helpers ---
const generateId = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID() as string;
    }
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
};

export default function App() {
  // Theme State
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
     if (typeof window !== 'undefined') {
         const saved = localStorage.getItem('ft_theme');
         return (saved === 'light') ? 'light' : 'dark';
     }
     return 'dark';
  });

  // Apply Theme
  useEffect(() => {
     const root = window.document.documentElement;
     root.classList.remove('light', 'dark');
     root.classList.add(theme);
     localStorage.setItem('ft_theme', theme);
  }, [theme]);
  
  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  // Mock User State (Local Mode)
  const [mockUser, setMockUser] = useState<User | null>(null);
  // Auth State (Firebase Mode)
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const user = isFirebaseConfigured ? fbUser : mockUser;

  // Data State
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  
  // Collapsed Groups State
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({
      [TaskStatus.TODO]: false,
      [TaskStatus.TEST]: false,
      [TaskStatus.DONE]: true
  });
  
  // --- New States for Enhanced Views ---
  const [groupByContainer, setGroupByContainer] = useState(true);
  
  // MULTI-SELECT CONTAINER FILTER STATE
  const [selectedContainerIds, setSelectedContainerIds] = useState<Set<string>>(new Set());
  const [isContainerFilterOpen, setIsContainerFilterOpen] = useState(false);
  const [containerDropdownSearch, setContainerDropdownSearch] = useState('');

  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  // State for collapsed statuses WITHIN sections (Default DONE collapsed)
  const [sectionStatusCollapsed, setSectionStatusCollapsed] = useState<Record<string, boolean>>({});

  const [dbError, setDbError] = useState<string | null>(null);

  // UI State
  const [viewMode, setViewMode] = useState<ViewMode>('LIST');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [showTaskDescInput, setShowTaskDescInput] = useState(false);
  const [targetSectionId, setTargetSectionId] = useState<string | null>(null);

  const [newProjectInput, setNewProjectInput] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isProjectMenuOpen, setIsProjectMenuOpen] = useState(false);
  
  // Sections (Container) State UI
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [newSectionName, setNewSectionName] = useState('');
  // New Section Creation Modal State
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [sectionModalName, setSectionModalName] = useState('');
  
  // Confirmation Modal
  const [confirmModal, setConfirmModal] = useState<{isOpen: boolean, count: number, onConfirm: () => void}>({
      isOpen: false, count: 0, onConfirm: () => {}
  });
  
  const searchInputRef = useRef<HTMLInputElement>(null);
  const newTaskInputRef = useRef<HTMLInputElement>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [editingProjectName, setEditingProjectName] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // --- Search Shortcut Effect ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        if (e.altKey && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            searchInputRef.current?.focus();
        }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // --- Auth Effect ---
  useEffect(() => {
    if (isFirebaseConfigured && auth) {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setFbUser(currentUser);
            setAuthLoading(false);
        });
        return () => unsubscribe();
    } else {
        setAuthLoading(false);
    }
  }, []);

  // --- Selection Clear ---
  useEffect(() => {
    setSelectedTaskIds(new Set());
    setSearchQuery('');
    setSelectedContainerIds(new Set()); // Reset container filter on project change
  }, [activeProjectId, viewMode]);

  // --- Data Sync ---
  useEffect(() => {
    if (!user) { setProjects([]); return; }
    if (isFirebaseConfigured && db) {
        setDbError(null);
        const q = query(collection(db, "projects"), where("userId", "==", user.uid));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const projData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
            projData.sort((a, b) => {
                 if (a.order !== undefined && b.order !== undefined) return a.order - b.order;
                 return a.createdAt - b.createdAt;
            });
            setProjects(projData);
            if (projData.length > 0 && !activeProjectId) setActiveProjectId(projData[0].id);
            else if (projData.length === 0) setActiveProjectId(null);
          }, (error) => {
            console.error("Firestore Projects Error:", error);
            if (error.code === 'permission-denied') setDbError("Permesso negato.");
          });
        return () => unsubscribe();
    } else {
        const saved = localStorage.getItem(`ft_projects_local`);
        if (saved) {
            const parsed = JSON.parse(saved) as Project[];
            if (Array.isArray(parsed)) {
                parsed.sort((a, b) => {
                     if (a.order !== undefined && b.order !== undefined) return a.order - b.order;
                     return a.createdAt - b.createdAt;
                });
                setProjects(parsed);
                if (parsed.length > 0 && !activeProjectId) setActiveProjectId(parsed[0].id);
            }
        }
    }
  }, [user, isFirebaseConfigured]); 

  useEffect(() => {
    if (!user) { setTasks([]); return; }
    if (isFirebaseConfigured && db) {
        const q = query(collection(db, "tasks"), where("userId", "==", user.uid));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const taskData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
            setTasks(taskData);
          });
        return () => unsubscribe();
    } else {
        const saved = localStorage.getItem(`ft_tasks_local`);
        if (saved) {
            const parsed = JSON.parse(saved) as Task[];
            if (Array.isArray(parsed)) setTasks(parsed);
        }
    }
  }, [user, isFirebaseConfigured]);

  const saveLocalProjects = (newProjects: Project[]) => {
      setProjects(newProjects);
      localStorage.setItem(`ft_projects_local`, JSON.stringify(newProjects));
  };
  const saveLocalTasks = (newTasks: Task[]) => {
      setTasks(newTasks);
      localStorage.setItem(`ft_tasks_local`, JSON.stringify(newTasks));
  };

  // --- Project Actions ---
  const handleMockLogin = () => setMockUser({ uid: 'local-user', email: 'local@demo.com', displayName: 'Utente Locale' } as any);
  const handleLogout = () => isFirebaseConfigured && auth ? signOut(auth) : setMockUser(null);

  const addProject = async () => {
    if (!newProjectInput.trim() || !user) return;
    const maxOrder = projects.length > 0 ? Math.max(...projects.map(p => p.order || 0)) : 0;
    const newProjData = { userId: user.uid, name: newProjectInput.trim(), createdAt: Date.now(), order: maxOrder + 1, sections: [] };
    if (isFirebaseConfigured && db) await addDoc(collection(db, "projects"), newProjData);
    else {
        const newProj: Project = { id: generateId(), ...newProjData };
        saveLocalProjects([...projects, newProj]);
        setActiveProjectId(newProj.id);
    }
    setNewProjectInput('');
  };

  const renameProject = async (newName: string) => {
    if (!activeProjectId || !newName.trim()) return;
    if (isFirebaseConfigured && db) await updateDoc(doc(db, "projects", activeProjectId), { name: newName.trim() });
    else saveLocalProjects(projects.map(p => p.id === activeProjectId ? { ...p, name: newName.trim() } : p));
    setEditingProjectName(null);
  };

  const deleteProject = async (projId: string, e: React.MouseEvent) => {
    e.stopPropagation(); e.preventDefault();
    if (!window.confirm('Sei sicuro? Questo eliminerà il progetto e TUTTI i suoi task.')) return;
    if (isFirebaseConfigured && db) {
        await deleteDoc(doc(db, "projects", projId));
        tasks.filter(t => t.projectId === projId).forEach(async (t) => await deleteDoc(doc(db, "tasks", t.id)));
    } else {
        const updatedProjs = projects.filter(p => p.id !== projId);
        saveLocalProjects(updatedProjs);
        if (activeProjectId === projId) setActiveProjectId(updatedProjs.length > 0 ? updatedProjs[0].id : null);
        saveLocalTasks(tasks.filter(t => t.projectId !== projId));
    }
  };

  // --- Section Actions ---
  const addSection = () => {
      if (!activeProject || !user) return;
      setSectionModalName('');
      setIsSectionModalOpen(true);
  };

  const handleCreateSection = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!activeProject || !user || !sectionModalName.trim()) return;
      
      const currentSections = activeProject.sections || [];
      const newSection: Section = {
          id: generateId(),
          name: sectionModalName.trim(),
          order: currentSections.length
      };
      
      const updatedSections = [...currentSections, newSection];
      
      if (isFirebaseConfigured && db) {
          await updateDoc(doc(db, "projects", activeProject.id), { sections: updatedSections });
      } else {
          saveLocalProjects(projects.map(p => p.id === activeProject.id ? { ...p, sections: updatedSections } : p));
      }
      setIsSectionModalOpen(false);
      setSectionModalName('');
  };

  const renameSection = async (sectionId: string, newName: string) => {
      if (!activeProject) return;
      const updatedSections = (activeProject.sections || []).map(s => s.id === sectionId ? {...s, name: newName} : s);
      if (isFirebaseConfigured && db) {
          await updateDoc(doc(db, "projects", activeProject.id), { sections: updatedSections });
      } else {
          saveLocalProjects(projects.map(p => p.id === activeProject.id ? { ...p, sections: updatedSections } : p));
      }
      setEditingSectionId(null);
  };

  const deleteSection = async (sectionId: string) => {
      if (!activeProject || !confirm("Eliminare questa sezione? I task rimarranno ma saranno 'Senza Sezione'.")) return;
      const updatedSections = (activeProject.sections || []).filter(s => s.id !== sectionId);
      
      if (isFirebaseConfigured && db) {
          const batch = writeBatch(db);
          batch.update(doc(db, "projects", activeProject.id), { sections: updatedSections });
          tasks.filter(t => t.projectId === activeProject.id && t.sectionId === sectionId).forEach(t => {
              batch.update(doc(db!, "tasks", t.id), { sectionId: null });
          });
          await batch.commit();
      } else {
          saveLocalProjects(projects.map(p => p.id === activeProject.id ? { ...p, sections: updatedSections } : p));
          saveLocalTasks(tasks.map(t => t.projectId === activeProject.id && t.sectionId === sectionId ? { ...t, sectionId: undefined } : t));
      }
  };

  // --- Task Actions ---

  const addTask = async (title: string, desc: string, sectionId?: string) => {
    if (!activeProjectId || !title.trim() || !user) return;
    const newTaskData = {
        userId: user.uid,
        projectId: activeProjectId,
        sectionId: sectionId,
        title: title.trim(),
        description: desc.trim(),
        status: TaskStatus.TODO,
        priority: TaskPriority.MEDIUM,
        createdAt: Date.now()
    };
    if (isFirebaseConfigured && db) await addDoc(collection(db, "tasks"), newTaskData);
    else saveLocalTasks([...tasks, { id: generateId(), ...newTaskData }]);
  };

  const updateTask = async (taskId: string, updates: Partial<Task>) => {
    if (isFirebaseConfigured && db) await updateDoc(doc(db, "tasks", taskId), updates);
    else saveLocalTasks(tasks.map(t => t.id === taskId ? { ...t, ...updates } : t));
  };

  const deleteTask = async (taskId: string) => updateTask(taskId, { deletedAt: Date.now() });

  const toggleTaskSelection = (taskId: string) => {
      const newSet = new Set(selectedTaskIds);
      if (newSet.has(taskId)) newSet.delete(taskId);
      else newSet.add(taskId);
      setSelectedTaskIds(newSet);
  };

  const toggleContainerSelection = (sectionId: string) => {
      const newSet = new Set(selectedContainerIds);
      if (newSet.has(sectionId)) newSet.delete(sectionId);
      else newSet.add(sectionId);
      setSelectedContainerIds(newSet);
  };

  const handleBulkCopy = () => {
      const selectedTasks = tasks.filter(t => selectedTaskIds.has(t.id));
      if (selectedTasks.length === 0) return;
      const text = selectedTasks.map(t => {
          const desc = (t.description || '').replace(/[\r\n]+/g, ' ').trim();
          return `- ${t.title} ${desc}`.trim();
      }).join('\n');
      navigator.clipboard.writeText(text);
      alert(`${selectedTasks.length} task copiati.`);
      setSelectedTaskIds(new Set());
  };

  const requestBulkDelete = () => setConfirmModal({ isOpen: true, count: selectedTaskIds.size, onConfirm: performBulkDelete });

  const performBulkDelete = async () => {
        const ids = Array.from(selectedTaskIds);
        if (isFirebaseConfigured && db) {
            try {
                const batch = writeBatch(db);
                ids.forEach(id => {
                    const ref = doc(db!, "tasks", id);
                    batch.update(ref, { deletedAt: Date.now() });
                });
                await batch.commit();
            } catch(e) { console.error("Bulk delete error", e); }
        } else {
            saveLocalTasks(tasks.map(t => selectedTaskIds.has(t.id) ? { ...t, deletedAt: Date.now() } : t));
        }
        setSelectedTaskIds(new Set());
        setConfirmModal({ ...confirmModal, isOpen: false });
  };

  const handleBulkStatusChange = async (newStatus: TaskStatus) => {
      const ids = Array.from(selectedTaskIds);
      if (isFirebaseConfigured && db) {
          const batch = writeBatch(db);
          ids.forEach(id => batch.update(doc(db!, "tasks", id), { status: newStatus }));
          await batch.commit();
      } else saveLocalTasks(tasks.map(t => selectedTaskIds.has(t.id) ? { ...t, status: newStatus } : t));
      setSelectedTaskIds(new Set());
  };

  const handleBulkMoveToSection = async (sectionId: string | null) => {
      const ids = Array.from(selectedTaskIds);
      if (isFirebaseConfigured && db) {
          const batch = writeBatch(db);
          ids.forEach(id => {
              const ref = doc(db!, "tasks", id);
              batch.update(ref, { sectionId: sectionId });
          });
          await batch.commit();
      } else {
          saveLocalTasks(tasks.map(t => selectedTaskIds.has(t.id) ? { ...t, sectionId: sectionId || undefined } : t));
      }
      setSelectedTaskIds(new Set());
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const finalSectionId = targetSectionId || undefined;
    addTask(newTaskTitle, newTaskDesc, finalSectionId);
    handleClearInput();
  };

  const handleClearInput = () => {
      setNewTaskTitle(''); 
      setNewTaskDesc('');
      setTargetSectionId(null);
      if (newTaskInputRef.current) { newTaskInputRef.current.focus(); }
  };
  
  const handleAddToSection = (sectionId: string) => {
      setTargetSectionId(sectionId);
      if (newTaskInputRef.current) {
          newTaskInputRef.current.focus();
          newTaskInputRef.current.scrollIntoView({ behavior: 'smooth' });
      }
  };

  const generateAiTasks = async () => {
    if (!activeProjectId || !aiPrompt.trim() || !user) return;
    setIsAiLoading(true);
    try {
      const generated = await generateTasksFromInput(String(aiPrompt), String(activeProjectId));
      if (isFirebaseConfigured && db) {
          const promises = generated.map(t => addDoc(collection(db!, "tasks"), {
            userId: user.uid, projectId: activeProjectId || "", title: t.title || "Untitled", description: t.description || "",
            status: TaskStatus.TODO, priority: TaskPriority.MEDIUM, createdAt: Date.now()
          }));
          await Promise.all(promises);
      } else {
          const newTasks: Task[] = generated.map(t => ({
             id: generateId(), userId: user.uid, projectId: activeProjectId || "", title: t.title || "Untitled", description: t.description || "",
             status: TaskStatus.TODO, priority: TaskPriority.MEDIUM, createdAt: Date.now()
          }));
          saveLocalTasks([...tasks, ...newTasks]);
      }
      setAiPrompt(''); setAiModalOpen(false);
    } catch (error: any) { console.error(error); alert("Errore generazione task."); } finally { setIsAiLoading(false); }
  };

  // --- Drag & Drop ---
  const onProjectDragStart = (e: React.DragEvent, projId: string) => {
     e.dataTransfer.setData('projectId', projId); e.dataTransfer.setData('type', 'PROJECT'); e.dataTransfer.effectAllowed = 'move';
  };
  const handleProjectDrop = async (e: React.DragEvent, targetProjId: string) => {
      const sourceId = e.dataTransfer.getData('projectId');
      if (e.dataTransfer.getData('type') !== 'PROJECT' || sourceId === targetProjId) return;
      const newProjects = [...projects];
      const sourceIndex = newProjects.findIndex(p => p.id === sourceId);
      const targetIndex = newProjects.findIndex(p => p.id === targetProjId);
      if (sourceIndex < 0 || targetIndex < 0) return;
      const [moved] = newProjects.splice(sourceIndex, 1);
      newProjects.splice(targetIndex, 0, moved);
      const updatedProjects = newProjects.map((p, index) => ({ ...p, order: index }));
      setProjects(updatedProjects);
      if (isFirebaseConfigured && db) {
          const batch = writeBatch(db);
          updatedProjects.forEach(p => batch.update(doc(db!, "projects", p.id), { order: p.order }));
          await batch.commit();
      } else saveLocalProjects(updatedProjects);
  };

  const onDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedTaskId(taskId); e.dataTransfer.setData('type', 'TASK'); e.dataTransfer.effectAllowed = 'move';
  };
  const onDragOver = (e: React.DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; };
  
  const onDropToSection = (e: React.DragEvent, sectionId: string | undefined) => {
      e.preventDefault();
      if (draggedTaskId) {
          updateTask(draggedTaskId, { sectionId: sectionId || null });
          setDraggedTaskId(null);
      }
  };

  const onDropToSectionAndStatus = (e: React.DragEvent, sectionId: string | undefined | null, targetStatus: TaskStatus) => {
    e.preventDefault();
    e.stopPropagation();
    if (draggedTaskId) {
        updateTask(draggedTaskId, { sectionId: sectionId || null, status: targetStatus });
        setDraggedTaskId(null);
    }
  };

  const onDropToStatus = (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    if (draggedTaskId) {
      updateTask(draggedTaskId, { status: targetStatus });
      setDraggedTaskId(null);
    }
  };

  const toggleGroup = (key: string) => setCollapsedGroups(prev => ({...prev, [key]: !prev[key]}));
  const toggleSection = (id: string) => {
      const newSet = new Set(collapsedSections);
      if (newSet.has(id)) newSet.delete(id); else newSet.add(id);
      setCollapsedSections(newSet);
  };
  const toggleSectionStatus = (secId: string, status: string) => {
      const key = `${secId}-${status}`;
      setSectionStatusCollapsed(prev => ({...prev, [key]: !isSectionStatusCollapsed(secId, status)}));
  };
  const isSectionStatusCollapsed = (secId: string, status: string) => {
      const key = `${secId}-${status}`;
      if (sectionStatusCollapsed[key] !== undefined) return sectionStatusCollapsed[key];
      return status === TaskStatus.DONE;
  };

  // --- Rendering Helpers ---
  const activeTasks = useMemo(() => {
    const priorityWeight = { [TaskPriority.HIGH]: 3, [TaskPriority.MEDIUM]: 2, [TaskPriority.LOW]: 1 };
    const queryStr = searchQuery.trim().toLowerCase();
    return tasks.filter(t => {
            if (t.projectId !== activeProjectId || t.deletedAt) return false;
            if (!queryStr) return true;
            return (t.title.toLowerCase().includes(queryStr) || (t.description && t.description.toLowerCase().includes(queryStr)));
        }).sort((a, b) => {
            const pDiff = priorityWeight[b.priority] - priorityWeight[a.priority];
            if (pDiff !== 0) return pDiff;
            return a.title.localeCompare(b.title);
        });
  }, [tasks, activeProjectId, searchQuery]);

  const activeProject = useMemo(() => projects.find(p => p.id === activeProjectId), [projects, activeProjectId]);

  const cycleStatus = (task: Task) => {
    const map: Record<TaskStatus, TaskStatus> = { [TaskStatus.TODO]: TaskStatus.TEST, [TaskStatus.TEST]: TaskStatus.DONE, [TaskStatus.DONE]: TaskStatus.TODO };
    updateTask(task.id, { status: map[task.status] });
  };
  const cyclePriority = (task: Task) => {
    const map: Record<TaskPriority, TaskPriority> = { [TaskPriority.LOW]: TaskPriority.MEDIUM, [TaskPriority.MEDIUM]: TaskPriority.HIGH, [TaskPriority.HIGH]: TaskPriority.LOW };
    updateTask(task.id, { priority: map[task.priority] });
  };

  const saveEditedTask = (e: React.FormEvent) => {
    e.preventDefault(); if (!editingTask || !editingTask.title.trim()) return;
    const { id, ...data } = editingTask; updateTask(id, data); setEditingTask(null);
  };

  if (authLoading) return <div className="flex items-center justify-center min-h-screen bg-background text-primary"><Loader2 className="animate-spin" size={48} /></div>;
  if (!user) return <LoginScreen onMockLogin={handleMockLogin} />;

  const hasSections = activeProject?.sections && activeProject.sections.length > 0;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-textMain font-sans selection:bg-primary/30">
      
      <Sidebar 
          isSidebarOpen={isSidebarOpen} setIsSidebarOpen={setIsSidebarOpen}
          projects={projects} activeProjectId={activeProjectId} setActiveProjectId={setActiveProjectId}
          onAddProject={addProject} newProjectInput={newProjectInput} setNewProjectInput={setNewProjectInput}
          onDeleteProject={deleteProject} user={user} isFirebaseConfigured={isFirebaseConfigured}
          theme={theme} toggleTheme={toggleTheme} onOpenSettings={() => setIsSettingsOpen(true)} onLogout={handleLogout}
          onDragStart={onProjectDragStart} onDrop={handleProjectDrop}
      />

      <main className="flex-1 flex flex-col min-w-0 bg-background relative transition-colors duration-300">
        
        {dbError && (
          <div className="bg-red-500/10 border-b border-red-500/20 px-4 py-2 flex items-center gap-3 text-red-400 text-xs font-medium animate-in slide-in-from-top-2">
            <ShieldAlert size={16} className="shrink-0" />
            <div className="flex-1">{dbError}</div>
          </div>
        )}

        {/* Header */}
        <header className="h-16 border-b border-border flex items-center justify-between px-4 bg-background/80 backdrop-blur-md sticky top-0 z-50 shrink-0 gap-4 transition-colors duration-300">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {!isSidebarOpen && (
              <button onClick={() => setIsSidebarOpen(true)} className="p-2 text-textMuted hover:bg-surfaceHighlight rounded-lg">
                <Menu size={20} />
              </button>
            )}
            
            {/* Project Switcher Logic omitted for brevity, keeping existing structure */}
            {!isSidebarOpen && projects.length > 0 ? (
                <div className="relative z-50">
                    <button onClick={() => setIsProjectMenuOpen(!isProjectMenuOpen)} className="flex items-center gap-3 px-1 py-1 rounded-lg hover:bg-surfaceHighlight/50 transition-colors group">
                        <div className="w-8 h-8 bg-gradient-to-br from-primary to-purple-600 rounded-lg shadow-sm flex items-center justify-center text-white font-bold text-xs">
                             {activeProject?.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div className="flex flex-col items-start">
                            <span className="text-xs text-textMuted font-medium leading-none mb-0.5">Progetto</span>
                            <div className="flex items-center gap-2">
                                <span className="font-bold text-lg text-textMain leading-none truncate max-w-[200px]">{activeProject?.name}</span>
                                <ChevronDown size={14} className={`text-textMuted transition-transform ${isProjectMenuOpen ? 'rotate-180' : ''}`} />
                            </div>
                        </div>
                    </button>
                    {isProjectMenuOpen && (
                        <>
                            <div className="fixed inset-0 z-20" onClick={() => setIsProjectMenuOpen(false)}></div>
                            <div className="absolute top-full left-0 mt-2 w-72 bg-surface border border-border rounded-xl shadow-2xl p-2 z-30 flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-100 origin-top-left">
                                 {projects.map(p => (
                                     <button key={p.id} onClick={() => { setActiveProjectId(p.id); setIsProjectMenuOpen(false); }} className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center justify-between group/item ${activeProjectId === p.id ? 'bg-primary/10 text-primary border border-primary/20' : 'text-textMain hover:bg-surfaceHighlight'}`}>
                                         <span className="truncate">{p.name}</span>
                                         {activeProjectId === p.id && <Check size={14} className="text-primary"/>}
                                     </button>
                                 ))}
                            </div>
                        </>
                    )}
                </div>
            ) : (
                activeProject && editingProjectName !== null ? (
                   <form className="flex-1 max-w-md flex gap-2" onSubmit={(e) => { e.preventDefault(); renameProject(editingProjectName); }}>
                     <input autoFocus type="text" value={editingProjectName} onChange={(e) => setEditingProjectName(e.target.value)} onBlur={() => renameProject(editingProjectName)} className="bg-input border border-primary rounded px-2 py-1 text-textMain font-bold text-lg w-full outline-none" />
                   </form>
                ) : (
                  <div className="group flex items-center gap-3 overflow-hidden min-w-0">
                    <h1 className="text-xl font-bold text-textMain truncate">{activeProject?.name || (projects.length > 0 ? "Seleziona un progetto" : "Crea un progetto")}</h1>
                    {activeProject && <button onClick={() => setEditingProjectName(activeProject.name)} className="opacity-0 group-hover:opacity-100 p-1 text-textMuted hover:text-primary transition-all shrink-0"><Pencil size={16} /></button>}
                  </div>
                )
            )}
          </div>

          {activeProject && (
            <>
               {viewMode === 'LIST' && hasSections && (
                 <div className="hidden md:flex items-center gap-2 relative">
                    <button onClick={() => setIsContainerFilterOpen(!isContainerFilterOpen)} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg border text-xs font-medium transition-all ${selectedContainerIds.size > 0 ? 'bg-primary/20 border-primary/40 text-primary' : 'bg-input border-border/50 text-textMuted hover:text-textMain'}`}>
                        <Filter size={14} /> {selectedContainerIds.size > 0 ? `${selectedContainerIds.size} Filtri` : 'Tutti i container'} <ChevronDown size={12} />
                    </button>
                    {isContainerFilterOpen && (
                        <>
                         <div className="fixed inset-0 z-20" onClick={() => setIsContainerFilterOpen(false)}></div>
                         <div className="absolute top-full left-0 mt-2 w-64 bg-surface border border-border rounded-xl shadow-2xl p-2 z-30 flex flex-col gap-2 animate-in fade-in zoom-in-95 origin-top-left">
                             <div className="relative">
                                <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-textMuted" size={12} />
                                <input autoFocus type="text" value={containerDropdownSearch} onChange={(e) => setContainerDropdownSearch(e.target.value)} placeholder="Cerca container..." className="w-full bg-input border border-borderHighlight rounded-lg pl-7 pr-2 py-1.5 text-xs text-textMain focus:border-primary focus:outline-none" />
                             </div>
                             <div className="max-h-48 overflow-y-auto custom-scrollbar space-y-1">
                                {(activeProject.sections || []).filter(s => s.name.toLowerCase().includes(containerDropdownSearch.toLowerCase())).map(s => (
                                    <button key={s.id} onClick={() => toggleContainerSelection(s.id)} className="w-full text-left px-2 py-1.5 rounded hover:bg-surfaceHighlight text-xs text-textMain flex items-center gap-2 group/item">
                                        <div className={`transition-colors ${selectedContainerIds.has(s.id) ? 'text-primary' : 'text-textMuted group-hover/item:text-textMain'}`}>{selectedContainerIds.has(s.id) ? <CheckSquare size={14}/> : <Square size={14}/>}</div>
                                        <span className="truncate flex-1">{s.name}</span>
                                    </button>
                                ))}
                             </div>
                             {selectedContainerIds.size > 0 && <button onClick={() => setSelectedContainerIds(new Set())} className="text-xs text-center py-1 text-textMuted hover:text-textMain border-t border-border pt-2">Deseleziona tutto</button>}
                         </div>
                        </>
                    )}
                 </div>
               )}
              <div className="relative w-64 hidden xl:block shrink-0 mx-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" size={16} />
                  <input ref={searchInputRef} type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Cerca task..." className="w-full bg-input border border-border rounded-lg pl-9 pr-12 py-1.5 text-sm text-textMain focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-all placeholder:text-textMuted" />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 pointer-events-none">
                     {!searchQuery ? <span className="text-[10px] text-textMuted border border-border rounded px-1.5 py-0.5 font-mono flex items-center gap-0.5"><span className="text-[10px] font-bold">Alt</span> K</span> : <button onClick={() => setSearchQuery('')} className="text-textMuted hover:text-textMain pointer-events-auto"><X size={14} /></button>}
                  </div>
              </div>
            </>
          )}

          <div className="flex items-center gap-2 bg-input p-1 rounded-lg border border-border shrink-0 ml-2">
            {viewMode === 'LIST' && hasSections && (
                <div className="flex bg-surfaceHighlight rounded mr-2 p-0.5">
                    <button onClick={() => setGroupByContainer(true)} className={`p-1 rounded text-[10px] font-bold transition-all ${groupByContainer ? 'bg-primary text-white' : 'text-textMuted hover:text-textMain'}`}><Layers size={14}/></button>
                    <button onClick={() => setGroupByContainer(false)} className={`p-1 rounded text-[10px] font-bold transition-all ${!groupByContainer ? 'bg-primary text-white' : 'text-textMuted hover:text-textMain'}`}><ListTodo size={14}/></button>
                </div>
            )}
            <button onClick={() => setViewMode('LIST')} className={`p-1.5 rounded-md transition-all ${viewMode === 'LIST' ? 'bg-surfaceHighlight text-textMain shadow-sm border border-border/50' : 'text-textMuted hover:text-textMain'}`}><LayoutList size={18} /></button>
            <button onClick={() => setViewMode('KANBAN')} className={`p-1.5 rounded-md transition-all ${viewMode === 'KANBAN' ? 'bg-surfaceHighlight text-textMain shadow-sm border border-border/50' : 'text-textMuted hover:text-textMain'}`}><KanbanIcon size={18} /></button>
          </div>
        </header>

        <div className="flex-1 overflow-x-hidden overflow-y-auto p-4 md:p-6 custom-scrollbar pb-24">
           {activeProject && (
             <div className="max-w-5xl mx-auto relative bg-surface border border-border rounded-xl shadow-lg dark:shadow-blue-900/5 p-2 mb-6 transition-all duration-300">
               <form onSubmit={handleQuickAdd} className="flex flex-col gap-2">
                 <div className="flex items-center gap-2">
                     <div className="flex-1 flex items-center bg-input border border-transparent focus-within:border-primary/50 rounded-lg px-3 transition-all relative">
                         {targetSectionId && (
                             <span className="flex items-center gap-1 bg-primary/20 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full mr-2 shrink-0 select-none">
                                 In: {activeProject.sections?.find(s => s.id === targetSectionId)?.name || '...'}
                                 <button type="button" onClick={() => setTargetSectionId(null)} className="hover:text-textMain"><X size={10}/></button>
                             </span>
                         )}
                         <input ref={newTaskInputRef} type="text" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') handleQuickAdd(e); }} placeholder="Nuovo Task..." className="flex-1 bg-transparent border-none py-2 text-textMain placeholder-textMuted focus:outline-none text-sm font-medium h-9" />
                     </div>
                     <div className="flex items-center gap-1">
                         <button type="button" onClick={() => setShowTaskDescInput(!showTaskDescInput)} className={`p-2 rounded-lg transition-colors flex items-center justify-center ${showTaskDescInput ? 'bg-surfaceHighlight text-textMain' : 'text-textMuted hover:text-textMain hover:bg-surfaceHighlight'}`}><FileText size={16} /></button>
                         {(newTaskTitle || newTaskDesc) && <button type="button" onClick={handleClearInput} className="p-2 text-textMuted hover:text-textMain hover:bg-surfaceHighlight rounded-lg transition-colors"><Eraser size={16} /></button>}
                         <button type="button" onClick={() => setAiModalOpen(true)} className="p-2 text-purple-400 hover:bg-purple-500/10 rounded-lg transition-colors"><Sparkles size={16} /></button>
                         <button type="submit" disabled={!newTaskTitle.trim()} className="bg-primary hover:bg-blue-600 text-white p-2 rounded-lg transition-colors disabled:opacity-50 shadow-md flex items-center justify-center"><Plus size={20} /></button>
                     </div>
                 </div>
                 {showTaskDescInput && (
                     <div className="animate-in slide-in-from-top-2">
                        <textarea id="newTaskDesc" value={newTaskDesc} onChange={(e) => setNewTaskDesc(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleQuickAdd(e); } }} placeholder="Note aggiuntive..." rows={2} className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm text-textMain placeholder-textMuted focus:outline-none focus:border-borderHighlight resize-none" />
                     </div>
                 )}
               </form>
             </div>
           )}

           <TaskViews 
                viewMode={viewMode}
                activeTasks={activeTasks}
                activeProject={activeProject || null}
                selectedTaskIds={selectedTaskIds}
                groupByContainer={groupByContainer}
                selectedContainerIds={selectedContainerIds}
                collapsedGroups={collapsedGroups}
                collapsedSections={collapsedSections}
                toggleGroup={toggleGroup}
                toggleSection={toggleSection}
                toggleSectionStatus={toggleSectionStatus}
                isSectionStatusCollapsed={isSectionStatusCollapsed}
                editingSectionId={editingSectionId}
                setEditingSectionId={setEditingSectionId}
                newSectionName={newSectionName}
                setNewSectionName={setNewSectionName}
                renameSection={renameSection}
                deleteSection={deleteSection}
                addSection={addSection}
                handleAddToSection={handleAddToSection}
                onDragStart={onDragStart}
                onDragOver={onDragOver}
                onDropToStatus={onDropToStatus}
                onDropToSection={onDropToSection}
                onDropToSectionAndStatus={onDropToSectionAndStatus}
                onToggleSelection={toggleTaskSelection}
                cycleStatus={cycleStatus}
                cyclePriority={cyclePriority}
                onUpdateTitle={(t, val) => updateTask(t.id, { title: val })}
                onUpdateDescription={(t, val) => updateTask(t.id, { description: val })}
                onEdit={setEditingTask}
                onDelete={deleteTask}
           />
        </div>
        
        {selectedTaskIds.size > 0 && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-surfaceHighlight/90 backdrop-blur-md border border-border rounded-2xl shadow-2xl p-2 px-4 flex items-center gap-3 animate-in slide-in-from-bottom-6 z-40 max-w-[90vw] no-drag">
              <div className="flex items-center gap-2 border-r border-border pr-3 mr-1">
                  <div className="bg-primary text-white text-xs font-bold rounded-md w-6 h-6 flex items-center justify-center">{selectedTaskIds.size}</div>
                  <span className="text-xs font-medium text-textMain hidden sm:inline">Selezionati</span>
              </div>
              <button onClick={handleBulkCopy} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-textMain hover:bg-surface rounded-lg transition-colors"><Copy size={14} /><span className="hidden sm:inline">Copia</span></button>
              <div className="h-6 w-px bg-border"></div>
              <div className="relative group">
                  <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-textMain hover:bg-surface rounded-lg transition-colors"><ListTodo size={14} /><span className="hidden sm:inline">Stato</span><ChevronUp size={12} className="text-textMuted" /></button>
                  <div className="absolute bottom-full left-0 pb-2 w-32 hidden group-hover:block animate-in fade-in zoom-in-95 z-50">
                      <div className="bg-surface border border-border rounded-lg shadow-xl overflow-hidden">
                        <button onClick={() => handleBulkStatusChange(TaskStatus.TODO)} className="w-full text-left px-3 py-2 text-xs hover:bg-surfaceHighlight text-textMain flex items-center gap-2"><Circle size={10}/> Da Fare</button>
                        <button onClick={() => handleBulkStatusChange(TaskStatus.TEST)} className="w-full text-left px-3 py-2 text-xs hover:bg-surfaceHighlight text-orange-400 flex items-center gap-2"><Clock size={10}/> Test</button>
                        <button onClick={() => handleBulkStatusChange(TaskStatus.DONE)} className="w-full text-left px-3 py-2 text-xs hover:bg-surfaceHighlight text-green-400 flex items-center gap-2"><CheckCircle2 size={10}/> Fatto</button>
                      </div>
                  </div>
              </div>
              <div className="h-6 w-px bg-border"></div>
              {hasSections && (
                  <>
                    <div className="relative group">
                        <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-textMain hover:bg-surface rounded-lg transition-colors"><FolderPlus size={14} /><span className="hidden sm:inline">Sposta</span><ChevronUp size={12} className="text-textMuted" /></button>
                        <div className="absolute bottom-full left-0 pb-2 w-48 hidden group-hover:block animate-in fade-in zoom-in-95 z-50">
                            <div className="bg-surface border border-border rounded-lg shadow-xl overflow-hidden max-h-64 overflow-y-auto custom-scrollbar">
                              <button onClick={() => handleBulkMoveToSection(null)} className="w-full text-left px-3 py-2 text-xs hover:bg-surfaceHighlight text-textMuted border-b border-border flex items-center gap-2"><LayoutTemplate size={12}/> Nessun Container</button>
                              {activeProject?.sections?.map(s => (
                                  <button key={s.id} onClick={() => handleBulkMoveToSection(s.id)} className="w-full text-left px-3 py-2 text-xs hover:bg-surfaceHighlight text-textMain flex items-center gap-2"><FolderPlus size={12}/> {s.name}</button>
                              ))}
                            </div>
                        </div>
                    </div>
                    <div className="h-6 w-px bg-border"></div>
                  </>
              )}
              <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); requestBulkDelete(); }} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"><Trash2 size={14} /><span className="hidden sm:inline">Elimina</span></button>
              <button onClick={() => setSelectedTaskIds(new Set())} className="ml-2 text-textMuted hover:text-textMain"><X size={16} /></button>
          </div>
        )}

        {/* Modals */}
        <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} onSave={saveConfig} dataToBackup={{ projects, tasks }} userId={user?.uid} />
        {confirmModal.isOpen && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-surface border border-border rounded-xl shadow-2xl p-6 w-full max-w-sm animate-in fade-in zoom-in-95">
                    <div className="flex flex-col items-center text-center mb-6">
                        <div className="w-12 h-12 bg-red-500/20 text-red-500 rounded-full flex items-center justify-center mb-3"><Trash2 size={24} /></div>
                        <h3 className="text-lg font-bold text-textMain mb-1">Sei sicuro?</h3>
                        <p className="text-sm text-textMuted">Stai per eliminare <strong>{confirmModal.count}</strong> task. Questa azione non può essere annullata.</p>
                    </div>
                    <div className="flex gap-3">
                        <button onClick={() => setConfirmModal({...confirmModal, isOpen: false})} className="flex-1 py-2.5 bg-surfaceHighlight hover:bg-border text-textMuted rounded-lg text-sm font-medium transition-colors">Annulla</button>
                        <button onClick={confirmModal.onConfirm} className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-bold transition-colors">Elimina</button>
                    </div>
                </div>
            </div>
        )}
        {isSectionModalOpen && (
            <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-surface border border-border rounded-2xl w-full max-w-sm shadow-2xl animate-in fade-in zoom-in-95">
                    <div className="p-4 border-b border-border flex justify-between items-center bg-surfaceHighlight rounded-t-2xl">
                        <h3 className="font-bold text-textMain flex items-center gap-2"><FolderPlus size={18} className="text-primary" /> Nuova Sezione</h3>
                        <button onClick={() => setIsSectionModalOpen(false)} className="text-textMuted hover:text-textMain transition-colors"><X size={18} /></button>
                    </div>
                    <form onSubmit={handleCreateSection} className="p-4 flex flex-col gap-4">
                        <div>
                            <label className="block text-xs font-bold text-textMuted uppercase mb-1.5">Nome Sezione</label>
                            <input autoFocus type="text" value={sectionModalName} onChange={(e) => setSectionModalName(e.target.value)} placeholder="Es. Backlog, Sprint 1, Marketing..." className="w-full bg-input border border-border rounded-lg p-2.5 text-sm text-textMain focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/50" />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <button type="button" onClick={() => setIsSectionModalOpen(false)} className="px-3 py-2 text-xs font-medium text-textMuted hover:text-textMain hover:bg-surfaceHighlight rounded-lg transition-colors">Annulla</button>
                            <button type="submit" disabled={!sectionModalName.trim()} className="px-4 py-2 bg-primary hover:bg-blue-600 text-white text-xs font-bold rounded-lg transition-all shadow-lg shadow-blue-900/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"><Plus size={14} /> Crea Sezione</button>
                        </div>
                    </form>
                </div>
            </div>
        )}
        {aiModalOpen && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-surface border border-border rounded-2xl w-full max-w-lg shadow-2xl animate-fade-in">
              <div className="p-5 border-b border-border flex justify-between items-center">
                 <h2 className="text-lg font-bold text-textMain flex items-center gap-2"><Sparkles size={20} className="text-purple-500" /> Assistente AI</h2>
                 <button onClick={() => setAiModalOpen(false)} className="text-textMuted hover:text-textMain"><X size={20}/></button>
              </div>
              <div className="p-5">
                <p className="text-textMuted text-sm mb-4">Descrivi cosa vuoi realizzare (es. "Voglio una landing page con form di contatto e footer") e l'AI genererà i task necessari.</p>
                <textarea value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} placeholder="Descrivi il tuo obiettivo qui..." className="w-full h-32 bg-input border border-border rounded-xl p-3 text-textMain focus:outline-none focus:border-purple-500 resize-none text-sm"></textarea>
                <div className="mt-4 flex justify-end gap-3">
                  <button onClick={() => setAiModalOpen(false)} className="px-4 py-2 text-sm text-textMuted hover:text-textMain transition-colors">Annulla</button>
                  <button onClick={generateAiTasks} disabled={isAiLoading || !aiPrompt.trim()} className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium rounded-lg flex items-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                    {isAiLoading ? <><Loader2 className="animate-spin" size={16} />Generazione...</> : <><Sparkles size={16} />Genera Task</>}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        {editingTask && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
             <div className="bg-surface border border-border rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh]">
                <div className="p-4 border-b border-border flex justify-between items-center">
                  <h3 className="font-bold text-textMain">Modifica Task Completo</h3>
                  <button onClick={() => setEditingTask(null)} className="text-textMuted hover:text-textMain"><X size={20}/></button>
                </div>
                <div className="p-4 overflow-y-auto flex-1 custom-scrollbar">
                   <form id="editTaskForm" onSubmit={saveEditedTask} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-textMuted mb-1">TITOLO TASK</label>
                        <textarea value={editingTask.title} onChange={(e) => setEditingTask({...editingTask, title: e.target.value})} className="w-full bg-input border border-border rounded-lg p-3 text-textMain focus:outline-none focus:border-primary min-h-[60px] resize-y" placeholder="Titolo..." />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-textMuted mb-1">NOTE AGGIUNTIVE</label>
                        <textarea value={editingTask.description || ''} onChange={(e) => setEditingTask({...editingTask, description: e.target.value})} className="w-full bg-input border border-border rounded-lg p-3 text-textMain focus:outline-none focus:border-primary min-h-[120px] resize-y" placeholder="Dettagli tecnici..." />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-textMuted mb-1">STATO</label>
                            <div className="flex flex-col gap-2">
                            {[TaskStatus.TODO, TaskStatus.TEST, TaskStatus.DONE].map(status => (
                                <button type="button" key={status} onClick={() => setEditingTask({...editingTask, status})} className={`px-3 py-2 rounded-lg text-xs font-medium border text-left transition-all flex items-center justify-between ${editingTask.status === status ? 'bg-primary/20 border-primary text-primary' : 'bg-surfaceHighlight border-border text-textMuted hover:bg-border'}`}>{status}{editingTask.status === status && <CheckCircle2 size={14}/>}</button>
                            ))}
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-textMuted mb-1">PRIORITÀ</label>
                            <div className="flex flex-col gap-2">
                            {[TaskPriority.LOW, TaskPriority.MEDIUM, TaskPriority.HIGH].map(p => (
                                <button type="button" key={p} onClick={() => setEditingTask({...editingTask, priority: p})} className={`px-3 py-2 rounded-lg text-xs font-medium border text-left transition-all flex items-center justify-between ${editingTask.priority === p ? 'bg-surfaceHighlight border-textMuted text-textMain' : 'bg-surfaceHighlight border-border text-textMuted hover:bg-border'}`}>{p}{editingTask.priority === p && <CheckCircle2 size={14}/>}</button>
                            ))}
                            </div>
                          </div>
                      </div>
                   </form>
                </div>
                <div className="p-4 border-t border-border flex justify-end gap-3 bg-surfaceHighlight rounded-b-2xl">
                   <button type="button" onClick={() => setEditingTask(null)} className="px-4 py-2 text-sm text-textMuted hover:text-textMain">Annulla</button>
                   <button form="editTaskForm" type="submit" className="bg-primary hover:bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2"><Save size={16} /> Salva Modifiche</button>
                </div>
             </div>
          </div>
        )}
      </main>
    </div>
  );
}
