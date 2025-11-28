
import React from 'react';
import { ChevronRight, ChevronDown, LayoutTemplate, FolderPlus, Plus, Pencil, Trash2 } from 'lucide-react';
import { Task, TaskStatus, Project, ViewMode } from '../types';
import { SmoothCollapse } from './Shared';
import { TaskItem } from './TaskItem';

interface TaskViewsProps {
  viewMode: ViewMode;
  activeTasks: Task[];
  activeProject: Project | null;
  selectedTaskIds: Set<string>;
  
  groupByContainer: boolean;
  selectedContainerIds: Set<string>;
  
  collapsedGroups: Record<string, boolean>;
  collapsedSections: Set<string>;
  
  toggleGroup: (key: string) => void;
  toggleSection: (id: string) => void;
  toggleSectionStatus: (secId: string, status: string) => void;
  isSectionStatusCollapsed: (secId: string, status: string) => boolean;

  editingSectionId: string | null;
  setEditingSectionId: (id: string | null) => void;
  newSectionName: string;
  setNewSectionName: (name: string) => void;
  renameSection: (id: string, name: string) => void;
  deleteSection: (id: string) => void;
  addSection: () => void;
  handleAddToSection: (id: string) => void;

  onDragStart: (e: React.DragEvent, taskId: string) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDropToStatus: (e: React.DragEvent, status: TaskStatus) => void;
  onDropToSection: (e: React.DragEvent, sectionId: string | undefined) => void;
  onDropToSectionAndStatus: (e: React.DragEvent, sectionId: string | undefined | null, status: TaskStatus) => void;

