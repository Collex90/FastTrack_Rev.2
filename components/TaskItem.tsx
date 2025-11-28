
import React, { useState } from 'react';
import { 
  Trash2, 
  Pencil,
  GripVertical,
  Copy,
  Check,
  Square,
  CheckSquare
} from 'lucide-react';
import { Task, TaskStatus, ViewMode } from '../types';
import { PriorityBadge, StatusBadge, InlineEditableText, CollapsibleDescription } from './TaskItemParts';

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
