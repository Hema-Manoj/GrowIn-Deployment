'use client'

import { useState } from 'react'

export default function EmbedTestPage() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<Record<string, unknown> | null>(null)
  const [error, setError] = useState('')

  const testEmbed = async () => {
    setLoading(true)
    setError('')
    setResult(null)

    try {
      // Test data with a real sentence
      const testSentence =
        'I want to transition from a junior software engineer to a senior full-stack developer. My target is to work at a FAANG company within the next 18 months.'

      // Generate a test UUID for thread_id (in real scenario, use an actual thread_id)
      const thread_id = '550e8400-e29b-41d4-a716-446655440000'

      // Generate a test section ID
      const section_id = '550e8400-e29b-41d4-a716-446655440001'

      const response = await fetch('/api/embed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          thread_id,
          sections: [
            {
              id: section_id,
              content: testSentence,
            },
          ],
        }),
      })

      const data = await response.json()
      setResult(data)

      if (data.success) {
        const details = data.results.details[0]
        console.log(`✅ Embedding created with ${details.embedding_dims} dimensions (Gemini)`)
      } else {
        setError(`Failed: ${data.error}`)
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 p-4">
      <div className="bg-white rounded-lg shadow p-8 max-w-md w-full">
        <h1 className="text-2xl font-bold mb-6">Test /api/embed</h1>

        <button
          onClick={testEmbed}
          disabled={loading}
          className="w-full bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700 disabled:bg-gray-400 font-semibold"
        >
          {loading ? 'Testing...' : 'Run Test'}
        </button>

        {error && (
          <div className="mt-4 p-3 bg-red-100 text-red-800 rounded">
            <strong>Error:</strong> {error}
          </div>
        )}

        {result && (
          <div className="mt-4 p-3 bg-green-100 text-green-800 rounded">
            <strong>Success!</strong>
            <pre className="mt-2 text-xs overflow-auto max-h-64 bg-white p-2 rounded border">
              {JSON.stringify(result, null, 2)}
            </pre>
          </div>
        )}

        <p className="mt-4 text-sm text-gray-600">
          This test embeds a sample sentence using Gemini API and stores it in
          thread_sections.embedding (768 dimensions).
        </p>
      </div>
    </div>
  )
}