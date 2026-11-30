import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/lib/utils';

export interface ThemeToggleProps {
  /** 'chrome' for dark navbars (Public/Attendee layouts); 'surface' for theme-adaptive headers (DashboardLayout). */
  variant?: 'chrome' | 'surface';
  showLabel?: boolean;
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = 'chrome',
  showLabel = false,
  className,
}) => {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={cn(
        'relative inline-flex items-center justify-center gap-2 rounded-xl transition-colors cursor-pointer',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-500',
        showLabel ? 'px-3 py-2 text-xs font-semibold' : 'p-2',
        variant === 'chrome'
          ? 'text-chrome-muted hover:text-white hover:bg-chrome-elevated border border-chrome-border focus-visible:ring-offset-2 focus-visible:ring-offset-chrome'
          : 'text-navy-700 hover:text-navy-950 hover:bg-cream-200 border border-cream-300 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-50',
        className
      )}
    >
      <span className="relative w-4 h-4 flex items-center justify-center">
        <Sun
          className={cn(
            'w-4 h-4 text-amber-400 transition-all duration-200 absolute',
            isDark ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-90 scale-75'
          )}
          aria-hidden="true"
        />
        <Moon
          className={cn(
            'w-4 h-4 transition-all duration-200 absolute',
            variant === 'chrome' ? 'text-chrome-muted' : 'text-navy-700',
            isDark ? 'opacity-0 rotate-90 scale-75' : 'opacity-100 rotate-0 scale-100'
          )}
          aria-hidden="true"
        />
      </span>
      {showLabel && <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>}
    </button>
  );
};

export default ThemeToggle;
