import api, { route } from '@forge/api';
import { getProfile, setProfile, getKnowledge, addKnowledge } from './store';

export function stripHtml(html) {
  return String(html || '')
    .replace(/<\/(p|h\d|li|tr|div)>/gi, '\n')
    .replace(/<(h\d)[^>]*>/gi, '\n## ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export async function confluence(path, options = {}) {
  const res = await api.asApp().requestConfluence(path, {
    ...options,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    const err = new Error(`Confluence ${res.status}: ${body.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

export async function getPage(pageId) {
  return confluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage`);
}

export async function putPage(page, body, message) {
  return confluence(route`/wiki/api/v2/pages/${page.id}`, {
    method: 'PUT',
    body: JSON.stringify({
      id: page.id,
      status: 'current',
      title: page.title,
      body: { representation: 'storage', value: body },
      version: { number: page.version.number + 1, message },
    }),
  });
}

/** Search Confluence pages by title, for picking an employee's handover doc. */
export async function searchPages(query) {
  const cql = query ? `type = page AND title ~ "${String(query).replace(/"/g, '')}*"` : 'type = page';
  const json = await confluence(route`/wiki/rest/api/search?cql=${cql + ' ORDER BY lastmodified DESC'}&limit=10`);
  return (json.results || [])
    .filter((r) => r.content?.id)
    .map((r) => ({ id: r.content.id, title: r.content.title || r.title, space: r.resultGlobalContainer?.title }));
}

export async function setHandoverPage(employeeId, pageId) {
  const page = await getPage(pageId);
  await setProfile(employeeId, { pageId: page.id, pageTitle: page.title, pageBackup: null });
  return { id: page.id, title: page.title };
}

/** The handover doc the stand-in may read, plus metadata for the UI. */
export async function getHandover(employeeId) {
  const profile = await getProfile(employeeId);
  const knowledge = await getKnowledge(employeeId);
  let base = '';
  let source = 'none';
  let pageUrl = null;
  let pageTitle = null;
  if (profile.pageId) {
    try {
      const page = await getPage(profile.pageId);
      base = stripHtml(page.body?.storage?.value);
      source = 'confluence';
      pageTitle = page.title;
      pageUrl = page._links?.webui || null;
    } catch (e) {
      console.warn(`Could not read handover page: ${e.message}`);
      source = 'unavailable';
    }
  } else if (profile.fallbackText) {
    base = profile.fallbackText;
    source = 'app';
  }
  // Knowledge already written into Confluence is part of `base`; add only the rest.
  const extra = knowledge
    .filter((k) => source !== 'confluence' || !k.syncedToConfluence)
    .map((k) => `## ${k.title}\n${k.steps.map((s) => `- ${s}`).join('\n')}`)
    .join('\n\n');
  const text = [base, extra].filter(Boolean).join('\n\n');
  const sections = (text.match(/^## /gm) || []).length || text.split(/\n\s*\n/).filter((s) => s.trim()).length;
  return { text, source, pageTitle, pageUrl, sections, knowledgeCount: knowledge.length };
}

async function appendToConfluence(employeeId, profile, entry) {
  if (!profile.pageId) return false;
  const page = await getPage(profile.pageId);
  const current = page.body?.storage?.value || '';
  if (!profile.pageBackup) await setProfile(employeeId, { pageBackup: current });
  const related = entry.relatedTickets?.length
    ? `<p><em>Learned from ${escapeHtml(entry.relatedTickets.join(', '))} · captured by Can I Go On Vacation?</em></p>`
    : '';
  const section =
    `<h2>${escapeHtml(entry.title)}</h2>` +
    `<ul>${entry.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>${related}`;
  await putPage(page, current + section, `Vacation Simulator: ${entry.title}`);
  return true;
}

/** Save a confirmed knowledge entry: { title, steps[], relatedTickets[] }. */
export async function saveKnowledge(employeeId, entry, source = 'interview') {
  const clean = {
    title: String(entry.title || 'Untitled').slice(0, 200),
    steps: (Array.isArray(entry.steps) ? entry.steps : String(entry.steps || '').split('\n'))
      .map((s) => String(s).replace(/^\s*[-*\d.]+\s*/, '').trim())
      .filter(Boolean),
    relatedTickets: entry.relatedTickets || [],
    addedAt: new Date().toISOString(),
    source,
    syncedToConfluence: false,
  };
  if (!clean.steps.length) throw new Error('Nothing to save – the steps are empty.');
  const profile = await getProfile(employeeId);
  try {
    clean.syncedToConfluence = await appendToConfluence(employeeId, profile, clean);
  } catch (e) {
    console.warn(`Confluence update failed: ${e.message}`);
  }
  await addKnowledge(employeeId, clean);
  return clean;
}

/** Restore the Confluence page to how it was before the app added knowledge. */
export async function restorePage(employeeId, originalBody) {
  const profile = await getProfile(employeeId);
  const body = originalBody ?? profile.pageBackup;
  if (!profile.pageId || body == null) return;
  try {
    const page = await getPage(profile.pageId);
    await putPage(page, body, 'Vacation Simulator: reset');
  } catch (e) {
    console.warn(`Could not restore Confluence page: ${e.message}`);
  }
  await setProfile(employeeId, { pageBackup: null });
}
