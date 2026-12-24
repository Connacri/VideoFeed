import type {NormalizedSourceResult, Platform, SourceType} from '../types/feed';

export class SourceUrlError extends Error {
  readonly code: 'INVALID_SOURCE_URL' | 'UNSUPPORTED_SOURCE';

  constructor(code: 'INVALID_SOURCE_URL' | 'UNSUPPORTED_SOURCE', message: string) {
    super(message);
    this.name = 'SourceUrlError';
    this.code = code;
  }
}

export function isAllowedProviderHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'youtu.be' ||
    host === 'youtube.com' ||
    host.endsWith('.youtube.com') ||
    host === 'tiktok.com' ||
    host.endsWith('.tiktok.com')
  );
}

function extractYoutubeInfo(parsed: URL): {
  sourceType: SourceType;
  externalId: string;
  embedUrl: string | null;
  limitationNote: string | null;
} {
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;

  if (host === 'youtu.be') {
    const id = path.replace(/^\/+/, '').split('/')[0] ?? '';
    if (!id) {
      throw new SourceUrlError('INVALID_SOURCE_URL', 'Identifiant vidéo youtu.be manquant.');
    }
    return {
      sourceType: 'video',
      externalId: id,
      embedUrl: buildEmbedUrl('youtube', 'video', id),
      limitationNote: null,
    };
  }

  if (path.startsWith('/playlist')) {
    const listId = parsed.searchParams.get('list') ?? '';
    if (!listId) {
      throw new SourceUrlError('INVALID_SOURCE_URL', 'Paramètre de playlist YouTube (?list=) manquant.');
    }
    return {
      sourceType: 'playlist',
      externalId: listId,
      embedUrl: buildEmbedUrl('youtube', 'playlist', listId),
      limitationNote: null,
    };
  }

  if (path.startsWith('/@') || path.startsWith('/channel/') || path.startsWith('/c/')) {
    const handle = path.replace(/^\/+/, '').replace(/\/+$/, '');
    return {
      sourceType: 'profile',
      externalId: handle,
      embedUrl: null,
      limitationNote:
        'Un profil ou une chaîne YouTube ne fournit pas de flux vidéo intégré automatique sans API officielle autorisée.',
    };
  }

  if (path.startsWith('/shorts/')) {
    const id = path.split('/')[2] ?? '';
    if (!id) {
      throw new SourceUrlError('INVALID_SOURCE_URL', 'Identifiant YouTube Shorts manquant.');
    }
    return {
      sourceType: 'video',
      externalId: id,
      embedUrl: buildEmbedUrl('youtube', 'video', id),
      limitationNote: null,
    };
  }

  if (path.startsWith('/embed/')) {
    const id = path.split('/')[2] ?? '';
    if (!id) {
      throw new SourceUrlError('INVALID_SOURCE_URL', 'Identifiant YouTube embed manquant.');
    }
    return {
      sourceType: 'video',
      externalId: id,
      embedUrl: buildEmbedUrl('youtube', 'video', id),
      limitationNote: null,
    };
  }

  const videoId = parsed.searchParams.get('v') ?? '';
  if (!videoId) {
    throw new SourceUrlError(
      'INVALID_SOURCE_URL',
      'Lien YouTube non reconnu (utilisez une vidéo, un Short, une playlist ou une chaîne).'
    );
  }
  return {
    sourceType: 'video',
    externalId: videoId,
    embedUrl: buildEmbedUrl('youtube', 'video', videoId),
    limitationNote: null,
  };
}

function extractTiktokInfo(parsed: URL): {
  sourceType: SourceType;
  externalId: string;
  embedUrl: string | null;
  limitationNote: string | null;
} {
  const path = parsed.pathname;

  const videoMatch = path.match(/\/video\/(\d+)/);
  if (videoMatch && videoMatch[1]) {
    const id = videoMatch[1];
    return {
      sourceType: 'video',
      externalId: id,
      embedUrl: buildEmbedUrl('tiktok', 'video', id),
      limitationNote: null,
    };
  }

  if (path.includes('/playlist/')) {
    const segments = path.split('/').filter(Boolean);
    const playlistId = segments[segments.length - 1] ?? path;
    return {
      sourceType: 'playlist',
      externalId: playlistId,
      embedUrl: null,
      limitationNote:
        'Les playlists TikTok personnalisées nécessitent des identifiants individuels pour le lecteur intégré officiel.',
    };
  }

  if (path.startsWith('/@')) {
    const handle = path.replace(/^\/+/, '').split('/')[0] ?? '';
    return {
      sourceType: 'profile',
      externalId: handle,
      embedUrl: null,
      limitationNote:
        'Un profil TikTok est référencé comme fiche créateur et ne garantit pas un flux programmatique de ses vidéos.',
    };
  }

  throw new SourceUrlError(
    'INVALID_SOURCE_URL',
    'Lien TikTok non reconnu (utilisez une URL de vidéo /@compte/video/ID, playlist ou profil).'
  );
}

