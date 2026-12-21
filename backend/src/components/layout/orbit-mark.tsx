export function OrbitMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="16" cy="16" r="11" stroke="#3457A5" strokeWidth="2.25" />
      <circle cx="16" cy="16" r="4" fill="#3457A5" />
      <circle cx="24" cy="8.5" r="2.5" fill="#E9EEFC" stroke="#3457A5" strokeWidth="1.75" />
    </svg>
  );
}
