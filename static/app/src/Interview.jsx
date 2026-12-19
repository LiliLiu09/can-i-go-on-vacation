import React, { useEffect, useState } from 'react';
import { call, callWithRetry, openJiraIssue, openUrl } from './api';
import { ErrorBox } from './components';

function QuestionCard({ q, employeeId, person, onSaved }) {
  const [answer, setAnswer] = useState('');
  const [draft, setDraft] = useState(null);
  const [stepsText, setStepsText] = useState('');
  const [busy, setBusy] = useState(null);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState(null);

  const makeDraft = async () => {
    setBusy('draft');
    setError(null);
    try {
      const d = await callWithRetry('draftKnowledge', {
        employeeId,
        question: q.question,
        answer,
        relatedTickets: q.relatedTickets,
      });
      if (d.insufficient) {
        setError(
          `That answer doesn't say what to do yet (${d.reason}) Add who to contact, limits or steps.`
        );
      } else {
        setDraft(d);
        setStepsText(d.steps.join('\n'));
      }
    } catch (e) {
      setError(e.message);
    }
    setBusy(null);
  };

  const approve = async () => {
    setBusy('save');
    setError(null);
    try {
      const entry = await call('saveKnowledge', {
        employeeId,
        entry: { title: draft.title, steps: stepsText.split('\n'), relatedTickets: q.relatedTickets, gap: q.gap },
      });
      setSaved(entry);
      onSaved();
    } catch (e) {
      setError(e.message);
    }
    setBusy(null);
  };

  return (
    <div className="card question">
      <div className="topic">{q.topic}</div>
      <p className="q">🤖 {q.question}</p>
      <div className="muted">{q.why}</div>
      <div className="ticket-chips">
        {q.relatedTickets.map((k) => (
          <span key={k} className="chip link" onClick={() => openJiraIssue(k)}>
            🎫 {k}
          </span>
        ))}
      </div>

      {saved ? (
        <div className="draft">
          <div className="saved-badge">
            ✅ Added to the handover doc{saved.syncedToConfluence ? ' in Confluence' : ''}
          </div>
          <h4>{saved.title}</h4>
          <ul style={{ margin: 0 }}>
            {saved.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <textarea
            rows={answer.length > 200 ? 5 : 3}
            placeholder={`Answer like you'd explain it to a colleague, ${person.name.split(' ')[0]}…`}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
          />
          {!draft && (
            <div className="actions" style={{ marginTop: 10 }}>
              <button className="btn primary" disabled={!answer.trim() || busy} onClick={makeDraft}>
                {busy === 'draft' ? (
                  <>
                    <span className="spinner" /> Writing it up…
                  </>
                ) : (
                  '✨ Turn into handover section'
                )}
              </button>
            </div>
          )}
          {draft && (
            <div className="draft">
              <h4>📄 Suggested addition: {draft.title}</h4>
              <p className="muted" style={{ margin: '0 0 6px', fontSize: 12 }}>
                One step per line — edit anything before approving.
              </p>
              <textarea rows={Math.max(3, draft.steps.length + 1)} value={stepsText} onChange={(e) => setStepsText(e.target.value)} />
              <div className="actions" style={{ marginTop: 10 }}>
                <button className="btn mint" disabled={busy || !stepsText.trim()} onClick={approve}>
                  {busy === 'save' ? 'Saving…' : '✅ Approve & update handover doc'}
                </button>
                <button className="btn ghost" disabled={busy} onClick={() => setDraft(null)}>
                  Rewrite answer
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {error && <div className="hint-box">{error}</div>}
    </div>
  );
}

export default function Interview({ employeeId, person, onRunAgain }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [savedCount, setSavedCount] = useState(0);

  const load = async (refresh = false) => {
    setError(null);
    setData(null);
    try {
      setData(await callWithRetry('getInterview', { employeeId, refresh }));
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    load();
  }, [employeeId]);

  const first = person.name.split(' ')[0];

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <h2 style={{ marginTop: 0 }}>🎓 Teach your stand-in</h2>
      <p className="muted">
        These are the things only {first} knows — found by replaying real tickets. Answer in your own words; the AI turns each
        answer into a handover section, and nothing is saved until you approve it.
      </p>

      <div className="rovo-hint">
        <span className="big">💬</span>
        <div>
          <b>Prefer to talk it through?</b> Open <b>Rovo Chat</b> and pick the <b>Handover Interviewer</b> agent — it asks the same
          questions one by one and saves your answers to the same handover doc.{' '}
          <span className="muted">
            (Needs a site with Rovo. Without Rovo, use the questions below — they save to the same doc.)
          </span>
        </div>
      </div>

      {data?.answersPage?.url && (
        <div className="rovo-hint">
          <span className="big">🎭</span>
          <div>
            <b>Testing the demo? You play {first}.</b> {first}'s answers are on the Confluence page{' '}
            <span className="chip link" onClick={() => openUrl(data.answersPage.url)}>
              📄 {first}'s Interview Answers
            </span>{' '}
            — copy the one that matches each question.
          </div>
        </div>
      )}

      <ErrorBox error={error} onRetry={() => load()} />
      {!data && !error && (
        <div className="empty">
          <span className="spinner" /> <span className="muted">Reviewing where your stand-in got stuck…</span>
        </div>
      )}
      {data && data.questions.length === 0 && (
        <div className="card empty">
          <div className="emoji">🏖️</div>
          <h3>Nothing to teach — your stand-in handled everything.</h3>
          <button className="btn primary" onClick={onRunAgain}>
            🔁 Run the drill
          </button>
        </div>
      )}
      {data && data.questions.length > 0 && (
        <>
          <div className="questions">
            {data.questions.map((q) => (
              <QuestionCard key={q.id} q={q} employeeId={employeeId} person={person} onSaved={() => setSavedCount((c) => c + 1)} />
            ))}
          </div>
          <div className="card" style={{ marginTop: 18, textAlign: 'center' }}>
            <p style={{ marginTop: 0 }}>
              <b>
                {savedCount}/{data.questions.length}
              </b>{' '}
              lessons added to the handover doc.
            </p>
            <div className="actions" style={{ justifyContent: 'center' }}>
              <button className="btn primary big" disabled={savedCount === 0} onClick={onRunAgain}>
                🔁 Run the drill again
              </button>
              <button className="btn ghost" onClick={() => load(true)}>
                Regenerate questions
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
