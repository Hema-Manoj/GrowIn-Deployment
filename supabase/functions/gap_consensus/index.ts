import { createAdminClient } from '../deno_helper/supabase_server.ts'
import { callGroq } from '../deno_helper/groq.ts'

const DEFAULT_THREAD_LIMIT = 5
const supabase = createAdminClient()

type GapItem = {
  skill: string
  description: string
  frequency: number
}

type StrategyItem = {
  title: string
  description: string
  frequency: number
}

type GapConsensusSynthesis = {
  gaps: GapItem[]
  strategies: StrategyItem[]
}

type LearnerMatchThread = {
  thread_id: string
  title: string
  pioneer_id: string
  company: string | null
  role: string | null
  target_role: string | null
  domain: string | null
  college_tier: string | null
  timeline_months: number | null
  thread_score: number | null
  freshness: number | null
  similarity: number | null
  final_score: number | null
}

type ThreadSection = {
  thread_id: string
  section_type: string
  content: string
  order_index: number
}

type ThreadSkillset = {
  thread_id: string
  proficiency: string | null
  source: string | null
  skillsets: { name: string } | { name: string }[] | null
}

type ThreadQuestion = {
  thread_id: string
  question: string
  pioneer_answer: string
}

function extractJsonObject(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenced?.[1]) return fenced[1].trim()
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start >= 0 && end > start) return text.slice(start, end + 1)
  return text.trim()
}

function normalizeSynthesis(parsed: GapConsensusSynthesis): GapConsensusSynthesis {
  if (!Array.isArray(parsed.gaps) || !Array.isArray(parsed.strategies)) {
    throw new Error('Groq returned malformed JSON: missing gaps or strategies array')
  }

  return {
    gaps: parsed.gaps.slice(0, 3).map((gap) => ({
      skill: String(gap.skill ?? '').trim(),
      description: String(gap.description ?? '').trim(),
      frequency: Number.isFinite(Number(gap.frequency)) ? Number(gap.frequency) : 1,
    })),
    strategies: parsed.strategies.slice(0, 3).map((strategy) => ({
      title: String(strategy.title ?? '').trim(),
      description: String(strategy.description ?? '').trim(),
      frequency: Number.isFinite(Number(strategy.frequency)) ? Number(strategy.frequency) : 1,
    })),
  }
}

async function generateConsensusWithGroq(prompt: string): Promise<GapConsensusSynthesis> {
  const system = `You are analyzing real career journey threads from a peer mentorship platform called GrowIn.
Your job is to synthesize common skill gaps and successful strategies from these experiences.
You MUST respond with valid JSON only. No markdown, no preamble, no explanation.
The JSON must follow this exact structure:
{
  "gaps": [
    { "skill": "string", "description": "string", "frequency": number }
  ],
  "strategies": [
    { "title": "string", "description": "string", "frequency": number }
  ]
}
Rules:
- Return exactly 3 gaps and exactly 3 strategies.
- frequency = number of threads that mentioned this gap/strategy.
- description must be 1-2 sentences, specific and actionable.
- skill/title must be concise, ideally 3-6 words.
- Base everything strictly on the thread content provided. No assumptions.`

  const raw = await callGroq(`${system}\n\nThread evidence:\n${prompt}`, 0.2)
  try {
    return normalizeSynthesis(JSON.parse(extractJsonObject(raw)) as GapConsensusSynthesis)
  } catch {
    throw new Error(`Groq response parse failed. Raw: ${raw.slice(0, 300)}`)
  }
}

