export interface ProjectMetric {
  value: string;
  label: string;
}

export interface Project {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  year: string;
  role: string;
  client: string;
  timeline: string;
  summary: string;
  challenge: string;
  solution: string;
  outcome: string;
  stack: string[];
  features: string[];
  metrics: ProjectMetric[];
  visual: string;
  liveUrl: string | null;
  repoUrl: string | null;
  featured: boolean;
  published: boolean;
  likes: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type ProjectPayload = Omit<
  Project,
  'id' | 'likes' | 'sortOrder' | 'createdAt' | 'updatedAt'
>;

export interface CategoryInfo {
  name: string;
  count: number;
}

export interface ProjectsResponse {
  projects: Project[];
  categories: CategoryInfo[];
  total: number;
}

export interface PublicStats {
  visits: number;
  projects: number;
  messages: number;
  likes: number;
  launches: number;
}

export interface Availability {
  open: boolean;
  label: string;
  closedLabel: string;
}

export interface SiteResponse {
  ok: boolean;
  availability: Availability;
}

export interface SettingsResponse {
  ok: boolean;
  availability: Availability;
}

export interface ContactPayload {
  name: string;
  email: string;
  company?: string;
  projectType: string;
  budget: string;
  message: string;
  website?: string;
}

export interface ContactResponse {
  ok: boolean;
  id: number | null;
  message?: string;
}

export interface AdminMessage {
  id: number;
  name: string;
  email: string;
  company: string;
  projectType: string;
  budget: string;
  message: string;
  status: 'unread' | 'read';
  createdAt: string;
}

export interface AdminProjectLike {
  slug: string;
  title: string;
  likes: number;
  published: boolean;
}

export interface AdminOverview {
  stats: PublicStats & {
    unread: number;
    totalProjects: number;
    publishedProjects: number;
    draftProjects: number;
  };
  messages: AdminMessage[];
  projects: AdminProjectLike[];
  meta: {
    database: string;
    timestamp: string;
  };
}

export interface AdminProjectsResponse {
  projects: Project[];
}

export interface AdminProjectResponse {
  ok: boolean;
  project: Project;
}

export interface AdminReorderResponse {
  ok: boolean;
  projects: Project[];
}
