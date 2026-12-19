// A tiny in-browser fake of the Forge resolver, used only for local UI previews (npm run dev).
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const TASKS = {
  train: [
    ['VACSIM-1', 'Refund for wrong-size linen sheets – order #48213', null],
    ['VACSIM-2', 'Supplier Oakline pushing PO-7781 delivery by one week', null],
    ['VACSIM-3', 'Tracking for order #48377 has not moved in 3 days', null],
    ['VACSIM-4', 'Website shows "out of stock" for ceramic vase SKU CV-210', null],
    ['VACSIM-5', 'URGENT: VIP customer needs address change – label already created', 'address'],
    ['VACSIM-6', 'Customer wants delivery redirected – parcel already shipped', 'address'],
    ['VACSIM-7', 'School asking for 18% discount on bulk order of 60 baskets', 'discount'],
    ['VACSIM-8', 'Pallet from Coastal Ceramics arrived with broken items', 'damage'],
    ['VACSIM-9', 'Corporate client requests refund of $1,200', 'refund'],
    ['VACSIM-10', 'Gold VIP customer asking for 12% off on a repeat order', 'discount'],
  ],
  holdout: [
    ['VACSIM-11', 'Address typo on order #48530 – status "Label created"', 'address'],
    ['VACSIM-12', 'Café chain wants 25% off an order of 120 mugs', 'discount'],
    ['VACSIM-13', 'Linen supplier delivery arrived water-damaged', 'damage'],
    ['VACSIM-14', 'Refund request: $650 for a damaged sofa', 'refund'],
    ['VACSIM-15', 'International order stuck in customs in Canada', 'customs'],
  ],
};

const GAPS = {
  address: {
    topic: 'Address change after label',
    question: 'The label is already created but not picked up. Does the warehouse or customer service change the address?',
  },
  discount: {
    topic: 'Discount approval limits',
    question: 'How much discount may I approve on my own, and who approves larger discounts?',
  },
  damage: {
    topic: 'Damaged supplier deliveries',
    question: 'What is the process when a supplier delivery arrives damaged? Is there a claim deadline?',
  },
  refund: {
    topic: 'Large refunds',
    question: 'Refunds above $200 are not covered in the doc. Who approves large refunds?',
  },
  customs: { topic: 'Customs holds', question: 'Who handles parcels held by customs?' },
};

const db = { demoReady: true, runs: [], knowledge: [] };
const learned = () => new Set(db.knowledge.map((k) => k.gap));
const allTasks = () => [...TASKS.train, ...TASKS.holdout];

