import React, { useEffect, useRef, useState } from 'react';
import { call, callWithRetry, openJiraIssue } from './api';
import { Beach, Readiness, Counters, STATUS, Confetti, ErrorBox } from './components';

const SLOTS = ['09:00', '10:30', '11:45', '14:00', '15:30', '16:45'];
const CONCURRENCY = 3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function TaskRow({ item, open, onToggle, stepsShown }) {
  const st = STATUS[item.state] || STATUS.queued;
  const r = item.result;
  const steps = r?.attempt?.steps || [];
  return (
    <div className={`task ${item.state}`}>
      <button className="task-head" onClick={onToggle} aria-expanded={open}>
        <span className="time">
          Day {item.day} · {item.time}
        </span>
        <span className="title">
          {item.summary}
          <small>
            {item.key}
            {item.state === 'working' && (
              <>
                {' '}
                · 🤖 stand-in is working<span className="dots" />
              </>
            )}
            {r && ` · ${st.label}`}
            {item.state === 'call' && r?.waitDays > 0 && ` · customer waits ${r.waitDays} days`}
          </small>
        </span>
        {r && item.state !== 'revealing' && <span className="details-hint">{open ? 'Hide ▴' : 'Details ▾'}</span>}
        <span className="icon" title={st.label}>
          {item.state === 'working' ? <span className="spinner" /> : st.icon}
        </span>
      </button>
      {(open || item.state === 'revealing') && r && (
        <div className="task-body">
          <ul className="steps">
            {steps.slice(0, open ? steps.length : stepsShown).map((s, i) => (
              <li key={i}>
                {s.ok ? '✅' : '❌'} {s.text}
              </li>
            ))}
          </ul>
          {open && (
            <>
              {r.attempt.outcome === 'blocked' && (
                <p>
                  <b>📞 Had to ask:</b> {r.attempt.question}
                </p>
              )}
              <div className="compare-box">
                <div>
                  <h4>🤖 Stand-in's resolution</h4>
                  {r.attempt.resolution || '(gave up – needed help)'}
                </div>
                <div>
                  <h4>👤 What really happened (hidden from stand-in)</h4>
                  {r.judgement?.actual || '(no notes)'}
                </div>
              </div>
              {r.judgement && (
                <p className="verdict">
                  ⚖️ {r.judgement.reason}
                  {r.judgement.missing && (
                    <>
                      <br />
                      <span className="muted">Missing from the doc: {r.judgement.missing}</span>
                    </>
                  )}
                </p>
              )}
              {r.error && <div className="error">{r.error}</div>}
              <button className="btn small" onClick={() => openJiraIssue(item.key)}>
                Open {item.key} ↗
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function Simulation({ employeeId, person, vacationDays, set, previousRuns, onTeach, onRunAgain, onCompare }) {
  const [run, setRun] = useState(null);
  const [items, setItems] = useState([]);
  const [revealed, setRevealed] = useState(0);
  const [stepsShown, setStepsShown] = useState(0);
  const [event, setEvent] = useState(null);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);
  const [openKey, setOpenKey] = useState(null);
  const results = useRef({});
  const waiters = useRef({});
  const started = useRef(false);

  const patch = (key, p) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...p } : it)));

  // Resolve when a task's result is available.
  const resultFor = (key) =>
    results.current[key] ? Promise.resolve(results.current[key]) : new Promise((res) => (waiters.current[key] = res));

  const settle = (key, value) => {
    results.current[key] = value;
    waiters.current[key]?.(value);
  };

  async function work(task) {
    try {
      const solved = await callWithRetry('solveTask', { employeeId, key: task.key });
      const judgement = await callWithRetry('judgeTask', { employeeId, key: task.key, attempt: solved.attempt });
      settle(task.key, { ...solved, judgement, status: judgement.status });
    } catch (e) {
      settle(task.key, { key: task.key, summary: task.summary, status: 'error', error: e.message, attempt: { steps: [] } });
    }
  }

  async function start() {
    setError(null);
    try {
      const r = await call('startRun', { employeeId, set });
      setRun(r);
      const n = r.tasks.length;
      setItems(
        r.tasks.map((t, i) => ({
          ...t,
          state: 'queued',
          day: String(Math.min(vacationDays, 1 + Math.floor((i * vacationDays) / n))).padStart(2, '0'),
          time: SLOTS[i % SLOTS.length],
        }))
      );
      // Worker pool: solve tickets in parallel, reveal them in order.
      const queue = [...r.tasks];
      const workers = Array.from({ length: Math.min(CONCURRENCY, n) }, async () => {
        while (queue.length) await work(queue.shift());
      });
      reveal(r);
      await Promise.all(workers);
    } catch (e) {
      setError(e.message);
    }
  }

  async function reveal(r) {
    const all = [];
    const n = r.tasks.length;
    for (let i = 0; i < n; i++) {
      const task = r.tasks[i];
      patch(task.key, { state: 'working' });
      const res = { ...(await resultFor(task.key)) };
      // A stuck ticket waits until the person is back (the day after the vacation ends).
      const day = Math.min(vacationDays, 1 + Math.floor((i * vacationDays) / n));
      res.waitDays = res.status === 'call' ? vacationDays + 1 - day : 0;
      all.push(res);
      patch(task.key, { state: 'revealing', result: res });
      const steps = res.attempt?.steps?.length || 0;
      for (let s = 1; s <= steps; s++) {
        setStepsShown(s);
        await sleep(320);
      }
      patch(task.key, { state: res.status });
      setRevealed(i + 1);
      if (res.status === 'call') {
        setEvent({ key: task.key, status: 'call', text: res.attempt.question, waitDays: res.waitDays });
        await sleep(3000);
      } else if (res.status === 'wrong') {
        setEvent({ key: task.key, status: 'wrong', text: res.judgement?.reason });
        await sleep(2600);
      } else {
        setEvent({ key: task.key, status: res.status });
        await sleep(500);
      }
      setStepsShown(0);
    }
    setEvent(null);
    // Show the most interesting comparison straight away.
    const highlight = all.find((x) => x.status === 'wrong') || all.find((x) => x.status === 'call');
    if (highlight) setOpenKey(highlight.key);
    try {
      const sum = await call('finishRun', {
        employeeId,
        runId: r.id,
        results: all.map((x) => ({
          key: x.key,
          summary: x.summary,
          status: x.status,
          waitDays: x.waitDays,
          attempt: x.attempt,
          judgement: x.judgement,
        })),
      });
      setSummary(sum);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    start();
  }, []);

  const done = items.filter((i) => STATUS[i.state] && !['queued', 'working', 'revealing'].includes(i.state));
  const count = (s) => done.filter((i) => i.state === s).length;
  const scored = done.filter((i) => i.state !== 'unverifiable' && i.state !== 'error').length;
  const readiness = scored ? Math.round((count('solved') / scored) * 100) : 0;
  const waitDays = done.filter((i) => i.state === 'call').reduce((s, i) => s + (i.result?.waitDays || 0), 0);
  const first = person.name.split(' ')[0];
  const current = items[Math.min(revealed, items.length - 1)];
  const day = summary ? vacationDays : Number(current?.day || 1);
  const prev = [...(previousRuns || [])].reverse().find((r) => r.status === 'done' && r.set === set);
  const perfect = summary && summary.calls === 0 && summary.wrong === 0 && summary.solved > 0;

  let statusText = `🏖️ ${person.name.split(' ')[0]} is relaxing`;
  if (event?.status === 'call') statusText = `📵 Team is stuck — ${first}'s phone is ringing…`;
  if (event?.status === 'wrong') statusText = '🔥 Something went wrong at the office';
  if (summary) statusText = perfect ? '🍹 Not a single call. Bliss.' : `📱 Phone rang ${summary.calls + summary.wrong}×`;

  return (
    <div>
      <ErrorBox error={error} onRetry={!run ? start : null} />
      <Beach
        name={person.name}
        day={day}
        totalDays={vacationDays}
        event={event}
        statusText={run ? statusText : '🧳 Packing bags…'}
      />

      <div className="sim-grid">
        <div>
          <div className="card">
            <h3>
              {set === 'holdout' ? '🎲 Unseen tickets' : '🗓️ Replaying past tickets'} · Drill #{run?.number || '…'}
            </h3>
            <p className="muted" style={{ marginTop: -4 }}>
              Your AI stand-in only gets the ticket and the handover doc. What {person.name.split(' ')[0]} really did stays hidden
              until the judge compares. Click a ticket for details.
            </p>
            {!run && !error && <span className="spinner" />}
            <div className="timeline">
              {items
                .filter((it) => it.state !== 'queued')
                .map((it) => (
                  <TaskRow
                    key={it.key}
                    item={it}
                    open={openKey === it.key}
                    stepsShown={stepsShown}
                    onToggle={() => it.result && setOpenKey(openKey === it.key ? null : it.key)}
                  />
                ))}
            </div>
          </div>
        </div>

        <div>
          <div className="card">
            <Readiness value={readiness} />
            <Counters solved={count('solved')} calls={count('call')} wrong={count('wrong')} waitDays={waitDays} name={first} />
            <p className="muted" style={{ marginBottom: 0, fontSize: 12 }}>
              {done.length}/{items.length} tickets handled
              {count('unverifiable') > 0 && ` · ${count('unverifiable')} unverifiable`}
              {count('error') > 0 && ` · ${count('error')} errors`}
            </p>
          </div>

          {summary && (
            <div className="card finish" style={{ marginTop: 18 }}>
              {perfect ? (
                <>
                  <div className="emoji">🎉</div>
                  <h2>You're ready for vacation.</h2>
                  <p>
                    Your team handled all {summary.solved} {set === 'holdout' ? 'unseen ' : ''}tickets without calling you.
                  </p>
                </>
              ) : (
                <>
                  <div className="emoji">{summary.readiness >= 70 ? '🙂' : '😬'}</div>
                  <h2>{summary.readiness}% ready</h2>
                  <p>
                    <b>{summary.calls}</b> ticket{summary.calls === 1 ? '' : 's'} only you can handle
                    {summary.waitDays > 0 && (
                      <>
                        {' '}
                        — customers would wait <b>{summary.waitDays} days</b> unless the team calls you
                      </>
                    )}
                    .
                    {summary.wrong > 0 && (
                      <>
                        <br />
                        Your stand-in would make <b>{summary.wrong} mistake{summary.wrong > 1 ? 's' : ''}</b> by following the doc.
                      </>
                    )}
                  </p>
                </>
              )}
              {prev && (
                <p className="muted">
                  Last time: {prev.summary.readiness}% →{' '}
                  <b>
                    {summary.readiness >= prev.summary.readiness ? '+' : ''}
                    {summary.readiness - prev.summary.readiness} pts
                  </b>
                </p>
              )}
              <div className="actions" style={{ justifyContent: 'center' }}>
                {!perfect && (
                  <button className="btn sun" onClick={onTeach}>
                    🎓 Teach AI
                  </button>
                )}
                <button className="btn" onClick={() => onRunAgain('train')}>
                  🔁 Run again
                </button>
                {set !== 'holdout' && (
                  <button className={`btn ${perfect ? 'primary' : ''}`} onClick={() => onRunAgain('holdout')}>
                    🎲 Unseen tickets
                  </button>
                )}
                <button className="btn" onClick={onCompare}>
                  📊 Progress
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      {perfect && <Confetti />}
    </div>
  );
}
