// Project management center
import React, { useState, useEffect, useCallback } from 'react';
import { projectApi, Project } from '../api/client';
import {
  FolderKanban, Plus, Archive, Settings as SettingsIcon, X, Palette, Key,
} from 'lucide-react';
import { Card, Button, Badge } from './ui';
import { toast } from 'react-hot-toast';
import { formatRelativeTime } from '../lib/constants';

const PROJECT_COLORS = [
  '#6366f1', '#7c3aed', '#dc2626', '#ea580c', '#d97706',
  '#059669', '#0891b2', '#2563eb', '#9333ea', '#475569',
];

export const ProjectsCenter: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const data = await projectApi.list(includeArchived);
      setProjects(data);
    } catch (err: any) {
      toast.error(err.response?.data?.error || '加载项目失败');
    } finally { setLoading(false); }
  }, [includeArchived]);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  const handleArchive = async (id: number) => {
    if (!confirm('确认归档此项目?项目下的 Story 不会被删除。')) return;
    try {
      await projectApi.archive(id);
      toast.success('项目已归档');
      fetchProjects();
    } catch (err: any) {
      toast.error(err.response?.data?.error || '归档失败');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FolderKanban size={20} className="text-primary" />
          <h2 className="text-xl font-semibold text-slate-900">项目管理</h2>
          <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-xs text-slate-600 font-mono">
            {projects.length} 个项目
          </span>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="accent-primary"
            />
            显示已归档
          </label>
          <Button size="sm" icon={<Plus size={15} />} onClick={() => setShowCreate(true)}>
            新建项目
          </Button>
        </div>
      </div>

      {/* Project grid */}
      {loading ? (
        <Card className="p-12 text-center text-slate-400 text-sm">加载中...</Card>
      ) : projects.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
            <FolderKanban size={26} />
          </div>
          <div>
            <p className="text-slate-700 font-medium text-sm">暂无项目</p>
            <p className="text-slate-400 text-xs mt-1">创建第一个项目,开始按项目隔离管理 Backlog 需求。</p>
          </div>
          <Button size="sm" icon={<Plus size={14} />} onClick={() => setShowCreate(true)}>新建项目</Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => (
            <Card key={project.id} className="p-5 space-y-3 transition-all hover:shadow-card-hover">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center font-bold text-white text-sm shadow-sm"
                    style={{ backgroundColor: project.color }}
                  >
                    {project.key.slice(0, 2)}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 leading-tight">{project.name}</h3>
                    <span className="text-xs text-slate-400 font-mono">{project.key}</span>
                  </div>
                </div>
                {project.status === 'ARCHIVED' && (
                  <Badge size="xs" className="bg-slate-100 text-slate-500 border-slate-200">已归档</Badge>
                )}
              </div>

              {project.description && (
                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{project.description}</p>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs text-slate-400">
                <span>创建于 {formatRelativeTime(project.createdAt)}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setEditing(project)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition"
                    title="编辑"
                  >
                    <SettingsIcon size={13} />
                  </button>
                  {project.status === 'ACTIVE' && (
                    <button
                      onClick={() => handleArchive(project.id)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-orange-600 hover:bg-orange-50 transition"
                      title="归档"
                    >
                      <Archive size={13} />
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <ProjectModal
          onClose={() => setShowCreate(false)}
          onSuccess={() => { setShowCreate(false); fetchProjects(); }}
        />
      )}

      {/* Edit modal */}
      {editing && (
        <ProjectModal
          project={editing}
          onClose={() => setEditing(null)}
          onSuccess={() => { setEditing(null); fetchProjects(); }}
        />
      )}
    </div>
  );
};

// ============================================================
// Project create/edit modal
// ============================================================
interface ProjectModalProps {
  project?: Project;
  onClose: () => void;
  onSuccess: () => void;
}

const ProjectModal: React.FC<ProjectModalProps> = ({ project, onClose, onSuccess }) => {
  const [name, setName] = useState(project?.name || '');
  const [key, setKey] = useState(project?.key || '');
  const [description, setDescription] = useState(project?.description || '');
  const [color, setColor] = useState(project?.color || PROJECT_COLORS[0]);
  const [submitting, setSubmitting] = useState(false);

  const isEdit = !!project;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !key.trim()) {
      toast.error('项目名称和 Key 不能为空');
      return;
    }
    setSubmitting(true);
    try {
      if (isEdit && project) {
        await projectApi.update(project.id, { name, description, color });
        toast.success('项目已更新');
      } else {
        await projectApi.create({ name, key, description, color });
        toast.success('项目已创建');
      }
      onSuccess();
    } catch (err: any) {
      toast.error(err.response?.data?.error || '操作失败');
    } finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-xl shadow-modal border border-slate-200 animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-200">
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <FolderKanban size={18} className="text-primary" />
            {isEdit ? '编辑项目' : '新建项目'}
          </h3>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md hover:bg-slate-100 transition">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Name */}
          <div className="space-y-1.5">
            <label className="text-xs text-slate-500 font-medium uppercase tracking-wider">项目名称</label>
            <input
              type="text"
              placeholder="例如:核心交易系统"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
              className="w-full p-2.5 input-field text-sm"
            />
          </div>

          {/* Key */}
          <div className="space-y-1.5">
            <label className="text-xs text-slate-500 font-medium uppercase tracking-wider flex items-center gap-1">
              <Key size={11} /> 项目 Key (唯一标识,大写字母+数字)
            </label>
            <input
              type="text"
              placeholder="例如:TRADE"
              value={key}
              onChange={(e) => setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
              required
              disabled={isEdit}
              maxLength={10}
              className="w-full p-2.5 input-field text-sm font-mono disabled:bg-slate-100 disabled:text-slate-400"
            />
            {isEdit && <p className="text-xs text-slate-400">项目 Key 创建后不可修改</p>}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-xs text-slate-500 font-medium uppercase tracking-wider">描述 (选填)</label>
            <textarea
              placeholder="项目简介..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full p-2.5 input-field text-sm"
            />
          </div>

          {/* Color */}
          <div className="space-y-1.5">
            <label className="text-xs text-slate-500 font-medium uppercase tracking-wider flex items-center gap-1">
              <Palette size={11} /> 标识颜色
            </label>
            <div className="flex flex-wrap gap-2">
              {PROJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-md transition-all ${color === c ? 'ring-2 ring-offset-2 ring-slate-400 scale-110' : 'hover:scale-105'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <Button variant="ghost" type="button" onClick={onClose}>取消</Button>
            <Button type="submit" loading={submitting}>
              {isEdit ? '保存' : '创建'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProjectsCenter;
