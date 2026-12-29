const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type VideoPlatform = 'instagram' | 'youtube' | 'tiktok' | 'other';

function detectPlatform(hostname: string): VideoPlatform {
  const host = hostname.toLowerCase();
  if (
    host === 'youtube.com' ||
    host.endsWith('.youtube.com') ||
    host === 'youtu.be' ||
    host === 'youtube-nocookie.com'
  ) {
    return 'youtube';
  }
  if (host === 'instagram.com' || host.endsWith('.instagram.com') || host === 'instagr.am') {
    return 'instagram';
  }
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    return 'tiktok';
  }
  return 'other';
}

function extractEmbedId(
  urlStr: string,
  platform: VideoPlatform
): { embedId: string | null; canonicalUrl: string } {
  try {
    const parsed = new URL(urlStr);
    if (platform === 'instagram') {
      const m = parsed.pathname.match(/^\/(?:share\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
      if (m && m[1] && m[2]) {
        const kind = m[1] === 'p' ? 'p' : 'reel';
        return {
          embedId: m[2],
          canonicalUrl: `https://www.instagram.com/${kind}/${m[2]}/`,
        };
      }
      return { embedId: null, canonicalUrl: urlStr };
    }

    if (platform === 'tiktok') {
      const m = parsed.pathname.match(/\/video\/(\d+)/);
      if (m && m[1]) {
        return {
          embedId: m[1],
          canonicalUrl: `${parsed.origin}${parsed.pathname}`,
        };
      }
      return { embedId: null, canonicalUrl: urlStr };
    }

    if (platform === 'youtube') {
      let videoId: string | null = null;
      if (parsed.hostname.toLowerCase() === 'youtu.be') {
        videoId = parsed.pathname.split('/').filter(Boolean)[0] || null;
      } else {
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') {
          videoId = parts[1] || null;
        } else {
          videoId = parsed.searchParams.get('v');
        }
      }
      return { embedId: videoId, canonicalUrl: urlStr };
    }

    return { embedId: null, canonicalUrl: urlStr };
  } catch {
    return { embedId: null, canonicalUrl: urlStr };
  }
}

async function fetchWithTimeout(
  url: string,
  method: 'HEAD' | 'GET',
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method,
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        ...(method === 'GET' ? { Range: 'bytes=0-0' } : {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as { url?: string };
    const rawUrl = (body?.url || '').trim();
    if (!rawUrl) {
      return new Response(JSON.stringify({ ok: false, error: 'Missing url' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let currentUrl: string;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Invalid protocol');
      }
      if (detectPlatform(parsed.hostname) === 'other') {
        return new Response(
          JSON.stringify({ ok: false, error: 'Unsupported domain' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      currentUrl = parsed.toString();
    } catch {
      return new Response(JSON.stringify({ ok: false, error: 'Invalid url' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const MAX_REDIRECTS = 6;
    let lastStatus = 0;
    let lastLocation: string | null = null;

    for (let i = 0; i < MAX_REDIRECTS; i++) {
      const curPlatform = detectPlatform(new URL(currentUrl).hostname);
      const preCheck = extractEmbedId(currentUrl, curPlatform);
      if (preCheck.embedId) {
        return new Response(
          JSON.stringify({
            ok: true,
            resolvedUrl: preCheck.canonicalUrl,
            platform: curPlatform,
            embedId: preCheck.embedId,
            status: lastStatus || 200,
            location: lastLocation,
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      let res = await fetchWithTimeout(currentUrl, 'HEAD', 5000);
      lastStatus = res.status;
      lastLocation = res.headers.get('location');

      if ((res.status === 405 || res.status === 403 || !lastLocation) && res.status >= 300) {
        // Fallback to GET with Range 0-0 when HEAD does not provide redirect
        if (!lastLocation && res.status < 400) {
          res = await fetchWithTimeout(currentUrl, 'GET', 5000);
          lastStatus = res.status;
          lastLocation = res.headers.get('location');
        }
      }

      if (res.status >= 300 && res.status < 400 && lastLocation) {
        const nextUrl = new URL(lastLocation, currentUrl).toString();
        const nextHost = new URL(nextUrl).hostname.toLowerCase();
        // If redirected to login page, stop and report
        if (nextUrl.includes('/accounts/login')) {
          return new Response(
            JSON.stringify({
              ok: false,
              reason: 'LOGIN_REQUIRED',
              status: lastStatus,
              location: nextUrl,
            }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (detectPlatform(nextHost) === 'other') {
          return new Response(
            JSON.stringify({
              ok: false,
              reason: 'UNSUPPORTED_REDIRECT_DOMAIN',
              status: lastStatus,
              location: nextUrl,
            }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        currentUrl = nextUrl;
        continue;
      }

      break;
    }

    const finalPlatform = detectPlatform(new URL(currentUrl).hostname);
    const extracted = extractEmbedId(currentUrl, finalPlatform);

    return new Response(
      JSON.stringify({
        ok: Boolean(extracted.embedId),
        resolvedUrl: extracted.canonicalUrl,
        platform: finalPlatform,
        embedId: extracted.embedId,
        status: lastStatus,
        location: lastLocation,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