export function buildEmbedUrl(
  platform: Platform,
  sourceType: SourceType,
  externalId: string,
  appOrigin?: string
): string | null {
  if (!externalId) return null;

  // YouTube requires a stable origin when its IFrame Player API is enabled.
  // In Capacitor this is normally https://localhost, not the public website origin.
  const originParam =
    appOrigin && /^https:\/\/[a-z0-9.-]+(?::\\d+)?$/i.test(appOrigin)
      ? `&origin=${encodeURIComponent(appOrigin)}`
      : '';

  if (platform === 'youtube') {
    if (sourceType === 'video') {
      return `https://www.youtube.com/embed/${encodeURIComponent(externalId)}?playsinline=1&enablejsapi=1&rel=0${originParam}`;
    }
    if (sourceType === 'playlist') {
      return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(externalId)}&playsinline=1&enablejsapi=1${originParam}`;
    }
    return null;
  }
  if (platform === 'tiktok') {
    if (sourceType === 'video') {
      return `https://www.tiktok.com/player/v1/${encodeURIComponent(externalId)}?controls=1&autoplay=0`;
    }
    return null;
  }
  return null;
}

export function normalizeSourceUrl(rawInput: string): NormalizedSourceResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new SourceUrlError('INVALID_SOURCE_URL', 'Veuillez saisir une URL.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new SourceUrlError('INVALID_SOURCE_URL', 'URL invalide. Utilisez une adresse HTTPS complète.');
  }

  if (parsed.protocol !== 'https:') {
    throw new SourceUrlError('INVALID_SOURCE_URL', 'Seul le protocole HTTPS est autorisé.');
  }

  const host = parsed.hostname.toLowerCase();
  if (!isAllowedProviderHost(host)) {
    throw new SourceUrlError(
      'UNSUPPORTED_SOURCE',
      'Domaine non autorisé. Seuls YouTube (youtube.com, youtu.be) et TikTok (tiktok.com) sont acceptés.'
    );
  }

  if (host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com')) {
    const info = extractYoutubeInfo(parsed);
    return {
      platform: 'youtube',
      source_type: info.sourceType,
      external_id: info.externalId,
      canonical_url: parsed.toString(),
      embed_url: info.embedUrl,
      limitation_note: info.limitationNote,
    };
  }

  const info = extractTiktokInfo(parsed);
  return {
    platform: 'tiktok',
    source_type: info.sourceType,
    external_id: info.externalId,
    canonical_url: parsed.toString(),
    embed_url: info.embedUrl,
    limitation_note: info.limitationNote,
  };
}

export function validateWatchProgress(
  progressSeconds: number | null,
  durationSeconds: number | null
): string | null {
  if ((progressSeconds ?? 0) < 0 || (durationSeconds ?? 0) < 0) {
    return 'La progression et la durée doivent être positives.';
  }
  if (
    progressSeconds !== null &&
    durationSeconds !== null &&
    durationSeconds > 0 &&
    progressSeconds > durationSeconds
  ) {
    return 'La progression ne peut pas dépasser la durée.';
  }
  return null;
}

export function inferSourceTypeFromUrl(rawUrl: string): SourceType {
  try {
    return normalizeSourceUrl(rawUrl).source_type;
  } catch {
    return 'video';
  }
}

export function getYoutubeThumbnail(externalId: string, sourceType: SourceType): string | null {
  if (sourceType !== 'video' || !externalId) return null;
  return `https://i.ytimg.com/vi/${encodeURIComponent(externalId)}/hqdefault.jpg`;
}
