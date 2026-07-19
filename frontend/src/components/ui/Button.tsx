import React from 'react';
import { Loader2 } from 'lucide-react';

// ============================================================
// 按钮变体类型 — 企业级浅色按钮
// ============================================================
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'outline';
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-primary hover:bg-primary-hover text-white shadow-sm',
  secondary: 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 shadow-sm',
  ghost: 'text-slate-600 hover:text-slate-900 hover:bg-slate-100',
  danger: 'bg-danger hover:bg-red-700 text-white shadow-sm',
  success: 'bg-success hover:bg-emerald-700 text-white shadow-sm',
  outline: 'border border-slate-300 hover:border-slate-400 text-slate-700 hover:bg-slate-50',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'text-xs px-2 py-1 gap-1 rounded-md',
  sm: 'text-xs px-3 py-1.5 gap-1.5 rounded-md',
  md: 'text-sm px-4 py-2 gap-1.5 rounded-md',
  lg: 'text-sm px-5 py-2.5 gap-2 rounded-md',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  iconRight,
  fullWidth = false,
  children,
  className = '',
  disabled,
  ...props
}) => {
  return (
    <button
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-1 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 size={size === 'xs' ? 12 : size === 'sm' ? 13 : 16} className="animate-spin shrink-0" /> : icon}
      {children && <span className="truncate">{children}</span>}
      {iconRight}
    </button>
  );
};

// ============================================================
// IconButton - 图标按钮
// ============================================================
interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'ghost' | 'solid' | 'outline';
  size?: 'xs' | 'sm' | 'md';
  active?: boolean;
}

export const IconButton: React.FC<IconButtonProps> = ({
  variant = 'ghost',
  size = 'sm',
  active = false,
  children,
  className = '',
  ...props
}) => {
  const variantClass = {
    ghost: active
      ? 'bg-primary/10 text-primary border border-primary/20'
      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-transparent',
    solid: 'bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-300 shadow-sm',
    outline: active
      ? 'bg-primary text-white border border-primary'
      : 'bg-white border border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50',
  }[variant];

  const sizeClass = {
    xs: 'p-1 rounded-md',
    sm: 'p-1.5 rounded-md',
    md: 'p-2 rounded-md',
  }[size];

  return (
    <button
      className={`inline-flex items-center justify-center transition-all duration-150 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${variantClass} ${sizeClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

// ============================================================
// ButtonGroup - 按钮组(分段控件)
// ============================================================
interface ButtonGroupItem<T extends string> {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
}

interface ButtonGroupProps<T extends string> {
  items: ButtonGroupItem<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

export function ButtonGroup<T extends string>({ items, value, onChange, size = 'sm', className = '' }: ButtonGroupProps<T>) {
  const sizeClass = {
    xs: 'text-xs px-2 py-1',
    sm: 'text-xs px-2.5 py-1',
    md: 'text-sm px-3 py-1.5',
  }[size];

  return (
    <div className={`inline-flex bg-slate-100 border border-slate-200 rounded-md p-0.5 ${className}`}>
      {items.map((item) => (
        <button
          key={item.value}
          onClick={() => onChange(item.value)}
          className={`inline-flex items-center gap-1.5 rounded font-medium transition-all duration-150 ${sizeClass} ${
            value === item.value
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </div>
  );
}

export default Button;
