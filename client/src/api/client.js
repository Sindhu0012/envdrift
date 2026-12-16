// Small wrapper around fetch so every component handles errors the same way.

export class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, allowStatuses = [] } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the EnvDrift server. Is it running?');
  }

  if (response.status === 204) return { status: 204, data: null };

  const data = await response.json().catch(() => null);
  if (!response.ok && !allowStatuses.includes(response.status)) {
    throw new ApiError(
      response.status,
      data?.error || `Request failed with status ${response.status}`,
      data?.details || [],
    );
  }
  return { status: response.status, data };
}

const dataOf = async (promise) => (await promise).data;

export const api = {
  listProjects: () => dataOf(request('/projects')),
  createProject: (project) => dataOf(request('/projects', { method: 'POST', body: project })),
  getProject: (id) => dataOf(request(`/projects/${id}`)),
  deleteProject: (id) => dataOf(request(`/projects/${id}`, { method: 'DELETE' })),
  updateContract: (id, contractKeys) =>
    dataOf(request(`/projects/${id}/contract`, { method: 'PUT', body: { contractKeys } })),
  createEnvironment: (id, name) =>
    dataOf(request(`/projects/${id}/environments`, { method: 'POST', body: { name } })),
  uploadSnapshot: (id, envId, entries) =>
    dataOf(
      request(`/projects/${id}/environments/${envId}/snapshots`, {
        method: 'POST',
        body: { entries },
      }),
    ),
  getDrift: (id) => dataOf(request(`/projects/${id}/drift`)),
  // 422 is a normal answer here ("not ready"), so it is not treated as an error.
  checkDeploy: (id, envName) =>
    request(`/projects/${id}/check?env=${encodeURIComponent(envName)}`, { allowStatuses: [422] }),
};
