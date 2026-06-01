interface Props {
  score: number;
  className?: string;
}

export default function PioneerScoreBadge({ score, className = "" }: Props) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 bg-[#0F8B7E] text-white text-sm font-medium px-4 py-1.5 rounded-full hover:bg-[#0d7a6e] transition-colors cursor-default select-none ${className}`}
      aria-label={`Pioneer Score: ${score}`}
    >
      🌱 Pioneer Score: <strong>{score}</strong>
    </span>
  );
}
