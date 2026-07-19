import React from 'react';
import { Story, StoryType } from '../api/client';
import { TYPE_META, formatRelativeTime } from '../lib/constants';
import { StatusBadge, TypeBadge, PriorityBadge, StoryIdTag, Card, EmptyState } from './ui';
import {
  ClipboardList,
  AlertCircle,
  CheckCircle2,
  PlayCircle,
  TrendingUp,
  Target,
  Zap,
  ArrowUpRight,
  Activity,
  Inbox,
} from 'lucide-react';
import {
  XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, Area, AreaChart,
} from 'recharts';

interface DashboardProps {
  stories: Story[];
  onSelectStory: (id: number) => void;
}

const TYPE_COLORS: Record<string, string> = {
  feature: '#6366f1', bug: '#ef4444', optimization: '#10b981', refactor: '#06b6d4', security: '#a855f7',
};

// 自定义 Tooltip 组件
const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="glass-panel px-3 py-2 rounded-lg shadow-xl border border-white/10 text-xs">
      {label && <div className="text-slate-400 mb-1.5 font-semibold">{label}</div>}
      {payload.map((entry: any, i: number) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || entry.fill }} />
          <span className="text-slate-300">{entry.name}:</span>
          <span className="text-white font-bold">{entry.value}</span>
        </div>
      ))}
    </div>
  );
};

// 统计卡片组件
interface StatCardProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  accent: 'indigo' | 'amber' | 'cyan' | 'emerald';
  trend?: { value: number; label: string };
  glow?: boolean;
  pulse?: boolean;
}

