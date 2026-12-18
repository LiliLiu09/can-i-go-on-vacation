import React, { useState } from 'react';
import { call } from './api';
import { Avatar } from './components';

function PagePicker({ employeeId, onPicked }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const search = async (e) => {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setResults(await call('searchPages', { query }));
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };
  const pick = async (page) => {
    setBusy(true);
    try {
      await call('setHandoverPage', { employeeId, pageId: page.id });
      onPicked();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="card" style={{ margin: '0 24px 18px', textAlign: 'left' }}>
      <h3>📘 Link this person's handover doc (Confluence)</h3>
      <form onSubmit={search} style={{ display: 'flex', gap: 8 }}>
        <input type="text" placeholder="Search page title…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="btn" disabled={busy}>
          Search
        </button>
      </form>
      {error && <div className="error" style={{ marginTop: 10 }}>{error}</div>}
      <div className="page-results">
        {results?.length === 0 && <span className="muted">No pages found.</span>}
        {results?.map((p) => (
          <button key={p.id} className="btn small" style={{ justifyContent: 'flex-start' }} onClick={() => pick(p)}>
            📄 {p.title} <span className="muted">· {p.space}</span>
          </button>
        ))}
      </div>
      <p className="muted" style={{ marginBottom: 0 }}>
        No handover doc yet? Skip this — the simulation will show exactly what needs writing down.
      </p>
    </div>
  );
}

export default function Home({ init, employeeId, employee, onSelect, onStart, onSetupDemo, onInterview, onCompare, onReload }) {
  const [picking, setPicking] = useState(false);
  const [resetting, setResetting] = useState(false);
  const demo = init?.demo;
  const person = employee?.person;
  const runs = employee?.runs?.filter((r) => r.status === 'done') || [];
  const last = runs[runs.length - 1];
  const needsDemo = employeeId === 'demo' && demo && !demo.ready;
  const hasHoldout = employeeId === 'demo' || (employee?.stats?.historicalTasks || 0) > 10;

  // Two-click confirmation: browser dialogs are blocked inside the Forge iframe.
  const [confirmReset, setConfirmReset] = useState(false);
  const reset = async () => {
    if (!confirmReset) return setConfirmReset(true);
    setConfirmReset(false);
    setResetting(true);
    try {
      await call('resetEmployee', { employeeId });
    } finally {
      setResetting(false);
      onReload();
    }
  };

  return (
    <div className="home">
      <div className="card">
        <h3>Who's going on vacation?</h3>
        <div className="people">
          {demo && (
            <button className={`person ${employeeId === 'demo' ? 'active' : ''}`} onClick={() => onSelect('demo')}>
              <Avatar person={demo} />
              <div>
                <b>
                  {demo.name}
                  <span className="tag">DEMO</span>
                </b>
                <span>{demo.role}</span>
              </div>
            </button>
          )}
          {init?.people?.map((p) => (
            <button key={p.id} className={`person ${employeeId === p.id ? 'active' : ''}`} onClick={() => onSelect(p.id)}>
              <Avatar person={p} />
              <div>
                <b>{p.name}</b>
                <span>Resolved tickets on this site</span>
              </div>
            </button>
          ))}
          {init && !init.people?.length && (
            <p className="muted" style={{ fontSize: 12 }}>
              Nobody else on this site has resolved tickets yet. Try the demo persona!
            </p>
          )}
          {!init && <span className="spinner" />}
        </div>
      </div>

      <div>
        <div className="card profile">
          <div className="banner">
            <span className="palm">🌴</span>
            <span className="sun">☀️</span>
          </div>
          {!person && (
            <div style={{ paddingTop: 60 }}>
              <span className="spinner" />
            </div>
          )}
          {person && (
            <>
              <Avatar person={person} size="xl" />
              <h2>{person.name}</h2>
              <div className="muted">{person.role}</div>

              <div className="stats">
                <div className="stat">
                  <b>{init?.vacationDays || 14}</b>
                  <span>Vacation days</span>
                </div>
                <div className="stat">
                  <b>{employee.stats.historicalTasks}</b>
                  <span>Past tickets</span>
                </div>
                <div className="stat">
                  <b>{employee.stats.projects}</b>
                  <span>Projects</span>
                </div>
                <div className="stat">
                  <b>{employee.handover.sections}</b>
                  <span>Handover sections</span>
                </div>
              </div>

              <div className="docline">
                {employee.handover.source === 'confluence' && <span className="chip">📘 {employee.handover.pageTitle}</span>}
                {employee.handover.source === 'app' && <span className="chip">📄 Handover notes stored in app</span>}
                {employee.handover.source === 'app' && person.demo && (
                  <button className="btn small" onClick={onSetupDemo}>
                    📘 Move to Confluence
                  </button>
                )}
                {employee.handover.source === 'unavailable' && <span className="chip">⚠️ Handover page not reachable</span>}
                {employee.handover.source === 'none' && <span className="chip">📭 No handover doc linked</span>}
                {employee.knowledge.length > 0 && <span className="chip">🧠 {employee.knowledge.length} lessons captured</span>}
                {person.demo && employee.handover.source === 'confluence' && (
                  <button className="btn small ghost" onClick={onSetupDemo} title="Recreate any missing demo tickets and refresh their text">
                    ↻ Re-sync demo data
                  </button>
                )}
                {!person.demo && (
                  <button className="btn small ghost" onClick={() => setPicking((x) => !x)}>
                    {employee.handover.source === 'none' ? 'Link a page' : 'Change page'}
                  </button>
                )}
              </div>
              {picking && (
                <PagePicker
                  employeeId={employeeId}
                  onPicked={() => {
                    setPicking(false);
                    onReload();
                  }}
                />
              )}

              {needsDemo ? (
                <div>
                  <p className="muted">Load Alex's demo tickets and handover doc into this site to try the full experience.</p>
                  <button className="btn sun big" onClick={onSetupDemo}>
                    🎬 Load demo data
                  </button>
                </div>
              ) : (
                <div>
                  {last ? (
                    <p>
                      Last drill: <b>{last.summary.readiness}% ready</b> · {last.summary.calls} need you ·{' '}
                      {last.summary.wrong} mistakes
                      {last.summary.waitDays > 0 && <> · customers wait {last.summary.waitDays} days</>}
                    </p>
                  ) : (
                    <p className="muted">
                      Your AI stand-in will replay {person.name.split(' ')[0]}'s past tickets using only the handover doc.
                    </p>
                  )}
                  <button className="btn primary big" onClick={() => onStart('train')}>
                    ✈️ {last ? 'Run the drill again' : 'Start Vacation'}
                  </button>
                  {last && (
                    <div className="actions" style={{ justifyContent: 'center' }}>
                      <button className="btn" onClick={onInterview}>
                        🎓 Teach AI
                      </button>
                      {hasHoldout && (
                        <button className="btn" onClick={() => onStart('holdout')}>
                          🎲 Try unseen tickets
                        </button>
                      )}
                      <button className="btn" onClick={onCompare}>
                        📊 Progress
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {runs.length > 0 && (
          <div className="card history">
            <h3>Drill history</h3>
            <table>
              <thead>
                <tr>
                  <th>Drill</th>
                  <th>Tickets</th>
                  <th>✅</th>
                  <th>📞</th>
                  <th>💥</th>
                  <th>Ready</th>
                </tr>
              </thead>
              <tbody>
                {runs
                  .slice()
                  .reverse()
                  .map((r) => (
                    <tr key={r.id}>
                      <td>
                        #{r.number} {r.set === 'holdout' ? '🎲 unseen' : ''}
                        <div className="muted" style={{ fontSize: 11 }}>
                          {new Date(r.startedAt).toLocaleString()}
                        </div>
                      </td>
                      <td>{r.summary.total}</td>
                      <td>{r.summary.solved}</td>
                      <td>{r.summary.calls}</td>
                      <td>{r.summary.wrong}</td>
                      <td>
                        <b>{r.summary.readiness}%</b>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <div style={{ textAlign: 'right', marginTop: 10 }}>
              <button className="btn small ghost" onClick={reset} disabled={resetting}>
                {resetting
                  ? 'Resetting…'
                  : confirmReset
                    ? 'Click again to delete all drills and remove captured lessons from the doc'
                    : '↺ Reset drills & lessons'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
