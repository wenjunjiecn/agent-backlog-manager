import React from 'react';
import { useTranslation } from 'react-i18next';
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
    iconBg: 'bg-red-50',
    iconColor: 'text-red-600',
    button: 'bg-red-600 hover:bg-red-700',
  },
  success: {
    icon: CheckCircle2,
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    button: 'bg-emerald-600 hover:bg-emerald-700',
  },
  default: {
    icon: Info,
    iconBg: 'bg-primary/10',
    iconColor: 'text-primary',
    button: 'bg-primary hover:bg-primary-hover',
  },
};

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open, title, description,
  confirmLabel, cancelLabel,
  variant = 'default', onConfirm, onCancel,
}) => {
  const { t } = useTranslation();
  const config = VARIANT_CONFIG[variant];
  const Icon = config.icon;
  const finalConfirmLabel = confirmLabel || t('common.confirm');
  const finalCancelLabel = cancelLabel || t('common.cancel');

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 animate-fade-in" />
        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md p-6 rounded-xl bg-white shadow-modal animate-scale-in border border-slate-200">
          <div className="flex items-start gap-4">
            <div className={`p-2.5 rounded-lg ${config.iconBg} ${config.iconColor} shrink-0`}>
              <Icon size={22} />
            </div>
            <div className="flex-1 space-y-2 pt-0.5">
              <Dialog.Title className="text-base font-semibold text-slate-900 tracking-tight">
                {title}
              </Dialog.Title>
              <Dialog.Description className="text-sm text-slate-600 leading-relaxed">
                {description}
              </Dialog.Description>
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-6">
            <button
              onClick={onCancel}
              className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-md text-sm font-medium transition active:scale-[0.98]"
            >
              {finalCancelLabel}
            </button>
            <button
              onClick={onConfirm}
              className={`px-4 py-2 rounded-md text-sm font-medium text-white transition active:scale-[0.98] ${config.button}`}
            >
              {finalConfirmLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
