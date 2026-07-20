import React from 'react';
import { useTranslation } from 'react-i18next';
import { Story, StoryType } from '../api/client';
import { TYPE_META, formatRelativeTime } from '../lib/constants';
import { StatusBadge, TypeBadge, PriorityBadge, StoryIdTag, Card, EmptyState, Button } from './ui';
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
  Plus,
} from 'lucide-react';
import {
  XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, Area, AreaChart,
} from 'recharts';

interface DashboardProps {
  stories: Story[];
  total: number; // P1: 使用后端 total 而非 stories.length,确保多页时统计准确
  onSelectStory: (id: number) => void;
  onCreateStory?: () => void; // P0: 空状态按钮回调
}

// 类型色(与 constants.tsx TYPE_META.color 对齐)
const TYPE_COLORS: Record<string, string> = {
  feature: '#7C3AED', bug: '#E11D48', optimization: '#0D9488', refactor: '#475569', security: '#9333EA',
};

// 自定义 Tooltip 组件 — 浅色
const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-white px-3 py-2 rounded-md shadow-dropdown border border-slate-200 text-xs">
      {label && <div className="text-slate-500 mb-1.5 font-medium">{label}</div>}
      {payload.map((entry: any, i: number) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || entry.fill }} />
          <span className="text-slate-600">{entry.name}:</span>
          <span className="text-slate-900 font-semibold">{entry.value}</span>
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
  pulse?: boolean;
}