function buildPrompt(
  threads: LearnerMatchThread[],
  sections: ThreadSection[],
  skillsets: ThreadSkillset[],
  questions: ThreadQuestion[]
): string {
  const sectionsByThread = new Map<string, ThreadSection[]>()
  const skillsetsByThread = new Map<string, string[]>()
  const questionsByThread = new Map<string, ThreadQuestion[]>()

  function extractSkillNames(raw: ThreadSkillset['skillsets']): string[] {
    if (!raw) return []
    if (Array.isArray(raw)) {
      return raw.map((item) => item?.name?.trim() ?? '').filter(Boolean)
    }
    const name = raw?.name?.trim()
    return name ? [name] : []
  }

  for (const section of sections) {
    const existing = sectionsByThread.get(section.thread_id) ?? []
    existing.push(section)
    sectionsByThread.set(section.thread_id, existing)
  }

  for (const skillset of skillsets) {
    const names = extractSkillNames(skillset.skillsets)
    if (names.length === 0) continue

    const existing = skillsetsByThread.get(skillset.thread_id) ?? []
    existing.push(
      ...names.map((name) => {
        const proficiency = skillset.proficiency ? ` (${skillset.proficiency})` : ''
        const source = skillset.source ? ` [${skillset.source}]` : ''
        return `${name}${proficiency}${source}`
      })
    )
    skillsetsByThread.set(skillset.thread_id, existing)
  }

  for (const question of questions) {
    const existing = questionsByThread.get(question.thread_id) ?? []
    existing.push(question)
    questionsByThread.set(question.thread_id, existing)
  }

  const threadBlocks = threads
    .map((thread, index) => {
      const threadSections = (sectionsByThread.get(thread.thread_id) ?? [])
        .sort((a, b) => a.order_index - b.order_index)
      const threadSkillsets = skillsetsByThread.get(thread.thread_id) ?? []
      const threadQuestions = questionsByThread.get(thread.thread_id) ?? []

      const contentParts = threadSections
        .map((section) => {
          const label = section.section_type?.trim()
          return label ? `[${label}]: ${section.content.trim()}` : section.content.trim()
        })
        .filter(Boolean)

      const qaParts = threadQuestions.map((question) => `Q: ${question.question}\nA: ${question.pioneer_answer}`)
      const fullContent = [...contentParts, ...qaParts].join('\n')

      if (!fullContent.trim()) return null

      return `--- Thread ${index + 1} ---
Matched thread id: ${thread.thread_id}
Title: ${thread.title}
Role: ${thread.role ?? 'unspecified'}
Target role: ${thread.target_role ?? 'unspecified'}
Company: ${thread.company ?? 'unspecified'}
Domain: ${thread.domain ?? 'unspecified'}
College tier: ${thread.college_tier ?? 'unspecified'}
Timeline: ${thread.timeline_months ? `${thread.timeline_months} months` : 'unspecified'}
Thread score: ${thread.thread_score ?? 'unspecified'}
Freshness: ${thread.freshness ?? 'unspecified'}
Similarity: ${thread.similarity ?? 'unspecified'}
Final score: ${thread.final_score ?? 'unspecified'}
Skillsets: ${threadSkillsets.length > 0 ? threadSkillsets.join(', ') : 'none provided'}
Content:
${fullContent}`.trim()
    })
    .filter(Boolean)
    .join('\n\n')

  if (!threadBlocks.trim()) {
    throw new Error('No usable thread content after building prompt')
  }

  return `I matched ${threads.length} learner threads using the learner's profile and embedding signals.

Use only the evidence below. Synthesize recurring skill gaps and successful strategies from these threads.

${threadBlocks}

Based strictly on the above threads, identify:
1. The top 3 skill gaps these learners faced.
2. The top 3 strategies that helped them succeed.

Return your analysis as JSON only.`
}

function toThreadSectionRows(rows: Array<{ thread_id: string; section_type: string; content: string; order_index: number }>): ThreadSection[] {
  return rows
}

function toThreadSkillsetRows(
  rows: Array<{
    thread_id: string
    proficiency: string | null
    source: string | null
    skillsets: { name: string } | { name: string }[] | null
  }>
): ThreadSkillset[] {
  return rows
}

