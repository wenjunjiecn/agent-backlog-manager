import React from 'react';
import { Loader2, Inbox, AlertCircle, SearchX } from 'lucide-react';

// ============================================================
// Spinner - 加载指示器
// ============================================================
interface SpinnerProps {
  size?: number;
  className?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({ size = 20, className = '' }) => {
  return <Loader2 size={size} className={`animate-spin text-indigo-400 ${className}`} />;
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
        <div className="w-10 h-10 rounded-full border-2 border-slate-800" />
        <div className="absolute inset-0 w-10 h-10 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
      </div>
      <span className="text-sm text-slate-400">{text}</span>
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
      <div className="w-14 h-14 rounded-2xl bg-slate-800/50 border border-slate-700/50 flex items-center justify-center text-slate-500">
        {icon || <Inbox size={24} />}
      </div>
      <div className="space-y-1">
        <h4 className="text-sm font-bold text-slate-300">{title}</h4>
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
      <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
        <AlertCircle size={24} />
      </div>
      <div className="space-y-1">
        <h4 className="text-sm font-bold text-slate-200">{title}</h4>
        <p className="text-xs text-slate-500 max-w-xs">{description}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition"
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
      <div className="w-12 h-12 rounded-2xl bg-slate-800/50 border border-slate-700/50 flex items-center justify-center text-slate-500">
        <SearchX size={20} />
      </div>
      <div className="space-y-1">
        <h4 className="text-sm font-bold text-slate-300">{title}</h4>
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
    <div className="glass-panel p-5 rounded-2xl space-y-3">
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

export default Spinner;
