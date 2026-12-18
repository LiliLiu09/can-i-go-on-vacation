import api, { route } from '@forge/api';
import { LABEL_TRAIN, LABEL_HOLDOUT, TRAIN_SIZE, HOLDOUT_SIZE, DEMO_ID } from '../config';

// Flatten Atlassian Document Format to plain text.
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  if (node.type === 'hardBreak') return '\n';
  if (node.type === 'mention') return node.attrs?.text || '@someone';
  const inner = (node.content || []).map(adfToText).join('');
  if (['paragraph', 'heading', 'listItem', 'codeBlock', 'blockquote'].includes(node.type)) {
    return (node.type === 'listItem' ? '- ' : '') + inner.trim() + '\n';
  }
  return inner;
}

export function textToAdf(text) {
  return {
    type: 'doc',
    version: 1,
    content: String(text)
      .split(/\n\s*\n/)
      .map((p) => ({ type: 'paragraph', content: [{ type: 'text', text: p.trim() }] })),
  };
}

export async function jira(path, options = {}) {
  const res = await api.asApp().requestJira(path, {
    ...options,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    const err = new Error(`Jira ${res.status}: ${body.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

export async function search(jql, fields, maxResults = 50) {
  const json = await jira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    body: JSON.stringify({ jql, fields, maxResults }),
  });
  return json.issues || [];
}

async function approximateCount(jql) {
  try {
    const json = await jira(route`/rest/api/3/search/approximate-count`, {
      method: 'POST',
      body: JSON.stringify({ jql }),
    });
    return json.count ?? 0;
  } catch (e) {
    return null;
  }
}

/** People who have resolved tickets on this site, most active first. */
export async function listEmployees() {
  const issues = await search(
    'assignee IS NOT EMPTY AND statusCategory = Done ORDER BY resolved DESC',
    ['assignee'],
    100
  );
  const byId = new Map();
  for (const i of issues) {
    const a = i.fields.assignee;
    if (!a || a.accountType === 'app') continue;
    const e = byId.get(a.accountId) || {
      id: a.accountId,
      name: a.displayName,
      avatarUrl: a.avatarUrls?.['48x48'],
      sample: 0,
    };
    e.sample += 1;
    byId.set(a.accountId, e);
  }
  return [...byId.values()].sort((x, y) => y.sample - x.sample).slice(0, 12);
}

function employeeJql(employeeId) {
  if (employeeId === DEMO_ID) return `labels in ("${LABEL_TRAIN}", "${LABEL_HOLDOUT}")`;
  return `assignee = "${employeeId}" AND statusCategory = Done`;
}

/** Stats for the profile card. */
export async function employeeStats(employeeId) {
  const jql = employeeJql(employeeId);
  const [total, recent] = await Promise.all([approximateCount(jql), search(`${jql} ORDER BY updated DESC`, ['project'], 100)]);
  const projects = new Set(recent.map((i) => i.fields.project?.key).filter(Boolean));
  return { historicalTasks: total ?? recent.length, projects: projects.size };
}

/**
 * Tickets replayed in a simulation. Only summary/key is returned — the content is
 * loaded per task so that hidden resolutions never reach the browser before judging.
 */
export async function listTasks(employeeId, set) {
  let issues;
  if (employeeId === DEMO_ID) {
    const label = set === 'holdout' ? LABEL_HOLDOUT : LABEL_TRAIN;
    issues = await search(`labels = "${label}" ORDER BY created ASC`, ['summary', 'created', 'comment']);
  } else {
    // Real employee: the most recent resolved tickets that have comments (i.e. a record of what was done).
    const all = await search(`${employeeJql(employeeId)} ORDER BY resolved DESC`, ['summary', 'created', 'comment'], 60);
    const usable = all.filter((i) => (i.fields.comment?.total || i.fields.comment?.comments?.length || 0) > 0);
    issues = set === 'holdout' ? usable.slice(TRAIN_SIZE, TRAIN_SIZE + HOLDOUT_SIZE) : usable.slice(0, TRAIN_SIZE);
    issues.reverse();
  }
  return issues.map((i) => ({ key: i.key, summary: i.fields.summary, created: i.fields.created }));
}

/**
 * Full ticket. `initial` is what the stand-in may see; `resolution` is what the employee actually did
 * (all comments), which stays hidden from the stand-in and is only shown to the judge.
 */
export async function getTicket(key) {
  const { fields } = await jira(
    route`/rest/api/3/issue/${key}?fields=summary,description,comment,reporter,priority,issuetype,created`
  );
  const comments = (fields.comment?.comments || []).map((c) => adfToText(c.body).trim()).filter(Boolean);
  return {
    key,
    summary: fields.summary,
    type: fields.issuetype?.name,
    priority: fields.priority?.name,
    reporter: fields.reporter?.displayName,
    initial: adfToText(fields.description).trim(),
    resolution: comments.join('\n\n'),
  };
}
