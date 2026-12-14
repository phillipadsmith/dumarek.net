// dumarek-audio: serves MP3s from the R2 bucket to dumarek.net's players only.
//
// Rules, in order:
//  1. GET/HEAD only, and only files that look like "name-hash.mp3".
//  2. Known AI / scraper user agents are refused.
//  3. The request must come from an allowed site (Referer or Origin).
//  4. If the browser says what the request is for (Sec-Fetch-Dest), it must
//     be media: opening the URL in a tab ("document") is refused.
//  5. Range requests are supported, so seeking works.
// Every response says "don't index, don't train" (X-Robots-Tag).
//
// This stops bulk scraping and casual hotlinking. It is not DRM: someone who
// fakes the headers by hand, or records their speakers, can still get audio.

const FILE_RE = /^[a-z0-9][a-z0-9-]{0,120}\.mp3$/;

const BLOCKED_UA =
  /(gptbot|chatgpt|oai-searchbot|claudebot|claude-web|anthropic|ccbot|google-extended|googleother|applebot-extended|bytespider|meta-externalagent|facebookbot|perplexity|cohere|amazonbot|diffbot|omgili|youbot|ai2bot|img2dataset|petalbot|scrapy|python-requests|python-urllib|aiohttp|httpx|go-http-client|wget|curl|libwww|okhttp|headlesschrome|phantomjs)/i;

// Apple's media stack (lock screen, AirPlay) sometimes fetches without a Referer.
const APPLE_MEDIA_UA = /AppleCoreMedia/;

const ROBOTS = 'noindex, nofollow, noarchive, nosnippet, noai, noimageai';

function deny(status = 403) {
  return new Response(status === 404 ? 'Not found' : 'Forbidden', {
    status,
    headers: { 'X-Robots-Tag': ROBOTS, 'Cache-Control': 'no-store' },
  });
}

function fromAllowedSite(request, allowed) {
  for (const h of ['Origin', 'Referer']) {
    const v = request.headers.get(h);
    if (!v) continue;
    try {
      if (allowed.includes(new URL(v).origin)) return true;
    } catch {
      /* malformed header */
    }
  }
  return false;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/robots.txt') {
      return new Response('User-agent: *\nDisallow: /\n', {
        headers: { 'Content-Type': 'text/plain', 'X-Robots-Tag': ROBOTS },
      });
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') return deny(405);

    const key = decodeURIComponent(url.pathname.slice(1));
    if (!FILE_RE.test(key)) return deny(404);

    const ua = request.headers.get('User-Agent') || '';
    if (!ua || BLOCKED_UA.test(ua)) return deny();

    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const appleMedia = APPLE_MEDIA_UA.test(ua) && !request.headers.get('Referer');
    if (!appleMedia && !fromAllowedSite(request, allowed)) return deny();

    const dest = request.headers.get('Sec-Fetch-Dest');
    if (dest && !['audio', 'video', 'empty'].includes(dest)) return deny();

    const object = await env.AUDIO.get(key, { range: request.headers, onlyIf: request.headers });
    if (object === null) return deny(404);

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('ETag', object.httpEtag);
    headers.set('Content-Type', 'audio/mpeg');
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Content-Disposition', 'inline');
    // File names contain a content hash, so a file never changes in place.
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    headers.set('X-Robots-Tag', ROBOTS);
    headers.set('Vary', 'Origin, Referer');

    // onlyIf matched (e.g. If-None-Match): no body.
    if (!('body' in object)) return new Response(null, { status: 304, headers });

    let status = 200;
    if (object.range && request.headers.has('Range')) {
      const { offset = 0, length = object.size - offset } = object.range;
      headers.set('Content-Range', `bytes ${offset}-${offset + length - 1}/${object.size}`);
      headers.set('Content-Length', String(length));
      status = 206;
    } else {
      headers.set('Content-Length', String(object.size));
    }

    return new Response(request.method === 'HEAD' ? null : object.body, { status, headers });
  },
};
