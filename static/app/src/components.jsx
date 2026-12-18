import React, { useEffect, useMemo, useState } from 'react';
import { call, openUrl } from './api';

export const STATUS = {
  solved: { icon: '✅', label: 'Solved' },
  call: { icon: '📞', label: 'Needs you' },
  wrong: { icon: '💥', label: 'Got it wrong' },
  unverifiable: { icon: '❔', label: 'Unverifiable' },
  error: { icon: '⚠️', label: 'Error' },
  working: { icon: '🤖', label: 'Working' },
  queued: { icon: '⏳', label: 'Waiting' },
};

export function Avatar({ person, size }) {
  return (
    <div className={`avatar ${size || ''}`}>
      {person?.avatarUrl ? <img src={person.avatarUrl} alt="" /> : person?.avatar || '🧑'}
    </div>
  );
}

export function Readiness({ value }) {
  return (
    <div className="readiness">
      <div className="label">
        <span>Vacation readiness</span>
        <span>{value}%</span>
      </div>
      <div className="bar" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        <div className="fill" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function Counters({ solved, calls, wrong, waitDays, name }) {
  return (
    <>
      <div className="counters">
        <div className="counter solved">
          <b>{solved}</b>
          <span>✅ Solved by team</span>
        </div>
        <div className="counter calls">
          <b>{calls}</b>
          <span>📞 Needs {name}</span>
        </div>
        <div className="counter wrong">
          <b>{wrong}</b>
          <span>💥 Mistakes</span>
        </div>
      </div>
      <div className="waitline">
        ⏳ Customers kept waiting: <b>{waitDays} days</b>
      </div>
    </>
  );
}

/**
 * The vacation scene. `event` is the latest thing that happened: { status, text, key }.
 */
export function Beach({ name, day, totalDays, event, statusText }) {
  const ringing = event?.status === 'call';
  const wrong = event?.status === 'wrong';
  return (
    <div className="scene" aria-label="Vacation scene">
      <div className="cloud" style={{ top: 20, animationDelay: '-8s' }}>
        ☁️
      </div>
      <div className="cloud" style={{ top: 60, animationDelay: '-26s', fontSize: 28 }}>
        ☁️
      </div>
      <div className="sun">☀️</div>
      <div className="wave" />
      <div className="palm">🌴</div>
      <div className="umbrella">⛱️</div>
      <div className={`alex ${ringing || wrong ? 'annoyed' : ''}`}>{ringing ? '😩' : wrong ? '😱' : '😎'}</div>
      <div className={`phone ${ringing ? 'ringing' : ''}`}>📱</div>
      {event && (ringing || wrong) && (
        <div className={`bubble ${wrong ? 'wrong' : ''}`} key={event.key}>
          {wrong ? '💥 Customer escalation!' : '🤷 Asked the team & manager — nobody knows.'}
          <small>{event.text}</small>
          {ringing && event.waitDays > 0 && (
            <small>
              📞 Call {name.split(' ')[0]} — or the customer waits {event.waitDays} days.
            </small>
          )}
        </div>
      )}
      <div className="status">{statusText}</div>
      <div className="day">
        Day {String(day).padStart(2, '0')}/{totalDays}
      </div>
    </div>
  );
}

export function DocDrawer({ employeeId, onClose }) {
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    call('getHandoverDoc', { employeeId }).then(setDoc, (e) => setError(e.message));
  }, [employeeId]);
  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Handover doc">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <h2 style={{ margin: 0, flex: 1 }}>📄 Handover doc</h2>
          <button className="btn small" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="muted">
          This is the only thing your AI stand-in is allowed to read (besides the ticket itself).
        </p>
        {error && <div className="error">{error}</div>}
        {!doc && !error && <span className="spinner" />}
        {doc && (
          <>
            <p>
              {doc.source === 'confluence' && (
                <span className="chip link" onClick={() => openUrl(doc.pageUrl)}>
                  📘 Confluence: {doc.pageTitle} ↗
                </span>
              )}
              {doc.source === 'app' && <span className="chip">Stored in app (Confluence not connected)</span>}
              {doc.source === 'none' && <span className="chip">No handover page linked</span>}
            </p>
            <div className="doc-text">{doc.text || '(empty)'}</div>
          </>
        )}
      </div>
    </div>
  );
}

export function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.2,
        duration: 2.4 + Math.random() * 2,
        color: ['#ffc93c', '#ff6b6b', '#2ec4b6', '#3bb4e6', '#7a5cff'][i % 5],
      })),
    []
  );
  return (
    <div className="confetti" aria-hidden>
      {pieces.map((p, i) => (
        <i
          key={i}
          style={{
            left: `${p.left}%`,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
          }}
        />
      ))}
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="error">
      <b>Something went wrong:</b> {error}{' '}
      {onRetry && (
        <button className="btn small" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
