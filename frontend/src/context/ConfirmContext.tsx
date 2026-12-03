import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { AlertTriangle, HelpCircle } from 'lucide-react';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary';
}

type ConfirmFn = (options: ConfirmOptions | string) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | undefined>(undefined);

export const ConfirmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((confirmed: boolean) => void) | null>(null);

  const settle = useCallback((confirmed: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setOptions(null);
    if (resolve) resolve(confirmed);
  }, []);

  const confirm = useCallback<ConfirmFn>((input) => {
    if (resolverRef.current) {
      resolverRef.current(false);
    }
    const normalized: ConfirmOptions =
      typeof input === 'string'
        ? {
            title: 'Confirm Action',
            message: input,
            confirmText: 'Confirm',
            cancelText: 'Cancel',
            variant: 'primary',
          }
        : {
            title: input.title || 'Confirm Action',
            message: input.message,
            confirmText: input.confirmText || 'Confirm',
            cancelText: input.cancelText || 'Cancel',
            variant: input.variant || 'primary',
          };

    setOptions(normalized);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        isOpen={Boolean(options)}
        onClose={() => settle(false)}
        title={options?.title || 'Confirm Action'}
        maxWidth="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => settle(false)}>
              {options?.cancelText || 'Cancel'}
            </Button>
            <Button
              variant={options?.variant === 'danger' ? 'danger' : 'primary'}
              size="sm"
              onClick={() => settle(true)}
            >
              {options?.confirmText || 'Confirm'}
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              options?.variant === 'danger'
                ? 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/15 dark:border-rose-500/30 dark:text-rose-400'
                : 'bg-coral-50 text-coral-600 border-coral-200 dark:bg-coral-500/15 dark:border-coral-500/30 dark:text-coral-400'
            }`}
          >
            {options?.variant === 'danger' ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <HelpCircle className="w-5 h-5" />
            )}
          </div>
          <p className="text-xs sm:text-sm text-navy-700 leading-relaxed pt-0.5">
            {options?.message}
          </p>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
};

export const useConfirm = (): ConfirmFn => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return ctx;
};
