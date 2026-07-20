import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { StoryType, StoryPriority, storyApi, Project } from '../api/client';
import { X, Plus, Trash2, Eye, Edit3, FileText, Send, FolderKanban } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { MarkdownRenderer } from './MarkdownRenderer';
import { Button } from './ui';
import { TYPE_META, PRIORITY_META } from '../lib/constants';

interface CreateStoryModalProps {
  onClose: () => void;
  onSuccess: () => void;
  defaultProjectId?: number | null;
  projects?: Project[];
}

export const CreateStoryModal: React.FC<CreateStoryModalProps> = ({
  onClose, onSuccess, defaultProjectId, projects = [],
}) => {
  const { t } = useTranslation();
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [type, setType] = React.useState<StoryType>('feature');
  const [priority, setPriority] = React.useState<StoryPriority>('P2');
  const [assignee, setAssignee] = React.useState('');
  const [estimate, setEstimate] = React.useState<number | ''>('');
  const [criteria, setCriteria] = React.useState<string[]>(['']);
  const [projectId, setProjectId] = React.useState<number | ''>(defaultProjectId ?? '');
  const [submitting, setSubmitting] = React.useState(false);
  const [descMode, setDescMode] = React.useState<'edit' | 'preview'>('edit');

  const handleAddCriterion = () => setCriteria([...criteria, '']);
  const handleCriterionChange = (index: number, val: string) => {
    const next = [...criteria]; next[index] = val; setCriteria(next);
  };
  const handleRemoveCriterion = (index: number) => {
    if (criteria.length === 1) return;
    setCriteria(criteria.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) { toast.error('标题和描述不能为空'); return; }
    const filteredCriteria = criteria.map((c) => c.trim()).filter(Boolean);
    if (filteredCriteria.length === 0) { toast.error('请至少添加一条验收标准'); return; }

    setSubmitting(true);
    try {
      await storyApi.create({
        title, description, type, priority,
        acceptanceCriteria: filteredCriteria,
        assignee: assignee || undefined,
        estimate: estimate || undefined,
        projectId: projectId || undefined,
      });
      toast.success('需求已创建,等待审核');
      onSuccess();
    } catch (err: any) {
      toast.error(err.response?.data?.error || '创建需求失败');
    } finally { setSubmitting(false); }
  };

  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 animate-fade-in" />
        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-2xl max-h-[90vh] flex flex-col bg-white rounded-xl shadow-modal animate-scale-in border border-slate-200">
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-slate-200">
            <Dialog.Title className="flex items-center gap-2.5 text-base font-semibold text-slate-900 tracking-tight">
              <div className="p-1.5 rounded-md bg-primary/10 text-primary">
                <FileText size={16} />
              </div>
              提议新的 Backlog 需求
            </Dialog.Title>
            <Dialog.Close asChild>
              <button className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md hover:bg-slate-100 transition" aria-label="关闭">
                <X size={18} />
              </button>
            </Dialog.Close>
          </div>

          <form id="create-story-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* 项目选择 */}
            {projects.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs text-slate-500 font-medium uppercase tracking-wider flex items-center gap-1">
                  <FolderKanban size={11} /> 所属项目
                </label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value ? parseInt(e.target.value) : '')}
                  className="w-full input-field text-sm py-2.5"
                >
                  <option value="">不指定项目</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.key})</option>
                  ))}
                </select>
              </div>
            )}

            {/* 标题 */}
            <div className="space-y-1.5">
              <label className="text-xs text-slate-500 font-medium uppercase tracking-wider">标题</label>
              <input
                type="text"
                placeholder="例如:优化 Redis 连接池设置"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                autoFocus
                className="w-full p-2.5 input-field text-sm"
              />
            </div>

            {/* 描述 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs text-slate-500 font-medium uppercase tracking-wider">详细描述(支持 Markdown)</label>
                <div className="flex bg-slate-100 border border-slate-200 rounded-md p-0.5">
                  <button
                    type="button"
                    onClick={() => setDescMode('edit')}
                    className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium uppercase transition ${descMode === 'edit' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    <Edit3 size={11} /> 编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => setDescMode('preview')}
                    className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium uppercase transition ${descMode === 'preview' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    <Eye size={11} /> 预览
                  </button>
                </div>
              </div>
              {descMode === 'edit' ? (
                <textarea
                  placeholder="目前在高负载下数据库压力较大,建议引入本地缓存或优化 Redis 规则。"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  rows={4}
                  className="w-full p-2.5 input-field text-sm font-mono"
                />
              ) : (
                <div className="w-full p-2.5 input-field text-sm min-h-[110px] overflow-y-auto">
                  {description ? <MarkdownRenderer>{description}</MarkdownRenderer> : <span className="text-slate-400 text-xs italic">暂无内容</span>}
                </div>
              )}
            </div>

            {/* 类型 / 优先级 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-500 font-medium uppercase tracking-wider">需求类型</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {Object.values(TYPE_META).map((meta) => {
                    const Icon = meta.icon;
                    const isActive = type === meta.key;
                    return (
                      <button
                        key={meta.key}
                        type="button"
                        onClick={() => setType(meta.key)}
                        className={`flex flex-col items-center gap-1 py-2 px-1 rounded-md border transition-all duration-150 ${
                          isActive
                            ? `${meta.bgClass} ${meta.textClass} border-current`
                            : 'border-slate-200 text-slate-500 hover:text-slate-700 hover:border-slate-300'
                        }`}
                        title={meta.labelEn}
                      >
                        <Icon size={14} />
                        <span className="text-xs font-medium">{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-500 font-medium uppercase tracking-wider">优先级</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {Object.values(PRIORITY_META).map((meta) => {
                    const Icon = meta.icon;
                    const isActive = priority === meta.key;
                    return (
                      <button
                        key={meta.key}
                        type="button"
                        onClick={() => setPriority(meta.key)}
                        className={`flex flex-col items-center gap-1 py-2 px-1 rounded-md border transition-all duration-150 ${
                          isActive
                            ? `${meta.bgClass} ${meta.textClass} border-current`
                            : 'border-slate-200 text-slate-500 hover:text-slate-700 hover:border-slate-300'
                        }`}
                        title={meta.label}
                      >
                        <Icon size={14} />
                        <span className="text-xs font-medium">{meta.key}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 指派人 / 故事点 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-500 font-medium uppercase tracking-wider">指派人(选填)</label>
                <input
                  type="text"
                  placeholder="例如:coder-agent-1"
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  className="w-full p-2.5 input-field text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-slate-500 font-medium uppercase tracking-wider">故事点(选填)</label>
                <select
                  value={estimate}
                  onChange={(e) => setEstimate(e.target.value ? parseInt(e.target.value) : '')}
                  className="w-full input-field text-sm py-2.5"
                >
                  <option value="">不设置</option>
                  <option value="1">1 pt</option>
                  <option value="2">2 pt</option>
                  <option value="3">3 pt</option>
                  <option value="5">5 pt</option>
                  <option value="8">8 pt</option>
                  <option value="13">13 pt</option>
                </select>
              </div>
            </div>

            {/* 验收标准 */}
            <div className="space-y-2.5">
              <div className="flex justify-between items-center">
                <label className="text-xs text-slate-500 font-medium uppercase tracking-wider">验收标准 (Acceptance Criteria)</label>
                <button
                  type="button"
                  onClick={handleAddCriterion}
                  className="flex items-center gap-1 text-xs uppercase font-medium text-primary hover:text-primary-hover transition"
                >
                  <Plus size={12} /> 添加条目
                </button>
              </div>
              <div className="space-y-2">
                {criteria.map((criterion, idx) => (
                  <div key={idx} className="flex gap-2 items-center group">
                    <span className="text-xs text-slate-400 font-mono w-6 text-center shrink-0">{String(idx + 1).padStart(2, '0')}</span>
                    <input
                      type="text"
                      placeholder={`验证条件 #${idx + 1}`}
                      value={criterion}
                      onChange={(e) => handleCriterionChange(idx, e.target.value)}
                      className="w-full p-2 input-field text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveCriterion(idx)}
                      disabled={criteria.length === 1}
                      className="p-2 text-slate-400 hover:text-red-600 disabled:opacity-40 disabled:cursor-not-allowed transition rounded-md hover:bg-red-50"
                      aria-label="删除条目"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </form>

          {/* Footer */}
          <div className="flex justify-end gap-2.5 p-5 border-t border-slate-200 bg-slate-50">
            <Button variant="ghost" type="button" onClick={onClose}>{t('common.cancel')}</Button>
            <Button
              type="submit"
              form="create-story-form"
              loading={submitting}
              icon={!submitting ? <Send size={14} /> : undefined}
            >
              {t('story.submit')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default CreateStoryModal;
