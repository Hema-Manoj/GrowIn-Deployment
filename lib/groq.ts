import Groq from "groq-sdk";
export const groqClient = new Groq({
  apiKey: process.env.GROQ_API_KEY || "dummy_key",
});

export const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'
export const GROQ_MODEL = 'llama-3.3-70b-versatile'

function getGroqApiKey(): string {
  const apiKey =
    process.env.GROQ_API_KEY ??
    process.env.NEXT_PUBLIC_GROQ_API_KEY ??
    process.env.SUPABASE_GROQ_API_KEY

  if (!apiKey) {
    throw new Error('Groq API key environment variable is not set')
  }

  return apiKey
}

export async function callGroq(
  content: string,
  temperature = 0.7
): Promise<string> {
  const GROQ_API_KEY = getGroqApiKey()

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      max_tokens: 700,
      messages: [{ role: 'user', content }],
      temperature,
    }),
  })

  if (!res.ok) {
    throw new Error(`Groq error ${res.status}: ${await res.text()}`)
  }

  const data = await res.json()
  const texts = Array.isArray(data.choices)
  ? data.choices
      .map((choice: { message?: { content?: string } }) => choice?.message?.content?.trim())
      .filter(Boolean)
  : [];
  if (!texts || !texts.length) {
    throw new Error('Groq returned empty content')
  }
  return texts.join(' ')
}
