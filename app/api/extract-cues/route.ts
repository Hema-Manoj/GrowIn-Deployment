import { groqClient, GROQ_MODEL } from "@/lib/groq";
import { SectionType, SECTION_CONTEXT } from "@/lib/interview-prompt";

const REQUIRED_FIELDS: Record<string, string[]> = {
  background: [
    "education or college name and branch — must explicitly name the college or degree, not just mention 'studying'",
    "city or location — must explicitly name a city or region",
    "at least one constraint (finances, internet, time, or mentorship) — must describe an actual limitation, not just mention access to resources",
    "starting skill level — must explicitly describe their skill level before starting (e.g. beginner, average, no experience). Mentioning internet access or resources does NOT count.",
  ],
  goal: [
    "specific target role or outcome",
    "reason for choosing this path over others",
  ],
  timeline: [
    "chronological account of what they did each phase",
    "total duration from start to goal achieved",
  ],
  what_worked: [
    "at least one specific resource, habit, or strategy",
    "why it worked for them specifically",
  ],
  what_failed: [
    "at least one thing they tried that didn't work",
    "what it cost them in time or momentum",
  ],
  gap: [
    "a specific skill or knowledge they discovered too late",
    "when or how they realized it was missing",
  ],
  advice: [
    "at least one specific actionable piece of advice for someone starting today",
  ],
};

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

