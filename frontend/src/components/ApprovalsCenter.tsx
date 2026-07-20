// Epic S1: ApprovalsCenter - 审批中心页面 (卡片视图 + 列表视图)
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { approvalApi, PendingApprovalItem, ApprovalStats, SlaTrendPoint, MyApprovalHistoryItem, storyApi, Story } from '../api/client';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import {
  CheckSquare, Clock, Flame, CheckCircle2, RefreshCw, CheckCheck, X,
  Inbox, TrendingUp, History, AlertTriangle, ChevronLeft, ChevronRight,
  List, LayoutGrid, Keyboard, FileText,
} from 'lucide-react';
import { Card, Button, ButtonGroup, PriorityBadge, StoryIdTag, LoadingState, NoResults, TypeBadge } from './ui';
import { MarkdownRenderer } from './MarkdownRenderer';
import { formatRelativeTime } from '../lib/constants';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const SLA_META = {
  normal: { labelKey: 'approvals.slaNormal', color: '#059669', bgClass: 'bg-emerald-50', textClass: 'text-emerald-700', borderClass: 'border-emerald-200', icon: CheckCircle2 },
  overdue: { labelKey: 'approvals.slaOverdue', color: '#D97706', bgClass: 'bg-amber-50', textClass: 'text-amber-700', borderClass: 'border-amber-200', icon: Clock },
  critical: { labelKey: 'approvals.slaCritical', color: '#DC2626', bgClass: 'bg-red-50', textClass: 'text-red-700', borderClass: 'border-red-200', icon: Flame },
};
type TabKey = 'pending' | 'trend' | 'history';
type ViewMode = 'list' | 'cards';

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

