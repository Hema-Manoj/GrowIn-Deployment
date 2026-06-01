"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { UnifiedNavbar } from "@/components/UnifiedNavbar";

interface LeaderboardEntry {
  user_id: string;
  name: string;
  avatar_url: string | null;
  college: string;
  college_tier: string;
  domain: string;
  total_score: number;
  rank: number;
  thread_count: number;
  follower_count: number;
  is_me: boolean;
}

interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  filter?: string;
  my_rank?: number | null;
  my_score?: number | null;
}

const AVATAR_COLORS = [
  "#0F8B7E",
  "#6366F1",
  "#8B5CF6",
  "#EC4899",
  "#F59E0B",
  "#0EA5E9",
  "#10B981",
  "#D946EF",
];

function initials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function Avatar({
  name,
  rank,
}: {
  name: string;
  rank: number;
}) {
  const bg =
    AVATAR_COLORS[
      rank % AVATAR_COLORS.length
    ];

  return (
    <div
      className="w-12 h-12 rounded-full flex items-center justify-center text-white font-semibold"
      style={{ backgroundColor: bg }}
    >
      {initials(name)}
    </div>
  );
}

function PodiumCard({
  pioneer,
}: {
  pioneer: LeaderboardEntry;
}) {
  const rankColors = {
    1: "border-amber-300 bg-amber-50",
    2: "border-slate-300 bg-slate-50",
    3: "border-orange-300 bg-orange-50",
  };

  const cardStyle =
    rankColors[
      pioneer.rank as 1 | 2 | 3
    ] ??
    "border-[#E5E7EB] bg-white";

  return (
    <motion.div
      whileHover={{ y: -4 }}
      className={`rounded-2xl border p-6 shadow-sm ${cardStyle}`}
    >
      <div className="text-center">

        <div className="text-xs uppercase tracking-widest text-[#6B7280]">
          Rank #{pioneer.rank}
        </div>

        <div className="mt-4 flex justify-center">
          <Avatar
            name={pioneer.name}
            rank={pioneer.rank}
          />
        </div>

        <h3 className="mt-4 font-semibold text-lg text-[#0F1720]">
          {pioneer.name}
        </h3>

        <p className="text-sm text-[#6B7280] mt-1">
          {pioneer.domain}
        </p>

        <p className="text-xs text-[#9CA3AF] mt-1">
          {pioneer.college}
        </p>

        <p className="text-xs text-[#9CA3AF]">
          {pioneer.college_tier}
        </p>

        <div className="mt-4 inline-flex items-center rounded-full bg-[#E8F7F4] px-4 py-2 text-[#0F8B7E] font-semibold">
          {pioneer.total_score} pts
        </div>

        <div className="grid grid-cols-2 gap-3 mt-5">

          <div className="border rounded-xl p-3 bg-white">
            <div className="font-bold text-[#0F1720] text-lg">
              {pioneer.thread_count}
            </div>
            <div className="text-xs text-[#9CA3AF]">
              Threads
            </div>
          </div>

          <div className="border rounded-xl p-3 bg-white">
            <div className="font-bold text-[#0F1720] text-lg">
              {pioneer.follower_count}
            </div>
            <div className="text-xs text-[#9CA3AF]">
              Followers
            </div>
          </div>

        </div>
      </div>
    </motion.div>
  );
}

