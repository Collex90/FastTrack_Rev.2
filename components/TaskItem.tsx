import React, { useState, useRef, useEffect } from 'react';
import { 
  CheckCircle2, 
  Circle, 
  Clock, 
  Trash2, 
  Pencil,
  Flag,
  AlertCircle,
  ArrowUpCircle,
  GripVertical,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Square,
  CheckSquare
} from 'lucide-react';
import { Task, TaskStatus, TaskPriority, ViewMode } from '../types';
import { SmoothCollapse } from './Shared';

export const PriorityBadge = ({ priority, onClick }: { priority: TaskPriority; onClick?: () => void }) => {
  const styles = {
    [TaskPriority.LOW]: 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-transparent dark:text-textMuted dark:border-transparent hover:bg-slate-200 dark:hover:bg-surfaceHighlight',
    [TaskPriority.MEDIUM]: 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-transparent dark:text-yellow-500 dark:border-transparent hover:bg-amber-100 dark:hover:bg-yellow-500/10',
    [TaskPriority.HIGH]: 'bg-red-50 text-red-700 border border-red-200 dark:bg-transparent dark:text-red-500 dark:border-transparent hover:bg-red-100 dark:hover:bg-red-500/10',
  };

  const icons = {
    [TaskPriority.LOW]: <Flag size={14} />,
    [TaskPriority.MEDIUM]: <AlertCircle size={14} />,
    [TaskPriority.HIGH]: <ArrowUpCircle size={14} />,
  };

  return (
    <button
      onClick={(e) => { e.stopPropagation(); onClick && onClick(); }}
      className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold transition-all ${styles[priority]} no-drag`}
      title={`Priorità: ${priority}`}
    >
      {icons[priority]}
      <span className="hidden sm:inline">{priority}</span>
    </button>
  );
};

export const StatusBadge = ({ status, onClick }: { status: TaskStatus; onClick?: () => void }) => {
  const styles = {
    [TaskStatus.TODO]: 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200 dark:bg-surfaceHighlight dark:text-textMuted dark:border-border dark:hover:bg-border',
    [TaskStatus.TEST]: 'bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100 dark:bg-orange-900/40 dark:text-orange-400 dark:border-orange-700/50 dark:hover:bg-orange-900/60',
    [TaskStatus.DONE]: 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100 dark:bg-green-900/30 dark:text-green-400 dark:border-green-700/50 dark:hover:bg-green-900/50',
  };

  const icons = {
    [TaskStatus.TODO]: <Circle size={14} className="mr-1.5" />,
    [TaskStatus.TEST]: <Clock size={14} className="mr-1.5" />,
    [TaskStatus.DONE]: <CheckCircle2 size={14} className="mr-1.5" />,
  };

  return (
    <button
      onClick={(e) => { e.stopPropagation(); onClick && onClick(); }}
      className={`flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${styles[status]} transition-all no-drag shadow-sm dark:shadow-none`}
    >
      {icons[status]}
      {status}
    </button>
  );
};

export const InlineEditableText = React.forwardRef<HTMLTextAreaElement, { 
  text: string; 
  isDone?: boolean; 
  onSave: (newText: string) => void;
  className?: string;
  placeholder?: string;
}>(({ 
  text, 
  isDone = false, 
  onSave,
  className = "",
  placeholder = ""
}, ref) => {
  const [value, setValue] = useState(text);
  const innerRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = (ref as React.RefObject<HTMLTextAreaElement>) || innerRef;

  useEffect(() => { setValue(text); }, [text]);

  const handleBlur = () => { if (value.trim() !== text) onSave(value); };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && isDone !== undefined) {
       e.preventDefault();
       textareaRef.current?.blur();
    }
  };

  const adjustHeight = () => {
     if(textareaRef.current) {
         textareaRef.current.style.height = 'auto';
         textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
     }
  };

  useEffect(() => { adjustHeight(); }, [value]);

  return (
    <textarea
      ref={textareaRef}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      draggable={true}
      onDragStart={(e) => { e.preventDefault(); e.stopPropagation(); }}
      className={`w-full bg-transparent border border-transparent rounded px-1 -ml-1 resize-none overflow-hidden focus:bg-input focus:border-borderHighlight focus:outline-none focus:ring-1 focus:ring-primary/50 transition-all whitespace-pre-wrap break-words cursor-text pointer-events-auto no-drag ${isDone ? 'text-textMuted line-through' : 'text-textMain'} ${className}`}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      rows={1}
      placeholder={placeholder}
    />
  );
});
InlineEditableText.displayName = 'InlineEditableText';

export const CollapsibleDescription = ({ text, onUpdate }: { text: string, onUpdate: (val: string) => void }) => {
    const [isOpen, setIsOpen] = useState(false);
    if (!text) return null;
    return (
        <div className="mt-0.5 w-full no-drag">
            {!isOpen && (
                <button 
                    onClick={() => setIsOpen(true)}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="flex items-center gap-1 text-[10px] text-textMuted hover:text-primary transition-colors select-none leading-none py-0.5"
                >
                    <ChevronDown size={12} />
                    Mostra note ({text.split('\n')[0].substring(0, 30)}...)
                </button>
            )}
            <SmoothCollapse isOpen={isOpen}>
                <div 
                    className="bg-input rounded p-2 border border-border w-full cursor-auto no-drag mt-1 shadow-sm"
                    onMouseDown={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                >
                    <button onClick={() => setIsOpen(false)} className="flex items-center gap-1 text-[10px] text-primary hover:text-blue-300 font-medium mb-1 select-none"><ChevronUp size={12} /> Nascondi note</button>
                    <InlineEditableText text={text} onSave={onUpdate} className="text-xs text-textMuted min-h-[60px]" placeholder="Aggiungi note..."/>
                </div>
            </SmoothCollapse>
        </div>
    );
};

interface TaskItemProps {
  task: Task;
  viewMode: ViewMode;
  isSelected: boolean;
  onToggleSelection: () => void;
  onCycleStatus: (task: Task) => void;
  onCyclePriority: (task: Task) => void;
  onUpdateTitle: (task: Task, newTitle: string) => void;
  onUpdateDescription: (task: Task, newDesc: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (taskId: string) => void;
  onDragStart: (e: React.DragEvent, taskId: string) => void;
}

export const TaskItem: React.FC<TaskItemProps> = ({ 
  task, viewMode, isSelected, onToggleSelection, onCycleStatus, onCyclePriority, onUpdateTitle, onUpdateDescription, onEdit, onDelete, onDragStart 
}) => {
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    const desc = (task.description || '').replace(/[\r\n]+/g, ' ').trim();
    const content = `${task.title} ${desc}`.trim();
    navigator.clipboard.writeText(content);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleDragStartInternal = (e: React.DragEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('.no-drag') || ['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT'].includes(target.tagName)) {
          e.preventDefault(); e.stopPropagation(); return;
      }
      onDragStart(e, task.id);
  };

  return (
    <div 
      draggable="true"
      onDragStart={handleDragStartInternal}
      className={`group relative bg-surface rounded-lg border transition-all shadow-sm dark:shadow-none cursor-grab active:cursor-grabbing ${viewMode === 'LIST' ? 'flex flex-col md:flex-row md:items-start px-3 py-2 mb-1.5' : 'px-3 py-2 mb-1.5 flex flex-col'} ${isSelected ? 'border-primary/60 bg-primary/5' : 'border-border hover:border-primary/40'}`}
    >
      <div className="absolute left-0.5 top-1/2 -translate-y-1/2 text-textMuted opacity-0 group-hover:opacity-100 transition-opacity hidden md:block pointer-events-none">
          <GripVertical size={12} />
      </div>

      <div className={`flex items-start flex-1 min-w-0 ${viewMode === 'LIST' ? 'md:ml-3 md:mr-4' : 'mb-1'}`}>
         <div 
            onClick={(e) => { e.stopPropagation(); onToggleSelection(); }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className={`mr-3 mt-1 cursor-pointer transition-colors no-drag shrink-0 ${isSelected ? 'text-primary' : 'text-textMuted hover:text-textMain'}`}
         >
             {isSelected ? <CheckSquare size={16} /> : <Square size={16} />}
         </div>

         <div className="flex-1 min-w-0">
            <InlineEditableText 
            text={task.title} 
            isDone={task.status === TaskStatus.DONE} 
            onSave={(val) => onUpdateTitle(task, val)} 
            className="text-sm font-medium leading-normal py-0.5"
            />
            {viewMode === 'LIST' && task.description && (
            <CollapsibleDescription text={task.description} onUpdate={(val) => onUpdateDescription(task, val)} />
            )}
            {viewMode === 'KANBAN' && task.description && (
            <div 
                className="mt-1 text-[11px] text-textMuted line-clamp-2 whitespace-pre-wrap leading-tight no-drag cursor-text"
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
            >{task.description}</div>
            )}
         </div>
      </div>

      <div className={`flex items-center justify-between shrink-0 ${viewMode === 'LIST' ? 'gap-3 mt-2 md:mt-0.5 md:self-start md:ml-4' : 'w-full pt-2 border-t border-border mt-1.5'}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1.5 no-drag">
          <StatusBadge status={task.status} onClick={() => onCycleStatus(task)} />
          <PriorityBadge priority={task.priority} onClick={() => onCyclePriority(task)} />
        </div>
        
        <div className={`flex items-center gap-1 transition-opacity no-drag`}>
          <button onClick={handleCopy} className="p-1 text-textMuted hover:text-green-500 hover:bg-surfaceHighlight rounded transition-colors flex items-center justify-center">
              {isCopied ? <Check size={13} className="text-green-500" /> : <Copy size={13} />}
          </button>
          <button onClick={() => onEdit(task)} className="p-1 text-textMuted hover:text-primary hover:bg-surfaceHighlight rounded transition-colors flex items-center justify-center">
              <Pencil size={13} />
          </button>
          <button onClick={(e) => { e.stopPropagation(); onDelete(task.id); }} className="p-1 text-textMuted hover:text-red-500 hover:bg-surfaceHighlight rounded transition-colors flex items-center justify-center">
              <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};
