import PioneerScoreBadge from "./score-badge";

export interface LeaderboardEntry {
  id: number;
  name: string;
  role: string;
  score: number;
  threads: number;
  rank: number;
  isMe?: boolean;
}

export default function LeaderboardCard({ entry }: { entry: LeaderboardEntry }) {
  const rankColors: Record<number, string> = {
    1: "bg-yellow-400 text-yellow-900",
    2: "bg-gray-300 text-gray-700",
    3: "bg-orange-300 text-orange-800",
  };
  const rankStyle = rankColors[entry.rank] ?? "bg-[#e6f4f3] text-[#0F8B7E]";

  return (
    <div
      className={`flex items-center gap-4 bg-white border rounded-2xl px-5 py-4 shadow-sm hover:shadow-md hover:scale-[1.01] transition-all ${
        entry.isMe ? "border-[#0F8B7E] ring-1 ring-[#0F8B7E]/30" : "border-[#E5E7EB]"
      }`}
    >
      {/* Rank */}
      <span
        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${rankStyle}`}
      >
        {entry.rank}
      </span>

      {/* Avatar */}
      <div className="w-10 h-10 rounded-full bg-[#0F8B7E] flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
        {entry.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-[#0F1720] truncate">
          {entry.name} {entry.isMe && <span className="text-[#0F8B7E] text-xs">(you)</span>}
        </p>
        <p className="text-xs text-[#6B7280] truncate">{entry.role}</p>
      </div>

      {/* Stats */}
      <div className="hidden sm:flex flex-col items-end gap-1">
        <PioneerScoreBadge score={entry.score} />
        <p className="text-xs text-[#6B7280]">{entry.threads} threads</p>
      </div>
    </div>
  );
}
