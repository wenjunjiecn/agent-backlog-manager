import React from 'react';
import { Story, StoryStatus, storyApi } from '../api/client';
import { DndContext, DragEndEvent, useDraggable, useDroppable, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { toast } from 'react-hot-toast';
import { CheckCircle2, Clock, AlertCircle, PlayCircle, XCircle, Ban } from 'lucide-react';

interface KanbanBoardProps {
  stories: Story[];
  currentRole: 'human' | 'agent';
  onSelectStory: (id: number) => void;
  onRefresh: () => void;
}

const COLUMNS: { status: StoryStatus; label: string; color: string; icon: React.ReactNode }[] = [
  { status: 'PENDING_REVIEW', label: '待审核', color: 'amber', icon: <Clock size={14} /> },
  { status: 'APPROVED', label: '已批准', color: 'indigo', icon: <PlayCircle size={14} /> },
  { status: 'IN_PROGRESS', label: '开发中', color: 'cyan', icon: <AlertCircle size={14} /> },
  { status: 'DONE', label: '已完成', color: 'emerald', icon: <CheckCircle2 size={14} /> },
  { status: 'REJECTED', label: '已拒绝', color: 'rose', icon: <XCircle size={14} /> },
  { status: 'BLOCKED', label: '已阻塞', color: 'orange', icon: <Ban size={14} /> },
];

function KanbanCard({ story, onSelect }: { story: Story; onSelect: (id: number) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `story-${story.id}` });

  const priorityColor = story.priority === 'P0' ? 'text-rose-400' : story.priority === 'P1' ? 'text-amber-400' : story.priority === 'P2' ? 'text-indigo-400' : 'text-slate-400';

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={() => onSelect(story.id)}
      className={`glass-panel-interactive p-3 rounded-lg cursor-grab active:cursor-grabbing space-y-2 ${isDragging ? 'opacity-50' : ''}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-mono font-bold text-indigo-400">STORY-{String(story.id).padStart(3, '0')}</span>
        <span className={`text-[10px] font-bold ${priorityColor}`}>{story.priority}</span>
      </div>
      <h4 className="text-xs font-semibold text-white leading-snug line-clamp-2">{story.title}</h4>
      {story.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {story.tags.slice(0, 3).map((tag) => (
            <span key={tag.id} className="px-1.5 py-0.5 rounded text-[9px] font-medium" style={{ backgroundColor: `${tag.color}20`, color: tag.color }}>
              {tag.name}
            </span>
          ))}
        </div>
      )}
      {story.assignee && (
        <div className="flex items-center gap-1 text-[10px] text-slate-500">
          <span>指派: {story.assignee}</span>
        </div>
      )}
    </div>
  );
}

function KanbanColumn({ col, stories, onSelect, isDropTarget }: {
  col: typeof COLUMNS[number]; stories: Story[]; onSelect: (id: number) => void; isDropTarget: boolean;
}) {
  const { setNodeRef } = useDroppable({ id: col.status });

  return (
    <div className="flex flex-col min-w-[240px] w-72 glass-panel rounded-xl">
      <div className={`flex items-center gap-1.5 px-3 py-2.5 border-b border-slate-800 text-${col.color}-400`}>
        {col.icon}
        <span className="text-xs font-bold uppercase tracking-wider">{col.label}</span>
        <span className="ml-auto text-[10px] font-mono text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">{stories.length}</span>
      </div>
      <div
        ref={setNodeRef}
        className={`flex-1 p-2 space-y-2 min-h-[200px] overflow-y-auto scrollbar ${isDropTarget ? 'bg-indigo-500/5' : ''}`}
      >
        {stories.length === 0 ? (
          <div className="py-8 text-center text-[10px] text-slate-600 italic">拖拽卡片到此处</div>
        ) : (
          stories.map((story) => (
            <KanbanCard key={story.id} story={story} onSelect={onSelect} />
          ))
        )}
      </div>
    </div>
  );
}

const KanbanBoardComponent: React.FC<KanbanBoardProps> = ({ stories, currentRole, onSelectStory, onRefresh }) => {
  const [, setActiveId] = React.useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const handleDragEnd = async (e: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;

    const storyId = parseInt(String(active.id).replace('story-', ''), 10);
    const targetStatus = String(over.id) as StoryStatus;
    const story = stories.find((s) => s.id === storyId);
    if (!story || story.status === targetStatus) return;

    // Agent permission check
    if (currentRole === 'agent') {
      const allowed = (['APPROVED', 'IN_PROGRESS', 'DONE'] as StoryStatus[]).includes(story.status) &&
                     (['IN_PROGRESS', 'DONE'] as StoryStatus[]).includes(targetStatus);
      if (!allowed) {
        toast.error('Agent 仅能移动已批准/开发中→开发中/已完成');
        return;
      }
    }

    try {
      await storyApi.updateStatus(storyId, targetStatus);
      toast.success(`已移动到「${COLUMNS.find((c) => c.status === targetStatus)?.label}」`);
      onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.error || '状态变更失败');
      onRefresh(); // rollback
    }
  };

  return (
    <div className="overflow-x-auto pb-4 scrollbar">
      <DndContext
        sensors={sensors}
        onDragStart={(e) => setActiveId(String(e.active.id))}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="flex gap-3 min-w-max">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.status}
              col={col}
              stories={stories.filter((s) => s.status === col.status)}
              onSelect={onSelectStory}
              isDropTarget={false}
            />
          ))}
        </div>
      </DndContext>
    </div>
  );
};

export default KanbanBoardComponent;
export { KanbanBoardComponent as KanbanBoard };
