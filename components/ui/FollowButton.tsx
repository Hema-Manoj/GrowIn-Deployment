"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Props = {
  pioneerId: string;
};

export default function FollowButton({ pioneerId }: Props) {
  const [following, setFollowing] = useState(false);
  const [followerId, setFollowerId] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    const initializeState = async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!mounted) return;
        setFollowerId(user?.id ?? null);

        const res = await fetch(`/api/follows`);
        if (!mounted) return;
        if (!res.ok) {
          setFollowing(false);
          return;
        }
        const data = (await res.json()) as { following?: Array<{ pioneer_id?: string }> };
        const followingIds = (data.following ?? [])
          .map((f) => f.pioneer_id)
          .filter((id): id is string => typeof id === "string");
        setFollowing(followingIds.includes(pioneerId));
      } catch {
        setFollowing(false);
      } finally {
        if (mounted) setInitializing(false);
      }
    };
    initializeState();
    return () => { mounted = false };
  }, [pioneerId]);

  const toggle = async () => {
    if (loading) return;
    setLoading(true);
    try {
      if (following) {
        const res = await fetch(`/api/follows`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pioneer_id: pioneerId }),
        });
        if (!res.ok) throw new Error("Failed to unfollow");
        setFollowing(false);
      } else {
        if (!followerId) {
          window.location.href = "/auth/login";
          return;
        }

        const res = await fetch(`/api/follows`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ follower_id: followerId, pioneer_id: pioneerId }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          if (body?.error === "user_id query parameter or authentication required" || body?.error?.toLowerCase?.()?.includes("unauthorized")) {
            window.location.href = "/auth/login";
            return;
          }
          throw new Error("Failed to follow");
        }

        // Notify the pioneer that this user followed them.
        // Best-effort only: follow should still succeed even if notify fails.
        /*fetch("/api/notifications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: pioneerId,
            type: "follow",
            payload: {
              message: "followed you",
              follower_id: followerId,
            },
          }),
        }).catch((notifyErr) => {
          console.error("Failed to send follow notification", notifyErr);
        });*/

        setFollowing(true);
      }
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "Unable to toggle follow");
    } finally {
      setLoading(false);
    }
  };

  const label = following ? "Following" : "Follow";

  return (
    <button
      onClick={toggle}
      disabled={loading || initializing}
      className={`px-4 py-2 rounded-full border font-bold text-sm transition ${following ? "bg-[#0F8B7E] text-white border-[#0F8B7E]" : "bg-white text-[#0F1720] border-[#E5E7EB] hover:bg-[#F7F6F3]"}`}
    >
      {loading ? "..." : label}
    </button>
  );
}
