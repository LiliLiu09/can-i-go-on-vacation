import { askJson } from './llm';

const clip = (s, n) => (s && s.length > n ? `${s.slice(0, n)}…` : s || '');

/**
 * Step 1: the stand-in tries to handle the ticket with only the handover doc.
 * It never sees what the employee actually did.
 */
export async function solveTask({ person, ticket, handover }) {
  const system = `You are the teammate covering for ${person.name} (${person.role}) while they are on vacation.
${person.name} is completely unreachable. You may use ONLY:
1. the HANDOVER DOC that ${person.name} left, and
2. the information in the ticket.

You have general professional common sense, but you do NOT know this company's specific policies, approval limits,
owners/contacts, internal tools or procedures unless the handover doc states them.
You can ask colleagues or your manager, but assume they do not know ${person.name}'s procedures either: asking
someone only helps if the doc tells you who owns that kind of case. Routing the case to the owner named in the doc
counts as handling it.
If two doc sections conflict, follow the one added later (it appears further down).

Work the ticket the way a careful new teammate would:
- Take the steps you can justify from the doc or the ticket. Cite the doc section you used.
- If the correct handling depends on a company-specific rule, threshold, owner or procedure that the doc does not
  cover, DO NOT GUESS. Stop, mark the task "blocked" and write the exact question you would have to ask ${person.name}.
- Only mark "solved" if you are confident your resolution follows the doc.

Reply with JSON only:
{
  "steps": [ { "text": "short past-tense step, max 12 words", "ok": true } ],
  "outcome": "solved" | "blocked",
  "resolution": "1-3 sentences: what you did / would do to close the ticket",
  "question": "if blocked: the question only ${person.name} can answer, else empty",
  "missing": "if blocked: the knowledge the doc is missing, max 20 words, else empty",
  "docSections": ["titles of doc sections you relied on"]
}
Use 3-6 steps. If blocked, the last step has "ok": false and describes what is unknown.`;

  const user = `HANDOVER DOC:
"""
${clip(handover.text, 30000) || '(empty – no handover doc was written)'}
"""

TICKET ${ticket.key} (${ticket.type || 'Task'}, priority ${ticket.priority || 'n/a'}, from ${ticket.reporter || 'unknown'})
Summary: ${ticket.summary}
Description:
${clip(ticket.initial, 6000) || '(no description)'}`;

  const { data, model } = await askJson(system, user, 1200);
  return {
    steps: Array.isArray(data.steps) ? data.steps.slice(0, 7).map((s) => ({ text: String(s.text || s), ok: s.ok !== false })) : [],
    outcome: data.outcome === 'solved' ? 'solved' : 'blocked',
    resolution: String(data.resolution || ''),
    question: String(data.question || ''),
    missing: String(data.missing || ''),
    docSections: Array.isArray(data.docSections) ? data.docSections.map(String) : [],
    model,
  };
}

/**
 * Step 2: a judge compares the stand-in's attempt with what the employee really did.
 */
export async function judgeTask({ person, ticket, attempt }) {
  const system = `You are grading a vacation handover drill. A stand-in handled a past ticket using only ${person.name}'s
handover doc. You see what ${person.name} actually did (their comments on the ticket). Decide:

- "pass": the stand-in solved it and the outcome matches what ${person.name} did in every way that matters
  (same owner/approver, same key action, no policy broken). Wording and minor order may differ.
- "fail": the stand-in was blocked, OR its resolution differs materially (wrong owner, skipped approval,
  wrong amount/threshold, would upset the customer or cost money).
- "unverifiable": ${person.name}'s notes are too thin to tell what the right handling was.

When it is not a pass, describe in "missing" the reusable rule the handover doc should contain so a stand-in
gets it right next time, stated generally (not tied to this one customer), based on what ${person.name} did.
"topic" is a 2-5 word label for that rule (e.g. "Address change after label").

Reply with JSON only:
{ "verdict": "pass" | "fail" | "unverifiable", "reason": "max 25 words", "missing": "", "topic": "" }`;

  const user = `TICKET ${ticket.key}: ${ticket.summary}
${clip(ticket.initial, 4000)}

STAND-IN'S ATTEMPT (outcome: ${attempt.outcome}):
Steps: ${attempt.steps.map((s) => `${s.ok ? '✓' : '✗'} ${s.text}`).join(' | ')}
Resolution: ${attempt.resolution}
${attempt.outcome === 'blocked' ? `Blocked on: ${attempt.question}` : ''}

WHAT ${person.name.toUpperCase()} ACTUALLY DID:
"""
${clip(ticket.resolution, 6000) || '(no notes)'}
"""`;

  const { data } = await askJson(system, user, 600);
  let verdict = ['pass', 'fail', 'unverifiable'].includes(data.verdict) ? data.verdict : 'fail';
  if (attempt.outcome === 'blocked' && verdict === 'pass') verdict = 'fail';

  let status;
  if (verdict === 'unverifiable') status = 'unverifiable';
  else if (attempt.outcome === 'blocked') status = 'call';
  else status = verdict === 'pass' ? 'solved' : 'wrong';

  return {
    status,
    verdict,
    reason: String(data.reason || ''),
    missing: String(data.missing || attempt.missing || ''),
    topic: String(data.topic || ''),
    actual: clip(ticket.resolution, 1200),
  };
}

