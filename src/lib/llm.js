import { chat } from '@forge/llm';
import { MODELS } from '../config';

function textOf(response) {
  const msg = response?.choices?.[0]?.message;
  if (!msg) return '';
  if (typeof msg.content === 'string') return msg.content;
  return (msg.content || [])
    .filter((c) => c.type === 'text')
    .map((c) => c.text)
    .join('');
}

function extractJson(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('LLM did not return JSON');
  return JSON.parse(raw.slice(start, end + 1));
}

/**
 * Ask the model for a JSON object. Tries each configured model in turn.
 */
export async function askJson(system, user, maxTokens = 1500) {
  let lastError;
  for (const model of MODELS) {
    try {
      const response = await chat({
        model,
        max_completion_tokens: maxTokens,
        messages: [
          { role: 'system', content: [{ type: 'text', text: system }] },
          { role: 'user', content: [{ type: 'text', text: user }] },
        ],
      });
      return { data: extractJson(textOf(response)), model, usage: response.usage };
    } catch (e) {
      console.warn(`LLM call with ${model} failed: ${e.message}`);
      lastError = e;
    }
  }
  throw lastError;
}
