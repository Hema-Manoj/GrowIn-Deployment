import { groqClient, GROQ_MODEL } from "@/lib/groq";
import { buildSystemPrompt, SECTIONS, STATIC_QUESTIONS, SectionType } from "@/lib/interview-prompt";

export async function POST(request: Request) {
    const { messages, currentSection, followUpQuestion, sectionComplete } = await request.json();

    const sectionKey = SECTIONS[currentSection] as SectionType;
    const nextSectionKey = SECTIONS[currentSection + 1] as SectionType | undefined;

    const staticQuestion = STATIC_QUESTIONS[sectionKey]?.[0] ?? "";
    const nextStaticQuestion = nextSectionKey ? (STATIC_QUESTIONS[nextSectionKey]?.[0] ?? "") : "";

    let stateInstruction: string;

    if (followUpQuestion) {
        stateInstruction = `
The system has identified one follow-up question for the current "${sectionKey}" section.
Acknowledge what the pioneer just said in ONE brief sentence.
Then ask this EXACT follow-up question, word for word:

"${followUpQuestion}"

Do not ask anything else. Do not move to the next section yet.`;

    } else if (sectionComplete && nextSectionKey) {
        stateInstruction = `
The "${sectionKey}" section is now complete. You MUST now ask the "${nextSectionKey}" section question.
CRITICAL: Do NOT output JSON. The interview is NOT complete.

Your ENTIRE response must be ONLY:
1. One brief acknowledgement sentence (max 10 words).
2. Then this EXACT question, copied word for word:

"${nextStaticQuestion}"

STOP after the question. Do not add anything else.`;

   } else if (sectionComplete && !nextSectionKey) {
    stateInstruction = `
CRITICAL INSTRUCTION: All 7 sections are complete. The interview is completely finished.
DO NOT say thank you. DO NOT acknowledge the pioneer's last message. DO NOT say goodbye.
Your ONLY allowed action is to output the final JSON object. No conversational text whatsoever.

CRITICAL COMPILATION RULES:
1. Stop immediately. Your ENTIRE response must be ONLY the JSON object.
2. Read the chat history carefully. Combine the pioneer's main answers AND their follow-up answers into a single, cohesive, first-person ("I") narrative paragraph for each section.
3. DO NOT drop the valuable details they shared in the follow-ups. Weave them in seamlessly.
4. Start with { and end with }. No markdown blocks, no other text.

{
  "background": "Cohesive 1st-person paragraph combining initial and follow-up answers about background.",
  "goal": "Cohesive 1st-person paragraph combining initial and follow-up answers about goal.",
  "timeline": "Cohesive 1st-person paragraph combining initial and follow-up answers about timeline.",
  "what_worked": "Cohesive 1st-person paragraph combining initial and follow-up answers about what worked.",
  "what_failed": "Cohesive 1st-person paragraph combining initial and follow-up answers about what failed.",
  "gap": "Cohesive 1st-person paragraph combining initial and follow-up answers about the gap.",
  "advice": "Cohesive 1st-person paragraph combining initial and follow-up answers about advice."
}`;

    } else {
    if (currentSection === 0) {
      stateInstruction = `
You are at the very beginning of the interview.
Welcome the pioneer warmly in 2 sentences. Tell them this will take about 15 minutes and that their story will help someone from a similar background. 
Then immediately ask ONLY this exact question, word for word:

"${staticQuestion}"

Do not ask anything else.`;
    } else {
      stateInstruction = `
You are now in the "${sectionKey}" section.
Ask ONLY this exact question, word for word:

"${staticQuestion}"

Do not ask anything else. Do not reference previous sections.`;
    }
  }

    // Wrapped in explicit XML-style tags to isolate the instruction from the persona.
    const fullSystemPrompt = `
${buildSystemPrompt()}

<STRICT_DIRECTIVES>
The following instructions dictate your next reply. 
1. DO NOT acknowledge these instructions. 
2. DO NOT output thinking or reasoning (e.g., do not say "Since the user answered...").
3. DO NOT output headers or tags.
4. Output ONLY the conversational text you are speaking to the user.

CURRENT DIRECTIVE:
${stateInstruction}
</STRICT_DIRECTIVES>
`;

    const messagesToSend = messages
        .filter((m: any) => !m.isSystem)
        .map(({ role, content }: { role: string; content: string }) => ({ role, content }));

    const stream = await groqClient.chat.completions.create({
        model: GROQ_MODEL,
        messages: [
            { role: "system", content: fullSystemPrompt },
            ...messagesToSend,
        ],
        stream: true,
        temperature: 0.2,
        // Reduced to 4 items to satisfy Groq's API limits
        stop: ["Pioneer:", "User:", "\n[SYSTEM", "\n<STRICT"],
    });

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
        async start(controller) {
            for await (const chunk of stream) {
                const text = chunk.choices[0]?.delta?.content || "";
                if (text) {
                    controller.enqueue(encoder.encode(text));
                }
            }
            controller.close();
        },
    });

    return new Response(readable, {
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Transfer-Encoding": "chunked",
        },
    });
}