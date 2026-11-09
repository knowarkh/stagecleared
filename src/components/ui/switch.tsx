import * as React from 'react';
import { cn } from 'cn';
import { haptics } from '@/lib/haptics';

export interface SwitchProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  size?: 'sm' | 'md';
}

export function Switch({
  checked: controlledChecked,
  defaultChecked = false,
  onCheckedChange,
  className,
  disabled = false,
  size = 'md',
  ...props
}: SwitchProps) {
  const [internalChecked, setInternalChecked] = React.useState<boolean>(defaultChecked);
  const isControlled = controlledChecked !== undefined;
  const isChecked = isControlled ? controlledChecked : internalChecked;

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    haptics.selection();
    const next = !isChecked;
    if (!isControlled) {
      setInternalChecked(next);
    }
    onCheckedChange?.(next);
    props.onClick?.(e);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      haptics.selection();
      const next = !isChecked;
      if (!isControlled) {
        setInternalChecked(next);
      }
      onCheckedChange?.(next);
    }
    props.onKeyDown?.(e);
  };

  const isSmall = size === 'sm';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isChecked}
      disabled={disabled}
      onClick={handleToggle}
      onKeyDown={handleKeyDown}
      className={cn(
        'group relative inline-flex shrink-0 items-center cursor-pointer select-none rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
        // Dimensions
        isSmall ? 'w-9 h-5 p-0.5' : 'w-11 h-6 p-0.5',
        // Style de la piste (Track) : toujours visible avec bordure nette et ombre interne
        isChecked
          ? 'bg-brand border border-brand shadow-sm shadow-brand/25'
          : 'bg-neutral-200 dark:bg-neutral-800/90 border border-neutral-400/80 dark:border-neutral-700 shadow-inner',
        className
      )}
      {...props}
    >
      {/* Pouce tactile (Thumb) */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none rounded-full bg-white shadow-md ring-0 transition-transform duration-200 ease-out flex items-center justify-center',
          isSmall ? 'w-4 h-4' : 'w-5 h-5',
          isSmall
            ? isChecked
              ? 'translate-x-4'
              : 'translate-x-0'
            : isChecked
            ? 'translate-x-5'
            : 'translate-x-0'
        )}
      />
    </button>
  );
}