  onToggleSelection: (id: string) => void;
  cycleStatus: (task: Task) => void;
  cyclePriority: (task: Task) => void;
  onUpdateTitle: (task: Task, val: string) => void;
  onUpdateDescription: (task: Task, val: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (taskId: string) => void;
}

export const TaskViews: React.FC<TaskViewsProps> = (props) => {
    const { 
        viewMode, activeTasks, activeProject, selectedContainerIds, groupByContainer,
        collapsedGroups, toggleGroup,
        collapsedSections, toggleSection,
        editingSectionId, setEditingSectionId, newSectionName, setNewSectionName, renameSection, deleteSection,
        isSectionStatusCollapsed, toggleSectionStatus,
        handleAddToSection, addSection,
        onDragOver, onDropToStatus, onDropToSection, onDropToSectionAndStatus,
        selectedTaskIds, onToggleSelection, cycleStatus, cyclePriority, onUpdateTitle, onUpdateDescription, onEdit, onDelete, onDragStart
    } = props;

    const hasSections = activeProject?.sections && activeProject.sections.length > 0;

    const renderKanbanColumn = (status: TaskStatus, title: string, colorClass: string, borderColorClass: string) => {
        const colTasks = activeTasks.filter(t => t.status === status);
        return (
          <div className="flex-1 min-w-[300px] flex flex-col h-full bg-surfaceHighlight/50 rounded-xl border border-border/50 transition-colors" onDragOver={onDragOver} onDrop={(e) => onDropToStatus(e, status)}>
            <div className={`p-4 border-b ${borderColorClass} flex items-center justify-between sticky top-0 bg-surface/90 backdrop-blur-md rounded-t-xl z-10`}>
              <div className="flex items-center gap-2"><h3 className={`font-bold ${colorClass} text-sm uppercase tracking-wide`}>{title}</h3></div>
              <span className="text-xs font-mono text-textMuted bg-input px-2 py-0.5 rounded-md border border-border">{colTasks.length}</span>
            </div>
            <div className="p-3 overflow-y-auto flex-1 space-y-3 custom-scrollbar">
              {colTasks.map(task => (
                <TaskItem key={task.id} task={task} viewMode="KANBAN" isSelected={selectedTaskIds.has(task.id)} onToggleSelection={() => onToggleSelection(task.id)} onCycleStatus={cycleStatus} onCyclePriority={cyclePriority} onUpdateTitle={onUpdateTitle} onUpdateDescription={onUpdateDescription} onEdit={onEdit} onDelete={onDelete} onDragStart={onDragStart} />
              ))}
              {colTasks.length === 0 && <div className="h-24 border-2 border-dashed border-border rounded-lg flex items-center justify-center text-textMuted text-xs pointer-events-none">Trascina qui i task</div>}
            </div>
          </div>
        );
    };

    if (viewMode === 'KANBAN') {
        return (
             <div className="h-full flex gap-4 overflow-x-auto pb-4 snap-x">
               {renderKanbanColumn(TaskStatus.TODO, 'Da Fare', 'text-textMain', 'border-borderHighlight')}
               {renderKanbanColumn(TaskStatus.TEST, 'Da Testare', 'text-orange-400', 'border-orange-600')}
               {renderKanbanColumn(TaskStatus.DONE, 'Completati', 'text-green-400', 'border-green-600')}
             </div>
        );
    }

    // LIST VIEW
    if (!hasSections || !groupByContainer) {
        // --- CLASSIC STATUS VIEW ---
        const groups = [
            { status: TaskStatus.TODO, label: 'DA FARE', color: 'text-textMain', border: 'border-textMuted' },
            { status: TaskStatus.TEST, label: 'DA TESTARE', color: 'text-orange-400', border: 'border-orange-700' },
            { status: TaskStatus.DONE, label: 'COMPLETATO', color: 'text-green-400', border: 'border-green-700' }
        ];
        return (
          <div className="max-w-5xl mx-auto pb-20">
            <div className="space-y-8">
                {groups.map(group => {
                const groupTasks = activeTasks.filter(t => t.status === group.status);
                const isCollapsed = collapsedGroups[group.status];
                return (
                    <div key={group.status} onDragOver={onDragOver} onDrop={(e) => onDropToStatus(e, group.status)} className="rounded-xl min-h-[50px]">
                    <h3 onClick={() => toggleGroup(group.status)} className={`text-sm font-bold ${group.color} uppercase tracking-wider mb-3 px-1 flex items-center gap-2 border-b ${group.border} pb-2 cursor-pointer hover:bg-surfaceHighlight/50 rounded-t transition-colors select-none`}>
                        {isCollapsed ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
                        {group.label} <span className="bg-surfaceHighlight text-textMuted px-2 py-0.5 rounded-full text-[10px] border border-border/50">{groupTasks.length}</span>
                    </h3>
                    <SmoothCollapse isOpen={!isCollapsed}>
                        <div className="space-y-2">
                            {groupTasks.map(task => (
                            <TaskItem key={task.id} task={task} viewMode="LIST" isSelected={selectedTaskIds.has(task.id)} onToggleSelection={() => onToggleSelection(task.id)} onCycleStatus={cycleStatus} onCyclePriority={cyclePriority} onUpdateTitle={onUpdateTitle} onUpdateDescription={onUpdateDescription} onEdit={onEdit} onDelete={onDelete} onDragStart={onDragStart} />
                            ))}
                            {groupTasks.length === 0 && <div className="text-textMuted text-xs italic p-4 text-center border border-dashed border-border rounded-lg">Nessun task in questa lista.</div>}
                        </div>
                    </SmoothCollapse>
                    </div>
                );
                })}
            </div>
            {!hasSections && (
                <div className="pt-8 border-t border-border flex justify-center mt-8">
                     <button onClick={addSection} className="flex items-center gap-2 px-4 py-2 bg-surfaceHighlight hover:bg-primary/20 hover:text-primary rounded-lg text-sm text-textMuted transition-colors border border-dashed border-borderHighlight">
                         <LayoutTemplate size={16} /> Attiva vista a Sezioni (Container)
                     </button>
                </div>
            )}
          </div>
        );
    } else {
        // --- SECTIONS VIEW ---
        const sections = (activeProject!.sections || []).filter(s => 
            selectedContainerIds.size === 0 || selectedContainerIds.has(s.id)
        );

        const showUncategorized = selectedContainerIds.size === 0;
        const uncategorizedTasks = activeTasks.filter(t => !t.sectionId || !activeProject!.sections?.find(s => s.id === t.sectionId));
        
        return (
            <div className="max-w-5xl mx-auto pb-20">
                <div className="space-y-6">
                    {/* 1. SECTIONS */}
                    {sections.map(section => {
                        const sectionTasks = activeTasks.filter(t => t.sectionId === section.id);
                        const isEditing = editingSectionId === section.id;
                        const isCollapsed = collapsedSections.has(section.id);

                        return (
                            <div 
                                key={section.id}
                                onDragOver={onDragOver}
                                onDrop={(e) => onDropToSection(e, section.id)} 
                                className="rounded-xl min-h-[40px] border border-transparent hover:border-border/50 transition-colors"
                            >
                                <div className="flex items-center justify-between border-b border-border/50 pb-2 mb-3 select-none">
                                    <div className="flex items-center gap-2 cursor-pointer" onClick={() => toggleSection(section.id)}>
                                        <div className="p-1 rounded hover:bg-surfaceHighlight text-textMuted">
                                            {isCollapsed ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
                                        </div>
                                        {isEditing ? (
                                            <form onClick={e => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); renameSection(section.id, newSectionName); }}>
                                                <input 
                                                    autoFocus
                                                    type="text" 
                                                    value={newSectionName}
                                                    onChange={(e) => setNewSectionName(e.target.value)}
                                                    onBlur={() => renameSection(section.id, newSectionName)}
                                                    className="bg-input text-textMain px-2 py-1 rounded text-sm font-bold outline-none border border-primary"
                                                />
                                            </form>
                                        ) : (
                                            <h3 className="text-base font-bold text-textMain flex items-center gap-2">
                                                <FolderPlus size={16} className="text-textMuted" />
                                                {section.name}
                                            </h3>
                                        )}
                                        <span className="bg-surfaceHighlight text-textMuted px-2 py-0.5 rounded-full text-[10px] border border-border/50">{sectionTasks.length}</span>
                                    </div>
                                    <div className="flex items-center gap-1 opacity-50 hover:opacity-100 transition-opacity">
                                        <button onClick={() => { setEditingSectionId(section.id); setNewSectionName(section.name); }} className="p-1.5 hover:bg-surfaceHighlight rounded text-textMuted"><Pencil size={14}/></button>
                                        <button onClick={() => deleteSection(section.id)} className="p-1.5 hover:bg-red-900/30 hover:text-red-400 rounded text-textMuted"><Trash2 size={14}/></button>
                                    </div>
                                </div>

                                <SmoothCollapse isOpen={!isCollapsed}>
                                    <div className="space-y-4 pl-2">
                                        {[TaskStatus.TODO, TaskStatus.TEST, TaskStatus.DONE].map(status => {
                                            const tasksInStatus = sectionTasks.filter(t => t.status === status);
                                            if (tasksInStatus.length === 0) {
                                                if (sectionTasks.length === 0 && status === TaskStatus.TODO) {
                                                    return (
                                                         <div key={status} className="text-textMuted text-xs italic p-4 text-center border border-dashed border-border/50 rounded-lg">
                                                            Nessun task in questa sezione.
                                                        </div>
                                                    );
                                                }
                                                return null;
                                            }
                                            
                                            const isSubCollapsed = isSectionStatusCollapsed(section.id, status);
                                            const statusColor = {
                                                [TaskStatus.TODO]: 'border-textMuted text-textMuted',
                                                [TaskStatus.TEST]: 'border-orange-600 text-orange-400',
                                                [TaskStatus.DONE]: 'border-green-600 text-green-400'
                                            }[status];

                                            return (
                                                <div 
                                                    key={status}
                                                    onDragOver={onDragOver}
                                                    onDrop={(e) => onDropToSectionAndStatus(e, section.id, status)}
                                                    className={`pl-3 border-l-2 ${statusColor.split(' ')[0]}`}
                                                >
                                                    <div 
                                                        className={`text-[10px] font-bold ${statusColor.split(' ')[1]} uppercase tracking-wider mb-2 flex items-center gap-1 cursor-pointer select-none`}
                                                        onClick={() => toggleSectionStatus(section.id, status)}
                                                    >
                                                        {isSubCollapsed ? <ChevronRight size={12}/> : <ChevronDown size={12}/>}
                                                        {status} <span className="text-textMuted ml-1">({tasksInStatus.length})</span>
                                                    </div>
                                                    
                                                    <SmoothCollapse isOpen={!isSubCollapsed}>
                                                        <div className="space-y-2">
                                                            {tasksInStatus.map(task => (
                                                                <TaskItem key={task.id} task={task} viewMode="LIST" isSelected={selectedTaskIds.has(task.id)} onToggleSelection={() => onToggleSelection(task.id)} onCycleStatus={cycleStatus} onCyclePriority={cyclePriority} onUpdateTitle={onUpdateTitle} onUpdateDescription={onUpdateDescription} onEdit={onEdit} onDelete={onDelete} onDragStart={onDragStart} />
                                                            ))}
                                                        </div>
                                                    </SmoothCollapse>
                                                </div>
                                            );
                                        })}

                                        <button 
                                            onClick={() => handleAddToSection(section.id)}
                                            className="w-full py-2 flex items-center justify-center gap-2 text-xs text-textMuted hover:text-primary hover:bg-surfaceHighlight/50 rounded-lg border border-dashed border-border hover:border-primary/30 transition-all group mt-2"
                                        >
                                            <Plus size={14} className="group-hover:scale-110 transition-transform" /> Aggiungi task a {section.name}
                                        </button>
                                    </div>
                                </SmoothCollapse>
                            </div>
                        );
                    })}

                    {showUncategorized && uncategorizedTasks.length > 0 && (
                    <div 
                        onDragOver={onDragOver}
                        onDrop={(e) => onDropToSection(e, undefined)} 
                        className="rounded-xl min-h-[50px] mt-8 border border-transparent hover:border-border/50 transition-colors"
                    >
                         <div 
                             className="flex items-center justify-between border-b border-border/50 pb-2 mb-3 select-none cursor-pointer hover:bg-surfaceHighlight/50 rounded-t-lg px-2 transition-colors"
                             onClick={() => toggleSection('uncategorized')}
                         >
                             <div className="flex items-center gap-2">
                                <div className="p-1 rounded text-textMuted">
                                    {collapsedSections.has('uncategorized') ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
                                </div>
                                <h3 className="text-base font-bold text-textMuted flex items-center gap-2">
                                    <LayoutTemplate size={16} />
                                    Senza Sezione
                                </h3>
                                <span className="bg-surfaceHighlight text-textMuted px-2 py-0.5 rounded-full text-[10px] border border-border/50">{uncategorizedTasks.length}</span>
                             </div>
                        </div>

                        <SmoothCollapse isOpen={!collapsedSections.has('uncategorized')}>
                            <div className="space-y-4 pl-2">
                                {[TaskStatus.TODO, TaskStatus.TEST, TaskStatus.DONE].map(status => {
                                        const tasksInStatus = uncategorizedTasks.filter(t => t.status === status);
                                        if (tasksInStatus.length === 0) return null;
                                        
                                        const isSubCollapsed = isSectionStatusCollapsed('uncategorized', status);
                                        const statusColor = {
                                            [TaskStatus.TODO]: 'border-textMuted text-textMuted',
                                            [TaskStatus.TEST]: 'border-orange-600 text-orange-400',
                                            [TaskStatus.DONE]: 'border-green-600 text-green-400'
                                        }[status];

                                        return (
                                            <div 
                                                key={status} 
                                                onDragOver={onDragOver} 
                                                onDrop={(e) => onDropToSectionAndStatus(e, null, status)} 
                                                className={`pl-3 border-l-2 ${statusColor.split(' ')[0]}`}
                                            >
                                                <div 
                                                    className={`text-[10px] font-bold ${statusColor.split(' ')[1]} uppercase tracking-wider mb-2 flex items-center gap-1 cursor-pointer select-none`}
                                                    onClick={() => toggleSectionStatus('uncategorized', status)}
                                                >
                                                    {isSubCollapsed ? <ChevronRight size={12}/> : <ChevronDown size={12}/>}
                                                    {status} <span className="text-textMuted ml-1">({tasksInStatus.length})</span>
                                                </div>
                                                <SmoothCollapse isOpen={!isSubCollapsed}>
                                                    <div className="space-y-2">
                                                        {tasksInStatus.map(task => (
                                                        <TaskItem key={task.id} task={task} viewMode="LIST" isSelected={selectedTaskIds.has(task.id)} onToggleSelection={() => onToggleSelection(task.id)} onCycleStatus={cycleStatus} onCyclePriority={cyclePriority} onUpdateTitle={onUpdateTitle} onUpdateDescription={onUpdateDescription} onEdit={onEdit} onDelete={onDelete} onDragStart={onDragStart} />
                                                        ))}
                                                    </div>
                                                </SmoothCollapse>
                                            </div>
                                        )
                                })}
                            </div>
                        </SmoothCollapse>
                    </div>
                    )}

                    <div className="pt-8 border-t border-border flex justify-center">
                        <button onClick={addSection} className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-blue-600 text-white rounded-lg text-sm font-bold transition-colors shadow-lg shadow-blue-900/20">
                            <FolderPlus size={18} /> Aggiungi Nuova Sezione
                        </button>
                    </div>
                </div>
            </div>
        );
    }
};
