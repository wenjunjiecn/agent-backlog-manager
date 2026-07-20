// Epic S1: ApprovalsCenter - 审批中心页面
import React, { useState, useCallback, useEffect } from 'react';
import { approvalApi, PendingApprovalItem, ApprovalStats, SlaTrendPoint, MyApprovalHistoryItem, storyApi, StoryPriority } from '../api/client';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { CheckSquare, Clock, Flame, CheckCircle2, RefreshCw, CheckCheck, X, ChevronDown, ChevronRight, Inbox, TrendingUp, History, AlertTriangle } from 'lucide-react';
import { Card, Button, ButtonGroup, PriorityBadge, StoryIdTag, LoadingState, NoResults, TypeBadge } from './ui';
import { formatRelativeTime, PRIORITY_META } from '../lib/constants';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const SLA_META = {
  normal: { label: '正常', labelEn: 'Normal', color: '#059669', bgClass: 'bg-emerald-50', textClass: 'text-emerald-700', borderClass: 'border-emerald-200', icon: CheckCircle2 },
  overdue: { label: '超时', labelEn: 'Overdue', color: '#D97706', bgClass: 'bg-amber-50', textClass: 'text-amber-700', borderClass: 'border-amber-200', icon: Clock },
  critical: { label: '严重超时', labelEn: 'Critical', color: '#DC2626', bgClass: 'bg-red-50', textClass: 'text-red-700', borderClass: 'border-red-200', icon: Flame },
};
type TabKey = 'pending' | 'trend' | 'history';

