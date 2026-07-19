import React from 'react';
import { Story, StoryStatus, storyApi } from '../api/client';
import { DndContext, DragEndEvent, DragOverlay, DragStartEvent, useDraggable, useDroppable, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { toast } from 'react-hot-toast';
import { Clock, CheckCircle2, PlayCircle, XCircle, Ban, AlertCircle, GripVertical } from 'lucide-react';
import { StoryIdTag, PriorityBadge, TagPill } from './ui';

interface KanbanBoardProps {
  stories: Story[];
  currentRole: 'human' | 'agent';
  onSelectStory: (id: number) => void;
  onRefresh: () => void;
}

interface ColumnMeta {
  status: StoryStatus;
  label: string;
  color: string;
  textClass: string;
  bgClass: string;
  dotClass: string;
  borderClass: string;
  icon: React.ReactNode;
  wipLimit?: number;
}

// 状态色与 constants.tsx STATUS_META 对齐(浅色主题,与 type/priority 错开)
const COLUMNS: ColumnMeta[] = [
  {
    status: 'PENDING_REVIEW', label: '待审核', color: 'amber',
    textClass: 'text-amber-700', bgClass: 'bg-amber-50', dotClass: 'bg-amber-500',
    borderClass: 'border-amber-200', icon: <Clock size={13} />, wipLimit: 10,
  },
  {
    status: 'APPROVED', label: '已批准', color: 'blue',
    textClass: 'text-blue-700', bgClass: 'bg-blue-50', dotClass: 'bg-blue-500',
    borderClass: 'border-blue-200', icon: <CheckCircle2 size={13} />, wipLimit: 8,
  },
  {
    status: 'IN_PROGRESS', label: '开发中', color: 'cyan',
    textClass: 'text-cyan-700', bgClass: 'bg-cyan-50', dotClass: 'bg-cyan-500',
    borderClass: 'border-cyan-200', icon: <PlayCircle size={13} />, wipLimit: 5,
  },
  {
    status: 'DONE', label: '已完成', color: 'emerald',
    textClass: 'text-emerald-700', bgClass: 'bg-emerald-50', dotClass: 'bg-emerald-500',
    borderClass: 'border-emerald-200', icon: <CheckCircle2 size={13} />,
  },
  {
    status: 'REJECTED', label: '已拒绝', color: 'red',
    textClass: 'text-red-700', bgClass: 'bg-red-50', dotClass: 'bg-red-500',
    borderClass: 'border-red-200', icon: <XCircle size={13} />,
  },
  {
    status: 'BLOCKED', label: '已阻塞', color: 'orange',
    textClass: 'text-orange-700', bgClass: 'bg-orange-50', dotClass: 'bg-orange-500',
    borderClass: 'border-orange-200', icon: <Ban size={13} />,
  },
];

function KanbanCard({ story, onSelect, isOverlay = false }: { story: Story; onSelect: (id: number) => void; isOverlay?: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `story-${story.id}` });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={(e) => {
        // 只有非拖拽点击才触发选择
        if (!isDragging && e.detail === 1) onSelect(story.id);
      }}
      className={`bg-white border border-slate-200 rounded-lg cursor-grab active:cursor-grabbing space-y-2 p-3 shadow-sm hover:shadow-card-hover hover:border-slate-300 transition-all duration-150 ${
        isDragging ? 'opacity-40' : ''
      } ${isOverlay ? 'rotate-3 shadow-dropdown border-primary/30' : ''}`}
    >
      <div className="flex items-center justify-between">
        <StoryIdTag id={story.id} size="xs" />
        <PriorityBadge priority={story.priority} size="xs" />
      </div>
      <h4 className="text-xs font-medium text-slate-900 leading-snug line-clamp-2">{story.title}</h4>
      {story.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {story.tags.slice(0, 3).map((tag) => <TagPill key={tag.id} tag={tag} size="xs" />)}
        </div>
      )}
      <div className="flex items-center justify-between pt-1.5 border-t border-slate-200 text-xs text-slate-500">
        {story.assignee ? (
          <span className="font-mono truncate max-w-[100px]">{story.assignee}</span>
        ) : (
          <span className="text-slate-400 italic">未指派</span>
        )}
        <GripVertical size={11} className="text-slate-300" />
      </div>
    </div>
  );
}