function toQuestionRows(rows: Array<{ thread_id: string; question: string; pioneer_answer: string }>): ThreadQuestion[] {
  return rows
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    })
  }

  try {
    const body = await req.json().catch(() => ({})) as Record<string, unknown>
    const learnerId = String(body.learner_id ?? '').trim()
    const limit = Number.isFinite(Number(body.limit)) ? Number(body.limit) : DEFAULT_THREAD_LIMIT

    if (!learnerId) {
      return Response.json({ error: 'learner_id is required' }, { status: 400 })
    }

    const { data: matchedThreads, error: matchErr } = await supabase.rpc('match_threads_for_learner', {
      p_learner_id: learnerId,
      p_limit: Math.min(Math.max(Math.trunc(limit), 1), DEFAULT_THREAD_LIMIT),
    })

    if (matchErr) {
      throw new Error(`Thread match failed: ${matchErr.message}`)
    }

    const threads = (matchedThreads ?? []) as LearnerMatchThread[]
    if (threads.length === 0) {
      return Response.json(
        {
          error: 'insufficient_data',
          message: 'No learner-matched threads were found.',
          thread_count: 0,
        },
        { status: 422 }
      )
    }

    const threadIds = threads.map((thread) => thread.thread_id)

    const [sectionsResult, skillsetsResult, questionsResult] = await Promise.all([
      supabase
        .from('thread_sections')
        .select('thread_id, section_type, content, order_index')
        .in('thread_id', threadIds)
        .order('thread_id', { ascending: true })
        .order('order_index', { ascending: true }),
      supabase
        .from('thread_skillsets')
        .select('thread_id, proficiency, source, skillsets(name)')
        .in('thread_id', threadIds),
      supabase
        .from('thread_questions')
        .select('thread_id, question, pioneer_answer')
        .in('thread_id', threadIds)
        .not('pioneer_answer', 'is', null),
    ])

    if (sectionsResult.error) {
      throw new Error(`Sections fetch failed: ${sectionsResult.error.message}`)
    }
    if (skillsetsResult.error) {
      throw new Error(`Skillsets fetch failed: ${skillsetsResult.error.message}`)
    }
    if (questionsResult.error) {
      throw new Error(`Questions fetch failed: ${questionsResult.error.message}`)
    }

    const sections = toThreadSectionRows((sectionsResult.data ?? []) as Array<{ thread_id: string; section_type: string; content: string; order_index: number }>)
    const skillsets = toThreadSkillsetRows((skillsetsResult.data ?? []) as Array<{
      thread_id: string
      proficiency: string | null
      source: string | null
      skillsets: { name: string } | { name: string }[] | null
    }>)
    const questions = toQuestionRows((questionsResult.data ?? []) as Array<{ thread_id: string; question: string; pioneer_answer: string }>)

    if (sections.length === 0 && questions.length === 0) {
      return Response.json(
        {
          error: 'no_section_content',
          message: 'Found matched threads but they have no section content or Q&A yet.',
          thread_count: threadIds.length,
        },
        { status: 422 }
      )
    }

    const prompt = buildPrompt(threads, sections, skillsets, questions)
    const synthesis = await generateConsensusWithGroq(prompt)

    const avgSimilarity = threads.reduce((acc, t) => acc + (t.similarity ?? 0), 0) / threads.length
    const confidenceScore = avgSimilarity > 0 ? Math.round(avgSimilarity * 100) : (threads.length > 0 ? 70 : 0)

    return Response.json({
      matched_threads_count: threadIds.length,
      gaps: synthesis.gaps,
      strategies: synthesis.strategies,
      synthesised_at: new Date().toISOString(),
      learner_id: learnerId,
      matched_thread_ids: threadIds,
      confidence_score: confidenceScore,
    })
  } catch (err) {
    console.error('[gap-consensus]', err)
    const message = err instanceof Error ? err.message : 'Unknown error'
    const status = message.includes('insufficient_data') || message.includes('no_section_content') ? 422 : 500
    return Response.json({ error: message }, { status })
  }
})
