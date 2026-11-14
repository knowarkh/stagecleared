import { useState, useRef, useEffect, useId, type ReactNode } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from 'cn';
import { haptics } from '@/lib/haptics';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  icon?: ReactNode;
  badge?: string;
  group?: string;
}

export interface CustomSelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  icon?: ReactNode;
  placeholder?: string;
  className?: string;
  dropdownClassName?: string;
  isActive?: boolean;
  align?: 'left' | 'right';
  title?: string;
  size?: 'sm' | 'md';
}

export function CustomSelect<T extends string = string>({
  value,
  onChange,
  options,
  icon,
  placeholder = 'Sélectionner...',
  className,
  dropdownClassName,
  isActive = false,
  align = 'left',
  title,
  size = 'sm',
}: CustomSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [resolvedAlign, setResolvedAlign] = useState<'left' | 'right'>(align);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const triggerId = useId();

  // Trouver l'option actuellement sélectionnée
  const selectedOption = options.find((opt) => opt.value === value);

  // Fermer le dropdown lors d'un clic en dehors
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDownOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDownOutside);
    document.addEventListener('touchstart', handlePointerDownOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDownOutside);
      document.removeEventListener('touchstart', handlePointerDownOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleToggle = () => {
    haptics.selection();
    setIsOpen((prev) => {
      const next = !prev;
      if (next && containerRef.current && typeof window !== 'undefined') {
        const rect = containerRef.current.getBoundingClientRect();
        const minMenuWidth = 226;
        if (align === 'right') {
          setResolvedAlign(rect.right < minMenuWidth ? 'left' : 'right');
        } else {
          setResolvedAlign(window.innerWidth - rect.left < minMenuWidth ? 'right' : 'left');
        }
      } else {
        setResolvedAlign(align);
      }
      return next;
    });
  };

  const handleSelect = (val: T) => {
    haptics.selection();
    onChange(val);
    setIsOpen(false);
  };

  const isSmall = size === 'sm';

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative text-left',
        className?.includes('w-full') ? 'w-full block' : 'inline-block',
        isOpen ? 'z-50' : 'z-10',
        className
      )}
      title={title}
    >
      {/* Bouton déclencheur (Trigger) */}
      <button
        id={triggerId}
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        onClick={handleToggle}
        className={cn(
          'group relative items-center justify-between gap-2 rounded-xl border text-xs font-medium transition-all select-none cursor-pointer',
          className?.includes('w-full') ? 'w-full flex' : 'inline-flex',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 focus-visible:ring-offset-background',
          'active:translate-y-0.5 active:scale-[0.985]',
          isSmall ? 'h-9 sm:h-8 px-2.5 py-1' : 'h-10 sm:h-9 px-3 py-1.5',
          // État actif / stylé
          isActive
            ? 'bg-brand/10 border-brand/40 text-brand font-semibold shadow-sm shadow-brand/10 hover:bg-brand/15'
            : 'bg-card dark:bg-neutral-900/60 border-border text-foreground hover:border-brand/40 hover:bg-muted/70 shadow-sm',
          className
        )}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {icon && (
            <span
              className={cn(
                'shrink-0 flex items-center justify-center transition-colors',
                isActive ? 'text-brand' : 'text-muted-foreground group-hover:text-foreground'
              )}
            >
              {icon}
            </span>
          )}

          {selectedOption?.icon && (
            <span className="shrink-0 flex items-center justify-center text-muted-foreground">
              {selectedOption.icon}
            </span>
          )}

          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>

        <ChevronDown
          className={cn(
            'w-3.5 h-3.5 shrink-0 transition-transform duration-200 opacity-60 group-hover:opacity-100',
            isOpen ? 'rotate-180 text-brand opacity-100' : 'text-muted-foreground'
          )}
        />
      </button>

      {/* Menu déroulant Popup */}
      {isOpen && (
        <div
          className={cn(
            'absolute z-50 mt-1.5 min-w-[210px] max-w-[calc(100vw-2rem)] rounded-2xl border border-border/80 bg-card/95 dark:bg-neutral-900/95 backdrop-blur-xl shadow-2xl p-1',
            'animate-in fade-in-0 zoom-in-95 duration-150',
            resolvedAlign === 'right' ? 'right-0' : 'left-0',
            dropdownClassName
          )}
        >
          <ul
            ref={listRef}
            role="listbox"
            tabIndex={-1}
            className="max-h-64 overflow-y-auto overflow-x-hidden space-y-0.5 focus:outline-none"
          >
            {options.map((option, idx) => {
              const isSelected = option.value === value;
              const showGroupHeader =
                Boolean(option.group && (idx === 0 || options[idx - 1].group !== option.group));

              return (
                <div key={option.value || `opt-${idx}`}>
                  {showGroupHeader && (
                    <div
                      className="px-2.5 pt-2 pb-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider select-none border-t border-border/40 first:border-t-0 first:pt-1"
                      role="presentation"
                    >
                      {option.group}
                    </div>
                  )}
                  <li
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(option.value)}
                    className={cn(
                      'group/item relative flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium cursor-pointer transition-all select-none',
                      isSelected
                        ? 'bg-brand/15 text-brand font-semibold shadow-xs'
                        : 'text-foreground hover:bg-muted/80 hover:text-foreground'
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {option.icon && (
                        <span className="shrink-0 flex items-center justify-center text-muted-foreground group-hover/item:text-foreground">
                          {option.icon}
                        </span>
                      )}
                      <span className="truncate">{option.label}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      {option.badge && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground font-mono">
                          {option.badge}
                        </span>
                      )}
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-brand shrink-0" />
                      )}
                    </div>
                  </li>
                </div>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
