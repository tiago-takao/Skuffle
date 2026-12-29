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

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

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
        'User-Agent': MOBILE_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function extractUrlFromHtml(html: string): string | null {
  const patterns = [
    /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i,
    /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i,
    /<meta[^>]+property=["']og:url["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:url["']/i,
    /(https?:\/\/(?:www\.)?instagram\.com\/(?:p|reel|reels|tv)\/[A-Za-z0-9_-]+)/i,
    /(https?:\/\/(?:www\.)?tiktok\.com\/@[^/"'\s]+\/video\/\d+)/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m && m[1]) {
      return m[1].replace(/&amp;/g, '&');
    }
  }
  return null;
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

      if (!lastLocation) {
        // Fallback to GET when HEAD doesn't return a 3xx redirect (e.g. 200 HTML, 403, 405)
        res = await fetchWithTimeout(currentUrl, 'GET', 5000);
        lastStatus = res.status;
        lastLocation = res.headers.get('location');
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

      // If 200 HTML returned without redirect, search canonical / og:url inside HTML
      const contentType = res.headers.get('content-type') || '';
      if (res.status >= 200 && res.status < 300 && contentType.includes('text/html')) {
        const rawHtml = (await res.text()).slice(0, 150000);
        const metaUrl = extractUrlFromHtml(rawHtml);
        if (metaUrl) {
          const metaPlatform = detectPlatform(new URL(metaUrl).hostname);
          const metaExtracted = extractEmbedId(metaUrl, metaPlatform);
          if (metaExtracted.embedId) {
            return new Response(
              JSON.stringify({
                ok: true,
                resolvedUrl: metaExtracted.canonicalUrl,
                platform: metaPlatform,
                embedId: metaExtracted.embedId,
                status: lastStatus,
                location: metaUrl,
                source: 'html_meta',
              }),
              { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        }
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
