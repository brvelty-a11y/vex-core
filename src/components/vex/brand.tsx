export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="vex-brand">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M2 5h8l7 15 7-15h6L18 29h-5Z" fill="currentColor" />
        <path d="m4 18 5-10 5 10-5 10Z" fill="currentColor" opacity=".35" />
      </svg>
      {!compact && (
        <span>
          vex<span className="brand-dot">.</span>
        </span>
      )}
    </span>
  );
}
