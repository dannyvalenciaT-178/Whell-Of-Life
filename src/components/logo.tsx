export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="-16 -16 32 32" aria-hidden="true" className={className}>
      <circle r={15} fill="#efefed" />
      <path d="M0 0V-14A14 14 0 0 1 12.12-7Z" fill="#be185d" />
      <path d="M0 0 8.66-5A10 10 0 0 1 8.66 5Z" fill="#0369a1" />
      <path d="M0 0 10.39 6A12 12 0 0 1 0 12Z" fill="#b98500" />
      <path d="M0 0V8A8 8 0 0 1-6.93 4Z" fill="#047857" />
      <path d="M0 0-11.26 6.5A13 13 0 0 1-11.26-6.5Z" fill="#a21caf" />
      <path d="M0 0-7.79-4.5A9 9 0 0 1 0-9Z" fill="#b45309" />
    </svg>
  );
}
