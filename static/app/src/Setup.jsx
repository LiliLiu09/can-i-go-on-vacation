import React, { useEffect, useRef, useState } from 'react';
import { call, callWithRetry } from './api';

export default function Setup({ onDone }) {
  const [phase, setPhase] = useState('starting'); // starting | project | tickets | done | error
  const [info, setInfo] = useState(null);
  const [log, setLog] = useState([]);
  const [error, setError] = useState(null);
  const [projects, setProjects] = useState([]);
  const [projectKey, setProjectKey] = useState('');
  const started = useRef(false);

  const add = (line) => setLog((l) => [...l, line]);

  const run = async (key) => {
    setError(null);
    setPhase('starting');
    try {
      add('🏗️ Preparing a Jira project and a Confluence handover page…');
      const res = await call('demoSetup', key ? { projectKey: key } : {});
      if (res.needProject) {
        setProjects(res.projects || []);
        setProjectKey(res.projects?.[0]?.key || '');
        setError(`Could not create a demo project automatically (${res.error}). Pick an existing project instead.`);
        setPhase('project');
        return;
      }
      setInfo(res);
      add(`✅ Jira project ${res.projectKey}`);
      add(res.confluence ? '✅ Confluence page "Alex Chen – Operations Handover"' : '⚠️ Confluence not available – the handover doc is stored in the app instead');
      setPhase('tickets');
      for (const index of res.pending) {
        const { key: issueKey, synced } = await callWithRetry('demoCreateTicket', { index }, 3);
        add(`🎫 ${issueKey} ${synced ? 'up to date' : 'created'}`);
      }
      add('🎉 Demo data ready!');
      setPhase('done');
    } catch (e) {
      setError(e.message);
      setPhase('error');
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    run();
  }, []);

  const created = log.filter((l) => l.startsWith('🎫')).length;
  const total = info?.pending?.length || 0;

  return (
    <div className="card" style={{ maxWidth: 620, margin: '0 auto' }}>
      <h2 style={{ marginTop: 0 }}>🎬 Loading demo data</h2>
      <p className="muted">
        We are creating <b>15 resolved tickets</b> that Alex Chen (Operations Manager at a fictional homeware store) handled,
        plus Alex's <b>handover doc</b> in Confluence. Alex's real handling is stored as a comment on each ticket — the AI stand-in
        never sees it; only the judge does.
      </p>
      {phase === 'tickets' && total > 0 && (
        <div className="readiness">
          <div className="label">
            <span>Tickets</span>
            <span>
              {created}/{total}
            </span>
          </div>
          <div className="bar">
            <div className="fill" style={{ width: `${(created / total) * 100}%` }} />
          </div>
        </div>
      )}
      <ul className="progress-list">
        {log.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
        {(phase === 'starting' || phase === 'tickets') && (
          <li>
            <span className="spinner" />
          </li>
        )}
      </ul>
      {error && <div className="error">{error}</div>}
      {phase === 'project' && projects.length === 0 && (
        <p>
          This site has no Jira projects yet. Create any project in Jira (e.g. a "Task tracking" business project), then{' '}
          <button className="btn small" onClick={() => run()}>
            try again
          </button>
        </p>
      )}
      {phase === 'project' && projects.length > 0 && (
        <div style={{ display: 'flex', gap: 8 }}>
          <select value={projectKey} onChange={(e) => setProjectKey(e.target.value)} style={{ flex: 1, padding: 8, borderRadius: 10 }}>
            {projects.map((p) => (
              <option key={p.key} value={p.key}>
                {p.name} ({p.key})
              </option>
            ))}
          </select>
          <button className="btn primary" disabled={!projectKey} onClick={() => run(projectKey)}>
            Use this project
          </button>
        </div>
      )}
      {phase === 'error' && (
        <button className="btn" onClick={() => run(projectKey || undefined)}>
          Try again
        </button>
      )}
      {phase === 'done' && (
        <button className="btn primary big" onClick={onDone}>
          Meet Alex →
        </button>
      )}
    </div>
  );
}
