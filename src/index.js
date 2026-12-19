import Resolver from '@forge/resolver';
import { DEMO_ID, DEMO_PERSONA, VACATION_DAYS } from './config';
import { listEmployees, employeeStats, listTasks, getTicket } from './lib/jira';
import { getHandover, saveKnowledge, searchPages, setHandoverPage, restorePage } from './lib/handover';
import { solveTask, judgeTask, buildInterview, draftKnowledge } from './lib/sim';
import { getRuns, saveRun, updateRun, getKnowledge, clearEmployee, setGlobal } from './lib/store';
import { setupDemo, createDemoTicket, getDemoState, getAnswersPage } from './demo/setup';
import { HANDOVER_HTML } from './demo/data';

/** For the demo persona, the Confluence page with Alex's answers, so testers can role-play Alex. */
async function answersPageFor(employeeId) {
  if (employeeId !== DEMO_ID) return null;
  return getAnswersPage();
}

const resolver = new Resolver();

// Wrap handlers so the UI always gets { ok, data | error } instead of an opaque failure.
function define(name, fn) {
  resolver.define(name, async (req) => {
    try {
      return { ok: true, data: await fn(req.payload || {}, req.context) };
    } catch (e) {
      console.error(`${name} failed`, e);
      return { ok: false, error: e.message || String(e) };
    }
  });
}

async function personFor(employeeId) {
  if (employeeId === DEMO_ID) return DEMO_PERSONA;
  const people = await listEmployees();
  const p = people.find((x) => x.id === employeeId);
  return { id: employeeId, name: p?.name || 'Teammate', role: 'Team member', avatarUrl: p?.avatarUrl };
}

function summarize(results) {
  const count = (s) => results.filter((r) => r.status === s).length;
  const scored = results.filter((r) => r.status !== 'unverifiable' && r.status !== 'error');
  const solved = count('solved');
  return {
    // Days customers wait because a ticket is stuck until the person is back.
    waitDays: results.filter((r) => r.status === 'call').reduce((sum, r) => sum + (Number(r.waitDays) || 0), 0),
    total: results.length,
    solved,
    calls: count('call'),
    wrong: count('wrong'),
    unverifiable: count('unverifiable'),
    errors: count('error'),
    readiness: scored.length ? Math.round((solved / scored.length) * 100) : 0,
  };
}

define('init', async (_, context) => {
  const demo = await getDemoState();
  let people = [];
  let peopleError = null;
  try {
    people = await listEmployees();
  } catch (e) {
    peopleError = e.message;
  }
  return {
    accountId: context.accountId,
    vacationDays: VACATION_DAYS,
    demo: { ...DEMO_PERSONA, ready: Object.keys(demo.tickets || {}).length > 0, projectKey: demo.projectKey },
    people: people.filter((p) => p.id),
    peopleError,
  };
});

define('getEmployee', async ({ employeeId }) => {
  const [person, stats, handover, runs, knowledge] = await Promise.all([
    personFor(employeeId),
    employeeStats(employeeId),
    getHandover(employeeId),
    getRuns(employeeId),
    getKnowledge(employeeId),
  ]);
  await setGlobal('activeEmployee', employeeId);
  return {
    person,
    stats,
    handover: { ...handover, text: undefined, preview: handover.text.slice(0, 4000) },
    knowledge,
    runs: runs.map(({ results, interview, ...r }) => r),
  };
});

define('getHandoverDoc', async ({ employeeId }) => getHandover(employeeId));
define('searchPages', async ({ query }) => searchPages(query));
define('setHandoverPage', async ({ employeeId, pageId }) => setHandoverPage(employeeId, pageId));

define('demoSetup', async ({ projectKey }, context) => setupDemo(context.accountId, projectKey));
define('demoCreateTicket', async ({ index }) => createDemoTicket(index));

define('startRun', async ({ employeeId, set = 'train' }) => {
  const tasks = await listTasks(employeeId, set);
  if (!tasks.length) {
    throw new Error(
      employeeId === DEMO_ID
        ? 'No demo tickets found. Load the demo data first.'
        : 'No resolved tickets with comments found for this person.'
    );
  }
  const runs = await getRuns(employeeId);
  const run = {
    id: `run-${Date.now()}`,
    number: runs.length + 1,
    set,
    startedAt: new Date().toISOString(),
    status: 'running',
    tasks,
  };
  await saveRun(employeeId, run);
  return run;
});

// The browser calls solve then judge for each task; each call stays well within function time limits.
define('solveTask', async ({ employeeId, key }) => {
  const [person, ticket, handover] = await Promise.all([personFor(employeeId), getTicket(key), getHandover(employeeId)]);
  const attempt = await solveTask({ person, ticket, handover });
  return { key, summary: ticket.summary, initial: ticket.initial.slice(0, 600), attempt };
});

define('judgeTask', async ({ employeeId, key, attempt }) => {
  const [person, ticket] = await Promise.all([personFor(employeeId), getTicket(key)]);
  return judgeTask({ person, ticket, attempt });
});

define('finishRun', async ({ employeeId, runId, results }) => {
  const clean = (results || []).map((r) => ({
    key: r.key,
    summary: r.summary,
    status: r.status,
    waitDays: r.waitDays,
    attempt: r.attempt,
    judgement: r.judgement,
  }));
  const run = await updateRun(employeeId, runId, {
    status: 'done',
    finishedAt: new Date().toISOString(),
    results: clean,
    summary: summarize(clean),
    knowledgeCount: (await getKnowledge(employeeId)).length,
  });
  if (!run) throw new Error('Run not found');
  return run.summary;
});

define('getRun', async ({ employeeId, runId }) => {
  const runs = await getRuns(employeeId);
  return runs.find((r) => r.id === runId) || null;
});

/** Interview questions for the latest finished run (cached on the run). */
define('getInterview', async ({ employeeId, refresh }) => {
  const runs = (await getRuns(employeeId)).filter((r) => r.status === 'done');
  const run = runs[runs.length - 1];
  if (!run) return { runId: null, questions: [] };
  if (run.interview && !refresh) return { runId: run.id, questions: run.interview, answersPage: await answersPageFor(employeeId) };
  const failures = run.results
    .filter((r) => r.status === 'call' || r.status === 'wrong')
    .map((r) => ({
      key: r.key,
      summary: r.summary,
      status: r.status,
      question: r.attempt?.question,
      missing: r.judgement?.missing,
    }));
  const [person, knowledge] = await Promise.all([personFor(employeeId), getKnowledge(employeeId)]);
  const questions = await buildInterview({ person, failures, knowledge });
  await updateRun(employeeId, run.id, { interview: questions });
  return { runId: run.id, questions, answersPage: await answersPageFor(employeeId) };
});

define('draftKnowledge', async ({ employeeId, question, answer, relatedTickets = [] }) => {
  if (!answer || !answer.trim()) throw new Error('Please type an answer first.');
  const person = await personFor(employeeId);
  const runs = await getRuns(employeeId);
  const all = runs.flatMap((r) => r.results || []);
  const tickets = relatedTickets.map((key) => all.find((r) => r.key === key) || { key, summary: '' });
  return draftKnowledge({ person, question, answer, tickets });
});

define('saveKnowledge', async ({ employeeId, entry }) => saveKnowledge(employeeId, entry, 'interview'));

define('resetEmployee', async ({ employeeId }) => {
  // The demo page always goes back to the original demo handover doc.
  await restorePage(employeeId, employeeId === DEMO_ID ? HANDOVER_HTML.trim() : undefined);
  await clearEmployee(employeeId);
  return true;
});

export const handler = resolver.getDefinitions();