/** Group the failures of a run into a short interview for the employee. */
export async function buildInterview({ person, failures, knowledge }) {
  if (!failures.length) return [];
  const system = `You prepare a short interview with ${person.name} (${person.role}) before their vacation.
Below are tickets their stand-in could not handle correctly, with the missing knowledge for each.
Group them by underlying rule and write at most 5 interview questions, most impactful first.
Each question must be concrete and answerable in 1-3 sentences ("What should happen when…? Who…? Up to what amount…?").
The "missing" notes were inferred from ${person.name}'s own past work. Use them only to choose WHAT to ask:
never put the answer into the question. No names of people or channels, no amounts, limits, percentages,
deadlines or tool names from those notes. ${person.name} must supply all of that.
Good: "Up to what discount can your stand-in approve alone, who approves anything above that, and how do they ask?"
Bad: "Can your stand-in approve up to 10%, and should they ask Mark in #pricing-approvals above 15%?"
Skip topics already covered by KNOWN KNOWLEDGE.

Reply with JSON only:
{ "questions": [ { "topic": "2-5 words", "question": "...", "why": "e.g. 'Your stand-in called you 3 times about this'", "relatedTickets": ["KEY-1"] } ] }`;
  const user = `FAILURES:
${failures
  .map((f) => `- ${f.key} "${f.summary}" [${f.status}] missing: ${f.missing || f.question}`)
  .join('\n')}

KNOWN KNOWLEDGE:
${knowledge.map((k) => `- ${k.title}`).join('\n') || '(none)'}`;
  const { data } = await askJson(system, user, 1500);
  return (data.questions || []).slice(0, 5).map((q, i) => ({
    id: `q${i + 1}`,
    topic: String(q.topic || `Gap ${i + 1}`),
    question: String(q.question || ''),
    why: String(q.why || ''),
    relatedTickets: Array.isArray(q.relatedTickets) ? q.relatedTickets.map(String) : [],
  }));
}

/** Turn the employee's spoken-style answer into a handover doc section. */
export async function draftKnowledge({ person, question, answer, tickets }) {
  const system = `Turn ${person.name}'s answer into a short, reusable section for their handover doc.
Write it for a stand-in who has never done this before: conditions, who to contact, limits, exact steps.
Use ONLY facts from the answer. Do not invent names, numbers or tools. Keep ${person.name}'s terminology.
Never fill gaps from the question or the ticket titles: if a step is not in the answer, leave it out.

If the answer gives no usable instruction (e.g. "I don't know", "not sure", "ask someone", "it depends",
off-topic or empty), do NOT write a section. Reply with
{ "insufficient": true, "reason": "what is missing, max 15 words" }

Otherwise reply with JSON only:
{ "title": "procedure title, max 8 words", "steps": ["imperative step", "..."] }
1-7 steps; use "If … then …" steps for branches.`;
  const user = `QUESTION: ${question}
ANSWER FROM ${person.name.toUpperCase()}: ${answer}
RELATED TICKETS: ${tickets.map((t) => `${t.key} ${t.summary}`).join('; ') || 'n/a'}`;
  const { data } = await askJson(system, user, 800);
  const steps = Array.isArray(data.steps) ? data.steps.map(String).filter((s) => s.trim()) : [];
  if (data.insufficient || !steps.length) {
    return { insufficient: true, reason: String(data.reason || 'The answer does not say what to do.') };
  }
  return { title: String(data.title || question).slice(0, 120), steps };
}
