import { mockInvoke } from './mock';

// Outside of Jira (plain `npm run dev`) we use a mock backend so the UI can be previewed.
export const IS_MOCK = typeof window !== 'undefined' && window.self === window.top;

let bridge;
async function realInvoke(name, payload) {
  bridge = bridge || (await import('@forge/bridge'));
  return bridge.invoke(name, payload);
}

export async function call(name, payload = {}) {
  const res = IS_MOCK ? await mockInvoke(name, payload) : await realInvoke(name, payload);
  if (!res || !res.ok) throw new Error(res?.error || `Request "${name}" failed`);
  return res.data;
}

/** Retry flaky LLM-backed calls once before giving up. */
export async function callWithRetry(name, payload, attempts = 2) {
  let last;
  for (let i = 0; i < attempts; i++) {
    try {
      return await call(name, payload);
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
  throw last;
}

export async function enableTheme() {
  if (IS_MOCK) return;
  try {
    const { view } = await import('@forge/bridge');
    await view.theme.enable();
  } catch (e) {
    /* theming is optional */
  }
}

export async function openJiraIssue(key) {
  if (IS_MOCK) return;
  const { router } = await import('@forge/bridge');
  router.open(`/browse/${key}`);
}

export async function openUrl(url) {
  if (!url) return;
  if (IS_MOCK) return window.open(url, '_blank');
  const { router } = await import('@forge/bridge');
  router.open(url.startsWith('/') ? `/wiki${url}` : url);
}
