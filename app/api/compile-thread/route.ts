import { groqClient, GROQ_MODEL } from "@/lib/groq";
import { SECTIONS, SectionType } from "@/lib/interview-prompt";

function extractJSON(text: string) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function normalizeTimeline(rawTimeline: string): Promise<string> {
  const prompt = `You are given a person's career journey timeline in raw form. 
Reformat it into clean chronological bullet points using this exact format:
Month N: [what happened]

Rules:
- Each bullet on a new line
- Start with "Month 1:" 
- Keep it concise, one action per month entry
- If months are ranges use "Month 1-2:"
- Do not add any intro or explanation, just the formatted timeline

Raw timeline:
"${rawTimeline}"`;

  const result = await groqClient.chat.completions.create({
    model: GROQ_MODEL,
    messages: [{ role: "user", content: prompt }],
  });

  return result.choices[0].message.content!.trim();
}

export async function POST(request: Request) {
  const body = await request.json();
  const { sections } = body;

  // Validate all 7 sections are present
  const missingSections = SECTIONS.filter(
    (s) => !sections[s] || sections[s].trim() === ""
  );

  if (missingSections.length > 0) {
    return Response.json({
      status: "error",
      message: `Missing sections: ${missingSections.join(", ")}`,
    });
  }

  // Normalize timeline
  const normalizedTimeline = await normalizeTimeline(sections.timeline);

  // Build final thread
  const thread: Record<SectionType, string> = {
    background: sections.background.trim(),
    goal: sections.goal.trim(),
    timeline: normalizedTimeline,
    what_worked: sections.what_worked.trim(),
    what_failed: sections.what_failed.trim(),
    gap: sections.gap.trim(),
    advice: sections.advice.trim(),
  };

  return Response.json({
    status: "ok",
    thread,
  });
}