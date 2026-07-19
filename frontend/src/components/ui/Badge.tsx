import React from 'react';
import { STATUS_META, PRIORITY_META, TYPE_META, type StatusMeta, type PriorityMeta, type TypeMeta } from '../../lib/constants';
import type { StoryStatus, StoryPriority, StoryType, Tag as TagType } from '../../api/client';

// ============================================================
// 通用 Badge 基础组件
// ============================================================
type BadgeSize = 'xs' | 'sm';

interface BadgeProps {
  children: React.ReactNode;
  size?: BadgeSize;
  className?: string;
  style?: React.CSSProperties;
}

export const Badge: React.FC<BadgeProps> = ({ children, size = 'sm', className = '', style }) => {
  const sizeClass = size === 'xs'
    ? 'text-2xs px-1.5 py-0.5'
    : 'text-[10px] px-2 py-0.5';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-bold uppercase tracking-wider border ${sizeClass} ${className}`}
      style={style}
    >
      {children}
    </span>
  );
};

// ============================================================
// StatusBadge - 状态徽章
// ============================================================
interface StatusBadgeProps {
  status: StoryStatus;
  size?: BadgeSize;
  withIcon?: boolean;
  withDot?: boolean;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'sm',
  withIcon = false,
  withDot = false,
  className = '',
}) => {
  const meta: StatusMeta = STATUS_META[status] || STATUS_META.PENDING_REVIEW;
  const Icon = meta.icon;

  return (
    <Badge size={size} className={`${meta.borderClass} ${meta.textClass} ${meta.bgClass} ${className}`}>
      {withIcon ? (
        <Icon size={size === 'xs' ? 9 : 11} className="shrink-0" />
      ) : withDot ? (
        <span className={`inline-block w-1.5 h-1.5 rounded-full ${meta.dotClass} shrink-0`} />
      ) : null}
      <span>{meta.label}</span>
    </Badge>
  );
};

// ============================================================
// PriorityBadge - 优先级徽章
// ============================================================
interface PriorityBadgeProps {
  priority: StoryPriority;
  size?: BadgeSize;
  withIcon?: boolean;
  solid?: boolean;
  className?: string;
}

export const PriorityBadge: React.FC<PriorityBadgeProps> = ({
  priority,
  size = 'sm',
  withIcon = false,
  solid = false,
  className = '',
}) => {
  const meta: PriorityMeta = PRIORITY_META[priority] || PRIORITY_META.P2;
  const Icon = meta.icon;

  if (solid) {
    return (
      <Badge size={size} className={`border-transparent text-white ${className}`} style={{ backgroundColor: meta.color }}>
        {withIcon && <Icon size={size === 'xs' ? 9 : 11} className="shrink-0" />}
        <span>{meta.key}</span>
      </Badge>
    );
  }

  return (
    <Badge size={size} className={`${meta.bgClass} ${meta.textClass} border-transparent`} style={{ borderColor: `${meta.color}30` }}>
      {withIcon && <Icon size={size === 'xs' ? 9 : 11} className="shrink-0" />}
      <span>{meta.key}</span>
    </Badge>
  );
};

// ============================================================
// TypeBadge - 类型徽章
// ============================================================
interface TypeBadgeProps {
  type: StoryType;
  size?: BadgeSize;
  withIcon?: boolean;
  className?: string;
}

export const TypeBadge: React.FC<TypeBadgeProps> = ({
  type,
  size = 'sm',
  withIcon = false,
  className = '',
}) => {
  const meta: TypeMeta = TYPE_META[type] || TYPE_META.feature;
  const Icon = meta.icon;

  return (
    <span className={`inline-flex items-center gap-1 rounded-md font-medium ${meta.bgClass} ${meta.textClass} ${size === 'xs' ? 'text-2xs px-1.5 py-0.5' : 'text-[10px] px-2 py-0.5'} ${className}`}>
      {withIcon && <Icon size={size === 'xs' ? 9 : 11} className="shrink-0" />}
      <span>{meta.label}</span>
    </span>
  );
};

// ============================================================
// TagPill - 标签胶囊
// ============================================================
interface TagPillProps {
  tag: TagType;
  size?: BadgeSize;
}

export const TagPill: React.FC<TagPillProps> = ({ tag, size = 'sm' }) => {
  return (
    <span
      className={`inline-flex items-center rounded font-medium ${size === 'xs' ? 'text-2xs px-1.5 py-0.5' : 'text-[10px] px-2 py-0.5'}`}
      style={{ backgroundColor: `${tag.color}1a`, color: tag.color, border: `1px solid ${tag.color}33` }}
    >
      {tag.name}
    </span>
  );
};

// ============================================================
// StoryIdTag - 需求 ID 标签
// ============================================================
interface StoryIdTagProps {
  id: number;
  size?: BadgeSize;
  className?: string;
}

export const StoryIdTag: React.FC<StoryIdTagProps> = ({ id, size = 'sm', className = '' }) => {
  const text = `STORY-${String(id).padStart(3, '0')}`;
  return (
    <span className={`font-mono font-bold text-indigo-400 ${size === 'xs' ? 'text-2xs' : 'text-[10px]'} ${className}`}>
      {text}
    </span>
  );
};

export default Badge;
