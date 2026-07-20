import React from 'react';
import {
  LayoutGrid,
  ClipboardList,
  CheckSquare,
  FileCode2,
  BarChart3,
  Plug,
  Settings,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react';

// ============================================================
// 导航项类型
// ============================================================
export type NavKey = 'dashboard' | 'board' | 'approvals' | 'execution' | 'reports' | 'integrations' | 'settings';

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
// 导航配置 — 预留扩展位
// ============================================================
const NAV_GROUPS: NavGroup[] = [
  {
    groupKey: 'workspace',
    groupLabel: '工作台',
    groupLabelEn: 'Workspace',
    items: [
      { key: 'dashboard', label: '治理大盘', labelEn: 'Dashboard', icon: LayoutGrid, enabled: true },
    ],
  },
  {
    groupKey: 'backlog',
    groupLabel: '需求管理',
    groupLabelEn: 'Backlog',
    items: [
      { key: 'board', label: '需求看板', labelEn: 'Backlog Board', icon: ClipboardList, enabled: true },
    ],
  },
  {
    groupKey: 'governance',
    groupLabel: '治理中心',
    groupLabelEn: 'Governance',
    items: [
      { key: 'approvals', label: '审批中心', labelEn: 'Approvals', icon: CheckSquare, enabled: true },
      { key: 'execution', label: '执行日志', labelEn: 'Execution Logs', icon: FileCode2, enabled: true },
      { key: 'reports', label: '报表', labelEn: 'Reports', icon: BarChart3, enabled: true },
    ],
  },
  {
    groupKey: 'settings',
    groupLabel: '设置',
    groupLabelEn: 'Settings',
    items: [
      { key: 'integrations', label: '集成', labelEn: 'Integrations', icon: Plug, enabled: true },
      { key: 'settings', label: '设置', labelEn: 'Settings', icon: Settings, enabled: true },
    ],
  },
];

interface SidebarProps {
  activeNav: NavKey;
  onNavChange: (key: NavKey) => void;
  pendingCount?: number;
}

// ============================================================
// Sidebar 组件 — 左侧固定导航
// ============================================================
export const Sidebar: React.FC<SidebarProps> = ({ activeNav, onNavChange, pendingCount }) => {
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

      {/* 导航区 */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.groupKey} className="space-y-1">
            <div className="px-3 mb-1.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              {group.groupLabel}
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
                  <span className="flex-1 text-left">{item.label}</span>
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
