import { AlertCircle } from 'lucide-react';
import { colorForIcon } from '../utils/iconColors.js';

/**
 * Default rendering keeps the app-wide glass field used on every other
 * screen. Passing `icon` (a lucide component) and/or `trailing` (a node
 * such as an eye-toggle button) switches to the full pill field used by
 * the auth screens: leading icon, a thin divider, then the input.
 * `compact` (pill fields only) renders that pill a little shorter —
 * 36px instead of the 44px touch-target minimum, with a slightly
 * smaller leading icon/divider. Used by the Login and Create Account
 * pages only.
 */
export default function Input({
  label,
  error,
  className = '',
  id,
  icon: Icon,
  trailing,
  compact = false,
  ...props
}) {
  const inputId = id || props.name;
  const pill = Boolean(Icon || trailing);

  return (
    <div className="w-full">
      {label ? (
        <label
          htmlFor={inputId}
          className="block mb-1.5 text-sm font-medium text-black"
        >
          {label}
        </label>
      ) : null}
      <div className="relative">
        {Icon ? (
          <>
            <span className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-black">
              <Icon size={compact ? 16 : 18} strokeWidth={2} color={colorForIcon(Icon)} />
            </span>
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute left-[3.25rem] top-1/2 z-10 w-px -translate-y-1/2 bg-gray200 ${
                compact ? 'h-4' : 'h-5'
              }`}
            />
          </>
        ) : null}
        <input
          id={inputId}
          className={
            pill
              ? `glass-field w-full rounded-full border border-gray900 ${
                  compact ? 'h-9 py-1' : 'py-2 touch-target'
                } text-sm text-black placeholder:text-gray500 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-0 ${
                  Icon ? 'pl-[4.25rem]' : 'px-5'
                } ${trailing ? 'pr-12' : 'pr-5'} ${
                  error ? 'border-black border-2' : ''
                } ${className}`
              : `glass-field w-full rounded-xl border px-3.5 py-2.5 text-sm text-black placeholder:text-black focus:outline-none focus:ring-2 focus:ring-primary touch-target ${
                  error ? 'border-danger border-2' : ''
                } ${className}`
          }
          {...props}
        />
        {trailing ? (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            {trailing}
          </div>
        ) : null}
      </div>
      {error ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-black">
          <AlertCircle size={14} strokeWidth={1.5}  color="#D97706" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
