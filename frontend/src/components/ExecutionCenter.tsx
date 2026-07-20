// Epic S2: ExecutionCenter - 执行日志中心
import React, { useState, useCallback, useEffect } from 'react';
import {
  executionApi,
  ExecutionLogItem,
  ExecutionStats,
  AgentAggregation,
} from '../api/client';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import {
  FileCode2,
  CheckCircle2,
  XCircle,
  PlayCircle,
  AlertTriangle,
  RefreshCw,
  Clock,
  Activity,
  Terminal,
  Cpu,
  ChevronRight,
  X,
  Copy,
  ExternalLink,
  Filter,
} from 'lucide-react';
import {
  Card,
  Button,
  ButtonGroup,
  PriorityBadge,
  TypeBadge,
  StoryIdTag,
  LoadingState,
  NoResults,
} from './ui';
import { formatRelativeTime } from '../lib/constants';

// 状态配置
const STATUS_META: Record<string, {
  label: string; labelEn: string; color: string;
  bgClass: string; textClass: string; borderClass: string;
  icon: typeof CheckCircle2;
}> = {
  SUCCESS: { label: '成功', labelEn: 'Success', color: '#059669', bgClass: 'bg-emerald-50', textClass: 'text-emerald-700', borderClass: 'border-emerald-200', icon: CheckCircle2 },
  FAILED: { label: '失败', labelEn: 'Failed', color: '#DC2626', bgClass: 'bg-red-50', textClass: 'text-red-700', borderClass: 'border-red-200', icon: XCircle },
  RUNNING: { label: '运行中', labelEn: 'Running', color: '#2563EB', bgClass: 'bg-blue-50', textClass: 'text-blue-700', borderClass: 'border-blue-200', icon: PlayCircle },
};

type TabKey = 'logs' | 'agents';

