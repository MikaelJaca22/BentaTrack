import { colorForIcon, toneForIcon } from '../utils/iconColors.js';

export default function Button({
  variant = 'primary',
  icon: Icon,
  tinted = false,
  children,
  className = '',
  disabled,
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors touch-target focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed';
  const styles = {
    primary: 'glass-field border text-black hover:bg-gray100',
    secondary: 'glass-field border text-primary hover:bg-gray200',
    ghost: 'bg-transparent text-primary hover:bg-gray100',
    ghostOnBg: 'bg-transparent text-on-bg hover:bg-black/20',
  };
  const tone = tinted && Icon ? toneForIcon(Icon) : null;
  return (
    <button
      className={`${base} ${
        tone ? `${tone.surface} ${tone.text}` : styles[variant] || styles.primary
      } ${className}`}
      disabled={disabled}
      {...props}
    >
      {Icon ? <Icon size={16} strokeWidth={1.5} color={colorForIcon(Icon)} /> : null}
      {children}
    </button>
  );
}
