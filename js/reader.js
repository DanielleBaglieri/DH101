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
      'horse-wzvnhl.my.canva.site',
      'www.canva.com'
    ]);
    let cursor = 0;

    for (const match of body.matchAll(iframePattern)) {
      const markdownChunk = body.slice(cursor, match.index);
      if (markdownChunk.trim()) {
        const chunk = document.createElement('div');
        chunk.innerHTML = DOMPurify.sanitize(marked.parse(markdownChunk), {
          ADD_TAGS: ['iframe', 'audio-player'],
          ADD_ATTR: ['src', 'width', 'height', 'frameborder', 'allow', 'allowfullscreen', 'loading', 'title', 'referrerpolicy', 'label']
        });
        rendered.append(...chunk.childNodes);
      }

      const iframeTemplate = document.createElement('template');
      iframeTemplate.innerHTML = DOMPurify.sanitize(match[0], {
        ADD_TAGS: ['iframe', 'audio-player'],
        ADD_ATTR: ['src', 'width', 'height', 'frameborder', 'allow', 'allowfullscreen', 'loading', 'title', 'referrerpolicy', 'label']
      });
      const iframe = iframeTemplate.content.querySelector('iframe');
      if (iframe) {
        try {
          const rawSrc = iframe.getAttribute('src');
          if (!rawSrc) continue;
          const url = /^[a-z][a-z\d+.-]*:/i.test(rawSrc)
            ? new URL(rawSrc)
            : new URL(rawSrc, new URL(source, window.location.href));
          iframe.src = url.href;
          if ((url.protocol === 'https:' && allowedEmbedHosts.has(url.hostname)) || url.origin === window.location.origin) {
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
        ADD_TAGS: ['iframe', 'audio-player'],
        ADD_ATTR: ['src', 'width', 'height', 'frameborder', 'allow', 'allowfullscreen', 'loading', 'title', 'referrerpolicy', 'label']
      });
      rendered.append(...chunk.childNodes);
    }
    content.replaceChildren(...rendered.childNodes);
    initCustomAudioPlayers();

    function initCustomAudioPlayers() {
      content.querySelectorAll('audio-player').forEach((element) => {
        const src = element.getAttribute('src');
        const label = element.getAttribute('label') || 'Audio track';
        if (!src) return;

        const audio = document.createElement('audio');
        audio.preload = 'metadata';
        audio.src = src;

        const player = document.createElement('div');
        player.className = 'custom-audio-player';

        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'custom-audio-toggle';
        toggle.setAttribute('aria-label', `Play ${label}`);
        toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';

        const main = document.createElement('div');
        main.className = 'custom-audio-main';

        const title = document.createElement('span');
        title.className = 'custom-audio-label';
        title.textContent = label;

        const progress = document.createElement('input');
        progress.type = 'range';
        progress.className = 'custom-audio-progress';
        progress.min = '0';
        progress.max = '100';
        progress.value = '0';
        progress.setAttribute('aria-label', `Seek ${label}`);

        const time = document.createElement('span');
        time.className = 'custom-audio-time';
        time.textContent = '0:00';

        main.append(title, progress);
        player.append(toggle, main, time);
        element.replaceChildren(player);

        const formatTime = (seconds) => {
          if (!Number.isFinite(seconds)) return '0:00';
          const minutes = Math.floor(seconds / 60);
          const remaining = Math.floor(seconds % 60);
          return `${minutes}:${remaining.toString().padStart(2, '0')}`;
        };

        toggle.addEventListener('click', async () => {
          if (!audio.paused) {
            audio.pause();
            return;
          }
          content.querySelectorAll('audio').forEach((other) => {
            if (other !== audio) other.pause();
          });
          try {
            await audio.play();
          } catch {
            time.textContent = 'Unavailable';
          }
        });

        audio.addEventListener('play', () => {
          toggle.setAttribute('aria-label', `Pause ${label}`);
          toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';
        });

        audio.addEventListener('pause', () => {
          toggle.setAttribute('aria-label', `Play ${label}`);
          toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
        });

        audio.addEventListener('loadedmetadata', () => {
          time.textContent = `${formatTime(audio.currentTime)} / ${formatTime(audio.duration)}`;
        });

        audio.addEventListener('timeupdate', () => {
          if (audio.duration) progress.value = String((audio.currentTime / audio.duration) * 100);
          time.textContent = `${formatTime(audio.currentTime)} / ${formatTime(audio.duration)}`;
        });

        progress.addEventListener('input', () => {
          if (audio.duration) audio.currentTime = (Number(progress.value) / 100) * audio.duration;
        });

        audio.addEventListener('ended', () => {
          progress.value = '0';
          time.textContent = `0:00 / ${formatTime(audio.duration)}`;
        });

        element.append(audio);
      });
    }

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
