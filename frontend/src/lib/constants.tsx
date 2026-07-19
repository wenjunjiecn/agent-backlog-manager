import {
  Clock,
  CheckCircle2,
  XCircle,
  PlayCircle,
  Ban,
  AlertCircle,
  Flame,
  ArrowUp,
  Minus,
  ArrowDown,
  Sparkles,
  Bug,
  Gauge,
  RefreshCw,
  Shield,
  type LucideIcon,
} from 'lucide-react';
import type { StoryStatus, StoryType, StoryPriority } from '../api/client';

// ============================================================
// 状态映射
// ============================================================
export interface StatusMeta {
  key: StoryStatus;
  label: string;
  labelEn: string;
  color: string; // hex
  textClass: string; // tailwind text-*
  borderClass: string;
  bgClass: string;
  dotClass: string;
  icon: LucideIcon;
}

export const STATUS_META: Record<StoryStatus, StatusMeta> = {
  PENDING_REVIEW: {
    key: 'PENDING_REVIEW',
    label: '待审核',
    labelEn: 'Pending',
    color: '#f59e0b',
    textClass: 'text-amber-400',
    borderClass: 'border-amber-500/30',
    bgClass: 'bg-amber-500/5',
    dotClass: 'bg-amber-500',
    icon: Clock,
  },
  APPROVED: {
    key: 'APPROVED',
    label: '已批准',
    labelEn: 'Approved',
    color: '#6366f1',
    textClass: 'text-indigo-400',
    borderClass: 'border-indigo-500/30',
    bgClass: 'bg-indigo-500/5',
    dotClass: 'bg-indigo-500',
    icon: CheckCircle2,
  },
  REJECTED: {
    key: 'REJECTED',
    label: '已拒绝',
    labelEn: 'Rejected',
    color: '#ef4444',
    textClass: 'text-rose-400',
    borderClass: 'border-rose-500/30',
    bgClass: 'bg-rose-500/5',
    dotClass: 'bg-rose-500',
    icon: XCircle,
  },
  IN_PROGRESS: {
    key: 'IN_PROGRESS',
    label: '开发中',
    labelEn: 'In Progress',
    color: '#06b6d4',
    textClass: 'text-cyan-400',
    borderClass: 'border-cyan-500/30',
    bgClass: 'bg-cyan-500/5',
    dotClass: 'bg-cyan-500',
    icon: PlayCircle,
  },
  DONE: {
    key: 'DONE',
    label: '已完成',
    labelEn: 'Done',
    color: '#10b981',
    textClass: 'text-emerald-400',
    borderClass: 'border-emerald-500/30',
    bgClass: 'bg-emerald-500/5',
    dotClass: 'bg-emerald-500',
    icon: CheckCircle2,
  },
  BLOCKED: {
    key: 'BLOCKED',
    label: '已阻塞',
    labelEn: 'Blocked',
    color: '#f97316',
    textClass: 'text-orange-400',
    borderClass: 'border-orange-500/30',
    bgClass: 'bg-orange-500/5',
    dotClass: 'bg-orange-500',
    icon: Ban,
  },
  CANCELLED: {
    key: 'CANCELLED',
    label: '已取消',
    labelEn: 'Cancelled',
    color: '#64748b',
    textClass: 'text-slate-400',
    borderClass: 'border-slate-500/30',
    bgClass: 'bg-slate-500/5',
    dotClass: 'bg-slate-500',
    icon: Ban,
  },
};

export const STATUS_LIST: StatusMeta[] = Object.values(STATUS_META);

// ============================================================
// 需求类型映射
// ============================================================
export interface TypeMeta {
  key: StoryType;
  label: string;
  labelEn: string;
  color: string;
  textClass: string;
  bgClass: string;
  icon: LucideIcon;
}

