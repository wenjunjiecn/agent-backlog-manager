import React from 'react';
import { Story, StoryType } from '../api/client';
import { ClipboardList, AlertCircle, CheckCircle2, PlayCircle, TrendingUp, Target, Zap } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar } from 'recharts';

interface DashboardProps {
  stories: Story[];
  onSelectStory: (id: number) => void;
}

const TYPE_COLORS: Record<string, string> = {
  feature: '#6366f1', bug: '#ef4444', optimization: '#10b981', refactor: '#06b6d4', security: '#a855f7',
};

export const Dashboard: React.FC<DashboardProps> = ({ stories, onSelectStory }) => {
  const stats = React.useMemo(() => {
    const total = stories.length;
    const pending = stories.filter((s) => s.status === 'PENDING_REVIEW').length;
    const approved = stories.filter((s) => s.status === 'APPROVED').length;
    const inProgress = stories.filter((s) => s.status === 'IN_PROGRESS').length;
    const done = stories.filter((s) => s.status === 'DONE').length;
    const rejected = stories.filter((s) => s.status === 'REJECTED').length;
    const blocked = stories.filter((s) => s.status === 'BLOCKED').length;

    const types: Record<StoryType, number> = { feature: 0, bug: 0, optimization: 0, refactor: 0, security: 0 };
    stories.forEach((s) => { if (types[s.type] !== undefined) types[s.type]++; });

    return { total, pending, approved, inProgress, done, rejected, blocked, types };
  }, [stories]);

  const recentStories = React.useMemo(() => [...stories].sort((a, b) => b.id - a.id).slice(0, 6), [stories]);

  // 7-day trend data
  const trendData = React.useMemo(() => {
    const days: { date: string; created: number; done: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const created = stories.filter((s) => s.createdAt.slice(0, 10) === dateStr).length;
      const done = stories.filter((s) => s.status === 'DONE' && s.updatedAt.slice(0, 10) === dateStr).length;
      days.push({ date: d.toLocaleDateString('zh', { month: 'numeric', day: 'numeric' }), created, done });
    }
    return days;
  }, [stories]);

  // Type distribution pie data
  const pieData = React.useMemo(() =>
    Object.entries(stats.types).map(([key, value]) => ({ name: key, value, color: TYPE_COLORS[key] })),
    [stats]);

  // Status distribution bar data
  const statusData = React.useMemo(() => [
    { name: '待审核', count: stats.pending, fill: '#f59e0b' },
    { name: '已批准', count: stats.approved, fill: '#6366f1' },
    { name: '开发中', count: stats.inProgress, fill: '#06b6d4' },
    { name: '已完成', count: stats.done, fill: '#10b981' },
    { name: '已拒绝', count: stats.rejected, fill: '#ef4444' },
    { name: '已阻塞', count: stats.blocked, fill: '#f97316' },
  ], [stats]);

  const statusMap: Record<string, string> = {
    PENDING_REVIEW: '待审核', APPROVED: '已批准', REJECTED: '已拒绝',
    IN_PROGRESS: '开发中', DONE: '已完成', BLOCKED: '已阻塞', CANCELLED: '已取消',
  };
  const typeMap: Record<string, string> = { feature: '功能', bug: '修复', optimization: '优化', refactor: '重构', security: '安全' };

  const approvalRate = stats.total > 0
    ? Math.round(((stats.done + stats.approved + stats.inProgress) / stats.total) * 100)
    : 0;

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Overview cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel p-5 rounded-2xl flex items-center justify-between glow-indigo">
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-400">Backlog 需求总数</span>
            <div className="text-3xl font-extrabold text-white">{stats.total}</div>
          </div>
          <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-400"><ClipboardList size={24} /></div>
        </div>
        <div className="glass-panel p-5 rounded-2xl flex items-center justify-between">
          {stats.pending > 0 && <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-2xl animate-pulse-subtle" />}
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-400">待审核需求</span>
            <div className="text-3xl font-extrabold text-amber-400 flex items-center gap-2">
              {stats.pending}
              {stats.pending > 0 && <span className="flex h-2 w-2 relative"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" /><span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" /></span>}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-amber-500/10 text-amber-400"><AlertCircle size={24} /></div>
        </div>
        <div className="glass-panel p-5 rounded-2xl flex items-center justify-between">
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-400">已批准 / 激活中</span>
            <div className="text-3xl font-extrabold text-indigo-400">{stats.approved + stats.inProgress}</div>
          </div>
          <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-400"><PlayCircle size={24} /></div>
        </div>
        <div className="glass-panel p-5 rounded-2xl flex items-center justify-between">
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-400">已完成需求</span>
            <div className="text-3xl font-extrabold text-success">{stats.done}</div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 text-success"><CheckCircle2 size={24} /></div>
        </div>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 7-day trend */}
        <div className="glass-panel p-6 rounded-2xl lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2">
            <TrendingUp size={18} className="text-indigo-400" />
            <h2 className="text-lg font-bold text-white">近 7 天需求趋势</h2>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trendData}>
              <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
              <Tooltip contentStyle={{ backgroundColor: '#121420', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }} />
              <Line type="monotone" dataKey="created" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} name="新增" />
              <Line type="monotone" dataKey="done" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} name="完成" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Type distribution pie */}
        <div className="glass-panel p-6 rounded-2xl space-y-4">
          <div className="flex items-center gap-2">
            <Target size={18} className="text-purple-400" />
            <h2 className="text-lg font-bold text-white">需求类型分布</h2>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={40}>
                {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: '#121420', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-1 text-[10px]">
            {pieData.filter((d) => d.value > 0).map((d) => (
              <div key={d.name} className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
                <span className="text-slate-400">{typeMap[d.name] || d.name}</span>
                <span className="text-white font-semibold ml-auto">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Status bar + Recent */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-panel p-6 rounded-2xl space-y-4">
          <div className="flex items-center gap-2">
            <Zap size={18} className="text-cyan-400" />
            <h2 className="text-lg font-bold text-white">状态分布</h2>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={statusData}>
              <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
              <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
              <Tooltip contentStyle={{ backgroundColor: '#121420', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">需求审批率</span>
              <span className="text-indigo-400 font-bold">{approvalRate}%</span>
            </div>
            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div className="bg-indigo-500 h-full rounded-full transition-all duration-500" style={{ width: `${approvalRate}%` }} />
            </div>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold text-white">最近 Backlog 更新</h2>
          <div className="divide-y divide-slate-800">
            {recentStories.length === 0 ? (
              <div className="py-8 text-center text-slate-500 text-sm">暂无需求数据。</div>
            ) : recentStories.map((story) => (
              <div key={story.id} onClick={() => onSelectStory(story.id)} className="py-3 flex items-center justify-between hover:bg-white/5 px-2 rounded-xl transition cursor-pointer">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-indigo-400">STORY-{String(story.id).padStart(3, '0')}</span>
                    <span className="text-sm font-semibold text-white truncate max-w-md">{story.title}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px]">{typeMap[story.type] || story.type}</span>
                    <span className={`font-semibold ${story.priority === 'P0' ? 'text-rose-400' : 'text-amber-400'}`}>{story.priority}</span>
                    {story.assignee && <span>指派: {story.assignee}</span>}
                    <span>创建者: {story.createdBy}</span>
                  </div>
                </div>
                <span className={`text-xs px-2.5 py-1 rounded-full font-bold border ${
                  story.status === 'APPROVED' ? 'border-indigo-500/30 text-indigo-400 bg-indigo-500/5' :
                  story.status === 'DONE' ? 'border-emerald-500/30 text-success bg-emerald-500/5' :
                  story.status === 'REJECTED' ? 'border-rose-500/30 text-danger bg-rose-500/5' :
                  story.status === 'IN_PROGRESS' ? 'border-cyan-500/30 text-cyan-400 bg-cyan-500/5' :
                  story.status === 'BLOCKED' ? 'border-orange-500/30 text-orange-400 bg-orange-500/5' :
                  'border-amber-500/30 text-amber-400 bg-amber-500/5'
                }`}>{statusMap[story.status] || story.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
export default Dashboard;
