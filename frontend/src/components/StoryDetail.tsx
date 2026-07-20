import React from 'react';
import { useTranslation } from 'react-i18next';
import { Story, StoryHistory, ExecutionLog, storyApi, StoryStatus } from '../api/client';
import {
  X, Check, ArrowLeft, Clock, History, FileCode2, PlayCircle, Send,
  AlertCircle, Sparkles, CheckSquare, Square, Tag as TagIcon, Lock, ChevronRight,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { MarkdownRenderer } from './MarkdownRenderer';
import { ConfirmDialog } from './ConfirmDialog';
import { StatusBadge, TypeBadge, PriorityBadge, StoryIdTag, TagPill, Card, Button, LoadingState } from './ui';
import { HISTORY_ACTION_META, formatRelativeTime } from '../lib/constants';

interface StoryDetailProps {
  storyId: number;
  onClose: () => void;
  onRefreshList: () => void;
  currentRole: 'human' | 'agent';
  currentUser: string;
}

type TabKey = 'details' | 'history' | 'execution';

export const StoryDetail: React.FC<StoryDetailProps> = ({ storyId, onClose, onRefreshList, currentRole, currentUser }) => {
  const { t } = useTranslation();
  const [data, setData] = React.useState<{ story: Story; history: StoryHistory[]; executionLogs: ExecutionLog[] } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [activeTab, setActiveTab] = React.useState<TabKey>('details');
  const [reviewComment, setReviewComment] = React.useState('');
  const [reviewSubmitting, setReviewSubmitting] = React.useState(false);
  const [statusSubmitting, setStatusSubmitting] = React.useState(false);
  const [simulatingExecution, setSimulatingExecution] = React.useState(false);
  const [execStatus, setExecStatus] = React.useState<'SUCCESS' | 'FAILED'>('SUCCESS');
  const [execLogs, setExecLogs] = React.useState('');
  const [execSubmitting, setExecSubmitting] = React.useState(false);
  const [confirmDialog, setConfirmDialog] = React.useState<{ open: boolean; title: string; desc: string; action: () => void; variant?: 'danger' | 'default' }>({ open: false, title: '', desc: '', action: () => {} });

  const fetchDetails = React.useCallback(async () => {
    setLoading(true); setError('');
    try {
      const details = await storyApi.getById(storyId);
      setData(details);
    } catch (err: any) {
      setError(err.response?.data?.error || t('storyDetail.fetchFailed'));
    } finally { setLoading(false); }
  }, [storyId]);

  React.useEffect(() => { fetchDetails(); }, [fetchDetails]);

  const handleReview = async (approve: boolean) => {
    setConfirmDialog({
      open: true, variant: approve ? 'default' : 'danger',
      title: approve ? t('storyDetail.approveConfirmTitle') : t('storyDetail.rejectConfirmTitle'),
      desc: approve ? t('storyDetail.approveConfirmDesc') : t('storyDetail.rejectConfirmDesc'),
      action: async () => {
        setConfirmDialog((p) => ({ ...p, open: false }));
        setReviewSubmitting(true);
        try {
          await storyApi.review(storyId, approve, reviewComment);
          toast.success(approve ? t('toast.reviewApproved') : t('toast.reviewRejected'));
          setReviewComment('');
          await fetchDetails(); onRefreshList();
        } catch (err: any) {
          toast.error(err.response?.data?.error || t('storyDetail.reviewFail'));
        } finally { setReviewSubmitting(false); }
      },
    });
  };

  const handleStatusChange = async (targetStatus: StoryStatus) => {
    setStatusSubmitting(true);
    try {
      await storyApi.updateStatus(storyId, targetStatus);
      toast.success(t('toast.statusUpdated'));
      await fetchDetails(); onRefreshList();
    } catch (err: any) {
      toast.error(err.response?.data?.error || t('storyDetail.statusChangeFail'));
    } finally { setStatusSubmitting(false); }
  };

  const handleSimulateExecution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!execLogs.trim()) return;
    setExecSubmitting(true);
    try {
      if (data?.story.status !== 'IN_PROGRESS' && execStatus === 'SUCCESS') {
        await storyApi.updateStatus(storyId, 'IN_PROGRESS');
      }
      await storyApi.submitExecution(storyId, {
        status: execStatus, logs: execLogs,
        outputData: { timestamp: new Date().toISOString(), criteriaMet: data?.story.acceptanceCriteria.filter((c) => c.checked).length || 0 },
      });
      if (execStatus === 'SUCCESS') await storyApi.updateStatus(storyId, 'DONE');
      else await storyApi.updateStatus(storyId, 'APPROVED');
      toast.success(execStatus === 'SUCCESS' ? t('toast.executionSuccess') : t('toast.executionFailed'));
      setExecLogs(''); setSimulatingExecution(false);
      await fetchDetails(); onRefreshList();
    } catch (err: any) {
      toast.error(err.response?.data?.error || t('storyDetail.execLogFail'));
    } finally { setExecSubmitting(false); }
  };

  const toggleCriterion = async (idx: number) => {
    if (!data || data.story.status === 'DONE') return;
    const newChecked = !data.story.acceptanceCriteria[idx].checked;
    setData((prev) => prev ? { ...prev, story: { ...prev.story, acceptanceCriteria: prev.story.acceptanceCriteria.map((c, i) => i === idx ? { ...c, checked: newChecked } : c) } } : prev);
    try {
      await storyApi.toggleCriterion(storyId, idx, newChecked);
      toast.success(newChecked ? t('toast.criterionChecked') : t('toast.criterionUnchecked'));
    } catch (err: any) {
      toast.error('更新失败');
      fetchDetails();
    }
  };

  if (loading) {
    return (
      <Card className="min-h-[300px] flex items-center justify-center">
        <LoadingState text="正在获取需求详情..." />
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
          <AlertCircle size={26} />
        </div>
        <p className="text-slate-900 font-medium">{error || '未找到该需求'}</p>
        <Button variant="secondary" onClick={onClose}>返回列表</Button>
      </Card>
    );
  }

  const { story, history, executionLogs } = data;

  const tabs: { key: TabKey; label: string; count?: number; icon: React.ReactNode }[] = [
    { key: 'details', label: '需求详情', icon: <PlayCircle size={15} /> },
    { key: 'history', label: '审计历史', count: history.length, icon: <History size={15} /> },
    { key: 'execution', label: '执行日志', count: executionLogs.length, icon: <FileCode2 size={15} /> },
  ];

  return (
    <div className="space-y-6 animate-fade-in-up">
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        description={confirmDialog.desc}
        variant={confirmDialog.variant}
        onConfirm={confirmDialog.action}
        onCancel={() => setConfirmDialog((p) => ({ ...p, open: false }))}
      />

      {/* Header */}
      <div className="space-y-3">
        <button
          onClick={onClose}
          className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 transition group"
        >
          <ArrowLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" />
          <span>{t('storyDetail.backToBoard')}</span>
        </button>

        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <StoryIdTag id={story.id} />
              <StatusBadge status={story.status} size="sm" withIcon />
              <TypeBadge type={story.type} size="sm" withIcon />
              <PriorityBadge priority={story.priority} size="sm" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900 leading-tight">{story.title}</h1>
          </div>
          <button
            onClick={onClose}
            className="p-2 bg-white border border-slate-300 rounded-md text-slate-500 hover:text-slate-900 hover:border-slate-400 transition shrink-0"
            aria-label="关闭"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-1 overflow-x-auto scrollbar-hide" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            role="tab"
            aria-selected={activeTab === tab.key}
            className={`flex items-center gap-1.5 pb-2.5 px-4 font-medium text-sm border-b-2 transition-all duration-150 whitespace-nowrap ${
              activeTab === tab.key
                ? 'border-primary text-primary'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.count !== undefined && tab.count > 0 && (
              <span className={`px-1.5 py-0.5 rounded-full text-xs font-semibold ${
                activeTab === tab.key ? 'bg-primary/10 text-primary' : 'bg-slate-100 text-slate-500'
              }`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          {activeTab === 'details' && (
            <div className="space-y-6">
              <Card className="p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-1 h-4 rounded-full bg-primary" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">需求描述</h3>
                </div>
                <MarkdownRenderer>{story.description}</MarkdownRenderer>
              </Card>

              <Card className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-1 h-4 rounded-full bg-emerald-500" />
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">验收标准</h3>
                  </div>
                  {story.acceptanceCriteria.length > 0 && (
                    <span className="text-xs text-slate-500">
                      已完成 <strong className="text-emerald-600">{story.acceptanceCriteria.filter((c) => c.checked).length}</strong> / {story.acceptanceCriteria.length}
                    </span>
                  )}
                </div>
                {story.acceptanceCriteria.length === 0 ? (
                  <p className="text-slate-400 text-xs italic">未指定验收标准。</p>
                ) : (
                  <div className="space-y-2">
                    {story.acceptanceCriteria.map((criterion, idx) => {
                      const isChecked = criterion.checked;
                      const doneState = story.status === 'DONE';
                      return (
                        <div
                          key={idx}
                          onClick={() => toggleCriterion(idx)}
                          className={`flex items-start gap-3 p-3 rounded-md border transition-all duration-150 ${
                            isChecked
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                              : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700 cursor-pointer hover:bg-slate-50'
                          } ${doneState ? 'cursor-default' : 'cursor-pointer'}`}
                        >
                          <span className="pt-0.5">
                            {isChecked
                              ? <CheckSquare size={16} className={doneState ? 'text-emerald-600' : 'text-emerald-500'} />
                              : <Square size={16} className="text-slate-400" />
                            }
                          </span>
                          <span className="text-sm font-medium leading-relaxed">{criterion.text}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-1 h-4 rounded-full bg-cyan-500" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">需求流转审计日志</h3>
              </div>
              <div className="relative border-l-2 border-slate-200 pl-6 ml-2 space-y-4">
                {history.length === 0 ? (
                  <p className="text-slate-400 text-xs italic">暂无历史记录。</p>
                ) : history.map((h) => {
                  const actionMeta = HISTORY_ACTION_META[h.action];
                  return (
                    <div key={h.id} className="relative space-y-1.5 bg-white border border-slate-200 p-4 rounded-lg shadow-sm">
                      <span
                        className={`absolute -left-[31px] top-[18px] flex h-3.5 w-3.5 rounded-full border-2 border-white ${actionMeta ? actionMeta.color : 'text-primary'}`}
                        style={{ backgroundColor: 'currentColor' }}
                      >
                        <span className={`absolute inset-0.5 rounded-full ${actionMeta ? actionMeta.color : 'text-primary'}`} style={{ backgroundColor: 'currentColor' }} />
                      </span>
                      <div className="flex items-center justify-between text-xs">
                        <span className={`font-semibold ${actionMeta ? actionMeta.color : 'text-slate-700'}`}>
                          {actionMeta?.label || h.action}
                        </span>
                        <div className="flex items-center gap-1 text-slate-400">
                          <Clock size={11} />
                          <span>{formatRelativeTime(h.createdAt)}</span>
                        </div>
                      </div>
                      <div className="text-xs text-slate-600">
                        操作人: <span className="font-mono font-semibold text-primary">{h.changedBy}</span>
                      </div>
                      {currentRole === 'human' && h.sourceIp && (
                        <div className="text-xs text-slate-400 font-mono">IP: {h.sourceIp} | UA: {h.userAgent?.slice(0, 50)}</div>
                      )}
                      {h.comment && (
                        <p className="text-slate-500 text-xs mt-2 italic bg-slate-50 p-2.5 rounded-md border border-slate-200">
                          "{h.comment}"
                        </p>
                      )}
                      {h.changes && Object.keys(h.changes).length > 0 && (
                        <div className="mt-2 text-xs font-mono bg-slate-50 p-2.5 rounded-md border border-slate-200 space-y-1">
                          {Object.entries(h.changes).map(([field, delta]: any) => (
                            <div key={field} className="flex gap-2 flex-wrap">
                              <span className="text-slate-400">{field}:</span>
                              <span className="text-red-600 line-through">{String(delta.from)}</span>
                              <ChevronRight size={11} className="text-slate-300" />
                              <span className="text-emerald-600 font-semibold">{String(delta.to)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'execution' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-1 h-4 rounded-full bg-violet-500" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Agent 执行日志轨迹</h3>
                </div>
                {story.status === 'APPROVED' && currentRole === 'agent' && (
                  <Button size="xs" variant="primary" icon={<Sparkles size={12} />} onClick={() => setSimulatingExecution(true)}>
                    模拟触发 Agent 执行
                  </Button>
                )}
              </div>

              {simulatingExecution && (
                <Card className="p-4 space-y-3 border-primary/20 animate-fade-in-up">
                  <form onSubmit={handleSimulateExecution} className="space-y-3">
                    <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                      <span className="text-xs font-semibold text-slate-900 uppercase tracking-wider">模拟 Agent 执行</span>
                      <button type="button" onClick={() => setSimulatingExecution(false)} className="text-slate-400 hover:text-slate-900 transition">
                        <X size={14} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-slate-500 mb-1 font-medium">执行结果</label>
                        <select value={execStatus} onChange={(e) => setExecStatus(e.target.value as any)} className="w-full py-1.5 px-2.5 input-field">
                          <option value="SUCCESS">成功 SUCCESS (归档需求)</option>
                          <option value="FAILED">失败 FAILED (回退状态)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-500 mb-1 font-medium">执行 Agent 标识</label>
                        <input type="text" readOnly value={currentUser} className="w-full py-1.5 px-2.5 input-field text-slate-400 cursor-not-allowed" />
                      </div>
                    </div>
                    <div className="text-xs">
                      <label className="block text-slate-500 mb-1 font-medium">运行日志输出</label>
                      <textarea
                        value={execLogs}
                        onChange={(e) => setExecLogs(e.target.value)}
                        placeholder="例如:正在编译运行单元测试..."
                        rows={3}
                        required
                        className="w-full p-2.5 input-field font-mono text-xs"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" size="sm" variant="ghost" onClick={() => setSimulatingExecution(false)}>取消</Button>
                      <Button type="submit" size="sm" loading={execSubmitting}>提交运行日志</Button>
                    </div>
                  </form>
                </Card>
              )}

              <div className="space-y-3">
                {executionLogs.length === 0 ? (
                  <Card className="py-8 text-center">
                    <div className="text-slate-400 text-xs italic">当前需求尚无 Agent 执行日志登记。</div>
                  </Card>
                ) : executionLogs.map((log) => (
                  <Card key={log.id} className={`p-4 space-y-3 ${log.status === 'FAILED' ? 'border-red-200' : ''}`}>
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded font-semibold text-xs ${log.status === 'SUCCESS' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                          {log.status === 'SUCCESS' ? '运行成功' : '运行失败'}
                        </span>
                        <span className="text-slate-500">
                          执行 Agent: <span className="font-mono text-primary font-semibold">{log.agentId}</span>
                        </span>
                      </div>
                      <span className="text-slate-400">{formatRelativeTime(log.createdAt)}</span>
                    </div>
                    <pre className="font-mono text-xs bg-slate-50 p-3 rounded-md border border-slate-200 overflow-x-auto whitespace-pre-wrap text-slate-700 max-h-48">
                      {log.logs}
                    </pre>
                    {log.outputData && (
                      <details className="text-xs font-mono">
                        <summary className="text-slate-400 cursor-pointer hover:text-slate-600">Output Data</summary>
                        <pre className="mt-1 bg-slate-50 p-2.5 rounded border border-slate-200 text-slate-500 overflow-x-auto">
                          {JSON.stringify(log.outputData, null, 2)}
                        </pre>
                      </details>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right sidebar */}
        <div className="space-y-5">
          {/* 元数据卡片 */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 rounded-full bg-slate-400" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">需求元数据</h3>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <span className="text-slate-400 text-xs uppercase tracking-wider">类型</span>
                <div><TypeBadge type={story.type} size="sm" withIcon /></div>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400 text-xs uppercase tracking-wider">优先级</span>
                <div><PriorityBadge priority={story.priority} size="sm" /></div>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400 text-xs uppercase tracking-wider">创建人</span>
                <span className="block font-mono text-primary font-medium">{story.createdBy}</span>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400 text-xs uppercase tracking-wider">创建时间</span>
                <span className="block text-slate-600">{formatRelativeTime(story.createdAt)}</span>
              </div>
              {story.assignee && (
                <div className="space-y-1">
                  <span className="text-slate-400 text-xs uppercase tracking-wider">指派人</span>
                  <span className="block font-medium text-slate-700 font-mono">{story.assignee}</span>
                </div>
              )}
              {story.estimate && (
                <div className="space-y-1">
                  <span className="text-slate-400 text-xs uppercase tracking-wider">故事点</span>
                  <span className="block font-medium text-slate-700 font-mono">{story.estimate} pt</span>
                </div>
              )}
            </div>
            {story.tags.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-slate-200">
                <span className="text-slate-400 text-xs flex items-center gap-1 uppercase tracking-wider">
                  <TagIcon size={11} /> 标签
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {story.tags.map((tag) => <TagPill key={tag.id} tag={tag} size="sm" />)}
                </div>
              </div>
            )}
          </Card>

          {/* 状态操作卡片 */}
          {story.status === 'PENDING_REVIEW' && (
            <Card className="p-5 space-y-4 border-amber-200 bg-amber-50/50">
              <div className="flex items-center gap-2 text-amber-700 text-sm font-semibold">
                <AlertCircle size={16} />
                <span>等待人工审核</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                该需求由 Agent 提议创建,必须经过人工审核批准后,开发 Agent 才能开始执行任务。
              </p>
              {currentRole === 'human' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-slate-500 text-xs mb-1 font-medium uppercase tracking-wider">评审审批意见(选填)</label>
                    <textarea
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="例如:方案合理,同意执行..."
                      rows={2}
                      className="w-full p-2 input-field text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button size="sm" variant="danger" icon={<X size={14} />} loading={reviewSubmitting} onClick={() => handleReview(false)}>
                      拒绝需求
                    </Button>
                    <Button size="sm" variant="success" icon={<Check size={14} />} loading={reviewSubmitting} onClick={() => handleReview(true)}>
                      通过审核
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500 italic p-3 bg-white border border-slate-200 rounded-md flex items-center gap-2">
                  <Lock size={12} className="shrink-0" />
                  <span>审批操作已锁定。请切换角色为「人类开发者」进行评审。</span>
                </div>
              )}
            </Card>
          )}

          {story.status === 'APPROVED' && (
            <Card className="p-5 space-y-4 border-blue-200 bg-blue-50/50">
              <div className="flex items-center gap-2 text-blue-700 text-sm font-semibold">
                <PlayCircle size={16} />
                <span>等待执行中</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                需求已获批准。开发 Agent 可拉取并自动变更状态为「开发中」。
              </p>
              {currentRole === 'agent' ? (
                <Button fullWidth size="sm" variant="primary" icon={<Send size={14} />} loading={statusSubmitting} onClick={() => handleStatusChange('IN_PROGRESS')}>
                  开始执行 (Agent)
                </Button>
              ) : (
                <Button fullWidth size="sm" variant="outline" loading={statusSubmitting} onClick={() => handleStatusChange('IN_PROGRESS')}>
                  设为开发中 (人类强制)
                </Button>
              )}
            </Card>
          )}

          {story.status === 'IN_PROGRESS' && (
            <Card className="p-5 space-y-4 border-cyan-200 bg-cyan-50/50">
              <div className="flex items-center gap-2 text-cyan-700 text-sm font-semibold">
                <PlayCircle size={16} />
                <span>开发执行中</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Agent 正在实现该需求。可在「执行日志」中查看运行状况。
              </p>
              {currentRole === 'agent' ? (
                <Button fullWidth size="sm" variant="success" icon={<Check size={14} />} loading={statusSubmitting} onClick={() => handleStatusChange('DONE')}>
                  标记已完成 (Agent)
                </Button>
              ) : (
                <Button fullWidth size="sm" variant="outline" loading={statusSubmitting} onClick={() => handleStatusChange('DONE')}>
                  设为已完成 (人类强制)
                </Button>
              )}
            </Card>
          )}

          {/* 评审意见 */}
          {story.reviewedBy && (
            <Card className="p-5 space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-1 h-4 rounded-full bg-slate-400" />
                <span className="text-slate-500 font-semibold uppercase tracking-wider">流转评审意见</span>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400 text-xs uppercase tracking-wider">评审人</span>
                <span className="block font-medium text-slate-700 font-mono">{story.reviewedBy}</span>
              </div>
              {story.reviewComment && (
                <div className="space-y-1">
                  <span className="text-slate-400 text-xs uppercase tracking-wider">意见说明</span>
                  <MarkdownRenderer className="italic text-slate-600">{story.reviewComment}</MarkdownRenderer>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default StoryDetail;
