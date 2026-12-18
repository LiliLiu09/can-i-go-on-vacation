import { kvs } from '@forge/kvs';

// Keys are scoped by employee so several people can prepare for vacation on one site.
const k = (kind, employeeId) => `${kind}:${employeeId}`;

export async function getProfile(employeeId) {
  return (await kvs.get(k('profile', employeeId))) || {};
}

export async function setProfile(employeeId, patch) {
  const next = { ...(await getProfile(employeeId)), ...patch };
  await kvs.set(k('profile', employeeId), next);
  return next;
}

export async function getKnowledge(employeeId) {
  return (await kvs.get(k('knowledge', employeeId))) || [];
}

export async function addKnowledge(employeeId, entry) {
  const list = await getKnowledge(employeeId);
  list.push(entry);
  await kvs.set(k('knowledge', employeeId), list);
  return list;
}

export async function getRuns(employeeId) {
  return (await kvs.get(k('runs', employeeId))) || [];
}

export async function saveRun(employeeId, run) {
  const runs = (await getRuns(employeeId)).filter((r) => r.id !== run.id);
  runs.push(run);
  // Keep the payload well under the KVS value limit.
  await kvs.set(k('runs', employeeId), runs.slice(-8));
  return run;
}

export async function updateRun(employeeId, runId, patch) {
  const runs = await getRuns(employeeId);
  const run = runs.find((r) => r.id === runId);
  if (!run) return null;
  Object.assign(run, patch);
  await kvs.set(k('runs', employeeId), runs);
  return run;
}

export async function clearEmployee(employeeId) {
  await Promise.all([kvs.delete(k('knowledge', employeeId)), kvs.delete(k('runs', employeeId))]);
}

export async function getGlobal(key) {
  return kvs.get(`global:${key}`);
}

export async function setGlobal(key, value) {
  return kvs.set(`global:${key}`, value);
}