export default function LeaderboardPage() {
  const [loading, setLoading] =
    useState(true);

  const [entries, setEntries] =
    useState<LeaderboardEntry[]>([]);

  const [myRank, setMyRank] =
    useState<number | null>(null);

  const [myScore, setMyScore] =
    useState<number | null>(null);

  useEffect(() => {
    loadLeaderboard();
  }, []);

  async function loadLeaderboard() {
    try {
      setLoading(true);

      const res = await fetch(
        "/api/leaderboard"
      );

      if (!res.ok) {
        throw new Error(
          "Failed to fetch leaderboard"
        );
      }

      const data: LeaderboardResponse =
        await res.json();

      setEntries(data.entries ?? []);
      setMyRank(data.my_rank ?? null);
      setMyScore(data.my_score ?? null);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const sorted =
    [...entries].sort(
      (a, b) => a.rank - b.rank
    );

  const top3 = sorted.slice(0, 3);
  const rest = sorted.slice(3);

  const totalThreads =
    entries.reduce(
      (sum, p) => sum + p.thread_count,
      0
    );

  const totalFollowers =
    entries.reduce(
      (sum, p) => sum + p.follower_count,
      0
    );

  return (
    <div className="min-h-screen bg-[#F7F6F3]">
      <UnifiedNavbar />

      <div className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-6xl mx-auto px-6 pt-24 pb-10">

          <p className="text-xs uppercase tracking-[0.2em] text-[#0F8B7E] font-semibold">
            Community
          </p>

          <h1 className="mt-2 text-4xl font-serif text-[#0F1720]">
            Pioneer Leaderboard
          </h1>

          <p className="mt-2 text-[#6B7280]">
            Ranked by Pioneer Score
          </p>

          <div className="flex flex-wrap gap-3 mt-6">

            <div className="rounded-full border border-[#D1D5DB] bg-white px-4 py-2 text-[#0F1720] font-medium">
              {entries.length} Pioneers
            </div>

            <div className="rounded-full border border-[#D1D5DB] bg-white px-4 py-2 text-[#0F1720] font-medium">
              {totalThreads} Threads
            </div>

            <div className="rounded-full border border-[#D1D5DB] bg-white px-4 py-2 text-[#0F1720] font-medium">
              {totalFollowers} Followers
            </div>

            {myRank && (
              <div className="rounded-full border border-[#0F8B7E]/20 bg-[#E8F7F4] px-4 py-2 text-[#0F8B7E]">
                Rank #{myRank}
              </div>
            )}

            {myScore && (
              <div className="rounded-full border border-[#0F8B7E]/20 bg-[#E8F7F4] px-4 py-2 text-[#0F8B7E]">
                {myScore} pts
              </div>
            )}

          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-10">

        {loading ? (
          <div className="text-center py-20 text-[#6B7280]">
            Loading leaderboard...
          </div>
        ) : (
          <>
            <div className="grid md:grid-cols-3 gap-5 mb-10">
              {top3.map((p) => (
                <PodiumCard
                  key={p.user_id}
                  pioneer={p}
                />
              ))}
            </div>

            <div className="space-y-3">

              {rest.map((p) => (
                <motion.div
                  key={p.user_id}
                  whileHover={{
                    x: 2,
                  }}
                  className={`rounded-2xl border bg-white px-5 py-4 flex items-center gap-4
                  ${
                    p.is_me
                      ? "border-[#0F8B7E] bg-[#F0FDFB]"
                      : "border-[#E5E7EB]"
                  }`}
                >
                  <div className="w-8 text-center font-bold text-[#9CA3AF]">
                    {p.rank}
                  </div>

                  <Avatar
                    name={p.name}
                    rank={p.rank}
                  />

                  <div className="flex-1 min-w-0">

                    <div className="font-semibold text-[#0F1720]">
                      {p.name}
                    </div>

                    <div className="text-sm text-[#6B7280]">
                      {p.domain}
                    </div>

                    <div className="text-xs text-[#9CA3AF] truncate">
                      {p.college}
                    </div>

                  </div>

                  <div className="hidden md:block text-center min-w-[90px]">
                    <div className="font-bold text-[#0F1720]">
                      {p.thread_count}
                    </div>
                    <div className="text-xs text-[#9CA3AF]">
                      Threads
                    </div>
                  </div>

                  <div className="hidden md:block text-center min-w-[90px]">
                    <div className="font-bold text-[#0F1720]">
                      {p.follower_count}
                    </div>
                    <div className="text-xs text-[#9CA3AF]">
                      Followers
                    </div>
                  </div>

                  <div className="min-w-[90px] text-right font-bold text-[#0F8B7E]">
                    {p.total_score} pts
                  </div>
                </motion.div>
              ))}

            </div>
          </>
        )}
      </div>
    </div>
  );
}