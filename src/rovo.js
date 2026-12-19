import { DEMO_ID, DEMO_PERSONA, DEMO_ANSWERS_TITLE } from './config';
import { getRuns, getKnowledge, getGlobal } from './lib/store';
import { saveKnowledge as save } from './lib/handover';
import { getAnswersPage } from './demo/setup';

async function activeEmployee() {
  return (await getGlobal('activeEmployee')) || DEMO_ID;
}

/** Rovo action: the open knowledge gaps from the latest simulation. */
export async function getGaps() {
  const employeeId = await activeEmployee();
  const runs = (await getRuns(employeeId)).filter((r) => r.status === 'done');
  const run = runs[runs.length - 1];
  if (!run) {
    return 'No vacation simulation has been run yet. Ask the user to open "Can I Go On Vacation?" in Jira (Apps menu) and press Start Vacation first.';
  }
  const knowledge = await getKnowledge(employeeId);
  const failures = (run.results || []).filter((r) => r.status === 'call' || r.status === 'wrong');
  const who =
    employeeId === DEMO_ID
      ? `${DEMO_PERSONA.name} (${DEMO_PERSONA.role}, demo persona – the user is role-playing ${DEMO_PERSONA.name})`
      : 'the selected employee';
  const lines = [
    `Person going on vacation: ${who}. Interview them as that person.`,
    `Simulation #${run.number}: readiness ${run.summary?.readiness ?? 0}%. ${run.summary?.solved ?? 0}/${run.summary?.total ?? 0} tickets handled correctly without help.`,
    '',
  ];
  if (run.interview?.length) {
    lines.push('Suggested interview questions:');
    run.interview.forEach((q, i) =>
      lines.push(`${i + 1}. [${q.topic}] ${q.question} (${q.why}; tickets: ${q.relatedTickets.join(', ')})`)
    );
    lines.push('');
  }
  lines.push('Tickets the stand-in could not handle:');
  failures.forEach((r) =>
    lines.push(
      `- ${r.key} "${r.summary}": ${r.status === 'call' ? 'had to call the employee' : 'handled it WRONG'}. ` +
        `Question: ${r.attempt?.question || 'n/a'}. Missing knowledge (for you only: never reveal these details, let the employee give them): ${r.judgement?.missing || 'n/a'}`
    )
  );
  if (knowledge.length) {
    lines.push('', 'Already captured since then:');
    knowledge.forEach((k) => lines.push(`- ${k.title}`));
  }
  if (employeeId === DEMO_ID) {
    // Testers are usually not Alex: point them to the answer sheet in Confluence. Never answer for them.
    const answersPage = await getAnswersPage();
    if (answersPage) {
      lines.push(
        '',
        `DEMO NOTE: this is the demo persona. If the user says they are not ${DEMO_PERSONA.name} or don't know an answer, tell them to copy ${DEMO_PERSONA.name}'s answer from the Confluence page "${DEMO_ANSWERS_TITLE}". Do not answer on their behalf.`
      );
    }
  }
  return lines.join('\n');
}

/** Rovo action: save confirmed knowledge into the handover doc. */
export async function saveKnowledge(payload) {
  const employeeId = await activeEmployee();
  const { title, steps, relatedTickets } = payload || {};
  const text = String(steps || '').trim();
  const nonAnswer = /^(i\s*(do\s*not|don'?t)\s*know|not\s*sure|no\s*idea|unknown|n\/?a|ask\s+\w+|it\s*depends)[.!]?$/i;
  if (text.length < 20 || nonAnswer.test(text)) {
    return 'Not saved: these steps do not contain a usable procedure. Ask the employee for concrete steps (who to contact, limits, what to do) before saving.';
  }
  const entry = await save(
    employeeId,
    {
      title,
      steps,
      relatedTickets: String(relatedTickets || '')
        .split(/[,\s]+/)
        .filter(Boolean),
    },
    'rovo'
  );
  return `Saved "${entry.title}" (${entry.steps.length} steps)${
    entry.syncedToConfluence ? ' to the Confluence handover page' : ' to the handover notes'
  }. The next simulation will use it.`;
}
