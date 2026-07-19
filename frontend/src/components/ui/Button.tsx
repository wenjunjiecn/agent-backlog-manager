import React from 'react';
import { Loader2 } from 'lucide-react';

// ============================================================
// 按钮变体类型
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
  primary: 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/40',
  secondary: 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700/50',
  ghost: 'text-slate-300 hover:text-white hover:bg-white/5',
  danger: 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/20',
  success: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20',
  outline: 'border border-slate-600 hover:border-slate-500 text-slate-200 hover:bg-white/5',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'text-2xs px-2 py-1 gap-1 rounded-md',
  sm: 'text-xs px-3 py-1.5 gap-1.5 rounded-lg',
  md: 'text-sm px-4 py-2 gap-1.5 rounded-lg',
  lg: 'text-base px-5 py-2.5 gap-2 rounded-lg',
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
      className={`inline-flex items-center justify-center font-semibold transition-all duration-200 active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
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
      ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20'
      : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent',
    solid: 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/50',
    outline: active
      ? 'bg-indigo-600 text-white border border-indigo-500'
      : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white',
  }[variant];

  const sizeClass = {
    xs: 'p-1 rounded-md',
    sm: 'p-1.5 rounded-md',
    md: 'p-2 rounded-lg',
  }[size];

  return (
    <button
      className={`inline-flex items-center justify-center transition-all duration-200 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 ${variantClass} ${sizeClass} ${className}`}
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
    xs: 'text-2xs px-2 py-1',
    sm: 'text-xs px-2.5 py-1',
    md: 'text-sm px-3 py-1.5',
  }[size];

  return (
    <div className={`inline-flex bg-slate-900/80 border border-slate-800 rounded-lg p-0.5 ${className}`}>
      {items.map((item) => (
        <button
          key={item.value}
          onClick={() => onChange(item.value)}
          className={`inline-flex items-center gap-1.5 rounded-md font-semibold transition-all duration-200 ${sizeClass} ${
            value === item.value
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-400 hover:text-slate-200'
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