export async function POST(request: Request) {
  const { section, response, priorSections } = await request.json();

  // 🚫 HARD STOP: never ask follow-ups in advice section
  if (section === "advice") {
    return Response.json({
      section,
      reprompt_needed: false,
      gap_needed: false,
      gap_question: null,
      cue_needed: false,
      cue_question: null,
      topics_detected: [],
    });
  }

  const wordCount = response.trim().split(/\s+/).length;

  if (wordCount < 12) {
    return Response.json({
      section,
      reprompt_needed: true,
      reprompt_question: "Can you tell us a bit more about that? Even a few extra sentences will help learners understand the real experience behind it.",
      gap_needed: false, gap_question: null,
      cue_needed: false, cue_question: null,
      topics_detected: [],
    });
  }

  // ── Spam filter (deterministic, not AI-based) ─────────────────────────────
  const SPAM_KEYWORDS = [
    "shower", "bath", "hygiene", "dance", "sing", "eat", "sleep more",
    "drink water", "go outside", "touch grass", "have fun", "enjoy life",
    "don't study", "stop studying", "watch netflix", "play games",
  ];

  const lowerResponse = response.toLowerCase();
  const isSpam = SPAM_KEYWORDS.some((kw) => {
    const regex = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
    return regex.test(lowerResponse);
  });

  if (isSpam) {
    return Response.json({
      section,
      reprompt_needed: true,
      reprompt_question: "That doesn't quite answer the question — could you share what actually happened during this part of your journey?",
      gap_needed: false, gap_question: null,
      cue_needed: false, cue_question: null,
      topics_detected: [],
    });
  }

  const sectionContext = SECTION_CONTEXT[section as SectionType];
  const requiredFields = REQUIRED_FIELDS[section] ?? [];

  const priorSectionNames = priorSections ? Object.keys(priorSections) : [];
  const priorContext =
    priorSectionNames.length > 0
      ? `COMPLETED SECTIONS (CLOSED — DO NOT ASK ABOUT THESE):\n${Object.entries(priorSections as Record<string, string>)
          .map(([k, v]) => `[${k.toUpperCase()} — CLOSED]: ${v}`)
          .join("\n\n")}`
      : "No prior sections.";

  const gapPrompt = `You are a STRICT field validator. You are not allowed to infer or reinterpret meaning.

CURRENT SECTION: "${section}"

PIONEER RESPONSE:
"${response}"

${priorContext}

You must evaluate ONLY the required fields for this section.

REQUIRED FIELDS:
${requiredFields.map((f, i) => `${i + 1}. ${f}`).join("\n")}

STEP 1:
For each field, mark:
- true = explicitly mentioned
- false = not mentioned

STEP 2:
If ALL are true → gap_needed = false
If ANY is false → gap_needed = true and ask ONE question for the FIRST missing field

STRICT RULES:
- Do NOT infer meaning
- Do NOT connect across sections
- Do NOT ask about education, background, or prior context unless explicitly listed
- "reason for choosing this path" is NOT education or background
- If a reason is present even briefly → mark it true

OUTPUT ONLY JSON:

{
  "gap_needed": true or false,
  "gap_question": "one short second-person question OR null",
  "topics_detected": []
}
`;

  const cuePrompt = `You are conducting a career interview. Speak directly to the user using "you".

${priorContext}

CURRENT SECTION: "${section}"
SECTION PURPOSE: ${sectionContext}

PIONEER RESPONSE:
"${response}"

Your job: Find ONE meaningful thread in THEIR response to explore deeper.

CRITICAL - DO NOT JUMP AHEAD TO FUTURE SECTIONS:
- Do NOT ask what they learned from failures or mistakes (that is the next section).
- Do NOT ask what they wish they knew or discovered too late (that is the gap section).
- Do NOT ask what advice they would give to someone else (that is the advice section).
- ONLY ask a follow-up about the specific things they just mentioned in their current response.

Avoid:
- logistics or surface-level details
- ideas already fully explained in THIS response
- anything from CLOSED sections
- themes already explored earlier in the interview

OUTPUT JSON:

{
  "cue_needed": true or false,
  "cue_question": "one short specific second-person question OR null"
}

${priorContext}

CURRENT SECTION: "${section}"
SECTION PURPOSE: ${sectionContext}

PIONEER RESPONSE:
"${response}"

Your job: Find ONE meaningful thread to explore deeper.

ONLY use THIS response. Do NOT reference prior sections.

Avoid:
- logistics or surface-level details
- ideas already fully explained in THIS response
- anything from CLOSED sections
- themes already explored earlier in the interview (e.g., consistency, motivation, mindset)
- repeating the same underlying idea in different words

OUTPUT JSON:

{
  "cue_needed": true or false,
  "cue_question": "one short specific second-person question OR null"
}
`;

  const [gapResult, cueResult] = await Promise.all([
    groqClient.chat.completions.create({
      model: GROQ_MODEL,
      messages: [{ role: "user", content: gapPrompt }],
    }),
    groqClient.chat.completions.create({
      model: GROQ_MODEL,
      messages: [{ role: "user", content: cuePrompt }],
    }),
  ]);

  const gapParsed = extractJSON(gapResult.choices[0].message.content!);
  const cueParsed = extractJSON(cueResult.choices[0].message.content!);

  // ✅ HARD SAFETY FILTER (Prevents jumping backward AND forward)
  let gapQuestion = gapParsed?.gap_question ?? null;
  let cueQuestion = cueParsed?.cue_question ?? null;

  const forbiddenGlobal = [
    "education", "college", "university", "where did you study",
    "your background", "city", "location", "where are you from",
  ];

  const forbiddenBySection: Record<string, string[]> = {
    goal: ["education", "college", "city", "location", "background"],
    timeline: ["education", "college", "city", "location", "goal"],
    what_worked: ["education", "college", "city", "location", "goal"],
    what_failed: ["education", "college", "city", "location", "goal"],
  };

  const sectionForbidden = forbiddenBySection[section] || [];

  // Helper to test if a question is cheating by looking backward or forward
  const filterQuestion = (q: string | null) => {
    if (!q) return null;
    const lower = q.toLowerCase();
    
    // 1. Is it asking about past/closed sections?
    const hitsPast = forbiddenGlobal.some(word => lower.includes(word)) || 
                     sectionForbidden.some(word => lower.includes(word));
                     
    // 2. Is it cheating by asking future section topics early?
    const isAskingAdviceEarly = section !== "advice" && ["advice", "recommend", "differently", "starting today"].some(w => lower.includes(w));
    const isAskingGapEarly = section !== "gap" && section !== "advice" && ["underestimate", "too late", "wish you knew"].some(w => lower.includes(w));
    const isAskingFailEarly = section === "what_worked" && ["fail", "mistake", "didn't work", "wrong"].some(w => lower.includes(w));

    if (hitsPast || isAskingAdviceEarly || isAskingGapEarly || isAskingFailEarly) {
      return null;
    }
    return q;
  };

  gapQuestion = filterQuestion(gapQuestion);
  cueQuestion = filterQuestion(cueQuestion);

  return Response.json({
    section,
    reprompt_needed: false,
    gap_needed: gapQuestion ? true : false,
    gap_question: gapQuestion,
    cue_needed: cueQuestion ? true : false,
    cue_question: cueQuestion,
    topics_detected: gapParsed?.topics_detected ?? [],
  });
}