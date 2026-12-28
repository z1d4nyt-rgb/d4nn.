import type {
  AdminMessage,
  AdminOverview,
  AdminProjectResponse,
  AdminProjectsResponse,
  AdminReorderResponse,
  Availability,
  ContactPayload,
  ContactResponse,
  ProjectPayload,
  Project,
  ProjectsResponse,
  PublicStats,
  SettingsResponse,
  SiteResponse,
} from '../types';

export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;

  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export const ADMIN_REQUEST_HEADER = 'X-Requested-With';
export const ADMIN_REQUEST_VALUE = 'd4nn-admin';

const ADMIN_HEADERS = { [ADMIN_REQUEST_HEADER]: ADMIN_REQUEST_VALUE };

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, headers = {}, signal } = options;

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
      credentials: 'same-origin',
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(
      'Tidak dapat terhubung ke server. Pastikan backend sedang berjalan.',
      0,
    );
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    /* response body is not JSON */
  }

  if (!response.ok) {
    const payload = (data ?? {}) as { error?: string; fields?: Record<string, string> };
    throw new ApiError(
      payload.error || `Permintaan gagal (kode ${response.status}).`,
      response.status,
      payload.fields,
    );
  }

  return data as T;
}

export const api = {
  getProjects(category?: string, signal?: AbortSignal) {
    const query = category && category !== 'Semua' ? `?category=${encodeURIComponent(category)}` : '';
    return request<ProjectsResponse>(`/projects${query}`, { signal });
  },

  getProject(slug: string, signal?: AbortSignal) {
    return request<{ project: Project }>(`/projects/${encodeURIComponent(slug)}`, { signal });
  },

  likeProject(slug: string) {
    return request<{ ok: boolean; slug: string; likes: number }>(
      `/projects/${encodeURIComponent(slug)}/like`,
      { method: 'POST' },
    );
  },

  getStats(signal?: AbortSignal) {
    return request<PublicStats>('/stats', { signal });
  },

  getSite(signal?: AbortSignal) {
    return request<SiteResponse>('/site', { signal });
  },

  registerVisit() {
    return request<{ ok: boolean; visits: number }>('/visits', { method: 'POST' });
  },

  sendContact(payload: ContactPayload) {
    return request<ContactResponse>('/contact', { method: 'POST', body: payload });
  },

  // -------------------------------------------------------------------------
  // Admin — session is carried by an HttpOnly cookie, never by JS storage.
  // -------------------------------------------------------------------------
  adminLogin(key: string) {
    return request<{ ok: boolean; expiresAt: string }>('/admin/login', {
      method: 'POST',
      headers: ADMIN_HEADERS,
      body: { key },
    });
  },

  adminLogout() {
    return request<{ ok: boolean }>('/admin/logout', {
      method: 'POST',
      headers: ADMIN_HEADERS,
    });
  },

  adminOverview(signal?: AbortSignal) {
    return request<AdminOverview>('/admin/overview', { headers: ADMIN_HEADERS, signal });
  },

  adminProjects(signal?: AbortSignal) {
    return request<AdminProjectsResponse>('/admin/projects', { headers: ADMIN_HEADERS, signal });
  },

  adminCreateProject(payload: ProjectPayload) {
    return request<AdminProjectResponse>('/admin/projects', {
      method: 'POST',
      headers: ADMIN_HEADERS,
      body: payload,
    });
  },

  adminUpdateProject(id: number, payload: ProjectPayload) {
    return request<AdminProjectResponse>(`/admin/projects/${id}`, {
      method: 'PUT',
      headers: ADMIN_HEADERS,
      body: payload,
    });
  },

  adminDeleteProject(id: number) {
    return request<{ ok: boolean }>(`/admin/projects/${id}`, {
      method: 'DELETE',
      headers: ADMIN_HEADERS,
    });
  },

  adminReorderProjects(ids: number[]) {
    return request<AdminReorderResponse>('/admin/projects/reorder', {
      method: 'POST',
      headers: ADMIN_HEADERS,
      body: { ids },
    });
  },

  adminUpdateSettings(availability: Availability) {
    return request<SettingsResponse>('/admin/settings', {
      method: 'PUT',
      headers: ADMIN_HEADERS,
      body: { availability },
    });
  },

  updateMessage(id: number, status: AdminMessage['status']) {
    return request<{ ok: boolean; message: AdminMessage }>(`/admin/messages/${id}`, {
      method: 'PATCH',
      headers: ADMIN_HEADERS,
      body: { status },
    });
  },

  deleteMessage(id: number) {
    return request<{ ok: boolean }>(`/admin/messages/${id}`, {
      method: 'DELETE',
      headers: ADMIN_HEADERS,
    });
  },
};
