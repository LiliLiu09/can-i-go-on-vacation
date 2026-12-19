import { route } from '@forge/api';
import { jira, textToAdf, search } from '../lib/jira';
import { confluence, stripHtml, getPage, putPage } from '../lib/handover';
import { getGlobal, setGlobal, setProfile, getProfile } from '../lib/store';
import {
  DEMO_ID,
  DEMO_PROJECT_KEY,
  DEMO_SPACE_KEY,
  DEMO_PAGE_TITLE,
  DEMO_ANSWERS_TITLE,
  DEMO_PERSONA,
  LABEL_TRAIN,
  LABEL_HOLDOUT,
} from '../config';
import { HANDOVER_HTML, ANSWERS_HTML, TICKETS } from './data';

const STATE_KEY = 'demo';

export async function getDemoState() {
  return (await getGlobal(STATE_KEY)) || { tickets: {} };
}

async function saveState(state) {
  await setGlobal(STATE_KEY, state);
  return state;
}

export async function listProjects() {
  const json = await jira(route`/rest/api/3/project/search?maxResults=50&orderBy=name`);
  return (json.values || []).map((p) => ({ key: p.key, name: p.name }));
}

async function ensureProject(accountId, projectKey) {
  const key = projectKey || DEMO_PROJECT_KEY;
  try {
    const p = await jira(route`/rest/api/3/project/${key}`);
    return p.key;
  } catch (e) {
    if (e.status !== 404 || projectKey) throw e;
  }
  const created = await jira(route`/rest/api/3/project`, {
    method: 'POST',
    body: JSON.stringify({
      key,
      name: 'Ops Vacation Drill (demo)',
      projectTypeKey: 'business',
      projectTemplateKey: 'com.atlassian.jira-core-project-templates:jira-core-simplified-task-tracking',
      leadAccountId: accountId,
      description: 'Demo tickets for the "Can I Go On Vacation?" app.',
    }),
  });
  return created.key;
}

