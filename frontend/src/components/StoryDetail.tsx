import React from 'react';
import { Story, StoryHistory, ExecutionLog, storyApi, StoryStatus } from '../api/client';
import { X, Check, AlertTriangle, ArrowLeft, Clock, History, FileCode2, PlayCircle, Send, AlertCircle, Sparkles, CheckSquare, Square, Tag as TagIcon } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { MarkdownRenderer } from './MarkdownRenderer';
import { ConfirmDialog } from './ConfirmDialog';

interface StoryDetailProps {
  storyId: number;
  onClose: () => void;
  onRefreshList: () => void;
  currentRole: 'human' | 'agent';
  currentUser: string;
}

export const StoryDetail: React.FC<StoryDetailProps> = ({ storyId, onClose, onRefreshList, currentRole, currentUser }) => {
  const [data, setData] = React.useState<{ story: Story; history: StoryHistory[]; executionLogs: ExecutionLog[] } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [activeTab, setActiveTab] = React.useState<'details' | 'history' | 'execution'>('details');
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
      setError(err.response?.data?.error || '获取详情失败');
    } finally { setLoading(false); }
  }, [storyId]);

  React.useEffect(() => { fetchDetails(); }, [fetchDetails]);

  const handleReview = async (approve: boolean) => {
    setConfirmDialog({
      open: true, variant: approve ? 'default' : 'danger',
      title: approve ? '确认通过审核？' : '确认拒绝需求？',
      desc: approve ? '该需求将被标记为已批准，开发 Agent 可开始执行。' : '该需求将被标记为已拒绝。',
      action: async () => {
        setConfirmDialog((p) => ({ ...p, open: false }));
        setReviewSubmitting(true);
        try {
          await storyApi.review(storyId, approve, reviewComment);
          toast.success(approve ? '已通过审核' : '已拒绝需求');
          setReviewComment('');
          await fetchDetails(); onRefreshList();
        } catch (err: any) {
          toast.error(err.response?.data?.error || '审批操作失败');
        } finally { setReviewSubmitting(false); }
      },
    });
  };

  const handleStatusChange = async (targetStatus: StoryStatus) => {
    setStatusSubmitting(true);
    try {
      await storyApi.updateStatus(storyId, targetStatus);
      toast.success('状态已更新');
      await fetchDetails(); onRefreshList();
    } catch (err: any) {
      toast.error(err.response?.data?.error || '变更状态失败');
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
      toast.success(execStatus === 'SUCCESS' ? '执行成功，需求已完成' : '执行失败，状态已回滚');
      setExecLogs(''); setSimulatingExecution(false);
      await fetchDetails(); onRefreshList();
    } catch (err: any) {
      toast.error(err.response?.data?.error || '登记运行日志失败');
    } finally { setExecSubmitting(false); }
  };

  const toggleCriterion = async (idx: number) => {
    if (!data || data.story.status === 'DONE') return;
    const newChecked = !data.story.acceptanceCriteria[idx].checked;
    // Optimistic update
    setData((prev) => prev ? { ...prev, story: { ...prev.story, acceptanceCriteria: prev.story.acceptanceCriteria.map((c, i) => i === idx ? { ...c, checked: newChecked } : c) } } : prev);
    try {
      await storyApi.toggleCriterion(storyId, idx, newChecked);
      toast.success(newChecked ? '已标记为完成' : '已取消标记');
    } catch (err: any) {
      toast.error('更新失败');
      fetchDetails();
    }
  };

  if (loading) {
    return (
      <div className="glass-panel p-8 rounded-2xl flex items-center justify-center min-h-[300px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-slate-400">正在获取需求详情...</span>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass-panel p-8 rounded-2xl text-center space-y-4">
        <AlertCircle className="mx-auto text-danger" size={40} />
        <p className="text-white font-semibold">{error || '未找到该需求'}</p>
        <button onClick={onClose} className="px-4 py-2 bg-slate-800 rounded-lg text-sm font-semibold">返回列表</button>
      </div>
    );
  }

  const { story, history, executionLogs } = data;
  const statusMap: Record<string, string> = { PENDING_REVIEW: '待审核', APPROVED: '已批准', REJECTED: '已拒绝', IN_PROGRESS: '开发中', DONE: '已完成', BLOCKED: '已阻塞', CANCELLED: '已取消' };
  const typeMap: Record<string, string> = { feature: '功能需求', bug: '缺陷修复', optimization: '性能优化', refactor: '代码重构', security: '安全加固' };

  return (
    <div className="space-y-6 animate-slide-up">
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        description={confirmDialog.desc}
        variant={confirmDialog.variant}
        onConfirm={confirmDialog.action}
        onCancel={() => setConfirmDialog((p) => ({ ...p, open: false }))}
      />

      {/* Header */}
      <div className="flex items-start justify-between border-b border-slate-800 pb-4">
        <div className="space-y-1">
          <button onClick={onClose} className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition pb-1"><ArrowLeft size={14} /><span>返回看板</span></button>
          <div className="flex items-center gap-3">
            <span className="text-sm font-mono font-bold text-indigo-400">STORY-{String(story.id).padStart(3, '0')}</span>
            <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${story.status === 'APPROVED' ? 'border-indigo-500/30 text-indigo-400 bg-indigo-500/5' : story.status === 'DONE' ? 'border-emerald-500/30 text-success bg-emerald-500/5' : story.status === 'REJECTED' ? 'border-rose-500/30 text-danger bg-rose-500/5' : story.status === 'IN_PROGRESS' ? 'border-cyan-500/30 text-cyan-400 bg-cyan-500/5' : story.status === 'BLOCKED' ? 'border-orange-500/30 text-orange-400 bg-orange-500/5' : 'border-amber-500/30 text-amber-400 bg-amber-500/5'}`}>{statusMap[story.status] || story.status}</span>
          </div>
          <h1 className="text-xl font-extrabold text-white">{story.title}</h1>
        </div>
        <button onClick={onClose} className="p-1.5 bg-slate-900 border border-slate-800 rounded-lg text-slate-400 hover:text-white transition"><X size={18} /></button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800/80 gap-2">
        {([['details', '需求详情', PlayCircle], ['history', `审计历史 (${history.length})`, History], ['execution', `执行日志 (${executionLogs.length})`, FileCode2]] as const).map(([key, label, Icon]) => (
          <button key={key} onClick={() => setActiveTab(key)} className={`pb-2.5 px-4 font-semibold text-sm border-b-2 transition ${activeTab === key ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}>
            <span className="flex items-center gap-1.5"><Icon size={16} />{label}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {activeTab === 'details' && (
            <div className="space-y-6">
              <div className="glass-panel p-5 rounded-xl space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">需求描述</h3>
                <MarkdownRenderer>{story.description}</MarkdownRenderer>
              </div>
              <div className="glass-panel p-5 rounded-xl space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">验收标准</h3>
                {story.acceptanceCriteria.length === 0 ? (
                  <p className="text-slate-500 text-xs italic">未指定验收标准。</p>
                ) : (
                  <div className="space-y-2.5">
                    {story.acceptanceCriteria.map((criterion, idx) => {
                      const isChecked = criterion.checked;
                      const doneState = story.status === 'DONE';
                      return (
                        <div key={idx} onClick={() => toggleCriterion(idx)} className={`flex items-start gap-3 p-3 rounded-lg border transition ${isChecked ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-300' : 'border-slate-800/80 hover:border-slate-700 bg-slate-900/10 text-slate-300 cursor-pointer'}`}>
                          <span className="pt-0.5">{isChecked ? <CheckSquare size={16} className={doneState ? 'text-emerald-500' : 'text-emerald-400'} /> : <Square size={16} className="text-slate-500" />}</span>
                          <span className="text-sm font-medium">{criterion.text}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider pl-1">需求流转审计日志</h3>
              <div className="relative border-l-2 border-slate-800 pl-5 ml-3 space-y-5">
                {history.length === 0 ? <p className="text-slate-500 text-xs italic">暂无历史记录。</p> : history.map((h) => {
                  const actionColors: Record<string, string> = { CREATED: 'text-indigo-400', STATUS_CHANGED: 'text-cyan-400', MODIFIED: 'text-amber-400', REVIEW_APPROVED: 'text-emerald-400', REVIEW_REJECTED: 'text-rose-400', EXECUTION_FAILED_ROLLBACK: 'text-rose-400', COMMENTED: 'text-slate-400' };
                  return (
                    <div key={h.id} className="relative space-y-1 bg-slate-900/40 border border-slate-800/60 p-4 rounded-xl">
                      <span className={`absolute -left-[27px] top-[18px] flex h-3.5 w-3.5 rounded-full border ${actionColors[h.action] ? `border-current ${actionColors[h.action]}` : 'border-indigo-500'} bg-background`} />
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className={`font-semibold ${actionColors[h.action] || 'text-slate-200'}`}>{h.action}</span>
                        <div className="flex items-center gap-1 text-slate-500"><Clock size={12} /><span>{new Date(h.createdAt).toLocaleString()}</span></div>
                      </div>
                      <div className="text-xs text-slate-300">操作人: <span className="font-mono font-bold text-indigo-400">{h.changedBy}</span></div>
                      {currentRole === 'human' && h.sourceIp && <div className="text-[10px] text-slate-500 font-mono">IP: {h.sourceIp} | UA: {h.userAgent?.slice(0, 50)}</div>}
                      {h.comment && <p className="text-slate-400 text-xs mt-2 italic bg-slate-950/40 p-2 rounded border border-slate-900">"{h.comment}"</p>}
                      {h.changes && Object.keys(h.changes).length > 0 && (
                        <div className="mt-2 text-[11px] font-mono bg-slate-950/30 p-2 rounded border border-slate-900/80 space-y-1">
                          {Object.entries(h.changes).map(([field, delta]: any) => (
                            <div key={field} className="flex gap-2"><span className="text-slate-500">{field}:</span><span className="text-rose-400/80 line-through">{String(delta.from)}</span><span className="text-slate-400">→</span><span className="text-emerald-400 font-semibold">{String(delta.to)}</span></div>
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
              <div className="flex items-center justify-between pl-1">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Agent 执行日志轨迹</h3>
                {story.status === 'APPROVED' && currentRole === 'agent' && (
                  <button onClick={() => setSimulatingExecution(true)} className="flex items-center gap-1 text-xs px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg font-semibold text-white transition"><Sparkles size={12} /><span>模拟触发 Agent 执行</span></button>
                )}
              </div>

              {simulatingExecution && (
                <form onSubmit={handleSimulateExecution} className="glass-panel p-4 rounded-xl space-y-3 border-indigo-500/20">
                  <div className="flex justify-between items-center pb-2 border-b border-slate-800">
                    <span className="text-xs font-bold text-white uppercase">模拟 Agent 执行</span>
                    <button type="button" onClick={() => setSimulatingExecution(false)} className="text-slate-400 hover:text-white"><X size={14} /></button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-400 mb-1 font-semibold">执行结果</label>
                      <select value={execStatus} onChange={(e) => setExecStatus(e.target.value as any)} className="w-full py-1.5 px-2.5 input-field bg-slate-900">
                        <option value="SUCCESS">成功 SUCCESS (归档需求)</option><option value="FAILED">失败 FAILED (回退状态)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1 font-semibold">执行 Agent 标识</label>
                      <input type="text" readOnly value={currentUser} className="w-full py-1.5 px-2.5 input-field bg-slate-800/80 text-slate-500 cursor-not-allowed" />
                    </div>
                  </div>
                  <div className="text-xs">
                    <label className="block text-slate-400 mb-1 font-semibold">运行日志输出</label>
                    <textarea value={execLogs} onChange={(e) => setExecLogs(e.target.value)} placeholder="例如：正在编译运行单元测试..." rows={3} required className="w-full p-2.5 input-field font-mono text-xs" />
                  </div>
                  <div className="flex justify-end gap-2 text-xs">
                    <button type="button" onClick={() => setSimulatingExecution(false)} className="px-3 py-1.5 bg-slate-800 rounded font-semibold text-white">取消</button>
                    <button type="submit" disabled={execSubmitting} className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded font-semibold text-white flex items-center gap-1.5">{execSubmitting ? '执行中...' : '提交运行日志'}</button>
                  </div>
                </form>
              )}

              <div className="space-y-4">
                {executionLogs.length === 0 ? (
                  <div className="glass-panel py-8 text-center text-slate-500 text-xs italic rounded-xl">当前需求尚无 Agent 执行日志登记。</div>
                ) : executionLogs.map((log) => (
                  <div key={log.id} className={`glass-panel p-4 rounded-xl space-y-3 bg-slate-900/30 ${log.status === 'FAILED' ? 'border-rose-500/20' : ''}`}>
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded font-extrabold text-[10px] ${log.status === 'SUCCESS' ? 'bg-emerald-500/10 text-success' : 'bg-rose-500/10 text-danger'}`}>{log.status === 'SUCCESS' ? '运行成功' : '运行失败'}</span>
                        <span className="text-slate-400 font-medium">执行 Agent: <span className="font-mono text-indigo-400">{log.agentId}</span></span>
                      </div>
                      <span className="text-slate-500">{new Date(log.createdAt).toLocaleString()}</span>
                    </div>
                    <pre className="font-mono text-xs bg-slate-950 p-3 rounded-lg border border-slate-800 overflow-x-auto whitespace-pre-wrap text-slate-300 max-h-48 scrollbar">{log.logs}</pre>
                    {log.outputData && (
                      <details className="text-[10px] font-mono">
                        <summary className="text-slate-500 cursor-pointer hover:text-slate-300">Output Data</summary>
                        <pre className="mt-1 bg-slate-950/40 p-2.5 rounded border border-slate-800/60 text-slate-500 overflow-x-auto">{JSON.stringify(log.outputData, null, 2)}</pre>
                      </details>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right sidebar */}
        <div className="space-y-5">
          <div className="glass-panel p-5 rounded-xl space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">需求元数据</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-1"><span className="text-slate-500">需求类型</span><span className="block font-semibold text-slate-200">{typeMap[story.type] || story.type}</span></div>
              <div className="space-y-1"><span className="text-slate-500">优先级</span><span className={`block font-extrabold ${story.priority === 'P0' ? 'text-rose-400' : 'text-slate-200'}`}>{story.priority}</span></div>
              <div className="space-y-1"><span className="text-slate-500">创建人</span><span className="block font-mono text-indigo-300 font-semibold">{story.createdBy}</span></div>
              <div className="space-y-1"><span className="text-slate-500">创建时间</span><span className="block text-slate-400">{new Date(story.createdAt).toLocaleDateString()}</span></div>
              {story.assignee && <div className="space-y-1"><span className="text-slate-500">指派人</span><span className="block font-semibold text-slate-200">{story.assignee}</span></div>}
              {story.estimate && <div className="space-y-1"><span className="text-slate-500">故事点</span><span className="block font-semibold text-slate-200">{story.estimate} pt</span></div>}
            </div>
            {story.tags.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <span className="text-slate-500 text-xs flex items-center gap-1"><TagIcon size={12} />标签</span>
                <div className="flex flex-wrap gap-1">
                  {story.tags.map((tag) => <span key={tag.id} className="px-2 py-0.5 rounded text-[10px] font-medium" style={{ backgroundColor: `${tag.color}20`, color: tag.color }}>{tag.name}</span>)}
                </div>
              </div>
            )}
          </div>

          {/* Review card */}
          {story.status === 'PENDING_REVIEW' && (
            <div className="glass-panel p-5 rounded-xl border-amber-500/20 bg-amber-500/[0.02] space-y-4">
              <div className="flex items-center gap-1.5 text-amber-400 text-sm font-bold"><AlertTriangle size={16} /><span>等待人工审核</span></div>
              <p className="text-xs text-slate-400 leading-normal">该需求由 Agent 提议创建，必须经过人工审核批准后，开发 Agent 才能开始执行任务。</p>
              {currentRole === 'human' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-slate-400 text-xs mb-1 font-semibold">评审审批意见（选填）</label>
                    <textarea value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} placeholder="例如：方案合理，同意执行..." rows={2} className="w-full p-2 input-field text-xs" />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                    <button onClick={() => handleReview(false)} disabled={reviewSubmitting} className="flex items-center justify-center gap-1.5 py-2 border border-rose-500/30 text-rose-400 bg-rose-500/5 hover:bg-rose-500/10 rounded-lg active:scale-95 transition"><X size={14} /><span>拒绝需求</span></button>
                    <button onClick={() => handleReview(true)} disabled={reviewSubmitting} className="flex items-center justify-center gap-1.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg active:scale-95 transition"><Check size={14} /><span>通过审核</span></button>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500 italic p-3 bg-slate-900/30 border border-slate-800/80 rounded-lg">🔒 审批操作已锁定。请切换角色为「人类开发者」进行评审。</div>
              )}
            </div>
          )}

          {story.status === 'APPROVED' && (
            <div className="glass-panel p-5 rounded-xl border-indigo-500/20 bg-indigo-500/[0.02] space-y-4">
              <div className="flex items-center gap-1.5 text-indigo-400 text-sm font-bold"><PlayCircle size={16} /><span>等待执行中</span></div>
              <p className="text-xs text-slate-400 leading-normal">需求已获批准。开发 Agent 可拉取并自动变更状态为「开发中」。</p>
              {currentRole === 'agent' ? (
                <button onClick={() => handleStatusChange('IN_PROGRESS')} disabled={statusSubmitting} className="w-full flex items-center justify-center gap-1.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-lg transition"><Send size={14} /><span>开始执行 (Agent)</span></button>
              ) : (
                <button onClick={() => handleStatusChange('IN_PROGRESS')} disabled={statusSubmitting} className="w-full flex items-center justify-center gap-1.5 py-2 border border-slate-700 hover:border-slate-600 text-slate-300 font-semibold text-xs rounded-lg transition"><span>设为开发中 (人类强制)</span></button>
              )}
            </div>
          )}

          {story.status === 'IN_PROGRESS' && (
            <div className="glass-panel p-5 rounded-xl border-cyan-500/20 bg-cyan-500/[0.02] space-y-4">
              <div className="flex items-center gap-1.5 text-cyan-400 text-sm font-bold"><PlayCircle size={16} /><span>开发执行中</span></div>
              <p className="text-xs text-slate-400 leading-normal">Agent 正在实现该需求。可在「执行日志」中查看运行状况。</p>
              {currentRole === 'agent' ? (
                <button onClick={() => handleStatusChange('DONE')} disabled={statusSubmitting} className="w-full flex items-center justify-center gap-1.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-lg transition"><Check size={14} /><span>标记已完成 (Agent)</span></button>
              ) : (
                <button onClick={() => handleStatusChange('DONE')} disabled={statusSubmitting} className="w-full flex items-center justify-center gap-1.5 py-2 border border-slate-700 hover:border-slate-600 text-slate-300 font-semibold text-xs rounded-lg transition"><span>设为已完成 (人类强制)</span></button>
              )}
            </div>
          )}

          {story.reviewedBy && (
            <div className="glass-panel p-5 rounded-xl space-y-3 text-xs bg-slate-900/10">
              <span className="text-slate-400 font-bold block uppercase tracking-wider">流转评审意见</span>
              <div className="space-y-1"><span className="text-slate-500">评审人</span><span className="block font-semibold text-slate-300">{story.reviewedBy}</span></div>
              {story.reviewComment && <div className="space-y-1"><span className="text-slate-500">意见说明</span><MarkdownRenderer className="italic text-slate-400">{story.reviewComment}</MarkdownRenderer></div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default StoryDetail;
