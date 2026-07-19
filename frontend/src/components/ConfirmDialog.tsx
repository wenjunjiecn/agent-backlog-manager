import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'default' | 'success';
  onConfirm: () => void;
  onCancel: () => void;
}

const VARIANT_CONFIG = {
  danger: {
    icon: AlertTriangle,
    iconBg: 'bg-rose-500/10',
    iconColor: 'text-rose-400',
    button: 'bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-600/20',
  },
  success: {
    icon: CheckCircle2,
    iconBg: 'bg-emerald-500/10',
    iconColor: 'text-emerald-400',
    button: 'bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-600/20',
  },
  default: {
    icon: Info,
    iconBg: 'bg-indigo-500/10',
    iconColor: 'text-indigo-400',
    button: 'bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/20',
  },
};

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open, title, description,
  confirmLabel = '确认', cancelLabel = '取消',
  variant = 'default', onConfirm, onCancel,
}) => {
  const config = VARIANT_CONFIG[variant];
  const Icon = config.icon;

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 animate-fade-in" />
        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md p-6 rounded-2xl glass-panel shadow-2xl animate-scale-in">
          <div className="flex items-start gap-4">
            <div className={`p-2.5 rounded-xl ${config.iconBg} ${config.iconColor} shrink-0`}>
              <Icon size={22} />
            </div>
            <div className="flex-1 space-y-2 pt-0.5">
              <Dialog.Title className="text-base font-bold text-white tracking-wide">
                {title}
              </Dialog.Title>
              <Dialog.Description className="text-sm text-slate-400 leading-relaxed">
                {description}
              </Dialog.Description>
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-6">
            <button
              onClick={onCancel}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-sm font-semibold transition active:scale-95"
            >
              {cancelLabel}
            </button>
            <button
              onClick={onConfirm}
              className={`px-4 py-2 rounded-lg text-sm font-semibold text-white transition active:scale-95 ${config.button}`}
            >
              {confirmLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