const StatCard: React.FC<StatCardProps> = ({ label, value, icon, accent, trend, pulse }) => {
  const accentMap = {
    indigo: { text: 'text-indigo-600', bg: 'bg-indigo-50' },
    amber: { text: 'text-amber-600', bg: 'bg-amber-50' },
    cyan: { text: 'text-cyan-600', bg: 'bg-cyan-50' },
    emerald: { text: 'text-emerald-600', bg: 'bg-emerald-50' },
  }[accent];

  return (
    <Card className="p-5 transition-all duration-200 hover:shadow-card-hover">
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</span>
          <div className="flex items-baseline gap-2">
            <div className={`text-3xl font-bold ${accentMap.text} tabular-nums`}>{value}</div>
            {pulse && value > 0 && (
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
              </span>
            )}
          </div>
          {trend && (
            <div className="flex items-center gap-1 text-xs">
              <span className={`flex items-center gap-0.5 font-semibold ${trend.value >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                <ArrowUpRight size={11} className={trend.value < 0 ? 'rotate-90' : ''} />
                {Math.abs(trend.value)}
              </span>
              <span className="text-slate-400">{trend.label}</span>
            </div>
          )}
        </div>
        <div className={`p-2.5 rounded-lg ${accentMap.bg} ${accentMap.text}`}>
          {icon}
        </div>
      </div>
    </Card>
  );
};

export const Dashboard: React.FC<DashboardProps> = ({ stories, total, onSelectStory, onCreateStory }) => {
  const { t } = useTranslation();
  const stats = React.useMemo(() => {
    const pending = stories.filter((s) => s.status === 'PENDING_REVIEW').length;
    const approved = stories.filter((s) => s.status === 'APPROVED').length;
    const inProgress = stories.filter((s) => s.status === 'IN_PROGRESS').length;
    const done = stories.filter((s) => s.status === 'DONE').length;
    const rejected = stories.filter((s) => s.status === 'REJECTED').length;
    const blocked = stories.filter((s) => s.status === 'BLOCKED').length;

    const types: Record<StoryType, number> = { feature: 0, bug: 0, optimization: 0, refactor: 0, security: 0 };
    stories.forEach((s) => { if (types[s.type] !== undefined) types[s.type]++; });

    return { total, pending, approved, inProgress, done, rejected, blocked, types };
  }, [stories, total]);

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
    return { value: today - yesterday, label: t('dashboard.vsYesterday') };
  }, [trendData]);

  const pieData = React.useMemo(() =>
    Object.entries(stats.types)
      .map(([key, value]) => ({ name: key, value, color: TYPE_COLORS[key] }))
      .filter((d) => d.value > 0),
    [stats]);

  const statusData = React.useMemo(() => [
    { name: t('status.PENDING_REVIEW'), count: stats.pending, fill: '#D97706' },
    { name: t('status.APPROVED'), count: stats.approved, fill: '#2563EB' },
    { name: t('status.IN_PROGRESS'), count: stats.inProgress, fill: '#0891B2' },
    { name: t('status.DONE'), count: stats.done, fill: '#059669' },
    { name: t('status.REJECTED'), count: stats.rejected, fill: '#DC2626' },
    { name: t('status.BLOCKED'), count: stats.blocked, fill: '#EA580C' },
  ], [stats, t]);

  const approvalRate = stats.total > 0
    ? Math.round(((stats.done + stats.approved + stats.inProgress) / stats.total) * 100)
    : 0;

  if (stories.length === 0 && total === 0) {
    return (
      <Card className="animate-fade-in-up">
        <EmptyState
          icon={<Inbox size={28} />}
          title={t('dashboard.emptyTitle')}
          description={t('dashboard.emptyDesc')}
          action={
            <Button size="sm" icon={<Plus size={14} />} onClick={() => onCreateStory?.()}>
              {t('app.propose')}
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* 概览卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={t('dashboard.totalStories')}
          value={stats.total}
          icon={<ClipboardList size={20} />}
          accent="indigo"
          trend={todayTrend}
        />
        <StatCard
          label={t('dashboard.pendingReview')}
          value={stats.pending}
          icon={<AlertCircle size={20} />}
          accent="amber"
          pulse={stats.pending > 0}
        />
        <StatCard
          label={t('dashboard.approvedActive')}
          value={stats.approved + stats.inProgress}
          icon={<PlayCircle size={20} />}
          accent="cyan"
        />
        <StatCard
          label={t('dashboard.done')}
          value={stats.done}
          icon={<CheckCircle2 size={20} />}
          accent="emerald"
        />
      </div>

      {/* 图表行 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 7天趋势 - 面积图 */}
        <Card className="p-6 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-md bg-indigo-50 text-indigo-600">
                <TrendingUp size={15} />
              </div>
              <h2 className="text-sm font-semibold text-slate-900 tracking-tight">{t('dashboard.trend7days')}</h2>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 text-slate-500">
                <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" />{t('reports.created')}
              </span>
              <span className="flex items-center gap-1.5 text-slate-500">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />{t('reports.done')}
              </span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={trendData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
              <defs>
                <linearGradient id="createdGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#4F46E5" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="doneGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#059669" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#059669" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgba(79,70,229,0.15)', strokeWidth: 1 }} />
              <Area type="monotone" dataKey="created" stroke="#4F46E5" strokeWidth={2} fill="url(#createdGrad)" name={t('reports.created')} dot={{ r: 3, fill: '#4F46E5', strokeWidth: 0 }} activeDot={{ r: 5, fill: '#4F46E5', stroke: '#FFFFFF', strokeWidth: 2 }} />
              <Area type="monotone" dataKey="done" stroke="#059669" strokeWidth={2} fill="url(#doneGrad)" name={t('reports.done')} dot={{ r: 3, fill: '#059669', strokeWidth: 0 }} activeDot={{ r: 5, fill: '#059669', stroke: '#FFFFFF', strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        {/* 类型分布饼图 */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-violet-50 text-violet-600">
              <Target size={15} />
            </div>
            <h2 className="text-sm font-semibold text-slate-900 tracking-tight">{t('dashboard.typeDistribution')}</h2>
          </div>
          {pieData.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">{t('common.noData')}</div>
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
                  <span className="text-2xl font-bold text-slate-900 tabular-nums">{stats.total}</span>
                  <span className="text-xs text-slate-400 uppercase tracking-wider">{t('dashboard.totalStories')}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {pieData.map((d) => (
                  <div key={d.name} className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                    <span className="text-slate-500">{TYPE_META[d.name as StoryType]?.label || d.name}</span>
                    <span className="text-slate-900 font-semibold ml-auto">{d.value}</span>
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
            <div className="p-1.5 rounded-md bg-cyan-50 text-cyan-600">
              <Zap size={15} />
            </div>
            <h2 className="text-sm font-semibold text-slate-900 tracking-tight">{t('dashboard.statusDistribution')}</h2>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={statusData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
              <XAxis dataKey="name" stroke="#94A3B8" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(15, 23, 42, 0.03)' }} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={36}>
                {statusData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="space-y-2 pt-3 border-t border-slate-200">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Activity size={12} className="text-primary" />
                {t('dashboard.approvalRate')}
              </span>
              <span className="text-primary font-semibold tabular-nums">{approvalRate}%</span>
            </div>
            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
              <div
                className="bg-primary h-full rounded-full transition-all duration-700 ease-out"
                style={{ width: `${approvalRate}%` }}
              />
            </div>
          </div>
        </Card>

        {/* 最近更新 */}
        <Card className="p-6 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-md bg-indigo-50 text-indigo-600">
                <ClipboardList size={15} />
              </div>
              <h2 className="text-sm font-semibold text-slate-900 tracking-tight">{t('dashboard.recentUpdates')}</h2>
            </div>
            <span className="text-xs text-slate-400 font-mono">{t('dashboard.latestCount', { count: recentStories.length })}</span>
          </div>
          <div className="divide-y divide-slate-200">
            {recentStories.length === 0 ? (
              <EmptyState title={t('common.noData')} className="py-8" />
            ) : recentStories.map((story) => (
              <div
                key={story.id}
                onClick={() => onSelectStory(story.id)}
                className="py-3 flex items-center justify-between hover:bg-slate-50 -mx-2 px-2 rounded-md transition-all duration-150 cursor-pointer group"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <StoryIdTag id={story.id} />
                    <span className="text-sm font-medium text-slate-900 truncate group-hover:text-primary transition-colors">{story.title}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <TypeBadge type={story.type} size="xs" withIcon />
                    <PriorityBadge priority={story.priority} size="xs" />
                    {story.assignee && (
                      <span className="flex items-center gap-0.5">
                        <span className="text-slate-400">{t('common.assignee')}</span>
                        <span className="text-slate-600 font-medium">{story.assignee}</span>
                      </span>
                    )}
                    <span className="text-slate-300">·</span>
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
