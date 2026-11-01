require('dotenv').config();
const OpenAI = require('openai');

function getAIConfig() {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'paste_your_gemini_key_here') {
    return {
      client: new OpenAI({
        apiKey: process.env.GEMINI_API_KEY,
        baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
      }),
      model: 'gemini-1.5-flash',
      provider: 'Google Gemini',
    };
  }

  if (process.env.GROQ_API_KEY && process.env.GROQ_API_KEY !== 'paste_your_groq_key_here') {
    return {
      client: new OpenAI({
        apiKey: process.env.GROQ_API_KEY,
        baseURL: 'https://api.groq.com/openai/v1',
      }),
      model: 'llama-3.3-70b-versatile',
      provider: 'Groq (Llama 3.3)',
    };
  }

  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'paste_your_openai_key_here') {
    return {
      client: new OpenAI({ apiKey: process.env.OPENAI_API_KEY }),
      model: 'gpt-4o-mini',
      provider: 'OpenAI',
    };
  }

  throw new Error('No AI API key found. Please set GEMINI_API_KEY, GROQ_API_KEY, or OPENAI_API_KEY in your .env file.');
}

async function reviewCode(diff, knownPatterns = []) {
  const { client, model, provider } = getAIConfig();
  console.log(`[CRA] Requesting AI code review using ${provider} (${model})...`);

  const patternsText = knownPatterns && knownPatterns.length > 0
    ? knownPatterns.map(p => `- ${p.pattern} (${p.category}) [seen ${p.frequency || 1}x]`).join('\n')
    : 'No patterns learned yet for this repo.';

  const prompt = `You are a senior code reviewer.
Known conventions for this team so far:
${patternsText}

Review the following code diff. Point out real issues (naming, structure, bugs, missing error handling). Keep it to 5 bullet points max. Be specific and reference line content, not line numbers.

DIFF:
${diff}`;

  const response = await client.chat.completions.create({
    model,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.4,
  });

  return response.choices[0].message.content;
}

module.exports = { reviewCode, getAIConfig };
