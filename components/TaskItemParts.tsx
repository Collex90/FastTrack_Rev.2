
import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, ChevronUp, Flag, AlertCircle, ArrowUpCircle, Circle, Clock, CheckCircle2 } from 'lucide-react';
import { TaskStatus, TaskPriority } from '../types';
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
