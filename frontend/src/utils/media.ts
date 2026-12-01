const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

const getBackendOrigin = (): string => {
  try {
    return new URL(API_BASE_URL).origin;
  } catch {
    return 'http://localhost:5000';
  }
};

export interface PosterTemplate {
  id: string;
  label: string;
  category: string;
  url: string;
}

export const POSTER_TEMPLATES: PosterTemplate[] = [
  {
    id: 'ai-hackathon',
    label: 'AI & Tech Summit',
    category: 'Technology',
    url: '/posters/ai-hackathon.webp',
  },
  {
    id: 'indie-music',
    label: 'Live Indie Concert',
    category: 'Music & Arts',
    url: '/posters/indie-music-fest.webp',
  },
  {
    id: 'devops-summit',
    label: 'Hands-On Workshop',
    category: 'Workshops',
    url: '/posters/devops-summit.webp',
  },
  {
    id: 'founders-mixer',
    label: 'Founders & Networking',
    category: 'Business',
    url: '/posters/founders-mixer.webp',
  },
  {
    id: 'robotics-league',
    label: 'Robotics & Hardware',
    category: 'Technology',
    url: '/posters/robotics-league.webp',
  },
];

/**
 * Resolves uploaded backend paths (`/uploads/...`) against the backend origin
 * while passing absolute URLs, data URIs, and frontend `/posters/...` paths cleanly.
 */
export const resolveBannerUrl = (bannerUrl?: string | null): string | undefined => {
  if (!bannerUrl) return undefined;
  const trimmed = bannerUrl.trim();
  if (!trimmed) return undefined;

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }

  if (trimmed.startsWith('/uploads/')) {
    return `${getBackendOrigin()}${trimmed}`;
  }

  return trimmed;
};

/**
 * Returns a bespoke event poster asset matched to an event category when an event
 * does not have a custom uploaded banner yet.
 */
export const getPosterForEvent = (
  bannerUrl?: string | null,
  category?: string,
  title?: string
): string => {
  const resolved = resolveBannerUrl(bannerUrl);
  if (resolved) return resolved;

  const combined = `${category || ''} ${title || ''}`.toLowerCase();
  if (combined.includes('robot') || combined.includes('sport') || combined.includes('academic')) {
    return '/posters/robotics-league.webp';
  }
  if (combined.includes('music') || combined.includes('art') || combined.includes('social')) {
    return '/posters/indie-music-fest.webp';
  }
  if (combined.includes('workshop') || combined.includes('devops') || combined.includes('cloud')) {
    return '/posters/devops-summit.webp';
  }
  if (combined.includes('business') || combined.includes('founder') || combined.includes('mixer')) {
    return '/posters/founders-mixer.webp';
  }
  return '/posters/ai-hackathon.webp';
};