async function pickIssueType(projectKey) {
  const json = await jira(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
  const types = (json.issueTypes || json.values || []).filter((t) => !t.subtask);
  return (types.find((t) => /^task$/i.test(t.name)) || types[0]).id;
}

async function ensurePage(spaceId, title, html) {
  const existing = (await confluence(route`/wiki/api/v2/pages?title=${title}&space-id=${spaceId}`)).results?.[0];
  if (existing) return existing.id;
  const page = await confluence(route`/wiki/api/v2/pages`, {
    method: 'POST',
    body: JSON.stringify({
      spaceId,
      status: 'current',
      title,
      body: { representation: 'storage', value: html.trim() },
    }),
  });
  return page.id;
}

/** The testers' answer sheet: created next to the handover page, kept in sync with the demo answers. */
async function ensureAnswersPage(spaceId) {
  const id = await ensurePage(spaceId, DEMO_ANSWERS_TITLE, ANSWERS_HTML);
  const page = await getPage(id);
  // Compare text only: Confluence normalizes the stored HTML.
  if (stripHtml(page.body?.storage?.value) !== stripHtml(ANSWERS_HTML)) {
    await putPage(page, ANSWERS_HTML.trim(), 'Vacation Simulator: demo answers');
  }
  return { id, url: page._links?.webui || null };
}

/**
 * The answers page for the demo, created on demand next to the handover page
 * (sites that loaded the demo before the page existed don't have it yet).
 */
export async function getAnswersPage() {
  const state = await getDemoState();
  if (state.answersPage?.url) return state.answersPage;
  if (!state.pageId) return null;
  try {
    const handover = await getPage(state.pageId);
    const answers = await ensureAnswersPage(handover.spaceId);
    await saveState({ ...(await getDemoState()), answersPage: answers });
    return answers;
  } catch (e) {
    console.warn(`Could not create the demo answers page: ${e.message}`);
    return null;
  }
}

async function ensureDemoPages() {
  let space = (await confluence(route`/wiki/api/v2/spaces?keys=${DEMO_SPACE_KEY}`)).results?.[0];
  if (!space) {
    try {
      await confluence(route`/wiki/rest/api/space`, {
        method: 'POST',
        body: JSON.stringify({ key: DEMO_SPACE_KEY, name: 'Ops Vacation Drill (demo)' }),
      });
      space = (await confluence(route`/wiki/api/v2/spaces?keys=${DEMO_SPACE_KEY}`)).results?.[0];
    } catch (e) {
      console.warn(`Could not create space, using an existing one: ${e.message}`);
      space = (await confluence(route`/wiki/api/v2/spaces?type=global&limit=1`)).results?.[0];
    }
  }
  if (!space) throw new Error('No Confluence space available');
  const pageId = await ensurePage(space.id, DEMO_PAGE_TITLE, HANDOVER_HTML);
  let answers = null;
  try {
    answers = await ensureAnswersPage(space.id);
  } catch (e) {
    console.warn(`Could not create the demo answers page: ${e.message}`);
  }
  return { pageId, answers };
}

/**
 * Step 1 of demo setup: project + handover page. Returns how many tickets still need creating.
 * The tickets are created one call at a time (createDemoTicket) to stay within function time limits.
 */
export async function setupDemo(accountId, projectKey) {
  const state = await getDemoState();
  try {
    state.projectKey = await ensureProject(accountId, projectKey || state.projectKey);
  } catch (e) {
    console.warn(`Demo project setup failed: ${e.message}`);
    return { needProject: true, error: e.message, projects: await listProjects() };
  }
  state.issueTypeId = await pickIssueType(state.projectKey);

  try {
    const pages = await ensureDemoPages();
    state.pageId = pages.pageId;
    state.answersPage = pages.answers;
    const prev = await getProfile(DEMO_ID);
    await setProfile(DEMO_ID, {
      pageId: state.pageId,
      pageTitle: DEMO_PAGE_TITLE,
      fallbackText: null,
      // Keep the reset backup when re-syncing the same page.
      ...(prev.pageId !== state.pageId ? { pageBackup: null } : {}),
    });
  } catch (e) {
    // Confluence not available (e.g. app not installed there): keep the doc inside the app.
    console.warn(`Confluence setup failed: ${e.message}`);
    state.pageId = null;
    state.answersPage = null;
    await setProfile(DEMO_ID, { pageId: null, fallbackText: stripHtml(HANDOVER_HTML) });
  }

  // Re-use tickets that already exist (e.g. setup was interrupted).
  const existing = await search(`labels in ("${LABEL_TRAIN}", "${LABEL_HOLDOUT}")`, ['summary'], 50);
  const bySummary = new Map(existing.map((i) => [i.fields.summary, i.key]));
  state.tickets = {};
  TICKETS.forEach((t, idx) => {
    if (bySummary.has(t.summary)) state.tickets[idx] = bySummary.get(t.summary);
  });
  await saveState(state);
  return {
    projectKey: state.projectKey,
    confluence: Boolean(state.pageId),
    total: TICKETS.length,
    // Existing tickets are re-synced with the latest demo text; missing ones are created.
    pending: TICKETS.map((_, i) => i),
    existing: Object.keys(state.tickets).length,
  };
}

async function syncDemoTicket(key, t) {
  await jira(route`/rest/api/3/issue/${key}`, {
    method: 'PUT',
    body: JSON.stringify({ fields: { description: textToAdf(t.description) } }),
  });
  const { comments = [] } = await jira(route`/rest/api/3/issue/${key}/comment?maxResults=1`);
  const body = JSON.stringify({ body: textToAdf(`${DEMO_PERSONA.name}: ${t.resolution}`) });
  if (comments[0]) {
    await jira(route`/rest/api/3/issue/${key}/comment/${comments[0].id}`, { method: 'PUT', body });
  } else {
    await jira(route`/rest/api/3/issue/${key}/comment`, { method: 'POST', body });
  }
  return { key, synced: true };
}

export async function createDemoTicket(index) {
  const state = await getDemoState();
  const t = TICKETS[index];
  if (!t) throw new Error(`No demo ticket ${index}`);
  if (state.tickets[index]) return syncDemoTicket(state.tickets[index], t);

  const issue = await jira(route`/rest/api/3/issue`, {
    method: 'POST',
    body: JSON.stringify({
      fields: {
        project: { key: state.projectKey },
        issuetype: { id: state.issueTypeId },
        summary: t.summary,
        description: textToAdf(t.description),
        labels: [t.set === 'holdout' ? LABEL_HOLDOUT : LABEL_TRAIN],
      },
    }),
  });
  await jira(route`/rest/api/3/issue/${issue.key}/comment`, {
    method: 'POST',
    body: JSON.stringify({ body: textToAdf(`${DEMO_PERSONA.name}: ${t.resolution}`) }),
  });
  try {
    const { transitions } = await jira(route`/rest/api/3/issue/${issue.key}/transitions`);
    const done = transitions.find((tr) => tr.to?.statusCategory?.key === 'done');
    if (done) {
      await jira(route`/rest/api/3/issue/${issue.key}/transitions`, {
        method: 'POST',
        body: JSON.stringify({ transition: { id: done.id } }),
      });
    }
  } catch (e) {
    console.warn(`Could not transition ${issue.key}: ${e.message}`);
  }
  const fresh = await getDemoState();
  fresh.tickets[index] = issue.key;
  await saveState(fresh);
  return { key: issue.key };
}
