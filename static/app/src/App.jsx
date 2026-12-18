import React, { useCallback, useEffect, useState } from 'react';
import { call, enableTheme, IS_MOCK } from './api';
import { ErrorBox, DocDrawer } from './components';
import Home from './Home';
import Setup from './Setup';
import Simulation from './Simulation';
import Interview from './Interview';
import Compare from './Compare';

export default function App() {
  const [init, setInit] = useState(null);
  const [error, setError] = useState(null);
  const [employeeId, setEmployeeId] = useState('demo');
  const [employee, setEmployee] = useState(null);
  const [screen, setScreen] = useState({ name: 'home' });
  const [showDoc, setShowDoc] = useState(false);

  const loadInit = useCallback(async () => {
    setError(null);
    try {
      setInit(await call('init'));
    } catch (e) {
      setError(e.message);
    }
  }, []);

  const loadEmployee = useCallback(async (id) => {
    setEmployee(null);
    setError(null);
    try {
      setEmployee(await call('getEmployee', { employeeId: id }));
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    enableTheme();
    loadInit();
  }, [loadInit]);

  useEffect(() => {
    loadEmployee(employeeId);
  }, [employeeId, loadEmployee]);

  const go = (name, extra = {}) => {
    setScreen({ name, ...extra });
    window.scrollTo?.(0, 0);
  };
  const backHome = async () => {
    go('home');
    await Promise.all([loadInit(), loadEmployee(employeeId)]);
  };

  const person = employee?.person;

  return (
    <div className="app">
      <div className="topbar">
        <div className="logo">
          🏝️ Can I Go On Vacation?
          <small>A fire drill for the knowledge only you have</small>
        </div>
        <div className="spacer" />
        {IS_MOCK && <span className="chip">Preview mode (mock data)</span>}
        {screen.name !== 'home' && (
          <button className="btn small" onClick={backHome}>
            ← Home
          </button>
        )}
        {person && (
          <button className="btn small" onClick={() => setShowDoc(true)}>
            📄 Handover doc
          </button>
        )}
      </div>

      <ErrorBox error={error} onRetry={() => (init ? loadEmployee(employeeId) : loadInit())} />

      {screen.name === 'home' && (
        <Home
          init={init}
          employeeId={employeeId}
          employee={employee}
          onSelect={setEmployeeId}
          onStart={(set) => go('sim', { set, key: Date.now() })}
          onSetupDemo={() => go('setup')}
          onInterview={() => go('interview')}
          onCompare={() => go('compare')}
          onReload={() => loadEmployee(employeeId)}
        />
      )}
      {screen.name === 'setup' && (
        <Setup
          onDone={async () => {
            await loadInit();
            setEmployeeId('demo');
            await loadEmployee('demo');
            go('home');
          }}
        />
      )}
      {screen.name === 'sim' && person && (
        <Simulation
          key={screen.key}
          employeeId={employeeId}
          person={person}
          vacationDays={init?.vacationDays || 14}
          set={screen.set}
          previousRuns={employee.runs}
          onTeach={() => go('interview')}
          onRunAgain={(set) => go('sim', { set, key: Date.now() })}
          onCompare={() => go('compare')}
        />
      )}
      {screen.name === 'interview' && person && (
        <Interview
          employeeId={employeeId}
          person={person}
          onRunAgain={() => go('sim', { set: 'train', key: Date.now() })}
        />
      )}
      {screen.name === 'compare' && person && (
        <Compare
          employeeId={employeeId}
          person={person}
          onRunAgain={(set) => go('sim', { set, key: Date.now() })}
          onTeach={() => go('interview')}
        />
      )}

      {showDoc && <DocDrawer employeeId={employeeId} onClose={() => setShowDoc(false)} />}
    </div>
  );
}
