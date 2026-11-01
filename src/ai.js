require('dotenv').config();
const OpenAI = require('openai');

function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === 'paste_your_openai_key_here') {
    throw new Error('OPENAI_API_KEY is missing or not configured in .env');
  }
  return new OpenAI({ apiKey });
}

async function reviewCode(diff, knownPatterns = []) {
  const client = getOpenAIClient();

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
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.4,
  });

  return response.choices[0].message.content;
}

module.exports = { reviewCode, getOpenAIClient };
