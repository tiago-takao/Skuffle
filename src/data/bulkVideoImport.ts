import { supabase } from '../supabase';
import { TRICKS_DATA, type TrickItem } from './tricks';
import {
  getVideoEmbedInfo,
  isOpaqueShareUrl,
  resolveShareVideoUrl,
  validateAndParseVideoUrl,
  type VideoPlatform,
} from './trickVideos';

export type BulkMatchConfidence =
  | 'day_n'
  | 'name'
  | 'conflict'
  | 'choose'
  | 'duplicate'
  | 'rejected';

export interface BulkImportRow {
  rowId: string;
  rawInput: string;
  resolvedUrl: string;
  platform: VideoPlatform;
  thumbnailUrl: string | null;
  title: string | null;
  confidence: BulkMatchConfidence;
  selectedTrickId: number | null;
  dayNSuggestedTrick: TrickItem | null;
  nameSuggestedTrick: TrickItem | null;
  rejectReason: string | null;
  startInput: string;
  endInput: string;
}

const trickById = new Map<number, TrickItem>(TRICKS_DATA.map((t) => [t.id, t]));

export function normalizeTrickMatchText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Precompute normalized trick names sorted longest-first to avoid partial matches
const TRICK_NAME_INDEX: Array<{ trick: TrickItem; normalized: string }> = TRICKS_DATA.map(
  (trick) => ({
    trick,
    normalized: normalizeTrickMatchText(trick.name),
  })
)
  .filter((entry) => entry.normalized.length > 0)
  .sort((a, b) => b.normalized.length - a.normalized.length);