function KanbanColumn({ col, stories, onSelect, isOver }: {
  col: ColumnMeta;
  stories: Story[];
  onSelect: (id: number) => void;
  isOver: boolean;
}) {
  const { setNodeRef } = useDroppable({ id: col.status });
  const overLimit = col.wipLimit && stories.length > col.wipLimit;

  return (
    <div className="flex flex-col min-w-[250px] w-72 bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
      {/* Column header */}
      <div className={`flex items-center gap-2 px-3 py-2.5 border-b border-slate-200 ${col.bgClass}`}>
        <span className={`${col.textClass}`}>{col.icon}</span>
        <span className={`text-xs font-semibold uppercase tracking-wider ${col.textClass}`}>{col.label}</span>
        <span className={`ml-auto text-xs font-mono px-1.5 py-0.5 rounded-md ${overLimit ? 'bg-red-100 text-red-700' : 'bg-white text-slate-600 border border-slate-200'}`}>
          {stories.length}{col.wipLimit ? `/${col.wipLimit}` : ''}
        </span>
      </div>

      {overLimit && (
        <div className="px-3 py-1.5 bg-red-50 border-b border-red-200 text-xs text-red-700 flex items-center gap-1">
          <AlertCircle size={11} />
          <span>超过 WIP 限制</span>
        </div>
      )}

      {/* Drop zone */}
      <div
        ref={setNodeRef}
        className={`flex-1 p-2 space-y-2 min-h-[200px] max-h-[60vh] overflow-y-auto transition-colors duration-150 ${
          isOver ? 'bg-primary/5' : ''
        }`}
      >
        {stories.length === 0 ? (
          <div className="py-12 text-center">
            <div className="text-xs text-slate-400 italic">拖拽卡片到此处</div>
          </div>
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
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [overId, setOverId] = React.useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const handleDragStart = (e: DragStartEvent) => {
    setActiveId(String(e.active.id));
  };

  const handleDragOver = (e: any) => {
    setOverId(e.over?.id ? String(e.over.id) : null);
  };

  const handleDragEnd = async (e: DragEndEvent) => {
    setActiveId(null);
    setOverId(null);
    const { active, over } = e;
    if (!over) return;

    const storyId = parseInt(String(active.id).replace('story-', ''), 10);
    const targetStatus = String(over.id) as StoryStatus;
    const story = stories.find((s) => s.id === storyId);
    if (!story || story.status === targetStatus) return;

    // Agent 权限检查
    if (currentRole === 'agent') {
      const allowed = (['APPROVED', 'IN_PROGRESS', 'DONE'] as StoryStatus[]).includes(story.status) &&
                     (['IN_PROGRESS', 'DONE'] as StoryStatus[]).includes(targetStatus);
      if (!allowed) {
        toast.error('Agent 仅能移动已批准/开发中 → 开发中/已完成');
        return;
      }
    }

    try {
      await storyApi.updateStatus(storyId, targetStatus);
      const col = COLUMNS.find((c) => c.status === targetStatus);
      toast.success(`已移动到「${col?.label}」`);
      onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.error || '状态变更失败');
      onRefresh();
    }
  };

  const activeStory = activeId ? stories.find((s) => `story-${s.id}` === activeId) : null;

  return (
    <div className="overflow-x-auto pb-4">
      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => { setActiveId(null); setOverId(null); }}
      >
        <div className="flex gap-3 min-w-max">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.status}
              col={col}
              stories={stories.filter((s) => s.status === col.status)}
              onSelect={onSelectStory}
              isOver={overId === col.status}
            />
          ))}
        </div>

        <DragOverlay>
          {activeStory ? (
            <KanbanCard story={activeStory} onSelect={() => {}} isOverlay />
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
};

export default KanbanBoardComponent;
export { KanbanBoardComponent as KanbanBoard };
