document.addEventListener('DOMContentLoaded', loadDocument);

async function loadDocument() {
  const label = document.getElementById('reader-label');
  const title = document.getElementById('reader-title');
  const subtitle = document.getElementById('reader-subtitle');
  const content = document.getElementById('reader-content');
  const related = document.getElementById('reader-related');
  const source = new URLSearchParams(window.location.search).get('source') || '';

  if (!/^(makes|reflections|pages)\/[\w-]+\.md$/.test(source)) {
    showError('This document link is not valid. Return to the portfolio and choose a document.');
    return;
  }

  try {
    const response = await fetch(source, { cache: 'no-store' });
    if (!response.ok) throw new Error('Document not found');

    const markdown = await response.text();
    const heading = markdown.match(/^#\s+(.+)\s*$/m);
    const documentTitle = heading ? heading[1].trim() : source.split('/').pop().replace(/\.md$/, '');
    const body = heading ? markdown.replace(heading[0], '').trim() : markdown;
    const folder = source.split('/')[0];
    const week = source.match(/week(\d+)/i)?.[1];

    label.textContent = folder === 'makes' ? `Week ${week} · Make` : folder === 'reflections' ? `Week ${week} · Reflection` : 'Portfolio';
    title.textContent = documentTitle;
    subtitle.textContent = folder === 'makes' ? 'Critical making notes and project documentation' : folder === 'reflections' ? 'Weekly reflection and written inquiry' : 'Portfolio statement';
    document.title = `${documentTitle} | Danielle Baglieri`;

    if (!window.marked?.parse || !window.DOMPurify?.sanitize) {
      throw new Error('The document renderer could not be loaded');
    }

    const rendered = document.createElement('div');
    const iframePattern = /<iframe\b[^>]*>[^]*?<\/iframe>|<iframe\b[^>]*\/?\s*>/gi;
    const allowedEmbedHosts = new Set([
      'embed.kumu.io',
      'www.google.com',
      'drive.google.com',
      'drive.usercontent.google.com',
      'horse-wzvnhl.my.canva.site'
    ]);
    let cursor = 0;

    for (const match of body.matchAll(iframePattern)) {
      const markdownChunk = body.slice(cursor, match.index);
      if (markdownChunk.trim()) {
        const chunk = document.createElement('div');
        chunk.innerHTML = DOMPurify.sanitize(marked.parse(markdownChunk), {
          ADD_TAGS: ['iframe'],
          ADD_ATTR: ['src', 'width', 'height', 'frameborder', 'allow', 'allowfullscreen', 'loading', 'title', 'referrerpolicy']
        });
        rendered.append(...chunk.childNodes);
      }

      const iframeTemplate = document.createElement('template');
      iframeTemplate.innerHTML = DOMPurify.sanitize(match[0], {
        ADD_TAGS: ['iframe'],
        ADD_ATTR: ['src', 'width', 'height', 'frameborder', 'allow', 'allowfullscreen', 'loading', 'title', 'referrerpolicy']
      });
      const iframe = iframeTemplate.content.querySelector('iframe');
      if (iframe) {
        try {
          const url = new URL(iframe.src);
          if (url.protocol === 'https:' && allowedEmbedHosts.has(url.hostname)) {
            rendered.append(iframe);
          }
        } catch {
          // Ignore invalid iframe URLs.
        }
      }

      cursor = match.index + match[0].length;
    }

    const finalChunk = body.slice(cursor);
    if (finalChunk.trim()) {
      const chunk = document.createElement('div');
      chunk.innerHTML = DOMPurify.sanitize(marked.parse(finalChunk), {
        ADD_TAGS: ['iframe'],
        ADD_ATTR: ['src', 'width', 'height', 'frameborder', 'allow', 'allowfullscreen', 'loading', 'title', 'referrerpolicy']
      });
      rendered.append(...chunk.childNodes);
    }
    content.replaceChildren(...rendered.childNodes);

    if (week && (folder === 'makes' || folder === 'reflections')) {
      const pairedFolder = folder === 'makes' ? 'reflections' : 'makes';
      const pairedSource = `${pairedFolder}/week${week}.md`;
      const availableMakeWeeks = new Set(['01', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13']);
      if (pairedFolder !== 'makes' || availableMakeWeeks.has(week)) {
        const link = document.createElement('a');
        link.className = 'btn btn-secondary';
        link.href = `reader.html?v=20261212&source=${encodeURIComponent(pairedSource)}`;
        link.textContent = folder === 'makes' ? 'Read the reflection' : 'View the make';
        related.append(link);
      }
    }
  } catch (error) {
    showError(error.message === 'Document not found'
      ? 'This document could not be found. Return to the portfolio to choose another.'
      : 'This document could not be displayed. Check your connection and try again.');
  }

  function showError(message) {
    label.textContent = 'Document unavailable';
    title.textContent = 'Unable to open this page';
    subtitle.textContent = '';
    content.textContent = message;
    const link = document.createElement('a');
    link.className = 'btn btn-secondary';
    link.href = 'index.html#makes';
    link.textContent = 'Back to portfolio';
    related.append(link);
  }
}
