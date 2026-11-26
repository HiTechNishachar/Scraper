(() => {
  const browserApi = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;

  function detectPlatform(url) {
    try {
      const host = new URL(url).hostname.toLowerCase();
      if (host.includes('x.com') || host.includes('twitter.com') || host.includes('t.co')) return 'X';
      if (host.includes('linkedin.com') || host.includes('lnkd.in')) return 'LinkedIn';
    } catch {}
    return 'Unknown';
  }

  function extractX(doc, url) {
    const userEl = doc.querySelector('[data-testid="User-Name"]');
    if (!userEl) return { pending: true, reason: 'Waiting for X username element' };

    const group = doc.querySelector('article [role="group"]') || doc.querySelector('[role="group"]');
    if (!group) return { pending: true, reason: 'Waiting for X engagement bar' };

    const lines = userEl.innerText.split('\n').map(s => s.trim()).filter(Boolean);
    const name = lines[0] || 'Unknown';
    const handleLine = lines.find(s => s.startsWith('@')) || lines.find(s => s.includes('@')) || '';
    const handle = handleLine ? handleLine.replace(/^@/, '').trim() : 'Unknown';

    let likes = '0', comments = '0', reposts = '0', views = '0';

    const label = group.getAttribute('aria-label') || '';
    if (label) {
      const likesM = label.match(/([\d,.]+[KkMm]?)\s+like/i);
      const repliesM = label.match(/([\d,.]+[KkMm]?)\s+repl/i);
      const repostsM = label.match(/([\d,.]+[KkMm]?)\s+(?:repost|retweet)/i);
      const viewsM = label.match(/([\d,.]+[KkMm]?)\s+view/i);
      if (likesM) likes = likesM[1];
      if (repliesM) comments = repliesM[1];
      if (repostsM) reposts = repostsM[1];
      if (viewsM) views = viewsM[1];
    }

    const getTestIdCount = (tid) => {
      const el = doc.querySelector(`article [data-testid="${tid}"]`) || doc.querySelector(`[data-testid="${tid}"]`);
      const txt = el?.innerText?.trim();
      return txt && /^[\d,.]+[KkMm]?$/.test(txt) ? txt : null;
    };
    if (likes === '0') likes = getTestIdCount('like') || getTestIdCount('unlike') || '0';
    if (comments === '0') comments = getTestIdCount('reply') || '0';
    if (reposts === '0') reposts = getTestIdCount('retweet') || getTestIdCount('unretweet') || '0';

    return { platform: 'X', url, name, handle, likes, comments, reposts, views, isError: false };
  }

  const GENERIC_LI_NAMES = new Set([
    'post', 'feed', 'linkedin', 'activity', 'update', 'home', 'notifications',
    'profile', 'view', 'unknown', 'article', 'pulse', 'posts', 'follow', 'following',
    'connect', 'message', 'more', '1st', '2nd', '3rd', '3rd+', 'promoted'
  ]);

  function cleanLinkedInName(raw) {
    if (!raw) return '';
    const lines = String(raw).split('\n').map(l => l.trim()).filter(Boolean);
    for (const line of lines) {
      let s = line
        .replace(/^View profile for\s+/i, '')
        .replace(/^View\s+/i, '')
        .replace(/^(?:Profile\s+)?photo\s+of\s+/i, '')
        .replace(/[’']s\s+(?:profile|graphic link|photo)$/i, '')
        .replace(/\s+on LinkedIn.*$/i, '')
        .replace(/\s*\|\s*Feed.*$/i, '')
        .replace(/\s*\|\s*LinkedIn.*$/i, '')
        .replace(/\s*•\s*(1st|2nd|3rd\+?|Following|Follow).*$/i, '')
        .replace(/\s*\(.*?\)\s*$/, '')
        .trim();
      if (!s || s.length < 2 || s.length > 80) continue;
      if (GENERIC_LI_NAMES.has(s.toLowerCase())) continue;
      if (/^[\d,.]+\s*(followers?|connections?|reactions?|comments?|reposts?|[KkMm])$/i.test(s)) continue;
      if (/^\(\d+\)\s*(post|feed|linkedin)/i.test(s)) continue;
      if (/^\d+[hdwmyo]+$/i.test(s)) continue; // timestamps like 2d, 5h, 1w
      return s;
    }
    return '';
  }

  function extractLinkedInJsonLdAuthor(doc) {
    const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
    for (const sc of scripts) {
      try {
        const data = JSON.parse(sc.textContent || '{}');
        const items = Array.isArray(data) ? data : [data];
        for (const item of items) {
          const author = item?.author;
          if (typeof author === 'string') {
            const c = cleanLinkedInName(author);
            if (c) return c;
          } else if (author && typeof author === 'object') {
            const c = cleanLinkedInName(author.name || author.alternateName);
            if (c) return c;
          }
        }
      } catch {}
    }
    return '';
  }

  function extractLinkedIn(doc, url) {
    const root = doc.querySelector('main, article') || doc.body;
    const allProfileLinks = Array.from(root.querySelectorAll('a[href*="/in/"], a[href*="/company/"]'));
    if (allProfileLinks.length === 0) {
      return { pending: true, reason: 'Waiting for LinkedIn profile link' };
    }

    const primaryLink =
      root.querySelector('a[data-tracking-control-name*="feed-actor-name"]') ||
      root.querySelector('.update-components-actor__meta-link') ||
      root.querySelector('.update-components-actor__container-link') ||
      root.querySelector('a[data-tracking-control-name*="feed-actor-image"]') ||
      allProfileLinks[0];

    const handle = primaryLink.href.match(/(?:in|company)\/([^/?#]+)/)?.[1] || 'N/A';

    // 1. Try JSON-LD first
    let name = extractLinkedInJsonLdAuthor(doc);

    // 2. Scan ALL <a> elements that point to this exact handle (catches text link even when first link is avatar image)
    if (!name && handle !== 'N/A') {
      const matchingLinks = allProfileLinks.filter(a => a.href.includes(`/${handle}`));
      for (const link of matchingLinks) {
        const cands = [
          link.querySelector('span[aria-hidden="true"]')?.innerText,
          link.innerText,
          link.getAttribute('aria-label'),
          link.querySelector('img[alt]')?.getAttribute('alt')
        ];
        for (const c of cands) {
          const cleaned = cleanLinkedInName(c);
          if (cleaned) {
            name = cleaned;
            break;
          }
        }
        if (name) break;
      }
    }

    // 3. Fallback: known LinkedIn actor-name selectors & meta tags
    if (!name) {
      const extraCands = [
        root.querySelector('.update-components-actor__title span[aria-hidden="true"]')?.innerText,
        root.querySelector('.update-components-actor__name span[aria-hidden="true"]')?.innerText,
        root.querySelector('.update-components-actor__name, .feed-shared-actor__name')?.innerText,
        root.querySelector('[data-test-id*="actor-name"]')?.innerText,
        doc.querySelector('meta[property="og:title"]')?.getAttribute('content'),
        doc.querySelector('meta[name="twitter:title"]')?.getAttribute('content')
      ];
      for (const c of extraCands) {
        const cleaned = cleanLinkedInName(c);
        if (cleaned) {
          name = cleaned;
          break;
        }
      }
    }

    if (!name) name = 'Unknown';

    const cleanNum = (s) => {
      if (!s) return null;
      const m = String(s).match(/[\d,.]+[KkMm]?/);
      return m ? m[0] : null;
    };

    const reactEl = root.querySelector('[data-num-reactions], [data-test-id="social-actions__reactions"], .social-details-social-counts__reactions-count');
    const reactBtn = root.querySelector('button[aria-label*="reaction" i], button[aria-label*="Reaction button state"]');
    const likes =
      reactEl?.getAttribute('data-num-reactions') ||
      cleanNum(reactEl?.textContent) ||
      cleanNum(reactBtn?.getAttribute('aria-label')) ||
      cleanNum(reactBtn?.textContent) ||
      '0';

    const commentEl = root.querySelector('[data-num-comments], [data-test-id="social-actions__comments"], button[aria-label*="comment" i]');
    const comments =
      commentEl?.getAttribute('data-num-comments') ||
      cleanNum(commentEl?.getAttribute('aria-label')) ||
      cleanNum(commentEl?.textContent) ||
      '0';

    const repostEl = root.querySelector('[data-num-reposts], [data-test-id="social-actions__reposts"], button[aria-label*="repost" i]');
    const reposts =
      repostEl?.getAttribute('data-num-reposts') ||
      cleanNum(repostEl?.getAttribute('aria-label')) ||
      cleanNum(repostEl?.textContent) ||
      '0';

    return { platform: 'LinkedIn', url, name, handle, likes, comments, reposts, views: 'N/A', isError: false };
  }

  function extractNow() {
    const url = window.location.href;
    const platform = detectPlatform(url);
    if (platform === 'X') return extractX(document, url);
    if (platform === 'LinkedIn') return extractLinkedIn(document, url);
    return { platform: 'Unknown', url, name: '', handle: '', likes: '0', comments: '0', reposts: '0', views: '0', isError: true, errorReason: 'Unsupported domain' };
  }

  browserApi.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === 'EXTRACT_METRICS') {
      sendResponse(extractNow());
      return true;
    }
  });
})();
