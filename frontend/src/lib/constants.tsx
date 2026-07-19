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
// 状态映射 — 浅色主题
// 文字色用 -700(对比度 ≥ 4.5:1 on white),背景用 -50/-100,边框用 -200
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
    color: '#D97706',
    textClass: 'text-amber-700',
    borderClass: 'border-amber-200',
    bgClass: 'bg-amber-50',
    dotClass: 'bg-amber-500',
    icon: Clock,
  },
  APPROVED: {
    key: 'APPROVED',
    label: '已批准',
    labelEn: 'Approved',
    color: '#2563EB',
    textClass: 'text-blue-700',
    borderClass: 'border-blue-200',
    bgClass: 'bg-blue-50',
    dotClass: 'bg-blue-500',
    icon: CheckCircle2,
  },
  REJECTED: {
    key: 'REJECTED',
    label: '已拒绝',
    labelEn: 'Rejected',
    color: '#DC2626',
    textClass: 'text-red-700',
    borderClass: 'border-red-200',
    bgClass: 'bg-red-50',
    dotClass: 'bg-red-500',
    icon: XCircle,
  },
  IN_PROGRESS: {
    key: 'IN_PROGRESS',
    label: '开发中',
    labelEn: 'In Progress',
    color: '#0891B2',
    textClass: 'text-cyan-700',
    borderClass: 'border-cyan-200',
    bgClass: 'bg-cyan-50',
    dotClass: 'bg-cyan-500',
    icon: PlayCircle,
  },
  DONE: {
    key: 'DONE',
    label: '已完成',
    labelEn: 'Done',
    color: '#059669',
    textClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
    bgClass: 'bg-emerald-50',
    dotClass: 'bg-emerald-500',
    icon: CheckCircle2,
  },
  BLOCKED: {
    key: 'BLOCKED',
    label: '已阻塞',
    labelEn: 'Blocked',
    color: '#EA580C',
    textClass: 'text-orange-700',
    borderClass: 'border-orange-200',
    bgClass: 'bg-orange-50',
    dotClass: 'bg-orange-500',
    icon: Ban,
  },
  CANCELLED: {
    key: 'CANCELLED',
    label: '已取消',
    labelEn: 'Cancelled',
    color: '#64748B',
    textClass: 'text-slate-600',
    borderClass: 'border-slate-200',
    bgClass: 'bg-slate-50',
    dotClass: 'bg-slate-400',
    icon: Ban,
  },
};

export const STATUS_LIST: StatusMeta[] = Object.values(STATUS_META);

// ============================================================
// 需求类型映射 — 与 status 错开色系
// feature=violet, bug=rose, optimization=teal, refactor=slate, security=purple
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
    color: '#7C3AED',
    textClass: 'text-violet-700',
    bgClass: 'bg-violet-50',
    icon: Sparkles,
  },
  bug: {
    key: 'bug',
    label: '修复',
    labelEn: 'Bug',
    color: '#E11D48',
    textClass: 'text-rose-700',
    bgClass: 'bg-rose-50',
    icon: Bug,
  },
  optimization: {
    key: 'optimization',
    label: '优化',
    labelEn: 'Optimization',
    color: '#0D9488',
    textClass: 'text-teal-700',
    bgClass: 'bg-teal-50',
    icon: Gauge,
  },
  refactor: {
    key: 'refactor',
    label: '重构',
    labelEn: 'Refactor',
    color: '#475569',
    textClass: 'text-slate-700',
    bgClass: 'bg-slate-100',
    icon: RefreshCw,
  },
  security: {
    key: 'security',
    label: '安全',
    labelEn: 'Security',
    color: '#9333EA',
    textClass: 'text-purple-700',
    bgClass: 'bg-purple-50',
    icon: Shield,
  },
};

export const TYPE_LIST: TypeMeta[] = Object.values(TYPE_META);

// ============================================================
// 优先级映射 — P0 red / P1 orange / P2 blue / P3 slate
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
    color: '#DC2626',
    textClass: 'text-red-700',
    bgClass: 'bg-red-50',
    icon: Flame,
    weight: 4,
  },
  P1: {
    key: 'P1',
    label: 'P1 高优先级',
    labelEn: 'P1 High',
    color: '#EA580C',
    textClass: 'text-orange-700',
    bgClass: 'bg-orange-50',
    icon: ArrowUp,
    weight: 3,
  },
  P2: {
    key: 'P2',
    label: 'P2 中优先级',
    labelEn: 'P2 Medium',
    color: '#2563EB',
    textClass: 'text-blue-700',
    bgClass: 'bg-blue-50',
    icon: Minus,
    weight: 2,
  },
  P3: {
    key: 'P3',
    label: 'P3 低优先级',
    labelEn: 'P3 Low',
    color: '#64748B',
    textClass: 'text-slate-600',
    bgClass: 'bg-slate-100',
    icon: ArrowDown,
    weight: 1,
  },
};

export const PRIORITY_LIST: PriorityMeta[] = Object.values(PRIORITY_META);

// ============================================================
// 历史动作映射 — 浅色
// ============================================================
export const HISTORY_ACTION_META: Record<string, { label: string; color: string }> = {
  CREATED: { label: '创建需求', color: 'text-violet-700' },
  STATUS_CHANGED: { label: '状态变更', color: 'text-cyan-700' },
  MODIFIED: { label: '信息修改', color: 'text-amber-700' },
  REVIEW_APPROVED: { label: '审核通过', color: 'text-emerald-700' },
  REVIEW_REJECTED: { label: '审核拒绝', color: 'text-red-700' },
  EXECUTION_FAILED_ROLLBACK: { label: '执行失败回滚', color: 'text-red-700' },
  COMMENTED: { label: '添加评论', color: 'text-slate-600' },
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
