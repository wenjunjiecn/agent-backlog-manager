import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LayoutGrid,
  ClipboardList,
  CheckSquare,
  FileCode2,
  BarChart3,
  Plug,
  Settings,
  ChevronRight,
  FolderKanban,
  ChevronsUpDown,
  Check,
  Plus,
  type LucideIcon,
} from 'lucide-react';
import type { Project } from '../api/client';

// ============================================================
// 导航项类型
// ============================================================
export type NavKey = 'dashboard' | 'board' | 'approvals' | 'execution' | 'reports' | 'integrations' | 'settings' | 'projects';

interface NavItem {
  key: NavKey;
  label: string;
  labelEn: string;
  icon: LucideIcon;
  enabled: boolean;
  badge?: number;
}

interface NavGroup {
  groupKey: string;
  groupLabel: string;
  groupLabelEn: string;
  items: NavItem[];
}

// ============================================================
// 角色可见性矩阵 — 哪些导航项对 Agent 角色隐藏
// ============================================================
const AGENT_HIDDEN_NAV: Set<NavKey> = new Set(['integrations', 'settings']);

// ============================================================
// 导航配置 — 信息架构优化: 4 大区,层次清晰
// ============================================================
const NAV_GROUPS: NavGroup[] = [
  {
    groupKey: 'workspace',
    groupLabel: 'app.nav.groupWorkspace',
    groupLabelEn: 'Workspace',
    items: [
      { key: 'dashboard', label: 'app.nav.dashboard', labelEn: 'Dashboard', icon: LayoutGrid, enabled: true },
      { key: 'board', label: 'app.nav.board', labelEn: 'Backlog Board', icon: ClipboardList, enabled: true },
    ],
  },
  {
    groupKey: 'governance',
    groupLabel: 'app.nav.groupGovernance',
    groupLabelEn: 'Governance',
    items: [
      { key: 'approvals', label: 'app.nav.approvals', labelEn: 'Approvals', icon: CheckSquare, enabled: true },
      { key: 'execution', label: 'app.nav.execution', labelEn: 'Execution Logs', icon: FileCode2, enabled: true },
      { key: 'reports', label: 'app.nav.reports', labelEn: 'Reports', icon: BarChart3, enabled: true },
    ],
  },
  {
    groupKey: 'settings',
    groupLabel: 'app.nav.groupSettings',
    groupLabelEn: 'Settings',
    items: [
      { key: 'projects', label: '项目管理', labelEn: 'Projects', icon: FolderKanban, enabled: true },
      { key: 'integrations', label: 'app.nav.integrations', labelEn: 'Integrations', icon: Plug, enabled: true },
      { key: 'settings', label: 'app.nav.settings', labelEn: 'Settings', icon: Settings, enabled: true },
    ],
  },
];

interface SidebarProps {
  activeNav: NavKey;
  onNavChange: (key: NavKey) => void;
  pendingCount?: number;
  projects: Project[];
  selectedProjectId: number | null;
  onProjectChange: (id: number | null) => void;
  onManageProjects: () => void;
}

