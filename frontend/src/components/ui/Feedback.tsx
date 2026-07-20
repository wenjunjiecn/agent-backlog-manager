import React from 'react';
import { Loader2, Inbox, AlertCircle, SearchX, Wifi, WifiOff, CloudOff } from 'lucide-react';

// ============================================================
// Spinner - 加载指示器
// ============================================================
interface SpinnerProps {
  size?: number;
  className?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({ size = 20, className = '' }) => {
  return <Loader2 size={size} className={`animate-spin text-primary ${className}`} />;
};

// ============================================================
// LoadingState - 加载状态
// ============================================================
interface LoadingStateProps {
  text?: string;
  className?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({ text = '加载中...', className = '' }) => {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-16 ${className}`}>
      <div className="relative">
        <div className="w-10 h-10 rounded-full border-2 border-slate-200" />
        <div className="absolute inset-0 w-10 h-10 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </div>
      <span className="text-sm text-slate-500">{text}</span>
    </div>
  );
};

// ============================================================
// EmptyState - 空状态
// ============================================================
interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = '暂无数据',
  description,
  icon,
  action,
  className = '',
}) => {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-16 px-6 text-center ${className}`}>
      <div className="w-14 h-14 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
        {icon || <Inbox size={24} />}
      </div>
      <div className="space-y-1">
        <h4 className="text-sm font-semibold text-slate-700">{title}</h4>
        {description && <p className="text-xs text-slate-500 max-w-xs">{description}</p>}
      </div>
      {action}
    </div>
  );
};

// ============================================================
// ErrorState - 错误状态
// ============================================================
interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = '加载失败',
  description = '请检查网络连接后重试',
  onRetry,
  className = '',
}) => {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-16 px-6 text-center ${className}`}>
      <div className="w-14 h-14 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
        <AlertCircle size={24} />
      </div>
      <div className="space-y-1">
        <h4 className="text-sm font-semibold text-slate-800">{title}</h4>
        <p className="text-xs text-slate-500 max-w-xs">{description}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-2 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-md text-xs font-medium transition"
        >
          重试
        </button>
      )}
    </div>
  );
};

// ============================================================
// NoResults - 搜索无结果
// ============================================================
interface NoResultsProps {
  title?: string;
  description?: string;
  className?: string;
}

export const NoResults: React.FC<NoResultsProps> = ({
  title = '未找到匹配结果',
  description = '请尝试调整筛选条件或搜索关键词',
  className = '',
}) => {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-12 px-6 text-center ${className}`}>
      <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
        <SearchX size={20} />
      </div>
      <div className="space-y-1">
        <h4 className="text-sm font-semibold text-slate-700">{title}</h4>
        <p className="text-xs text-slate-500">{description}</p>
      </div>
    </div>
  );
};

// ============================================================
// Skeleton - 骨架屏
// ============================================================
interface SkeletonProps {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = '' }) => {
  return <div className={`skeleton rounded ${className}`} />;
};

export const SkeletonCard: React.FC = () => {
  return (
    <div className="glass-panel p-5 rounded-xl space-y-3">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-3 w-1/2" />
    </div>
  );
};

export const SkeletonRow: React.FC = () => {
  return (
    <div className="flex items-center gap-4 py-3 px-4">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="h-4 flex-1" />
      <Skeleton className="h-5 w-16" />
      <Skeleton className="h-4 w-12" />
    </div>
  );
};

// ============================================================
// DashboardSkeleton - 治理大盘骨架屏
// ============================================================
export const DashboardSkeleton: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* 概览卡片行 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="glass-panel p-5 rounded-xl space-y-3">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>

      {/* 图表行 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-panel p-6 rounded-xl space-y-4 lg:col-span-2">
          <Skeleton className="h-5 w-1/4" />
          <Skeleton className="h-60 w-full" />
        </div>
        <div className="glass-panel p-6 rounded-xl space-y-4">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-48 w-full rounded-full mx-auto" />
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-3 w-full" />
            ))}
          </div>
        </div>
      </div>

      {/* 底部行 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-panel p-6 rounded-xl space-y-4">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-48 w-full" />
        </div>
        <div className="glass-panel p-6 rounded-xl space-y-4 lg:col-span-2">
          <Skeleton className="h-5 w-1/4" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="py-3 flex items-center gap-3">
              <Skeleton className="h-5 w-16" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-5 w-12" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================
// StoryListSkeleton - 需求列表骨架屏
// ============================================================
export const StoryListSkeleton: React.FC = () => {
  return (
    <div className="space-y-4 animate-fade-in-up">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-5 w-16 rounded-md" />
        </div>
        <div className="flex items-center gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-16 rounded-md" />
          ))}
        </div>
      </div>

      {/* 筛选栏 */}
      <div className="glass-panel p-3 rounded-xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full rounded-md" />
          ))}
        </div>
      </div>

      {/* 表格内容 */}
      <div className="glass-panel rounded-xl overflow-hidden">
        <div className="py-2.5 px-3 border-b border-slate-200 bg-slate-50/50 flex items-center gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-4 flex-1" />
          ))}
        </div>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 py-2.5 px-3 border-b border-slate-100">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-5 w-12" />
            <Skeleton className="h-5 w-14" />
            <Skeleton className="h-4 w-12" />
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================
// ConnectionStatus - 实时连接状态指示器
// ============================================================
type ConnectionStatusType = 'connected' | 'connecting' | 'disconnected' | 'offline';

interface ConnectionStatusProps {
  status: ConnectionStatusType;
  className?: string;
}

export const ConnectionStatus: React.FC<ConnectionStatusProps> = ({ status, className = '' }) => {
  const config = {
    connected: { icon: Wifi, color: 'text-emerald-500', bg: 'bg-emerald-50', label: '实时' },
    connecting: { icon: Loader2, color: 'text-amber-500', bg: 'bg-amber-50', label: '连接中' },
    disconnected: { icon: CloudOff, color: 'text-orange-500', bg: 'bg-orange-50', label: '已断开' },
    offline: { icon: WifiOff, color: 'text-red-500', bg: 'bg-red-50', label: '离线' },
  }[status];

  const Icon = config.icon;
  const spin = status === 'connecting';

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium ${config.bg} ${config.color} ${className}`}
      title={`实时连接状态: ${config.label}`}
    >
      <Icon size={11} className={spin ? 'animate-spin' : ''} />
      <span className="hidden sm:inline">{config.label}</span>
    </div>
  );
};

// ============================================================
// RouteProgress - 路由切换顶部进度条
// ============================================================
interface RouteProgressProps {
  active: boolean;
}

export const RouteProgress: React.FC<RouteProgressProps> = ({ active }) => {
  if (!active) return null;
  return (
    <div className="fixed top-0 left-0 right-0 z-[60] h-0.5 bg-transparent pointer-events-none">
      <div className="h-full bg-primary route-progress-bar" />
    </div>
  );
};

export default Spinner;