// 统计卡片
const StatCard: React.FC<{ icon: React.ReactNode; label: string; value: React.ReactNode; accent: string }> = ({ icon, label, value, accent }) => (
  <Card className="p-4">
    <div className="flex items-start justify-between">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <span className="text-2xl font-bold text-slate-900 tabular-nums">{value}</span>
      </div>
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${accent}`}>{icon}</div>
    </div>
  </Card>
);

export const ExecutionCenter: React.FC<{ currentRole: 'human' | 'agent'; currentUser: string; onSelectStory?: (id: number) => void }> = ({ currentRole, currentUser, onSelectStory }) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabKey>('logs');
  const [data, setData] = useState<{ items: ExecutionLogItem[]; stats: ExecutionStats } | null>(null);
  const [agents, setAgents] = useState<AgentAggregation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState<ExecutionLogItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // 过滤器
  const [timeRange, setTimeRange] = useState<'1h' | '24h' | '7d' | '30d'>('24h');
  const [statusFilter, setStatusFilter] = useState<'RUNNING' | 'SUCCESS' | 'FAILED' | ''>('');
  const [agentFilter, setAgentFilter] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const filters: any = { timeRange };
      if (statusFilter) filters.status = statusFilter;
      if (agentFilter) filters.agentId = agentFilter;

      const [execData, agentData] = await Promise.all([
        executionApi.list(filters),
        executionApi.getAgentSummary(7),
      ]);
      setData(execData);
      setAgents(agentData);
    } catch (err: any) {
      toast.error(t('common.loading'));
    } finally {
      setLoading(false);
    }
  }, [timeRange, statusFilter, agentFilter, t]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // 打开详情抽屉
  const openDetail = async (id: number) => {
    try {
      const log = await executionApi.getById(id);
      setSelectedLog(log);
      setDrawerOpen(true);
    } catch {
      toast.error(t('common.loading'));
    }
  };

  // 复制 JSON
  const copyJson = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('已复制');
  };

  if (loading) return <LoadingState text={t('common.loading')} />;

  const stats = data?.stats;
  const isAlert = stats && stats.failedRate1h > 20;

  return (
    <div className="space-y-6">
      {/* 头部 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <FileCode2 size={20} className="text-primary" />
          <h2 className="text-xl font-semibold text-slate-900">{t('app.nav.execution')}</h2>
        </div>
        <div className="flex items-center gap-3">
          <ButtonGroup
            items={[
              { value: 'logs', label: t('app.nav.execution'), icon: <FileCode2 size={14} /> },
              { value: 'agents', label: t('execution.tabAgents'), icon: <Cpu size={14} /> },
            ]}
            value={activeTab}
            onChange={(v: string) => setActiveTab(v as TabKey)}
          />
          <Button icon={<RefreshCw size={14} />} onClick={fetchData}>{t('common.retry')}</Button>
        </div>
      </div>

      {/* 失败告警横幅 */}
      {stats && stats.failedCount1h > 0 && (
        <div className={`p-4 rounded-lg border flex items-center justify-between animate-fade-in-up ${
          isAlert ? 'border-red-300 bg-red-50' : 'border-amber-200 bg-amber-50'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${isAlert ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-amber-100 text-amber-600'}`}>
              <AlertTriangle size={18} />
            </div>
            <div>
              <div className={`text-sm font-semibold ${isAlert ? 'text-red-700' : 'text-amber-700'}`}>
                {t('execution.alertTitle')} · {t('execution.alertRate', { rate: stats.failedRate1h, count: stats.failedCount1h })}
              </div>
              <div className="text-xs text-slate-500">
                {t('execution.alertHint', { total: stats.total1h })}
              </div>
            </div>
          </div>
          <Button size="sm" variant="ghost" onClick={() => { setStatusFilter('FAILED'); setTimeRange('1h'); }}>
            {t('execution.viewFailed')}
          </Button>
        </div>
      )}

      {/* 统计条 */}
      {stats && activeTab === 'logs' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard icon={<Activity size={18} className="text-blue-600" />} label={t('execution.statTotal')} value={stats.total} accent="bg-blue-100 text-blue-600" />
          <StatCard icon={<CheckCircle2 size={18} className="text-emerald-600" />} label={t('execution.statSuccessRate')} value={`${stats.successRate}%`} accent="bg-emerald-100 text-emerald-600" />
          <StatCard icon={<XCircle size={18} className="text-red-600" />} label={t('execution.statFailed')} value={stats.failedCount} accent="bg-red-100 text-red-600" />
          <StatCard icon={<PlayCircle size={18} className="text-amber-600" />} label={t('execution.statRunning')} value={stats.runningCount} accent="bg-amber-100 text-amber-600" />
        </div>
      )}

      {/* 日志列表 */}
      {activeTab === 'logs' && data && (
        <Card className="overflow-hidden">
          {/* 过滤栏 */}
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/50">
            <ButtonGroup
              items={[
                { value: '1h', label: '1h' },
                { value: '24h', label: '24h' },
                { value: '7d', label: '7d' },
                { value: '30d', label: '30d' },
              ]}
              value={timeRange}
              onChange={(v: string) => setTimeRange(v as any)}
              size="xs"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="text-xs px-2 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 focus:ring-1 focus:ring-primary/50"
            >
              <option value="">{t('common.all')} {t('execution.status')}</option>
              <option value="SUCCESS">{t('execution.statusSuccess')}</option>
              <option value="FAILED">{t('execution.statusFailed')}</option>
              <option value="RUNNING">{t('execution.statusRunning')}</option>
            </select>
            <input
              type="text"
              placeholder={t('execution.filterAgent')}
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              className="text-xs px-2 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 w-40 focus:ring-1 focus:ring-primary/50"
            />
          </div>

          {/* 列表 */}
          {data.items.length === 0 ? (
            <NoResults />
          ) : (
            <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {data.items.map((log, idx) => {
                const statusConfig = STATUS_META[log.status] || STATUS_META.SUCCESS;
                const StatusIcon = statusConfig.icon;
                return (
                  <div
                    key={log.id}
                    className={`flex items-center gap-3 px-4 py-3 hover:bg-slate-50 cursor-pointer transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}
                    onClick={() => openDetail(log.id)}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${statusConfig.bgClass} ${statusConfig.textClass}`}>
                      <StatusIcon size={14} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StoryIdTag id={log.storyId} size="xs" />
                        <span className="text-sm font-medium text-slate-900 truncate">{log.storyTitle}</span>
                        <PriorityBadge priority={log.storyPriority as any} size="xs" />
                        <TypeBadge type={log.storyType as any} size="xs" />
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 truncate font-mono">{log.logSummary}</div>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 shrink-0">
                      <span className="font-mono">{log.agentId}</span>
                      <span>·</span>
                      <span>{formatRelativeTime(log.createdAt)}</span>
                      <ChevronRight size={14} className="text-slate-300" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* Agent 维度聚合 */}
      {activeTab === 'agents' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {agents.length === 0 ? (
            <Card className="col-span-full p-8">
              <NoResults />
            </Card>
          ) : agents.map((agent) => {
            const rateColor = agent.successRate >= 90 ? 'text-emerald-600' : agent.successRate >= 70 ? 'text-amber-600' : 'text-red-600';
            return (
              <Card key={agent.agentId} className="p-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-lg bg-indigo-100 flex items-center justify-center">
                    <Terminal size={18} className="text-indigo-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-900 font-mono truncate">{agent.agentId}</div>
                    <div className="text-xs text-slate-500">{formatRelativeTime(agent.lastExecutionAt)}</div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-md bg-slate-50">
                    <div className="text-lg font-bold text-slate-900 tabular-nums">{agent.totalExecutions}</div>
                    <div className="text-xs text-slate-500">{t('execution.statTotal')}</div>
                  </div>
                  <div className="p-2 rounded-md bg-emerald-50">
                    <div className="text-lg font-bold text-emerald-700 tabular-nums">{agent.successCount}</div>
                    <div className="text-xs text-slate-500">{t('execution.statusSuccess')}</div>
                  </div>
                  <div className="p-2 rounded-md bg-red-50">
                    <div className="text-lg font-bold text-red-700 tabular-nums">{agent.failedCount}</div>
                    <div className="text-xs text-slate-500">{t('execution.statusFailed')}</div>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div className="text-xs text-slate-500">{t('execution.statSuccessRate')}</div>
                  <div className={`text-sm font-bold ${rateColor}`}>{agent.successRate}%</div>
                </div>
                {agent.lastFailureSummary && (
                  <div className="mt-2 p-2 rounded-md bg-red-50 border border-red-100">
                    <div className="text-xs text-red-600 font-medium mb-1">{t('execution.lastFailure')}</div>
                    <div className="text-xs text-slate-600 font-mono line-clamp-2">{agent.lastFailureSummary}</div>
                  </div>
                )}
                <Button
                  size="xs"
                  variant="ghost"
                  fullWidth
                  className="mt-3"
                  icon={<Filter size={12} />}
                  onClick={() => { setAgentFilter(agent.agentId); setActiveTab('logs'); }}
                >
                  {t('execution.viewAgentLogs')}
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      {/* 详情抽屉 */}
      {drawerOpen && selectedLog && (
        <>
          <div className="fixed inset-0 bg-black/30 z-40 animate-fade-in" onClick={() => setDrawerOpen(false)} />
          <div className="fixed right-0 top-0 bottom-0 w-full max-w-2xl bg-white shadow-2xl z-50 flex flex-col animate-slide-in-right">
            {/* 抽屉头部 */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                {(() => {
                  const sc = STATUS_META[selectedLog.status] || STATUS_META.SUCCESS;
                  const SI = sc.icon;
                  return (
                    <div className={`flex items-center gap-1.5 px-2 py-1 rounded-md ${sc.bgClass} ${sc.textClass} border ${sc.borderClass}`}>
                      <SI size={12} />
                      <span className="text-xs font-medium">{sc.label}</span>
                    </div>
                  );
                })()}
                <StoryIdTag id={selectedLog.storyId} size="xs" />
                <span className="text-sm font-medium text-slate-900 truncate">{selectedLog.storyTitle}</span>
              </div>
              <button onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-md hover:bg-slate-100">
                <X size={18} className="text-slate-500" />
              </button>
            </div>

            {/* 抽屉内容 */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* 元数据 */}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs text-slate-500 mb-1">{t('execution.detailAgent')}</div>
                  <div className="font-mono text-slate-900">{selectedLog.agentId}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 mb-1">{t('common.createdAt')}</div>
                  <div className="text-slate-900">{formatRelativeTime(selectedLog.createdAt)}</div>
                </div>
              </div>

              {/* 完整日志 */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t('execution.detailLogs')}</div>
                  <Button size="xs" variant="ghost" icon={<Copy size={12} />} onClick={() => copyJson(selectedLog.logs)}>
                    {t('execution.copyLogs')}
                  </Button>
                </div>
                <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto max-h-96 overflow-y-auto">
                  {selectedLog.logs}
                </pre>
              </div>

              {/* 输出数据 */}
              {selectedLog.outputData && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t('execution.detailOutput')}</div>
                    <Button size="xs" variant="ghost" icon={<Copy size={12} />} onClick={() => copyJson(JSON.stringify(selectedLog.outputData, null, 2))}>
                      {t('execution.copyJson')}
                    </Button>
                  </div>
                  <pre className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono overflow-x-auto max-h-64 overflow-y-auto">
                    {JSON.stringify(selectedLog.outputData, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {/* 抽屉底部操作 */}
            <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50">
              {onSelectStory && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ExternalLink size={14} />}
                  onClick={() => { onSelectStory(selectedLog.storyId); setDrawerOpen(false); }}
                >
                  {t('execution.goToStory')}
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setDrawerOpen(false)}>
                {t('common.close')}
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ExecutionCenter;