const StatCard: React.FC<StatCardProps> = ({ label, value, icon, accent, trend, glow, pulse }) => {
  const accentMap = {
    indigo: { text: 'text-indigo-400', bg: 'bg-indigo-500/10', glow: 'glow-indigo', grad: 'from-indigo-500/10' },
    amber: { text: 'text-amber-400', bg: 'bg-amber-500/10', glow: '', grad: 'from-amber-500/10' },
    cyan: { text: 'text-cyan-400', bg: 'bg-cyan-500/10', glow: '', grad: 'from-cyan-500/10' },
    emerald: { text: 'text-emerald-400', bg: 'bg-emerald-500/10', glow: '', grad: 'from-emerald-500/10' },
  }[accent];

  return (
    <Card className={`relative p-5 overflow-hidden ${glow ? accentMap.glow : ''} group hover:border-white/10 transition-all duration-300`}>
      <div className={`absolute -top-8 -right-8 w-32 h-32 rounded-full bg-gradient-to-br ${accentMap.grad} to-transparent blur-2xl opacity-60 group-hover:opacity-100 transition-opacity`} />
      <div className="relative flex items-start justify-between">
        <div className="space-y-2.5">
          <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">{label}</span>
          <div className="flex items-baseline gap-2">
            <div className={`text-3xl font-extrabold ${accentMap.text} tabular-nums`}>{value}</div>
            {pulse && value > 0 && (
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
              </span>
            )}
          </div>
          {trend && (
            <div className="flex items-center gap-1 text-2xs">
              <span className={`flex items-center gap-0.5 font-bold ${trend.value >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                <ArrowUpRight size={10} className={trend.value < 0 ? 'rotate-90' : ''} />
                {Math.abs(trend.value)}
              </span>
              <span className="text-slate-500">{trend.label}</span>
            </div>
          )}
        </div>
        <div className={`p-3 rounded-xl ${accentMap.bg} ${accentMap.text} group-hover:scale-110 transition-transform`}>
          {icon}
        </div>
      </div>
    </Card>
  );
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

  // 7天趋势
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

  // 今日 vs 昨日趋势
  const todayTrend = React.useMemo(() => {
    const today = trendData[trendData.length - 1]?.created || 0;
    const yesterday = trendData[trendData.length - 2]?.created || 0;
    return { value: today - yesterday, label: 'vs 昨日' };
  }, [trendData]);

  const pieData = React.useMemo(() =>
    Object.entries(stats.types)
      .map(([key, value]) => ({ name: key, value, color: TYPE_COLORS[key] }))
      .filter((d) => d.value > 0),
    [stats]);

  const statusData = React.useMemo(() => [
    { name: '待审核', count: stats.pending, fill: '#f59e0b' },
    { name: '已批准', count: stats.approved, fill: '#6366f1' },
    { name: '开发中', count: stats.inProgress, fill: '#06b6d4' },
    { name: '已完成', count: stats.done, fill: '#10b981' },
    { name: '已拒绝', count: stats.rejected, fill: '#ef4444' },
    { name: '已阻塞', count: stats.blocked, fill: '#f97316' },
  ], [stats]);

  const approvalRate = stats.total > 0
    ? Math.round(((stats.done + stats.approved + stats.inProgress) / stats.total) * 100)
    : 0;

  if (stories.length === 0) {
    return (
      <Card className="animate-fade-in-up">
        <EmptyState
          icon={<Inbox size={28} />}
          title="Backlog 暂无需求"
          description="点击右上角「提议需求」按钮,创建第一个 Backlog 需求,开启 Human-in-the-loop 治理流程。"
        />
      </Card>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* 概览卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Backlog 需求总数"
          value={stats.total}
          icon={<ClipboardList size={22} />}
          accent="indigo"
          glow
          trend={todayTrend}
        />
        <StatCard
          label="待审核需求"
          value={stats.pending}
          icon={<AlertCircle size={22} />}
          accent="amber"
          pulse={stats.pending > 0}
        />
        <StatCard
          label="已批准 / 激活中"
          value={stats.approved + stats.inProgress}
          icon={<PlayCircle size={22} />}
          accent="cyan"
        />
        <StatCard
          label="已完成需求"
          value={stats.done}
          icon={<CheckCircle2 size={22} />}
          accent="emerald"
        />
      </div>

      {/* 图表行 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 7天趋势 - 面积图 */}
        <Card className="p-6 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400">
                <TrendingUp size={16} />
              </div>
              <h2 className="text-base font-bold text-white tracking-wide">近 7 天需求趋势</h2>
            </div>
            <div className="flex items-center gap-3 text-2xs">
              <span className="flex items-center gap-1.5 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" />新增
              </span>
              <span className="flex items-center gap-1.5 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />完成
              </span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={trendData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
              <defs>
                <linearGradient id="createdGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="doneGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" stroke="#475569" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#475569" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgba(99,102,241,0.2)', strokeWidth: 1 }} />
              <Area type="monotone" dataKey="created" stroke="#6366f1" strokeWidth={2} fill="url(#createdGrad)" name="新增" dot={{ r: 3, fill: '#6366f1', strokeWidth: 0 }} activeDot={{ r: 5, fill: '#6366f1', stroke: '#0a0b10', strokeWidth: 2 }} />
              <Area type="monotone" dataKey="done" stroke="#10b981" strokeWidth={2} fill="url(#doneGrad)" name="完成" dot={{ r: 3, fill: '#10b981', strokeWidth: 0 }} activeDot={{ r: 5, fill: '#10b981', stroke: '#0a0b10', strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        {/* 类型分布饼图 */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400">
              <Target size={16} />
            </div>
            <h2 className="text-base font-bold text-white tracking-wide">需求类型分布</h2>
          </div>
          {pieData.length === 0 ? (
            <div className="py-8 text-center text-slate-500 text-xs">暂无类型数据</div>
          ) : (
            <>
              <div className="relative">
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={45} paddingAngle={2} stroke="none">
                      {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-extrabold text-white tabular-nums">{stats.total}</span>
                  <span className="text-2xs text-slate-500 uppercase tracking-wider">总数</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-2xs">
                {pieData.map((d) => (
                  <div key={d.name} className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                    <span className="text-slate-400">{TYPE_META[d.name as StoryType]?.label || d.name}</span>
                    <span className="text-white font-semibold ml-auto">{d.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      {/* 状态柱状图 + 最近更新 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
              <Zap size={16} />
            </div>
            <h2 className="text-base font-bold text-white tracking-wide">状态分布</h2>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={statusData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
              <XAxis dataKey="name" stroke="#475569" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="#475569" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
              <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={36}>
                {statusData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="space-y-2 pt-3 border-t border-slate-800/60">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Activity size={12} className="text-indigo-400" />
                需求审批率
              </span>
              <span className="text-indigo-400 font-bold tabular-nums">{approvalRate}%</span>
            </div>
            <div className="w-full bg-slate-800/60 h-2 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-indigo-500 to-purple-500 h-full rounded-full transition-all duration-700 ease-out"
                style={{ width: `${approvalRate}%` }}
              />
            </div>
          </div>
        </Card>

        {/* 最近更新 */}
        <Card className="p-6 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400">
                <ClipboardList size={16} />
              </div>
              <h2 className="text-base font-bold text-white tracking-wide">最近 Backlog 更新</h2>
            </div>
            <span className="text-2xs text-slate-500 font-mono">最新 {recentStories.length} 条</span>
          </div>
          <div className="divide-y divide-slate-800/60">
            {recentStories.length === 0 ? (
              <EmptyState title="暂无需求数据" className="py-8" />
            ) : recentStories.map((story) => (
              <div
                key={story.id}
                onClick={() => onSelectStory(story.id)}
                className="py-3 flex items-center justify-between hover:bg-white/[0.03] -mx-2 px-2 rounded-xl transition-all duration-200 cursor-pointer group"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <StoryIdTag id={story.id} />
                    <span className="text-sm font-semibold text-white truncate group-hover:text-indigo-300 transition-colors">{story.title}</span>
                  </div>
                  <div className="flex items-center gap-2 text-2xs text-slate-400">
                    <TypeBadge type={story.type} size="xs" withIcon />
                    <PriorityBadge priority={story.priority} size="xs" />
                    {story.assignee && (
                      <span className="flex items-center gap-0.5">
                        <span className="text-slate-500">指派</span>
                        <span className="text-slate-300 font-medium">{story.assignee}</span>
                      </span>
                    )}
                    <span className="text-slate-600">·</span>
                    <span>{formatRelativeTime(story.createdAt)}</span>
                  </div>
                </div>
                <StatusBadge status={story.status} size="xs" withDot />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
