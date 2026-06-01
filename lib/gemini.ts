import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export const geminiFlash = genAI.getGenerativeModel({
  model: "gemini-2.5-flash",
});

export const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent'

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env['GEMINI_API_KEY']

export async function getEmbedding(text: string): Promise<number[]> {
  if (!GEMINI_API_KEY) {
    throw new Error('Missing GEMINI_API_KEY environment variable')
  }

  const res = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'models/gemini-embedding-001',
      content: { parts: [{ text }] },
      taskType: 'SEMANTIC_SIMILARITY',
      outputDimensionality: 768,
    }),
  })
;

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gemini embedding failed: ${err}`);
  }

  const data = await res.json();
  const values: number[] = data.embedding.values;

  if (values.length !== 768) {
    throw new Error(`Unexpected embedding dimension: ${values.length}`);
  }

  return values;
}