export const TYPE_META: Record<StoryType, TypeMeta> = {
  feature: {
    key: 'feature',
    label: '功能',
    labelEn: 'Feature',
    color: '#6366f1',
    textClass: 'text-indigo-400',
    bgClass: 'bg-indigo-500/10',
    icon: Sparkles,
  },
  bug: {
    key: 'bug',
    label: '修复',
    labelEn: 'Bug',
    color: '#ef4444',
    textClass: 'text-rose-400',
    bgClass: 'bg-rose-500/10',
    icon: Bug,
  },
  optimization: {
    key: 'optimization',
    label: '优化',
    labelEn: 'Optimization',
    color: '#10b981',
    textClass: 'text-emerald-400',
    bgClass: 'bg-emerald-500/10',
    icon: Gauge,
  },
  refactor: {
    key: 'refactor',
    label: '重构',
    labelEn: 'Refactor',
    color: '#06b6d4',
    textClass: 'text-cyan-400',
    bgClass: 'bg-cyan-500/10',
    icon: RefreshCw,
  },
  security: {
    key: 'security',
    label: '安全',
    labelEn: 'Security',
    color: '#a855f7',
    textClass: 'text-purple-400',
    bgClass: 'bg-purple-500/10',
    icon: Shield,
  },
};

export const TYPE_LIST: TypeMeta[] = Object.values(TYPE_META);

// ============================================================
// 优先级映射
// ============================================================
export interface PriorityMeta {
  key: StoryPriority;
  label: string;
  labelEn: string;
  color: string;
  textClass: string;
  bgClass: string;
  icon: LucideIcon;
  weight: number;
}

export const PRIORITY_META: Record<StoryPriority, PriorityMeta> = {
  P0: {
    key: 'P0',
    label: 'P0 紧急阻断',
    labelEn: 'P0 Urgent',
    color: '#f43f5e',
    textClass: 'text-rose-400',
    bgClass: 'bg-rose-500/10',
    icon: Flame,
    weight: 4,
  },
  P1: {
    key: 'P1',
    label: 'P1 高优先级',
    labelEn: 'P1 High',
    color: '#f59e0b',
    textClass: 'text-amber-400',
    bgClass: 'bg-amber-500/10',
    icon: ArrowUp,
    weight: 3,
  },
  P2: {
    key: 'P2',
    label: 'P2 中优先级',
    labelEn: 'P2 Medium',
    color: '#6366f1',
    textClass: 'text-indigo-400',
    bgClass: 'bg-indigo-500/10',
    icon: Minus,
    weight: 2,
  },
  P3: {
    key: 'P3',
    label: 'P3 低优先级',
    labelEn: 'P3 Low',
    color: '#64748b',
    textClass: 'text-slate-400',
    bgClass: 'bg-slate-500/10',
    icon: ArrowDown,
    weight: 1,
  },
};

export const PRIORITY_LIST: PriorityMeta[] = Object.values(PRIORITY_META);

// ============================================================
// 历史动作映射
// ============================================================
export const HISTORY_ACTION_META: Record<string, { label: string; color: string }> = {
  CREATED: { label: '创建需求', color: 'text-indigo-400' },
  STATUS_CHANGED: { label: '状态变更', color: 'text-cyan-400' },
  MODIFIED: { label: '信息修改', color: 'text-amber-400' },
  REVIEW_APPROVED: { label: '审核通过', color: 'text-emerald-400' },
  REVIEW_REJECTED: { label: '审核拒绝', color: 'text-rose-400' },
  EXECUTION_FAILED_ROLLBACK: { label: '执行失败回滚', color: 'text-rose-400' },
  COMMENTED: { label: '添加评论', color: 'text-slate-400' },
};

// ============================================================
// 工具函数
// ============================================================
export function formatStoryId(id: number): string {
  return `STORY-${String(id).padStart(3, '0')}`;
}

export function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return '刚刚';
  if (minutes < 60) return `${minutes} 分钟前`;
  if (hours < 24) return `${hours} 小时前`;
  if (days < 7) return `${days} 天前`;
  return date.toLocaleDateString('zh-CN');
}

export const ALERT_ICON = AlertCircle;
