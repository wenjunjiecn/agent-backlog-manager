import React from 'react';
import { Story, StoryType } from '../api/client';
import { ClipboardList, AlertCircle, CheckCircle2, PlayCircle } from 'lucide-react';

interface DashboardProps {
  stories: Story[];
  onSelectStory: (id: number) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ stories, onSelectStory }) => {
  const stats = React.useMemo(() => {
    const total = stories.length;
    const pending = stories.filter((s) => s.status === 'PENDING_REVIEW').length;
    const approved = stories.filter((s) => s.status === 'APPROVED').length;
    const inProgress = stories.filter((s) => s.status === 'IN_PROGRESS').length;
    const done = stories.filter((s) => s.status === 'DONE').length;
    const rejected = stories.filter((s) => s.status === 'REJECTED').length;

    // 类型分布
    const types: Record<StoryType, number> = {
      feature: 0,
      bug: 0,
      optimization: 0,
      refactor: 0,
      security: 0,
    };
    stories.forEach((s) => {
      if (types[s.type] !== undefined) {
        types[s.type]++;
      }
    });

    return { total, pending, approved, inProgress, done, rejected, types };
  }, [stories]);

  const recentStories = React.useMemo(() => {
    return [...stories].sort((a, b) => b.id - a.id).slice(0, 4);
  }, [stories]);

  const typePercentages = React.useMemo(() => {
    if (stats.total === 0) return { feature: 0, bug: 0, optimization: 0, refactor: 0, security: 0 };
    return {
      feature: Math.round((stats.types.feature / stats.total) * 100),
      bug: Math.round((stats.types.bug / stats.total) * 100),
      optimization: Math.round((stats.types.optimization / stats.total) * 100),
      refactor: Math.round((stats.types.refactor / stats.total) * 100),
      security: Math.round((stats.types.security / stats.total) * 100),
    };
  }, [stats]);

  // 状态中文映射
  const statusMap: Record<string, string> = {
    CREATED: '已创建',
    PENDING_REVIEW: '待审核',
    APPROVED: '已批准',
    REJECTED: '已拒绝',
    IN_PROGRESS: '开发中',
    DONE: '已完成',
  };

  // 类型中文映射
  const typeMap: Record<string, string> = {
    feature: '功能',
    bug: '修复',
    optimization: '优化',
    refactor: '重构',
    security: '安全',
  };

  return (
    <div className="space-y-6 animate-slide-up">
      {/* 概览卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Backlog 需求总数 */}
        <div className="glass-panel p-5 rounded-2xl flex items-center justify-between glow-indigo relative overflow-hidden">
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-400">Backlog 需求总数</span>
            <div className="text-3xl font-extrabold text-white">{stats.total}</div>
          </div>
          <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-400">
            <ClipboardList size={24} />
          </div>
        </div>

        {/* 待审核需求 */}
        <div className="glass-panel p-5 rounded-2xl flex items-center justify-between relative overflow-hidden">
          {stats.pending > 0 && (
            <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-2xl animate-pulse-subtle" />
          )}
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-400">待审核需求</span>
            <div className="text-3xl font-extrabold text-amber-400 flex items-center gap-2">
              {stats.pending}
              {stats.pending > 0 && (
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                </span>
              )}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-amber-500/10 text-amber-400">
            <AlertCircle size={24} />
          </div>
        </div>

        {/* 已批准 / 激活中 */}
        <div className="glass-panel p-5 rounded-2xl flex items-center justify-between relative overflow-hidden">
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-400">已批准 / 激活中</span>
            <div className="text-3xl font-extrabold text-indigo-400">{stats.approved + stats.inProgress}</div>
          </div>
          <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-400">
            <PlayCircle size={24} />
          </div>
        </div>

        {/* 已完成 */}
        <div className="glass-panel p-5 rounded-2xl flex items-center justify-between relative overflow-hidden">
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-400">已完成需求</span>
            <div className="text-3xl font-extrabold text-success">{stats.done}</div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 text-success">
            <CheckCircle2 size={24} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 最近 Backlog 更新 */}
        <div className="glass-panel p-6 rounded-2xl lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold text-white tracking-wide">最近 Backlog 更新</h2>
          <div className="divide-y divide-slate-800">
            {recentStories.length === 0 ? (
              <div className="py-8 text-center text-slate-500 text-sm">暂无需求数据。</div>
            ) : (
              recentStories.map((story) => (
                <div
                  key={story.id}
                  onClick={() => onSelectStory(story.id)}
                  className="py-3 flex items-center justify-between hover:bg-white/5 px-2 rounded-xl transition duration-150 cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-indigo-400">STORY-{String(story.id).padStart(3, '0')}</span>
                      <span className="text-sm font-semibold text-white truncate max-w-md">{story.title}</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px]">{typeMap[story.type] || story.type}</span>
                      <span className={`font-semibold ${story.priority === 'P0' ? 'text-rose-400' : 'text-amber-400'}`}>{story.priority}</span>
                      <span>创建者: {story.createdBy}</span>
                    </div>
                  </div>
                  <div>
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full font-bold border ${
                        story.status === 'APPROVED'
                          ? 'border-indigo-500/30 text-indigo-400 bg-indigo-500/5'
                          : story.status === 'DONE'
                          ? 'border-emerald-500/30 text-success bg-emerald-500/5'
                          : story.status === 'REJECTED'
                          ? 'border-rose-500/30 text-danger bg-rose-500/5'
                          : story.status === 'IN_PROGRESS'
                          ? 'border-cyan-500/30 text-cyan-400 bg-cyan-500/5'
                          : 'border-amber-500/30 text-amber-400 bg-amber-500/5'
                      }`}
                    >
                      {statusMap[story.status] || story.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Backlog 治理概览 */}
        <div className="glass-panel p-6 rounded-2xl space-y-6">
          <h2 className="text-lg font-bold text-white tracking-wide">Backlog 治理概览</h2>
          
          {/* Progress Bar of Approvals */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-slate-400 font-medium">
              <span>需求审批率</span>
              <span>
                {stats.total > 0
                  ? Math.round(((stats.done + stats.approved + stats.inProgress) / (stats.total - stats.pending)) * 100 || 0)
                  : 0}
                %
              </span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden flex">
              <div
                className="bg-indigo-500 h-full rounded-full transition-all duration-500"
                style={{
                  width: `${
                    stats.total > 0
                      ? ((stats.done + stats.approved + stats.inProgress) / stats.total) * 100
                      : 0
                  }%`,
                }}
              />
              <div
                className="bg-rose-500 h-full transition-all duration-500"
                style={{ width: `${stats.total > 0 ? (stats.rejected / stats.total) * 100 : 0}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>已批准 ({stats.done + stats.approved + stats.inProgress})</span>
              <span>已拒绝 ({stats.rejected})</span>
            </div>
          </div>

          {/* Type Distribution */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-300">需求类型分布</h3>
            <div className="space-y-3">
              {[
                { label: '新功能 (Feature)', count: stats.types.feature, percentage: typePercentages.feature, color: 'bg-indigo-500' },
                { label: '缺陷修复 (Bug)', count: stats.types.bug, percentage: typePercentages.bug, color: 'bg-rose-500' },
                { label: '性能优化 (Opt)', count: stats.types.optimization, percentage: typePercentages.optimization, color: 'bg-emerald-500' },
                { label: '代码重构 (Refactor)', count: stats.types.refactor, percentage: typePercentages.refactor, color: 'bg-cyan-500' },
                { label: '安全加固 (Security)', count: stats.types.security, percentage: typePercentages.security, color: 'bg-purple-500' },
              ].map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">{item.label}</span>
                    <span className="text-white font-medium">
                      {item.count} <span className="text-slate-500">({item.percentage}%)</span>
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className={`${item.color} h-full rounded-full transition-all duration-500`}
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default Dashboard;
