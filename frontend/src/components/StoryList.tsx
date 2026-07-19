import React from 'react';
import { Story, StoryStatus, StoryPriority, StoryType, storyApi } from '../api/client';
import { Search, Plus, Filter, Kanban, TableProperties, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'react-hot-toast';
import KanbanBoard from './KanbanBoard';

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

export const StoryList: React.FC<StoryListProps> = ({
  stories, total, page, pageSize, onPageChange, onSelectStory, onCreateStoryClick, currentRole, onRefresh,
}) => {
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<StoryStatus | 'ALL'>('ALL');
  const [priorityFilter, setPriorityFilter] = React.useState<StoryPriority | 'ALL'>('ALL');
  const [typeFilter, setTypeFilter] = React.useState<StoryType | 'ALL'>('ALL');
  const [viewMode, setViewMode] = React.useState<'table' | 'cards' | 'kanban'>('table');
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

  const statusMap: Record<string, string> = {
    PENDING_REVIEW: '待审核', APPROVED: '已批准', REJECTED: '已拒绝',
    IN_PROGRESS: '开发中', DONE: '已完成', BLOCKED: '已阻塞', CANCELLED: '已取消',
  };
  const typeMap: Record<string, string> = { feature: '功能', bug: '修复', optimization: '优化', refactor: '重构', security: '安全' };

  const handleExport = (format: 'csv' | 'md') => {
    window.open(storyApi.exportUrl(format), '_blank');
    toast.success(`正在导出 ${format.toUpperCase()} 文件`);
  };

  const handleBulkReview = async (approve: boolean) => {
    if (selectedIds.size === 0) return;
    try {
      const result = await storyApi.bulkReview(Array.from(selectedIds), approve);
      toast.success(`批量${approve ? '批准' : '拒绝'}成功 ${result.success.length} 条${result.failed.length > 0 ? `，失败 ${result.failed.length} 条` : ''}`);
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

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-4 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
        <h2 className="text-xl font-extrabold text-white tracking-wide mr-auto">Backlog 需求看板</h2>
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
          {/* Export */}
          <div className="flex items-center gap-1">
            <button onClick={() => handleExport('csv')} title="导出 CSV" className="p-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-400 hover:text-white transition">
              <Download size={16} />
            </button>
          </div>
          {/* View switcher */}
          <div className="flex bg-slate-900 border border-slate-800 rounded-lg p-1">
            <button onClick={() => setViewMode('table')} className={`p-1.5 rounded-md transition ${viewMode === 'table' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`} title="表格视图"><TableProperties size={18} /></button>
            <button onClick={() => setViewMode('cards')} className={`p-1.5 rounded-md transition ${viewMode === 'cards' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`} title="卡片视图"><Kanban size={18} /></button>
            <button onClick={() => setViewMode('kanban')} className={`p-1.5 rounded-md transition ${viewMode === 'kanban' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`} title="看板视图"><Kanban size={18} /></button>
          </div>
          <button onClick={onCreateStoryClick} className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 font-semibold shadow-lg shadow-indigo-600/10 active:scale-95 transition">
            <Plus size={18} /><span>提议需求</span>
          </button>
        </div>
      </div>

      {/* Bulk actions bar */}
      {selectedIds.size > 0 && currentRole === 'human' && (
        <div className="glass-panel p-3 rounded-xl flex items-center justify-between animate-slide-up">
          <span className="text-sm text-slate-300">已选择 <strong className="text-white">{selectedIds.size}</strong> 条需求</span>
          <div className="flex gap-2">
            <button onClick={() => handleBulkReview(true)} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition">批量批准</button>
            <button onClick={() => handleBulkReview(false)} className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold transition">批量拒绝</button>
            <button onClick={() => setSelectedIds(new Set())} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold transition">取消</button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="glass-panel p-4 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none"><Search size={16} /></span>
          <input type="text" placeholder="搜索标题、描述..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-9 pr-4 py-2 input-field text-sm" />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-slate-400" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="w-full py-2 px-3 input-field text-sm bg-slate-900/50">
            <option value="ALL">全部状态</option>
            <option value="PENDING_REVIEW">待审核</option><option value="APPROVED">已批准</option>
            <option value="REJECTED">已拒绝</option><option value="IN_PROGRESS">开发中</option>
            <option value="DONE">已完成</option><option value="BLOCKED">已阻塞</option><option value="CANCELLED">已取消</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-slate-400" />
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as any)} className="w-full py-2 px-3 input-field text-sm bg-slate-900/50">
            <option value="ALL">全部优先级</option><option value="P0">P0 (最高)</option><option value="P1">P1 (高)</option><option value="P2">P2 (中)</option><option value="P3">P3 (低)</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-slate-400" />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} className="w-full py-2 px-3 input-field text-sm bg-slate-900/50">
            <option value="ALL">全部类型</option><option value="feature">新功能</option><option value="bug">缺陷修复</option><option value="optimization">性能优化</option><option value="refactor">重构</option><option value="security">安全加固</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {viewMode === 'kanban' ? (
        <KanbanBoard stories={filteredStories} currentRole={currentRole} onSelectStory={onSelectStory} onRefresh={onRefresh} />
      ) : filteredStories.length === 0 ? (
        <div className="glass-panel py-16 text-center rounded-xl text-slate-400">未能找到符合筛选条件的需求数据。</div>
      ) : viewMode === 'table' ? (
        <div className="glass-panel rounded-xl overflow-hidden overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/40 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                {currentRole === 'human' && <th className="py-3.5 px-4 w-8"><input type="checkbox" className="accent-indigo-600" onChange={(e) => { if (e.target.checked) setSelectedIds(new Set(filteredStories.map((s) => s.id))); else setSelectedIds(new Set()); }} /></th>}
                <th className="py-3.5 px-4">ID</th><th className="py-3.5 px-4">标题</th><th className="py-3.5 px-4">类型</th>
                <th className="py-3.5 px-4">优先级</th><th className="py-3.5 px-4">状态</th><th className="py-3.5 px-4">指派</th><th className="py-3.5 px-4">更新时间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-sm">
              {filteredStories.map((story) => (
                <tr key={story.id} className="hover:bg-slate-800/30 transition">
                  {currentRole === 'human' && (
                    <td className="py-3.5 px-4"><input type="checkbox" checked={selectedIds.has(story.id)} onChange={() => toggleSelect(story.id)} className="accent-indigo-600" /></td>
                  )}
                  <td className="py-3.5 px-4 font-mono font-bold text-indigo-400 cursor-pointer" onClick={() => onSelectStory(story.id)}>STORY-{String(story.id).padStart(3, '0')}</td>
                  <td className="py-3.5 px-4 cursor-pointer" onClick={() => onSelectStory(story.id)}><span className="font-semibold text-white hover:text-indigo-400 transition">{story.title}</span></td>
                  <td className="py-3.5 px-4"><span className="px-2 py-0.5 rounded-md bg-slate-800 text-xs text-slate-300 font-medium">{typeMap[story.type] || story.type}</span></td>
                  <td className="py-3.5 px-4"><span className={`font-extrabold ${story.priority === 'P0' ? 'text-rose-400' : story.priority === 'P1' ? 'text-amber-400' : story.priority === 'P2' ? 'text-indigo-400' : 'text-slate-400'}`}>{story.priority}</span></td>
                  <td className="py-3.5 px-4 font-semibold">
                    <span className={`px-2 py-1 rounded-full text-xs border ${
                      story.status === 'APPROVED' ? 'border-indigo-500/30 text-indigo-400 bg-indigo-500/5' :
                      story.status === 'DONE' ? 'border-emerald-500/30 text-success bg-emerald-500/5' :
                      story.status === 'REJECTED' ? 'border-rose-500/30 text-danger bg-rose-500/5' :
                      story.status === 'IN_PROGRESS' ? 'border-cyan-500/30 text-cyan-400 bg-cyan-500/5' :
                      story.status === 'BLOCKED' ? 'border-orange-500/30 text-orange-400 bg-orange-500/5' :
                      'border-amber-500/30 text-amber-400 bg-amber-500/5'
                    }`}>{statusMap[story.status] || story.status}</span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-400 text-xs">{story.assignee || '—'}</td>
                  <td className="py-3.5 px-4 text-slate-500 text-xs">{new Date(story.updatedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {/* Pagination */}
          <div className="flex items-center justify-between p-3 border-t border-slate-800 text-xs text-slate-400">
            <span>共 {total} 条，第 {page}/{totalPages} 页</span>
            <div className="flex gap-1">
              <button onClick={() => onPageChange(page - 1)} disabled={page <= 1} className="p-1.5 rounded disabled:opacity-30 hover:bg-slate-800 transition"><ChevronLeft size={14} /></button>
              <button onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} className="p-1.5 rounded disabled:opacity-30 hover:bg-slate-800 transition"><ChevronRight size={14} /></button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStories.map((story) => (
            <div key={story.id} onClick={() => onSelectStory(story.id)} className="glass-panel-interactive p-5 rounded-xl cursor-pointer space-y-4">
              <div className="flex items-start justify-between">
                <span className="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/5 px-2 py-0.5 rounded">STORY-{String(story.id).padStart(3, '0')}</span>
                <span className={`text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-full border ${
                  story.status === 'APPROVED' ? 'border-indigo-500/30 text-indigo-400' :
                  story.status === 'DONE' ? 'border-emerald-500/30 text-success' :
                  story.status === 'REJECTED' ? 'border-rose-500/30 text-danger' :
                  story.status === 'IN_PROGRESS' ? 'border-cyan-500/30 text-cyan-400' :
                  story.status === 'BLOCKED' ? 'border-orange-500/30 text-orange-400' :
                  'border-amber-500/30 text-amber-400'
                }`}>{statusMap[story.status] || story.status}</span>
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-white text-base">{story.title}</h3>
                <p className="text-slate-400 text-xs line-clamp-2">{story.description}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800/40 text-xs">
                <div className="flex gap-2 items-center">
                  <span className="px-2 py-0.5 rounded bg-slate-800/80 text-[10px] text-slate-300">{typeMap[story.type] || story.type}</span>
                  <span className={`font-bold ${story.priority === 'P0' ? 'text-rose-400' : story.priority === 'P1' ? 'text-amber-400' : 'text-slate-400'}`}>{story.priority}</span>
                  {story.estimate && <span className="text-slate-500">{story.estimate}pt</span>}
                </div>
                {story.assignee && <span className="text-slate-500 text-[10px]">{story.assignee}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
export default StoryList;
