import React from 'react';
import { StoryType, StoryPriority, storyApi } from '../api/client';
import { X, Plus, Trash2 } from 'lucide-react';

interface CreateStoryModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export const CreateStoryModal: React.FC<CreateStoryModalProps> = ({ onClose, onSuccess }) => {
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [type, setType] = React.useState<StoryType>('feature');
  const [priority, setPriority] = React.useState<StoryPriority>('P2');
  
  // 验收标准动态列表
  const [criteria, setCriteria] = React.useState<string[]>(['']);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  const handleAddCriterion = () => {
    setCriteria([...criteria, '']);
  };

  const handleCriterionChange = (index: number, val: string) => {
    const next = [...criteria];
    next[index] = val;
    setCriteria(next);
  };

  const handleRemoveCriterion = (index: number) => {
    if (criteria.length === 1) return;
    setCriteria(criteria.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setError('标题和描述不能为空。');
      return;
    }

    setSubmitting(true);
    setError('');

    const filteredCriteria = criteria.map(c => c.trim()).filter(Boolean);

    try {
      await storyApi.create({
        title,
        description,
        type,
        priority,
        acceptanceCriteria: filteredCriteria,
      });
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.error || '创建需求失败。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="glass-panel w-full max-w-2xl rounded-2xl flex flex-col max-h-[90vh] overflow-hidden shadow-2xl">
        {/* 头部 */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <h2 className="text-lg font-bold text-white tracking-wide">提议新的 Backlog 需求</h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white rounded-lg transition">
            <X size={20} />
          </button>
        </div>

        {/* 表单主体 */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar">
          {error && (
            <div className="p-3 bg-danger/10 border border-danger/20 text-danger text-xs font-semibold rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 标题 */}
            <div className="md:col-span-2 space-y-1">
              <label className="text-xs text-slate-400 font-bold uppercase tracking-wider">标题</label>
              <input
                type="text"
                placeholder="例如：优化 Redis 连接池设置"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full p-2.5 input-field text-sm"
              />
            </div>

            {/* 描述 */}
            <div className="md:col-span-2 space-y-1">
              <label className="text-xs text-slate-400 font-bold uppercase tracking-wider">详细描述</label>
              <textarea
                placeholder="目前在高负载下数据库压力较大，建议引入本地缓存或优化 Redis 规则。"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                rows={3}
                className="w-full p-2.5 input-field text-sm"
              />
            </div>

            {/* 类型 */}
            <div className="space-y-1">
              <label className="text-xs text-slate-400 font-bold uppercase tracking-wider">需求类型</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as StoryType)}
                className="w-full p-2.5 input-field text-sm bg-slate-900"
              >
                <option value="feature">新功能 (Feature)</option>
                <option value="bug">缺陷修复 (Bug Fix)</option>
                <option value="optimization">性能优化 (Optimization)</option>
                <option value="refactor">代码重构 (Refactor)</option>
                <option value="security">安全加固 (Security)</option>
              </select>
            </div>

            {/* 优先级 */}
            <div className="space-y-1">
              <label className="text-xs text-slate-400 font-bold uppercase tracking-wider">优先级</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as StoryPriority)}
                className="w-full p-2.5 input-field text-sm bg-slate-900"
              >
                <option value="P0">P0 (紧急阻断)</option>
                <option value="P1">P1 (高优)</option>
                <option value="P2">P2 (中优)</option>
                <option value="P3">P3 (低优)</option>
              </select>
            </div>
          </div>

          {/* 验收标准 */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs text-slate-400 font-bold uppercase tracking-wider">验收标准 (Acceptance Criteria)</label>
              <button
                type="button"
                onClick={handleAddCriterion}
                className="flex items-center gap-1 text-[10px] uppercase font-bold text-indigo-400 hover:text-indigo-300 transition"
              >
                <Plus size={12} />
                <span>添加条目</span>
              </button>
            </div>
            
            <div className="space-y-2">
              {criteria.map((criterion, idx) => (
                <div key={idx} className="flex gap-2 items-center">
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
                    className="p-2 text-slate-500 hover:text-rose-400 disabled:opacity-40 disabled:hover:text-slate-500 transition rounded"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 操作 */}
          <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-800 text-sm font-semibold">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition shadow-lg shadow-indigo-600/10"
            >
              {submitting ? '提交中...' : '提交需求'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
export default CreateStoryModal;