// ============================================================
// 卡片视图组件
// ============================================================
const ApprovalCardView: React.FC<{
  items: PendingApprovalItem[];
  onReview: (id: number, approve: boolean, comment?: string) => Promise<void>;
}> = ({ items, onReview }) => {
  const { t } = useTranslation();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [storyDetail, setStoryDetail] = useState<Story | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [showKeyboardHint, setShowKeyboardHint] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // 当前卡片对应的原始 item
  const currentItem = items[currentIndex];
  const isFinished = currentIndex >= items.length;

  // 加载完整 Story 详情
  const fetchDetail = useCallback(async (id: number) => {
    setLoadingDetail(true);
    setStoryDetail(null);
    try {
      const data = await storyApi.getById(id);
      setStoryDetail(data.story);
    } catch {
      // 降级:用 item 中的基本信息构造最小 Story
      const item = items.find(i => i.id === id);
      if (item) {
        setStoryDetail({
          id: item.id,
          title: item.title,
          description: '',
          type: item.type as any,
          priority: item.priority,
          status: 'PENDING_REVIEW',
          acceptanceCriteria: [],
          tags: [],
          createdBy: item.createdBy,
          createdAt: item.createdAt,
          updatedAt: item.createdAt,
        } as Story);
      }
    } finally {
      setLoadingDetail(false);
    }
  }, [items]);

  // 当 currentIndex 变化时加载详情
  useEffect(() => {
    if (currentItem) {
      setComment('');
      fetchDetail(currentItem.id);
    }
  }, [currentIndex, currentItem, fetchDetail]);

  // 键盘快捷键
  useEffect(() => {
    if (isFinished || submitting) return;
    const handler = (e: KeyboardEvent) => {
      // 如果焦点在输入框中,不拦截字母键
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA';

      if (e.key === 'ArrowLeft' && currentIndex > 0) {
        e.preventDefault();
        setCurrentIndex(i => Math.max(0, i - 1));
      } else if (e.key === 'ArrowRight' && currentIndex < items.length - 1) {
        e.preventDefault();
        setCurrentIndex(i => Math.min(items.length - 1, i + 1));
      } else if (!inInput && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        handleApprove();
      } else if (!inInput && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        handleReject();
      } else if (e.key === '?') {
        e.preventDefault();
        setShowKeyboardHint(s => !s);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [currentIndex, items.length, isFinished, submitting]);

  // 审批通过
  const handleApprove = useCallback(async () => {
    if (!currentItem || submitting) return;
    setSubmitting(true);
    try {
      await onReview(currentItem.id, true, comment.trim() || undefined);
      setReviewedCount(c => c + 1);
      setComment('');
      // 自动跳转下一张
      if (currentIndex < items.length) {
        setCurrentIndex(i => i + 1);
      }
    } finally {
      setSubmitting(false);
    }
  }, [currentItem, submitting, comment, onReview, currentIndex, items.length]);

  // 审批拒绝
  const handleReject = useCallback(async () => {
    if (!currentItem || submitting) return;
    setSubmitting(true);
    try {
      await onReview(currentItem.id, false, comment.trim() || undefined);
      setReviewedCount(c => c + 1);
      setComment('');
      if (currentIndex < items.length) {
        setCurrentIndex(i => i + 1);
      }
    } finally {
      setSubmitting(false);
    }
  }, [currentItem, submitting, comment, onReview, currentIndex, items.length]);

  // 解析验收标准
  const criteria = storyDetail?.acceptanceCriteria ?? [];

  if (items.length === 0) {
    return (
      <Card className="p-12 text-center space-y-3 animate-fade-in-up">
        <div className="w-14 h-14 mx-auto rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-500">
          <CheckCircle2 size={26} />
        </div>
        <div>
          <p className="text-slate-700 font-medium text-sm">{t('approvals.cardNoMore')}</p>
          <p className="text-slate-400 text-xs mt-1">{t('approvals.cardNoMoreDesc')}</p>
        </div>
      </Card>
    );
  }

  if (isFinished) {
    return (
      <Card className="p-12 text-center space-y-4 animate-fade-in-up">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-500">
          <CheckCircle2 size={32} />
        </div>
        <div>
          <p className="text-slate-900 font-semibold text-base">{t('approvals.cardNoMore')}</p>
          <p className="text-slate-400 text-sm mt-1">{t('approvals.cardNoMoreDesc')}</p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-600 text-sm font-medium">
          <CheckCheck size={14} />
          {t('approvals.cardReviewedCount', { count: reviewedCount })}
        </div>
      </Card>
    );
  }

  const slaConfig = currentItem ? (SLA_META[currentItem.slaStatus] || SLA_META.normal) : SLA_META.normal;
  const SlaIcon = slaConfig.icon;

  return (
    <div className="space-y-4 animate-fade-in-up">
      {/* 进度条 + 计数 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-slate-700">
            {t('approvals.cardOf', { current: currentIndex + 1, total: items.length })}
          </span>
          {reviewedCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-xs font-medium border border-emerald-100">
              <CheckCheck size={11} />
              {t('approvals.cardReviewedCount', { count: reviewedCount })}
            </span>
          )}
        </div>
        <button
          onClick={() => setShowKeyboardHint(s => !s)}
          className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 transition"
        >
          <Keyboard size={13} />
          <span className="hidden sm:inline">{t('approvals.cardKeyboardHint')}</span>
        </button>
      </div>

      {/* 进度条 */}
      <div className="h-1 rounded-full bg-slate-100 overflow-hidden">
        <div
          className="h-full bg-primary rounded-full transition-all duration-300 ease-out"
          style={{ width: `${((currentIndex + reviewedCount) / (items.length + reviewedCount)) * 100}%` }}
        />
      </div>

      {/* 卡片主体 */}
      <div ref={cardRef} className="relative">
        {loadingDetail ? (
          <Card className="p-8">
            <LoadingState text={t('approvals.cardLoadingDetail')} />
          </Card>
        ) : currentItem ? (
          <Card className="overflow-hidden">
            {/* 卡片头部 — SLA 状态 + ID + 标题 */}
            <div className={`px-6 py-4 border-b border-slate-200 ${slaConfig.bgClass} ${slaConfig.borderClass}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <StoryIdTag id={currentItem.id} size="sm" />
                  <PriorityBadge priority={currentItem.priority} size="sm" solid />
                  <TypeBadge type={currentItem.type as any} size="sm" withIcon />
                </div>
                <div className={`flex items-center gap-1.5 px-2 py-1 rounded-md ${slaConfig.bgClass} ${slaConfig.textClass} border ${slaConfig.borderClass} text-xs font-medium`}>
                  <SlaIcon size={12} />
                  <span>{t(slaConfig.labelKey)}</span>
                  <span className="text-slate-400">·</span>
                  <span>{currentItem.waitingMinutes >= 60 ? `${Math.floor(currentItem.waitingMinutes / 60)}h${currentItem.waitingMinutes % 60}m` : `${currentItem.waitingMinutes}m`}</span>
                </div>
              </div>
              <h2 className="text-lg font-bold text-slate-900 mt-3 leading-snug">{currentItem.title}</h2>
              <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                <span>{t('common.creator')}: <span className="font-medium text-slate-600">{currentItem.createdBy}</span></span>
                {storyDetail?.assignee && (
                  <>
                    <span className="text-slate-300">·</span>
                    <span>{t('common.assignee')}: <span className="font-medium text-slate-600">{storyDetail.assignee}</span></span>
                  </>
                )}
                <span className="text-slate-300">·</span>
                <span>{formatRelativeTime(currentItem.createdAt)}</span>
              </div>
            </div>

            {/* 卡片内容 — 完整需求描述 */}
            <div className="px-6 py-5 max-h-[45vh] overflow-y-auto">
              {storyDetail?.description ? (
                <div className="prose prose-sm prose-slate max-w-none">
                  <MarkdownRenderer>{storyDetail.description}</MarkdownRenderer>
                </div>
              ) : (
                <p className="text-sm text-slate-400 italic">{t('storyDetail.description')}</p>
              )}

              {/* 验收标准 */}
              {criteria.length > 0 && (
                <div className="mt-5 pt-4 border-t border-slate-200">
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <FileText size={12} />
                    {t('storyDetail.acceptanceCriteria')}
                  </h4>
                  <ul className="space-y-1.5">
                    {criteria.map((c, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                        <span className="mt-0.5 w-4 h-4 rounded-full border-2 border-slate-300 shrink-0" />
                        <span>{c.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 估算和标签 */}
              {storyDetail && (
                <div className="mt-4 pt-3 border-t border-slate-200 flex items-center gap-4 text-xs text-slate-500">
                  {storyDetail.estimate && (
                    <span className="flex items-center gap-1">
                      <span className="text-slate-400">SP:</span>
                      <span className="font-semibold text-slate-700">{storyDetail.estimate}pt</span>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* 卡片底部 — 审批操作区 */}
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/50 space-y-3">
              {/* 补充建议输入框 */}
              <div>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t('approvals.cardCommentPlaceholder')}
                  rows={2}
                  className="w-full px-3 py-2 input-field text-sm resize-none"
                  disabled={submitting}
                />
              </div>

              {/* 操作按钮 */}
              <div className="flex items-center justify-between gap-3">
                {/* 导航 */}
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setCurrentIndex(i => Math.max(0, i - 1))}
                    disabled={currentIndex === 0}
                    className="p-2 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition"
                    title={t('approvals.cardPrev')}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    onClick={() => setCurrentIndex(i => Math.min(items.length - 1, i + 1))}
                    disabled={currentIndex >= items.length - 1}
                    className="p-2 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition"
                    title={t('approvals.cardNext')}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>

                {/* 审批按钮 */}
                <div className="flex items-center gap-2">
                  <Button
                    variant="danger"
                    icon={<X size={15} />}
                    onClick={handleReject}
                    loading={submitting}
                  >
                    <span className="hidden sm:inline">{t('approvals.cardReject')}</span>
                    <kbd className="hidden md:inline-block ml-1 px-1 py-0.5 text-[10px] font-mono font-medium bg-white/15 border border-white/20 rounded">R</kbd>
                  </Button>
                  <Button
                    variant="success"
                    icon={<CheckCircle2 size={15} />}
                    onClick={handleApprove}
                    loading={submitting}
                  >
                    <span className="hidden sm:inline">{t('approvals.cardApprove')}</span>
                    <kbd className="hidden md:inline-block ml-1 px-1 py-0.5 text-[10px] font-mono font-medium bg-white/15 border border-white/20 rounded">A</kbd>
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        ) : null}
      </div>

      {/* 键盘快捷键帮助浮层 */}
      {showKeyboardHint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={() => setShowKeyboardHint(false)}>
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
          <Card className="relative p-6 max-w-sm space-y-3 animate-scale-in" >
            <div className="flex items-center gap-2">
              <Keyboard size={18} className="text-primary" />
              <h3 className="text-sm font-semibold text-slate-900">{t('approvals.cardKeyboardHint')}</h3>
            </div>
            <div className="space-y-2 text-sm">
              {[
                { key: '← / →', action: t('approvals.cardPrev') + ' / ' + t('approvals.cardNext') },
                { key: 'A', action: t('approvals.cardApprove') },
                { key: 'R', action: t('approvals.cardReject') },
                { key: '?', action: t('approvals.cardKeyboardHint') },
              ].map(({ key, action }) => (
                <div key={key} className="flex items-center justify-between">
                  <kbd className="px-2 py-1 text-xs font-mono font-medium bg-slate-100 border border-slate-300 rounded-md text-slate-700">{key}</kbd>
                  <span className="text-slate-600 text-xs">{action}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

// ============================================================
// 主组件
// ============================================================
export const ApprovalsCenter: React.FC<{ currentRole?: 'human' | 'agent'; currentUser?: string }> = () => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabKey>('pending');
  const [pending, setPending] = useState<{ items: PendingApprovalItem[]; stats: ApprovalStats } | null>(null);
  const [trend, setTrend] = useState<SlaTrendPoint[]>([]);
  const [history, setHistory] = useState<MyApprovalHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [viewMode, setViewMode] = useState<ViewMode>(() => (localStorage.getItem('abm_approval_view') as ViewMode) || 'cards');

  // 持久化视图模式
  useEffect(() => { localStorage.setItem('abm_approval_view', viewMode); }, [viewMode]);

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
    } catch {
      toast.error(t('common.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleReview = async (id: number, approve: boolean, comment?: string) => {
    try {
      await storyApi.review(id, approve, comment);
      toast.success(approve ? t('toast.reviewApproved') : t('toast.reviewRejected'));
      // 重新拉取数据
      const p = await approvalApi.getPending();
      setPending(p);
    } catch {
      toast.error(t('toast.updateFailed'));
    }
  };

  const handleBulkReview = async (approve: boolean) => {
    if (selectedIds.size === 0) return;
    try {
      await storyApi.bulkReview(Array.from(selectedIds), approve);
      toast.success(t('toast.bulkSuccess', { action: approve ? t('approvals.cardApprove') : t('approvals.cardReject'), count: selectedIds.size, failed: '' }));
      setSelectedIds(new Set());
      fetchData();
    } catch {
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
        <div className="flex items-center gap-2">
          <ButtonGroup
            items={[
              { value: 'pending', label: t('approvals.tabPending'), icon: <CheckSquare size={14} /> },
              { value: 'trend', label: t('approvals.tabTrend'), icon: <TrendingUp size={14} /> },
              { value: 'history', label: t('approvals.tabHistory'), icon: <History size={14} /> },
            ]}
            value={activeTab}
            onChange={(v: string) => setActiveTab(v as TabKey)}
          />
          <Button icon={<RefreshCw size={14} />} onClick={fetchData}>{t('common.retry')}</Button>
        </div>
      </div>

      {/* 统计条 */}
      {activeTab === 'pending' && pending && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard icon={<Clock size={18} className="text-blue-600" />} label={t('approvals.statTodayNew')} value={pending.stats.todayNew} accent="bg-blue-100 text-blue-600" />
          <StatCard icon={<Inbox size={18} className="text-amber-600" />} label={t('approvals.statPendingTotal')} value={pending.stats.pendingTotal} accent="bg-amber-100 text-amber-600" />
          <StatCard icon={<AlertTriangle size={18} className="text-slate-600" />} label={t('approvals.statAvgWait')} value={`${Math.round(pending.stats.avgWaitingMinutes)}m`} accent="bg-slate-100 text-slate-600" />
          <StatCard icon={<Flame size={18} className="text-red-600" />} label={t('approvals.statP0Overdue')} value={pending.stats.p0Overdue} hint={t('approvals.statP0OverdueHint')} accent="bg-red-100 text-red-600" />
        </div>
      )}

      {/* 视图切换 (仅 pending tab 显示) */}
      {activeTab === 'pending' && pending && pending.items.length > 0 && (
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md p-0.5">
            <button
              onClick={() => setViewMode('cards')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition ${viewMode === 'cards' ? 'bg-primary/10 text-primary' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <LayoutGrid size={13} />
              {t('approvals.viewCards')}
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition ${viewMode === 'list' ? 'bg-primary/10 text-primary' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <List size={13} />
              {t('approvals.viewList')}
            </button>
          </div>
        </div>
      )}

      {/* 内容区 — 卡片视图 */}
      {activeTab === 'pending' && pending && viewMode === 'cards' && (
        <ApprovalCardView items={pending.items} onReview={handleReview} />
      )}

      {/* 内容区 — 列表视图 */}
      {activeTab === 'pending' && pending && viewMode === 'list' && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
            <div className="text-xs font-medium text-slate-600">
              {selectedIds.size > 0 && <span className="text-primary">{t('approvals.selected', { count: selectedIds.size })}</span>}
            </div>
            {selectedIds.size > 0 && (
              <div className="flex gap-2">
                <Button size="xs" icon={<CheckCheck size={12} />} onClick={() => handleBulkReview(true)}>{t('approvals.bulkApprove')}</Button>
                <Button size="xs" variant="danger" icon={<X size={12} />} onClick={() => handleBulkReview(false)}>{t('approvals.bulkReject')}</Button>
              </div>
            )}
          </div>
          {pending.items.length === 0 ? (
            <NoResults title={t('approvals.noPending')} />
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
                        {item.waitingMinutes >= 60 ? `${Math.floor(item.waitingMinutes / 60)}h${item.waitingMinutes % 60}m` : `${item.waitingMinutes}m`}
                      </span>
                      <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded ${slaConfig.bgClass} ${slaConfig.textClass} border ${slaConfig.borderClass}`}>
                        <SlaIcon size={10} />
                        <span>{t(slaConfig.labelKey)}</span>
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

      {activeTab === 'pending' && pending && pending.items.length === 0 && viewMode === 'cards' && (
        <ApprovalCardView items={[]} onReview={handleReview} />
      )}

      {/* SLA 趋势 */}
      {activeTab === 'trend' && (
        <Card className="p-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">{t('approvals.trendTitle')}</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={trend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="avgHours" stroke="#3b82f6" name={t('approvals.trendAvg')} strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="p90Hours" stroke="#f59e0b" name={t('approvals.trendP90')} strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      )}

      {/* 审批历史 */}
      {activeTab === 'history' && (
        <Card className="overflow-hidden">
          {history.length === 0 ? <NoResults title={t('approvals.noHistory')} /> : (
            <div className="divide-y divide-slate-100">
              {history.map((h) => (
                <div key={h.historyId} className="flex items-center gap-3 px-4 py-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${h.action === 'REVIEW_APPROVED' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                    {h.action === 'REVIEW_APPROVED' ? <CheckCircle2 size={14} /> : <X size={14} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <StoryIdTag id={h.storyId} size="xs" />
                      <span className="text-sm font-medium text-slate-900 truncate">{h.storyTitle}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{formatRelativeTime(h.reviewedAt)} · {h.comment || t('approvals.noComment')}</div>
                  </div>
                  <div className={`px-2 py-0.5 rounded text-xs font-medium ${h.action === 'REVIEW_APPROVED' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                    {h.action === 'REVIEW_APPROVED' ? t('approvals.approve') : t('approvals.reject')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};

export default ApprovalsCenter;
