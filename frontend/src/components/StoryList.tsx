import React from 'react';
import { Story, StoryStatus, StoryPriority, StoryType, storyApi } from '../api/client';
import { Search, Plus, Download, ChevronLeft, ChevronRight, TableProperties, LayoutGrid, Kanban, CheckCheck, X, FileSpreadsheet } from 'lucide-react';
import { toast } from 'react-hot-toast';
import KanbanBoard from './KanbanBoard';
import { StatusBadge, TypeBadge, PriorityBadge, StoryIdTag, TagPill, Card, Button, ButtonGroup, NoResults } from './ui';
import { formatRelativeTime } from '../lib/constants';

interface StoryListProps {
  stories: Story[];
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onSelectStory: (id: number) => void;
  onCreateStoryClick: () => void;
  currentRole: 'human' | 'agent';
  onRefresh: () => void;
}

type ViewMode = 'table' | 'cards' | 'kanban';

export const StoryList: React.FC<StoryListProps> = ({
  stories, total, page, pageSize, onPageChange, onSelectStory, onCreateStoryClick, currentRole, onRefresh,
}) => {
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<StoryStatus | 'ALL'>('ALL');
  const [priorityFilter, setPriorityFilter] = React.useState<StoryPriority | 'ALL'>('ALL');
  const [typeFilter, setTypeFilter] = React.useState<StoryType | 'ALL'>('ALL');
  const [viewMode, setViewMode] = React.useState<ViewMode>('table');
  const [selectedIds, setSelectedIds] = React.useState<Set<number>>(new Set());

  const filteredStories = React.useMemo(() => {
    return stories.filter((story) => {
      const matchesSearch = !search ||
        story.title.toLowerCase().includes(search.toLowerCase()) ||
        story.description.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'ALL' || story.status === statusFilter;
      const matchesPriority = priorityFilter === 'ALL' || story.priority === priorityFilter;
      const matchesType = typeFilter === 'ALL' || story.type === typeFilter;
      return matchesSearch && matchesStatus && matchesPriority && matchesType;
    });
  }, [stories, search, statusFilter, priorityFilter, typeFilter]);

  const handleExport = (format: 'csv' | 'md') => {
    window.open(storyApi.exportUrl(format), '_blank');
    toast.success(`正在导出 ${format.toUpperCase()} 文件`);
  };

  const handleBulkReview = async (approve: boolean) => {
    if (selectedIds.size === 0) return;
    try {
      const result = await storyApi.bulkReview(Array.from(selectedIds), approve);
      toast.success(`批量${approve ? '批准' : '拒绝'}成功 ${result.success.length} 条${result.failed.length > 0 ? `,失败 ${result.failed.length} 条` : ''}`);
      setSelectedIds(new Set());
      onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.error || '批量操作失败');
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hasActiveFilters = search !== '' || statusFilter !== 'ALL' || priorityFilter !== 'ALL' || typeFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setTypeFilter('ALL');
  };

  return (
    <div className="space-y-4 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col md:flex-row gap-3 items-start md:items-center justify-between">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-extrabold text-white tracking-wide">Backlog 需求看板</h2>
          <span className="px-2 py-0.5 rounded-md bg-slate-800/60 border border-slate-700/40 text-2xs text-slate-400 font-mono">
            {filteredStories.length} / {total}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
          {/* Export dropdown */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => handleExport('csv')}
              title="导出 CSV"
              className="p-2 bg-slate-900/60 border border-slate-800 rounded-lg text-slate-400 hover:text-white hover:border-slate-700 transition"
            >
              <FileSpreadsheet size={16} />
            </button>
            <button
              onClick={() => handleExport('md')}
              title="导出 Markdown"
              className="p-2 bg-slate-900/60 border border-slate-800 rounded-lg text-slate-400 hover:text-white hover:border-slate-700 transition"
            >
              <Download size={16} />
            </button>
          </div>

          {/* View switcher */}
          <ButtonGroup<ViewMode>
            value={viewMode}
            onChange={setViewMode}
            size="sm"
            items={[
              { value: 'table', label: '表格', icon: <TableProperties size={14} /> },
              { value: 'cards', label: '卡片', icon: <LayoutGrid size={14} /> },
              { value: 'kanban', label: '看板', icon: <Kanban size={14} /> },
            ]}
          />

          <Button size="sm" icon={<Plus size={16} />} onClick={onCreateStoryClick}>
            提议需求
          </Button>
        </div>
      </div>

      {/* Bulk actions bar */}
      {selectedIds.size > 0 && currentRole === 'human' && (
        <Card className="p-3 flex items-center justify-between animate-fade-in-up border-indigo-500/20">
          <div className="flex items-center gap-2 text-sm text-slate-300">
            <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400">
              <CheckCheck size={14} />
            </div>
            已选择 <strong className="text-white">{selectedIds.size}</strong> 条需求
          </div>
          <div className="flex gap-2">
            <Button size="xs" variant="success" icon={<Plus size={12} />} onClick={() => handleBulkReview(true)}>
              批量批准
            </Button>
            <Button size="xs" variant="danger" icon={<X size={12} />} onClick={() => handleBulkReview(false)}>
              批量拒绝
            </Button>
            <Button size="xs" variant="ghost" onClick={() => setSelectedIds(new Set())}>
              取消
            </Button>
          </div>
        </Card>
      )}

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search size={14} className="absolute inset-y-0 left-3 my-auto text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="搜索标题、描述..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 input-field text-sm"
            />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="input-field text-sm py-2">
            <option value="ALL">全部状态</option>
            <option value="PENDING_REVIEW">待审核</option>
            <option value="APPROVED">已批准</option>
            <option value="REJECTED">已拒绝</option>
            <option value="IN_PROGRESS">开发中</option>
            <option value="DONE">已完成</option>
            <option value="BLOCKED">已阻塞</option>
            <option value="CANCELLED">已取消</option>
          </select>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as any)} className="input-field text-sm py-2">
            <option value="ALL">全部优先级</option>
            <option value="P0">P0 (最高)</option>
            <option value="P1">P1 (高)</option>
            <option value="P2">P2 (中)</option>
            <option value="P3">P3 (低)</option>
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} className="input-field text-sm py-2">
            <option value="ALL">全部类型</option>
            <option value="feature">新功能</option>
            <option value="bug">缺陷修复</option>
            <option value="optimization">性能优化</option>
            <option value="refactor">重构</option>
            <option value="security">安全加固</option>
          </select>
        </div>
        {hasActiveFilters && (
          <div className="mt-3 pt-3 border-t border-slate-800/60 flex items-center justify-between">
            <span className="text-2xs text-slate-500">已应用筛选条件</span>
            <button
              onClick={clearFilters}
              className="text-2xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 transition"
            >
              <X size={10} /> 清除筛选
            </button>
          </div>
        )}
      </Card>

      {/* Content */}
      {viewMode === 'kanban' ? (
        <KanbanBoard stories={filteredStories} currentRole={currentRole} onSelectStory={onSelectStory} onRefresh={onRefresh} />
      ) : filteredStories.length === 0 ? (
        <Card>
          <NoResults
            title="未找到匹配的需求"
            description={hasActiveFilters ? '请尝试调整筛选条件或搜索关键词' : '暂无 Backlog 需求数据'}
          />
        </Card>
      ) : viewMode === 'table' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/40 text-slate-400 text-2xs font-bold uppercase tracking-wider">
                  {currentRole === 'human' && (
                    <th className="py-3.5 px-4 w-10">
                      <input
                        type="checkbox"
                        className="accent-indigo-600 cursor-pointer"
                        checked={selectedIds.size === filteredStories.length && filteredStories.length > 0}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedIds(new Set(filteredStories.map((s) => s.id)));
                          else setSelectedIds(new Set());
                        }}
                      />
                    </th>
                  )}
                  <th className="py-3.5 px-4">ID</th>
                  <th className="py-3.5 px-4">标题</th>
                  <th className="py-3.5 px-4">类型</th>
                  <th className="py-3.5 px-4">优先级</th>
                  <th className="py-3.5 px-4">状态</th>
                  <th className="py-3.5 px-4">指派</th>
                  <th className="py-3.5 px-4">更新时间</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {filteredStories.map((story) => {
                  const isSelected = selectedIds.has(story.id);
                  return (
                    <tr
                      key={story.id}
                      className={`transition-colors duration-150 ${isSelected ? 'bg-indigo-500/[0.04]' : 'hover:bg-slate-800/30'}`}
                    >
                      {currentRole === 'human' && (
                        <td className="py-3.5 px-4">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(story.id)}
                            className="accent-indigo-600 cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="py-3.5 px-4 cursor-pointer" onClick={() => onSelectStory(story.id)}>
                        <StoryIdTag id={story.id} />
                      </td>
                      <td className="py-3.5 px-4 cursor-pointer max-w-md" onClick={() => onSelectStory(story.id)}>
                        <span className="font-semibold text-white hover:text-indigo-300 transition-colors line-clamp-1">{story.title}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <TypeBadge type={story.type} size="xs" withIcon />
                      </td>
                      <td className="py-3.5 px-4">
                        <PriorityBadge priority={story.priority} size="xs" />
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={story.status} size="xs" withDot />
                      </td>
                      <td className="py-3.5 px-4 text-slate-400 text-xs">
                        {story.assignee ? <span className="font-mono">{story.assignee}</span> : <span className="text-slate-600">—</span>}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 text-xs">{formatRelativeTime(story.updatedAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between p-3 border-t border-slate-800/60 text-xs text-slate-400">
            <span>共 <strong className="text-white">{total}</strong> 条,第 <strong className="text-white">{page}</strong>/{totalPages} 页</span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onPageChange(page - 1)}
                disabled={page <= 1}
                className="p-1.5 rounded-md disabled:opacity-30 hover:bg-slate-800 transition flex items-center"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="px-2 font-mono text-slate-300">{page} / {totalPages}</span>
              <button
                onClick={() => onPageChange(page + 1)}
                disabled={page >= totalPages}
                className="p-1.5 rounded-md disabled:opacity-30 hover:bg-slate-800 transition flex items-center"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStories.map((story) => (
            <Card
              key={story.id}
              interactive
              onClick={() => onSelectStory(story.id)}
              className="p-5 space-y-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <StoryIdTag id={story.id} />
                <StatusBadge status={story.status} size="xs" withDot />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-bold text-white text-sm leading-snug line-clamp-2">{story.title}</h3>
                <p className="text-slate-400 text-xs line-clamp-2 leading-relaxed">{story.description}</p>
              </div>
              {story.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {story.tags.slice(0, 3).map((tag) => <TagPill key={tag.id} tag={tag} size="xs" />)}
                  {story.tags.length > 3 && <span className="text-2xs text-slate-500">+{story.tags.length - 3}</span>}
                </div>
              )}
              <div className="flex items-center justify-between pt-2.5 border-t border-slate-800/60 text-2xs">
                <div className="flex gap-2 items-center">
                  <TypeBadge type={story.type} size="xs" />
                  <PriorityBadge priority={story.priority} size="xs" />
                  {story.estimate && <span className="text-slate-500 font-mono">{story.estimate}pt</span>}
                </div>
                {story.assignee && <span className="text-slate-500 font-mono">{story.assignee}</span>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default StoryList;