export function matchTrickFromTitle(title: string): {
  confidence: 'day_n' | 'name' | 'conflict' | 'choose';
  suggestedTrickId: number | null;
  dayNSuggestedTrick: TrickItem | null;
  nameSuggestedTrick: TrickItem | null;
} {
  const dayMatch = title.match(/\b(?:day|trick|dia|manobra)\s*#?\s*(\d{1,4})\b/i);
  let dayTrick: TrickItem | null = null;
  if (dayMatch && dayMatch[1]) {
    const num = Number(dayMatch[1]);
    if (num >= 1 && num <= TRICKS_DATA.length) {
      dayTrick = trickById.get(num) ?? null;
    }
  }

  // If title has "Day N / Trick Name 🛹 ...", extract the trick segment before hashtags/emojis
  const slashSegmentMatch = title.match(
    /\b(?:day|trick|dia|manobra)\s*#?\s*\d{1,4}\s*[/\-|:]\s*([^#\n\r🛹🔥💯✅🎬]+)/i
  );
  let nameTrick: TrickItem | null = null;

  if (slashSegmentMatch && slashSegmentMatch[1]) {
    const normSegment = normalizeTrickMatchText(slashSegmentMatch[1]);
    if (normSegment) {
      const exact = TRICK_NAME_INDEX.find((entry) => entry.normalized === normSegment);
      if (exact) {
        nameTrick = exact.trick;
      }
    }
  } else {
    const normTitle = ` ${normalizeTrickMatchText(title)} `;
    for (const entry of TRICK_NAME_INDEX) {
      if (normTitle.includes(` ${entry.normalized} `)) {
        nameTrick = entry.trick;
        break;
      }
    }
  }

  if (dayTrick && nameTrick) {
    if (dayTrick.id === nameTrick.id) {
      return {
        confidence: 'day_n',
        suggestedTrickId: dayTrick.id,
        dayNSuggestedTrick: dayTrick,
        nameSuggestedTrick: nameTrick,
      };
    }
    return {
      confidence: 'conflict',
      suggestedTrickId: null,
      dayNSuggestedTrick: dayTrick,
      nameSuggestedTrick: nameTrick,
    };
  }

  if (dayTrick) {
    return {
      confidence: 'day_n',
      suggestedTrickId: dayTrick.id,
      dayNSuggestedTrick: dayTrick,
      nameSuggestedTrick: null,
    };
  }

  if (nameTrick) {
    return {
      confidence: 'name',
      suggestedTrickId: nameTrick.id,
      dayNSuggestedTrick: null,
      nameSuggestedTrick: nameTrick,
    };
  }

  return {
    confidence: 'choose',
    suggestedTrickId: null,
    dayNSuggestedTrick: null,
    nameSuggestedTrick: null,
  };
}

export function parseBulkLinksInput(rawText: string): string[] {
  return rawText
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

async function fetchYoutubeOEmbed(
  videoUrl: string
): Promise<{ title: string | null; thumbnailUrl: string | null }> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(videoUrl)}&format=json`
    );
    if (!res.ok) return { title: null, thumbnailUrl: null };
    const json = (await res.json()) as {
      title?: string;
      thumbnail_url?: string;
    };
    return {
      title: typeof json.title === 'string' ? json.title : null,
      thumbnailUrl: typeof json.thumbnail_url === 'string' ? json.thumbnail_url : null,
    };
  } catch {
    return { title: null, thumbnailUrl: null };
  }
}

export function normalizeUrlForDuplicateCheck(urlStr: string): string {
  try {
    const u = new URL(urlStr.trim());
    return `${u.hostname.replace(/^www\./i, '').toLowerCase()}${u.pathname.replace(/\/+$/, '')}${u.search}`;
  } catch {
    return urlStr.trim().toLowerCase();
  }
}

export async function analyzeBulkLinks(
  links: string[],
  existingProofUrlsByTrick: Map<number, string>,
  onProgress?: (done: number, total: number) => void
): Promise<BulkImportRow[]> {
  const results: BulkImportRow[] = new Array(links.length);
  const existingByUrlAndTrick = new Set<string>();
  for (const [trickId, url] of existingProofUrlsByTrick.entries()) {
    existingByUrlAndTrick.add(`${trickId}:${normalizeUrlForDuplicateCheck(url)}`);
  }

  let completed = 0;
  const CONCURRENCY = 5;

  async function processOne(index: number) {
    const rawInput = links[index];
    const rowId = `bulk_${index}_${Date.now()}`;

    let url: string;
    let platform: VideoPlatform;
    try {
      const parsed = validateAndParseVideoUrl(rawInput);
      url = parsed.url;
      platform = parsed.platform;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      results[index] = {
        rowId,
        rawInput,
        resolvedUrl: rawInput,
        platform: 'other',
        thumbnailUrl: null,
        title: null,
        confidence: 'rejected',
        selectedTrickId: null,
        dayNSuggestedTrick: null,
        nameSuggestedTrick: null,
        rejectReason:
          msg === 'INSTAGRAM_STORY_NOT_ALLOWED' ? 'STORY_NOT_ALLOWED' : 'INVALID_URL',
        startInput: '',
        endInput: '',
      };
      completed++;
      onProgress?.(completed, links.length);
      return;
    }

    if (isOpaqueShareUrl(url, platform)) {
      const resolved = await resolveShareVideoUrl(url);
      if (resolved) {
        url = resolved.resolvedUrl;
        platform = resolved.platform;
      }
    }

    const embedInfo = getVideoEmbedInfo(url, platform);
    let thumbnailUrl = embedInfo.thumbnailUrl;
    let title: string | null = null;
    let confidence: BulkMatchConfidence = 'choose';
    let selectedTrickId: number | null = null;
    let dayNSuggestedTrick: TrickItem | null = null;
    let nameSuggestedTrick: TrickItem | null = null;

    if (platform === 'youtube') {
      const oembed = await fetchYoutubeOEmbed(url);
      title = oembed.title;
      if (!thumbnailUrl && oembed.thumbnailUrl) {
        thumbnailUrl = oembed.thumbnailUrl;
      }
      if (title) {
        const matched = matchTrickFromTitle(title);
        confidence = matched.confidence;
        selectedTrickId = matched.suggestedTrickId;
        dayNSuggestedTrick = matched.dayNSuggestedTrick;
        nameSuggestedTrick = matched.nameSuggestedTrick;
      }
    }

    if (
      selectedTrickId !== null &&
      existingByUrlAndTrick.has(`${selectedTrickId}:${normalizeUrlForDuplicateCheck(url)}`)
    ) {
      confidence = 'duplicate';
    }

    results[index] = {
      rowId,
      rawInput,
      resolvedUrl: url,
      platform,
      thumbnailUrl,
      title,
      confidence,
      selectedTrickId,
      dayNSuggestedTrick,
      nameSuggestedTrick,
      rejectReason: null,
      startInput: '',
      endInput: '',
    };
    completed++;
    onProgress?.(completed, links.length);
  }

  let cursor = 0;
  async function worker() {
    while (cursor < links.length) {
      const idx = cursor++;
      await processOne(idx);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, links.length) }, () => worker())
  );

  return results;
}

export async function sendBulkImportGroupedEmail(
  items: Array<{
    trickName: string;
    trickStance: string;
    effectiveLevel: number;
    videoUrl: string;
    startSeconds: number | null;
    endSeconds: number | null;
  }>
): Promise<void> {
  if (items.length === 0) return;
  try {
    await supabase.functions.invoke('notify-new-video', {
      body: { batchItems: items },
    });
  } catch {
    // Non-blocking
  }
}
