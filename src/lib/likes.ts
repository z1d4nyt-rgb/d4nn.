const LIKED_KEY = 'd4nn:liked-projects';

export function readLikedProjects(): string[] {
  try {
    const raw = window.localStorage.getItem(LIKED_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function hasLikedProject(slug: string): boolean {
  return readLikedProjects().includes(slug);
}

export function persistLikedProject(slug: string): void {
  try {
    const current = readLikedProjects();
    if (!current.includes(slug)) {
      window.localStorage.setItem(LIKED_KEY, JSON.stringify([...current, slug]));
    }
  } catch {
    /* storage might be unavailable in private mode */
  }
}