const StatCard: React.FC<{ icon: React.ReactNode; label: string; value: React.ReactNode; hint?: string; accent: string }> = ({ icon, label, value, hint, accent }) => (
  <Card className="p-4">
    <div className="flex items-start justify-between">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <span className="text-2xl font-bold text-slate-900 tabular-nums">{value}</span>
        {hint && <span className="text-xs text-slate-400">{hint}</span>}
      </div>
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${accent}`}>{icon}</div>
    </div>
  </Card>
);

export const ApprovalsCenter: React.FC<{ currentRole: 'human' | 'agent'; currentUser: string }> = ({ currentRole, currentUser }) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabKey>('pending');
  const [pending, setPending] = useState<{ items: PendingApprovalItem[]; stats: ApprovalStats } | null>(null);
  const [trend, setTrend] = useState<SlaTrendPoint[]>([]);
  const [history, setHistory] = useState<MyApprovalHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [p, tr, h] = await Promise.all([
        approvalApi.getPending(),
        approvalApi.getSlaTrend(7),
        approvalApi.getMyHistory(30),
      ]);
      setPending(p);
      setTrend(tr);
      setHistory(h);
    } catch (err: any) {
      toast.error(t('common.loading'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleReview = async (id: number, approve: boolean, comment?: string) => {
    try {
      await storyApi.review(id, approve, comment);
      toast.success(approve ? t('toast.reviewApproved') : t('toast.reviewRejected'));
      fetchData();
    } catch (err: any) {
      toast.error(t('toast.updateFailed'));
    }
  };

  const handleBulkReview = async (approve: boolean) => {
    if (selectedIds.size === 0) return;
    try {
      await storyApi.bulkReview(Array.from(selectedIds), approve);
      toast.success(t('toast.bulkSuccess', { action: approve ? 'approve' : 'reject', count: selectedIds.size, failed: '' }));
      setSelectedIds(new Set());
      fetchData();
    } catch (err: any) {
      toast.error(t('toast.bulkFail'));
    }
  };

  if (loading) return <LoadingState text={t('common.loading')} />;

  return (
    <div className="space-y-6">
      {/* 头部与标签切换 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <CheckSquare size={20} className="text-primary" />
          <h2 className="text-xl font-semibold text-slate-900">{t('app.nav.approvals')}</h2>
        </div>
        <ButtonGroup
          items={[
            { value: 'pending', label: t('storyDetail.pendingReview'), icon: <CheckSquare size={14} /> },
            { value: 'trend', label: 'SLA 趋势', icon: <TrendingUp size={14} /> },
            { value: 'history', label: '审批历史', icon: <History size={14} /> },
          ]}
          value={activeTab}
          onChange={(v: string) => setActiveTab(v as TabKey)}
        />
        <Button icon={<RefreshCw size={14} />} onClick={fetchData}>{t('common.retry')}</Button>
      </div>

      {/* 统计条 */}
      {activeTab === 'pending' && pending && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard icon={<Clock size={18} className="text-blue-600" />} label="今日新增" value={pending.stats.todayNew} accent="bg-blue-100 text-blue-600" />
          <StatCard icon={<Inbox size={18} className="text-amber-600" />} label="待审批总数" value={pending.stats.pendingTotal} accent="bg-amber-100 text-amber-600" />
          <StatCard icon={<AlertTriangle size={18} className="text-slate-600" />} label="平均等待" value={`${Math.round(pending.stats.avgWaitingMinutes)}m`} accent="bg-slate-100 text-slate-600" />
          <StatCard icon={<Flame size={18} className="text-red-600" />} label="P0 超时" value={pending.stats.p0Overdue} hint="大于 15 分钟" accent="bg-red-100 text-red-600" />
        </div>
      )}

      {/* 内容区 */}
      {activeTab === 'pending' && pending && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
            <div className="text-xs font-medium text-slate-600">
              {selectedIds.size > 0 && <span className="text-primary">已选 {selectedIds.size} 项</span>}
            </div>
            {selectedIds.size > 0 && (
              <div className="flex gap-2">
                <Button size="xs" icon={<CheckCheck size={12} />} onClick={() => handleBulkReview(true)}>批量通过</Button>
                <Button size="xs" variant="danger" icon={<X size={12} />} onClick={() => handleBulkReview(false)}>批量拒绝</Button>
              </div>
            )}
          </div>
          {pending.items.length === 0 ? (
            <NoResults />
          ) : (
            <div className="divide-y divide-slate-100">
              {pending.items.map((item, idx) => {
                const slaConfig = SLA_META[item.slaStatus] || SLA_META.normal;
                const SlaIcon = slaConfig.icon;
                return (
                <div key={item.id} className={`flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3 hover:bg-slate-50 ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}`}>
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <input type="checkbox" checked={selectedIds.has(item.id)} onChange={() => {
                      const s = new Set(selectedIds);
                      if (s.has(item.id)) s.delete(item.id); else s.add(item.id);
                      setSelectedIds(s);
                    }} className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary/50 cursor-pointer" />
                    <StoryIdTag id={item.id} size="xs" />
                    <PriorityBadge priority={item.priority} size="xs" solid />
                    <span className="text-sm font-medium text-slate-900 truncate">{item.title}</span>
                    <TypeBadge type={item.type as any} size="xs" />
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="truncate">{item.createdBy}</span>
                    <span>·</span>
                    <span className={`font-medium ${item.slaStatus === 'critical' ? 'text-red-600' : item.slaStatus === 'overdue' ? 'text-amber-600' : ''}`}>
                      {item.waitingMinutes >= 60 ? `${Math.floor(item.waitingMinutes/60)}h${item.waitingMinutes%60}m` : `${item.waitingMinutes}m`}
                    </span>
                    <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded ${slaConfig.bgClass} ${slaConfig.textClass} border ${slaConfig.borderClass}`}>
                      <SlaIcon size={10} />
                      <span>{slaConfig.label}</span>
                    </div>
                    <Button size="xs" icon={<CheckCircle2 size={12} />} onClick={() => handleReview(item.id, true)}>{t('approvals.approve')}</Button>
                    <Button size="xs" variant="ghost" icon={<X size={12} />} onClick={() => handleReview(item.id, false)}>{t('approvals.reject')}</Button>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'trend' && (
        <Card className="p-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">近 7 天审批 SLA 趋势</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={trend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="avgHours" stroke="#3b82f6" name="平均(小时)" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="p90Hours" stroke="#f59e0b" name="P90(小时)" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      )}

      {activeTab === 'history' && (
        <Card className="overflow-hidden">
          <div className="divide-y divide-slate-100">
            {history.length === 0 ? <NoResults /> : history.map((h) => (
              <div key={h.historyId} className="flex items-center gap-3 px-4 py-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${h.action === 'REVIEW_APPROVED' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                  {h.action === 'REVIEW_APPROVED' ? <CheckCircle2 size={14} /> : <X size={14} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <StoryIdTag id={h.storyId} size="xs" />
                    <span className="text-sm font-medium text-slate-900 truncate">{h.storyTitle}</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{formatRelativeTime(h.reviewedAt)} · {h.comment || '无意见'}</div>
                </div>
                <div className={`px-2 py-0.5 rounded text-xs font-medium ${h.action === 'REVIEW_APPROVED' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                  {h.action === 'REVIEW_APPROVED' ? '通过' : '拒绝'}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};

export default ApprovalsCenter;