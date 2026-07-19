import React from 'react';

// ============================================================
// Card - 通用卡片(浅色企业风)
// ============================================================
interface CardProps {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
  onClick?: () => void;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  interactive = false,
  onClick,
}) => {
  const base = interactive ? 'glass-panel-interactive' : 'glass-panel';
  const clickable = (interactive || onClick) ? 'cursor-pointer' : '';
  return (
    <div
      onClick={onClick}
      className={`${base} ${clickable} rounded-xl ${className}`}
    >
      {children}
    </div>
  );
};

// ============================================================
// CardHeader - 卡片头部
// ============================================================
interface CardHeaderProps {
  title: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export const CardHeader: React.FC<CardHeaderProps> = ({ title, icon, action, className = '' }) => {
  return (
    <div className={`flex items-center justify-between ${className}`}>
      <div className="flex items-center gap-2">
        {icon}
        <h3 className="text-sm font-semibold text-slate-900 tracking-tight">{title}</h3>
      </div>
      {action}
    </div>
  );
};

// ============================================================
// SectionTitle - 区块标题
// ============================================================
interface SectionTitleProps {
  children: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  uppercase?: boolean;
}

export const SectionTitle: React.FC<SectionTitleProps> = ({
  children,
  icon,
  action,
  className = '',
  uppercase = false,
}) => {
  return (
    <div className={`flex items-center justify-between ${className}`}>
      <div className="flex items-center gap-2">
        {icon}
        <h2 className={`text-base font-semibold text-slate-900 tracking-tight flex items-center gap-2 ${uppercase ? 'uppercase text-xs text-slate-500' : ''}`}>
          {children}
        </h2>
      </div>
      {action}
    </div>
  );
};

// ============================================================
// Divider - 分割线
// ============================================================
export const Divider: React.FC<{ className?: string }> = ({ className = '' }) => {
  return <div className={`h-px bg-slate-200 ${className}`} />;
};

export default Card;
