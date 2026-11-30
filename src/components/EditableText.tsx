import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Inline-editable text. Looks like plain text; click to type. Saves on blur
 * and after a short pause. Empty values show the bracketed placeholder.
 */
export function EditableText({
  value,
  placeholder,
  onSave,
  className = '',
  multiline = true,
  ariaLabel,
}: {
  value: string;
  placeholder: string;
  onSave: (v: string) => void;
  className?: string;
  multiline?: boolean;
  ariaLabel?: string;
}) {
  const [v, setV] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  const focused = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (!focused.current) setV(value);
  }, [value]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight}px`;
  }, [v]);

  const commit = (next: string) => {
    clearTimeout(timer.current);
    if (next !== value) onSave(next);
  };

  return (
    <textarea
      ref={ref}
      rows={1}
      value={v}
      aria-label={ariaLabel ?? placeholder}
      placeholder={placeholder}
      spellCheck={false}
      onFocus={() => (focused.current = true)}
      onBlur={() => {
        focused.current = false;
        commit(v.trim());
      }}
      onChange={(e) => {
        const next = multiline ? e.target.value : e.target.value.replace(/\n/g, ' ');
        setV(next);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => commit(next.trim()), 700);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          (e.target as HTMLTextAreaElement).blur();
        }
      }}
      className={`block w-full resize-none overflow-hidden bg-transparent outline-none transition-colors duration-300 placeholder:text-[#4A4A4A] focus:bg-[#141414] focus:shadow-[0_0_0_6px_#141414] rounded-[2px] ${className}`}
    />
  );
}
