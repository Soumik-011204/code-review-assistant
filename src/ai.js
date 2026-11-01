require('dotenv').config();
const OpenAI = require('openai');

async function callGemini(apiKey, prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
      },
    }),
  });

  const data = await res.json();
  if (data.error) {
    throw new Error(`Gemini API Error: ${data.error.message || JSON.stringify(data.error)}`);
  }
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }
  return text;
}

async function reviewCode(diff, knownPatterns = []) {
  const geminiKey = process.env.GEMINI_API_KEY || (process.env.OPENAI_API_KEY && (process.env.OPENAI_API_KEY.startsWith('AQ.') || process.env.OPENAI_API_KEY.startsWith('AIza')) ? process.env.OPENAI_API_KEY : null);
  const groqKey = process.env.GROQ_API_KEY || (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.startsWith('gsk_') ? process.env.OPENAI_API_KEY : null);
  const openAIKey = process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.startsWith('sk-') ? process.env.OPENAI_API_KEY : null;

  const patternsText = knownPatterns && knownPatterns.length > 0
    ? knownPatterns.map(p => `- ${p.pattern} (${p.category}) [seen ${p.frequency || 1}x]`).join('\n')
    : 'No patterns learned yet for this repo.';

  const prompt = `You are a senior code reviewer.
Known conventions for this team so far:
${patternsText}

Review the following code diff. Point out real issues (naming, structure, bugs, missing error handling). Keep it to 5 bullet points max. Be specific and reference line content, not line numbers.

DIFF:
${diff}`;

  // 1. Google Gemini (100% Free)
  if (geminiKey) {
    console.log('[CRA] Requesting AI review using Google Gemini (gemini-3.5-flash-lite)...');
    return await callGemini(geminiKey, prompt);
  }

  // 2. Groq Cloud (Free)
  if (groqKey) {
    console.log('[CRA] Requesting AI review using Groq (llama-3.3-70b-versatile)...');
    const client = new OpenAI({
      apiKey: groqKey,
      baseURL: 'https://api.groq.com/openai/v1',
    });
    const response = await client.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.4,
    });
    return response.choices[0].message.content;
  }

  // 3. OpenAI
  if (openAIKey) {
    console.log('[CRA] Requesting AI review using OpenAI (gpt-4o-mini)...');
    const client = new OpenAI({ apiKey: openAIKey });
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.4,
    });
    return response.choices[0].message.content;
  }

  throw new Error('No valid AI key found. Please provide GEMINI_API_KEY, GROQ_API_KEY, or OPENAI_API_KEY in your .env file.');
}

module.exports = { reviewCode };
