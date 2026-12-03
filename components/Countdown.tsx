// Dues countdown in game days. In the Game a "day" is one click, so the countdown is
// shown in days left, not a live clock. Always rendered with the countdown pattern label.
export function Countdown({ daysLeft }: { daysLeft: number }) {
  const urgent = daysLeft <= 1;
  return (
    <span
      className={`font-display text-3xl font-semibold tabular-nums ${urgent ? "text-danger" : "text-cream"}`}
      aria-live="polite"
    >
      {daysLeft <= 0 ? "Deadline passed" : daysLeft === 1 ? "Due tonight" : `${daysLeft} days left`}
    </span>
  );
}