// ============================================================
// ProjectSwitcher — 顶部项目切换器
// ============================================================
const ProjectSwitcher: React.FC<{
  projects: Project[];
  selectedProjectId: number | null;
  onProjectChange: (id: number | null) => void;
  onManageProjects: () => void;
}> = ({ projects, selectedProjectId, onProjectChange, onManageProjects }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const selected = projects.find((p) => p.id === selectedProjectId) || null;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-3 py-2 rounded-md border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition text-left"
      >
        {selected ? (
          <>
            <div
              className="w-6 h-6 rounded-md flex items-center justify-center text-white text-[10px] font-bold shrink-0"
              style={{ backgroundColor: selected.color }}
            >
              {selected.key.slice(0, 2)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">{selected.name}</div>
              <div className="text-[10px] text-slate-400 font-mono">{selected.key}</div>
            </div>
          </>
        ) : (
          <>
            <div className="w-6 h-6 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
              <FolderKanban size={13} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-slate-700">全部项目</div>
              <div className="text-[10px] text-slate-400">不按项目过滤</div>
            </div>
          </>
        )}
        <ChevronsUpDown size={14} className="text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-md shadow-dropdown z-50 animate-fade-in-up overflow-hidden max-h-80 overflow-y-auto">
          {/* All projects option */}
          <button
            onClick={() => { onProjectChange(null); setOpen(false); }}
            className={`w-full flex items-center gap-2 px-3 py-2 text-xs transition ${!selected ? 'bg-primary/5 text-primary' : 'text-slate-700 hover:bg-slate-50'}`}
          >
            <FolderKanban size={14} className="shrink-0" />
            <span className="flex-1 text-left font-medium">全部项目</span>
            {!selected && <Check size={13} />}
          </button>

          {projects.length > 0 && <div className="border-t border-slate-100" />}

          {projects.map((p) => (
            <button
              key={p.id}
              onClick={() => { onProjectChange(p.id); setOpen(false); }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-xs transition ${selectedProjectId === p.id ? 'bg-primary/5 text-primary' : 'text-slate-700 hover:bg-slate-50'}`}
            >
              <div
                className="w-5 h-5 rounded flex items-center justify-center text-white text-[9px] font-bold shrink-0"
                style={{ backgroundColor: p.color }}
              >
                {p.key.slice(0, 2)}
              </div>
              <div className="flex-1 min-w-0 text-left">
                <div className="font-medium truncate">{p.name}</div>
                <div className="text-[10px] text-slate-400 font-mono">{p.key}</div>
              </div>
              {selectedProjectId === p.id && <Check size={13} />}
            </button>
          ))}

          <div className="border-t border-slate-100">
            <button
              onClick={() => { onManageProjects(); setOpen(false); }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-500 hover:text-primary hover:bg-slate-50 transition"
            >
              <Plus size={14} className="shrink-0" />
              <span className="font-medium">管理项目</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================
// Sidebar 组件 — 左侧固定导航
// ============================================================
export const Sidebar: React.FC<SidebarProps> = ({
  activeNav, onNavChange, pendingCount,
  projects, selectedProjectId, onProjectChange, onManageProjects,
}) => {
  const { t } = useTranslation();
  const role = typeof localStorage !== 'undefined' ? (localStorage.getItem('abm_role') as 'human' | 'agent') || 'human' : 'human';

  // 根据角色过滤导航组
  const visibleNavGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !(role === 'agent' && AGENT_HIDDEN_NAV.has(item.key))),
  })).filter((group) => group.items.length > 0);

  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
      {/* Logo 区 */}
      <div className="flex items-center gap-2.5 px-5 h-16 border-b border-slate-200">
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center font-bold text-white text-sm shadow-sm">
          AB
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold text-slate-900">ABM Platform</span>
          <span className="text-xs text-slate-500 font-mono">Backlog 治理</span>
        </div>
      </div>

      {/* 项目切换器 */}
      <div className="px-3 py-3 border-b border-slate-200">
        <ProjectSwitcher
          projects={projects}
          selectedProjectId={selectedProjectId}
          onProjectChange={onProjectChange}
          onManageProjects={onManageProjects}
        />
      </div>

      {/* 导航区 */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-6">
        {visibleNavGroups.map((group) => (
          <div key={group.groupKey} className="space-y-1">
            <div className="px-3 mb-1.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              {t(group.groupLabel)}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => item.enabled && onNavChange(item.key)}
                  disabled={!item.enabled}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-primary/10 text-primary'
                      : item.enabled
                        ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        : 'text-slate-400 cursor-not-allowed'
                  }`}
                  title={!item.enabled ? '即将上线' : undefined}
                >
                  <Icon size={16} className="shrink-0" />
                  <span className="flex-1 text-left">{t(item.label)}</span>
                  {item.key === 'board' && pendingCount !== undefined && pendingCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-700">
                      {pendingCount}
                    </span>
                  )}
                  {item.key === 'approvals' && pendingCount !== undefined && pendingCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-700">
                      {pendingCount}
                    </span>
                  )}
                  {!item.enabled && (
                    <span className="text-xs text-slate-400 font-normal">即将</span>
                  )}
                  {isActive && (
                    <ChevronRight size={14} className="text-primary" />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* 底部版本信息 */}
      <div className="px-5 py-3 border-t border-slate-200">
        <div className="text-xs text-slate-400 font-mono">v2.0.0 · MCP</div>
      </div>
    </aside>
  );
};

export default Sidebar;