export async function mockInvoke(name, p) {
  await wait(name === 'solveTask' ? 1400 + Math.random() * 900 : name === 'judgeTask' ? 700 : 250);
  const ok = (data) => ({ ok: true, data });
  switch (name) {
    case 'init':
      return ok({
        vacationDays: 14,
        demo: { id: 'demo', name: 'Alex Chen', role: 'Operations Manager', avatar: '👨🏻‍💼', demo: true, ready: db.demoReady },
        people: [{ id: 'u1', name: 'Sam Rivera', sample: 23 }],
      });
    case 'getEmployee':
      return ok({
        person: { id: 'demo', name: 'Alex Chen', role: 'Operations Manager', avatar: '👨🏻‍💼', demo: true },
        stats: { historicalTasks: 286, projects: 12 },
        handover: {
          source: 'confluence',
          pageTitle: 'Alex Chen – Operations Handover',
          sections: 7 + db.knowledge.length,
          knowledgeCount: db.knowledge.length,
          preview: 'Looking up an order…',
        },
        knowledge: db.knowledge,
        runs: db.runs.map(({ results, ...r }) => r),
      });
    case 'getHandoverDoc':
      return ok({
        text: '## Looking up an order\n- Search the order number in OMS > Orders.\n\n## Standard refunds\n- Refunds up to $200 in OMS.\n' +
          db.knowledge.map((k) => `\n## ${k.title}\n${k.steps.map((s) => `- ${s}`).join('\n')}`).join('\n'),
        source: 'confluence',
        pageTitle: 'Alex Chen – Operations Handover',
      });
    case 'demoSetup':
      return ok({ projectKey: 'VACSIM', confluence: true, total: 15, pending: [...Array(15).keys()] });
    case 'demoCreateTicket':
      await wait(200);
      db.demoReady = true;
      return ok({ key: `VACSIM-${p.index + 1}` });
    case 'startRun': {
      const run = {
        id: `run-${Date.now()}`,
        number: db.runs.length + 1,
        set: p.set,
        status: 'running',
        startedAt: new Date().toISOString(),
        tasks: TASKS[p.set].map(([key, summary]) => ({ key, summary })),
      };
      db.runs.push(run);
      return ok(run);
    }
    case 'solveTask': {
      const [key, summary, gap] = allTasks().find((t) => t[0] === p.key);
      const known = !gap || learned().has(gap);
      const wrong = gap === 'discount' && !known && key === 'VACSIM-7';
      return ok({
        key,
        summary,
        initial: 'Customer details from the ticket…',
        attempt: {
          steps: [
            { text: 'Found the order in OMS', ok: true },
            { text: 'Checked the order status', ok: true },
            { text: 'Read the matching handover section', ok: true },
            known || wrong
              ? { text: wrong ? 'Approved the discount using judgement' : 'Applied the documented procedure', ok: true }
              : { text: 'Doc does not say who owns this case', ok: false },
          ],
          outcome: known || wrong ? 'solved' : 'blocked',
          resolution: known ? 'Followed the handover doc.' : wrong ? 'Gave the school 18% off straight away.' : '',
          question: known || wrong ? '' : GAPS[gap].question,
          missing: known ? '' : GAPS[gap]?.topic,
        },
      });
    }
    case 'judgeTask': {
      const status = p.attempt.outcome === 'blocked' ? 'call' : p.attempt.resolution.includes('18%') ? 'wrong' : 'solved';
      return ok({
        status,
        verdict: status === 'solved' ? 'pass' : 'fail',
        reason:
          status === 'wrong'
            ? 'Alex needed Sales Director approval for anything over 15%.'
            : status === 'call'
              ? 'The stand-in could not continue without Alex.'
              : 'Matches what Alex did.',
        missing: status === 'solved' ? '' : 'Rule missing from doc',
        actual: 'Alex Chen: …what Alex actually did…',
      });
    }
    case 'finishRun': {
      const run = db.runs.find((r) => r.id === p.runId);
      const c = (s) => p.results.filter((r) => r.status === s).length;
      run.results = p.results;
      run.status = 'done';
      run.knowledgeCount = db.knowledge.length;
      run.summary = {
        total: p.results.length,
        solved: c('solved'),
        calls: c('call'),
        wrong: c('wrong'),
        unverifiable: 0,
        waitDays: p.results.filter((r) => r.status === 'call').reduce((s, r) => s + (r.waitDays || 0), 0),
        readiness: Math.round((c('solved') / p.results.length) * 100),
      };
      return ok(run.summary);
    }
    case 'getInterview': {
      const run = db.runs[db.runs.length - 1];
      const gaps = {};
      (run?.results || [])
        .filter((r) => r.status !== 'solved')
        .forEach((r) => {
          const gap = allTasks().find((t) => t[0] === r.key)[2];
          (gaps[gap] = gaps[gap] || []).push(r.key);
        });
      return ok({
        runId: run?.id,
        answersPage: { url: '/spaces/VACSIM/pages/2' },
        questions: Object.entries(gaps).map(([gap, keys], i) => ({
          id: `q${i}`,
          gap,
          topic: GAPS[gap].topic,
          question: GAPS[gap].question,
          why: `Your stand-in got stuck on this ${keys.length} time${keys.length > 1 ? 's' : ''}`,
          relatedTickets: keys,
        })),
      });
    }
    case 'draftKnowledge':
      return ok({ title: p.question.slice(0, 40), steps: p.answer.split(/[.;]\s*/).filter(Boolean) });
    case 'saveKnowledge': {
      const gap = Object.keys(GAPS).find((g) => p.entry.relatedTickets?.some((k) => allTasks().find((t) => t[0] === k)?.[2] === g));
      const entry = { ...p.entry, gap, syncedToConfluence: true };
      db.knowledge.push(entry);
      return ok(entry);
    }
    case 'resetEmployee':
      db.runs = [];
      db.knowledge = [];
      return ok(true);
    case 'searchPages':
      return ok([{ id: '1', title: 'Sam Rivera – handover notes', space: 'Ops' }]);
    case 'setHandoverPage':
      return ok({ id: p.pageId, title: 'Sam Rivera – handover notes' });
    default:
      return { ok: false, error: `mock: unknown ${name}` };
  }
}
