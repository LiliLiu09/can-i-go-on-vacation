import React, { useEffect, useState } from 'react';
import { call } from './api';
import { ErrorBox, Readiness } from './components';

export default function Compare({ employeeId, person, onRunAgain, onTeach }) {
  const [employee, setEmployee] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    call('getEmployee', { employeeId }).then(setEmployee, (e) => setError(e.message));
  }, [employeeId]);

  const runs = employee?.runs?.filter((r) => r.status === 'done') || [];
  const first = runs[0];
  const last = runs[runs.length - 1];

  const rows = [
    ['Tickets replayed', (r) => r.summary.total],
    ['✅ Solved by team', (r) => r.summary.solved],
    ['📞 Needs ' + person.name.split(' ')[0], (r) => r.summary.calls],
    ['💥 Mistakes', (r) => r.summary.wrong],
    ['⏳ Customer wait days', (r) => r.summary.waitDays ?? '–'],
    ['🧠 Lessons in doc', (r) => r.knowledgeCount ?? 0],
    ['Readiness', (r) => `${r.summary.readiness}%`],
  ];

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      <h2 style={{ marginTop: 0 }}>📊 Handover progress</h2>
      <ErrorBox error={error} />
      {!employee && !error && <span className="spinner" />}
      {employee && runs.length === 0 && (
        <div className="card empty">
          <div className="emoji">🧳</div>
          <h3>No drills yet.</h3>
          <button className="btn primary" onClick={() => onRunAgain('train')}>
            ✈️ Start Vacation
          </button>
        </div>
      )}
      {last && (
        <>
          <div className="card" style={{ marginBottom: 18 }}>
            <Readiness value={last.summary.readiness} />
            {first !== last && (
              <p style={{ marginBottom: 0 }}>
                From <b>{first.summary.readiness}%</b> to <b>{last.summary.readiness}%</b> in {runs.length} drills · tickets
                that need {person.name.split(' ')[0]}: <b>{first.summary.calls}</b> → <b>{last.summary.calls}</b>
                {first.summary.waitDays != null && (
                  <>
                    {' '}
                    · customer wait: <b>{first.summary.waitDays}</b> → <b>{last.summary.waitDays ?? 0}</b> days
                  </>
                )}
              </p>
            )}
          </div>
          <div className="card compare" style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Metric</th>
                  {runs.map((r) => (
                    <th key={r.id}>
                      Drill #{r.number}
                      <br />
                      {r.set === 'holdout' ? '🎲 unseen' : '🗓️ replay'}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, fn]) => (
                  <tr key={label}>
                    <td>
                      <b>{label}</b>
                    </td>
                    {runs.map((r) => (
                      <td key={r.id}>{fn(r)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted" style={{ marginBottom: 0, fontSize: 12 }}>
              🎲 Unseen drills use tickets that were never part of the interview — they show whether the captured knowledge
              generalises instead of just memorising answers.
            </p>
          </div>
          <div className="actions" style={{ justifyContent: 'center' }}>
            <button className="btn sun" onClick={onTeach}>
              🎓 Teach AI
            </button>
            <button className="btn" onClick={() => onRunAgain('train')}>
              🔁 Run again
            </button>
            <button className="btn" onClick={() => onRunAgain('holdout')}>
              🎲 Unseen tickets
            </button>
          </div>
        </>
      )}
    </div>
  );
}
