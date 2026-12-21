import { formatTimerClock } from '@/lib/format';

export function TimerRing({
  secondsRemaining,
  totalSeconds,
  size = 188,
  label,
}: {
  secondsRemaining: number;
  totalSeconds: number;
  size?: number;
  label?: string;
}) {
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress =
    totalSeconds > 0 ? Math.min(1, Math.max(0, 1 - secondsRemaining / totalSeconds)) : 0;
  const dashOffset = circumference * (1 - progress);

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      role="timer"
      aria-live="off"
      aria-label={`${label ?? 'Focus timer'}: ${formatTimerClock(secondsRemaining)} remaining`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E9EEFC"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#3457A5"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-300"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
          {formatTimerClock(secondsRemaining)}
        </span>
        {label && <span className="mt-1 text-xs font-medium text-secondary">{label}</span>}
      </div>
    </div>
  );
}
