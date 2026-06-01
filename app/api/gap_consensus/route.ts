import { NextRequest } from "next/server";
import { mapGapConsensus, GapConsensusRaw} from "./gap_consensus";
import { gapConsensus } from "@/lib/supabase/edgefn";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";
async function handleGapConsensus() {
  let userId: string;

  try {
    const { user } = await createAuthorizedAdminContext();
    userId = user.id;
  } catch {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await gapConsensus({
      learner_id: userId,
      limit: 5,
    });

    const response = mapGapConsensus(data as GapConsensusRaw);
    return Response.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gap consensus failed";
    const status =
      message.includes("insufficient_data") || message.includes("no_section_content")
        ? 422
        : 500;

    return Response.json({ error: message }, { status });
  }
}

export async function GET() {
  try {
    return handleGapConsensus();
  } catch (err) {
    console.error("[GET /api/gap_consensus]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await req.json().catch(() => null);
    return handleGapConsensus();
  } catch (err) {
    console.error("[POST /api/gap_consensus]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}