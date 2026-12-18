(() => {
  const root = document.getElementById('zixing-agentic-research');
  if (!root) return;
  // Play the example only while it is visible. Explicit pause overrides autoplay.
  const demo = root.querySelector('.agentic-demo');
  if (demo) {
    const video = demo.querySelector('video');
    const control = demo.querySelector('button');
    const stages = [...demo.querySelectorAll('[data-start]')];
    const segments = stages.map((stage) => {
      const segment = document.createElement('i');
      stage.parentElement.append(segment);
      return segment;
    });
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let enabled = !reducedMotion.matches;
    let inView = false;

    const updatePlayback = () => {
      if (!enabled || !inView || document.hidden) video.pause();
      else video.play().catch(() => {}); // The poster and play button remain available.
    };
    const showStage = () => {
      const current = stages.filter((stage) => video.currentTime >= Number(stage.dataset.start)).pop();
      stages.forEach((stage, i) => {
        stage.hidden = stage !== current;
        segments[i].classList.toggle('active', stage === current);
      });
    };
    const updateControl = () => {
      control.classList.toggle('playing', !video.paused);
      control.setAttribute('aria-label', video.paused ? 'Play animation' : 'Pause animation');
    };

    control.hidden = false;
    control.addEventListener('click', () => {
      enabled = video.paused;
      updatePlayback();
    });
    video.addEventListener('playing', () => {
      demo.classList.add('started');
      showStage();
      updateControl();
    });
    video.addEventListener('pause', updateControl);
    video.addEventListener('timeupdate', showStage);
    video.addEventListener('error', () => { control.hidden = true; });
    reducedMotion.addEventListener('change', () => {
      enabled = !reducedMotion.matches;
      updatePlayback();
    });
    document.addEventListener('visibilitychange', updatePlayback);
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      updatePlayback();
    }).observe(demo);
  }

  const filters = root.querySelectorAll('[data-agentic-filter]');
  const papers = root.querySelectorAll('[data-agentic-tags]');
  const sections = [...root.querySelectorAll('[data-agentic-publication-section]')].map((section) => ({
    element: section,
    itemLabel: section.dataset.agenticItemLabel,
    papers: [...section.querySelectorAll('[data-agentic-tags]')],
    latestPapers: [...section.querySelectorAll('.agentic-latest-grid [data-agentic-tags]')],
    morePapers: [...section.querySelectorAll('[data-agentic-more-panel] [data-agentic-tags]')],
    count: section.querySelector('[data-agentic-count]'),
    empty: section.querySelector('[data-agentic-empty]'),
    more: section.querySelector('[data-agentic-more]'),
    moreToggle: section.querySelector('[data-agentic-more-toggle]'),
    morePanel: section.querySelector('[data-agentic-more-panel]'),
    moreLabel: section.querySelector('[data-agentic-more-label]'),
    moreCount: section.querySelector('[data-agentic-more-count]'),
  }));
  const paperDialog = root.querySelector('[data-agentic-paper-dialog]');
  const dialogClose = root.querySelector('[data-agentic-dialog-close]');
  const dialogTags = root.querySelector('[data-agentic-dialog-tags]');
  const dialogYear = root.querySelector('[data-agentic-dialog-year]');
  const dialogTitle = root.querySelector('[data-agentic-dialog-title]');
  const dialogAuthors = root.querySelector('[data-agentic-dialog-authors]');
  const dialogAbstract = root.querySelector('[data-agentic-dialog-abstract]');
  const dialogLink = root.querySelector('[data-agentic-dialog-link]');
  const dialogLinkLabel = root.querySelector('[data-agentic-dialog-link-label]');
  const dialogRelatedLink = root.querySelector('[data-agentic-dialog-related-link]');
  const dialogRelatedLabel = root.querySelector('[data-agentic-dialog-related-label]');
  let lastDialogTrigger = null;

  const publicationLabel = (value, label) => `${value} ${label}${value === 1 ? '' : 's'}`;

  const setMoreOpen = (section, open) => {
    const { moreToggle, morePanel, moreLabel, itemLabel } = section;
    if (!moreToggle || !morePanel) return;
    moreToggle.setAttribute('aria-expanded', String(open));
    morePanel.hidden = !open;
    if (moreLabel) moreLabel.textContent = open ? `Hide older ${itemLabel}s` : `More ${itemLabel}s`;
  };

  sections.forEach((section) => {
    if (section.moreToggle) {
      section.moreToggle.addEventListener('click', () => {
        setMoreOpen(section, section.moreToggle.getAttribute('aria-expanded') !== 'true');
      });
    }
  });

  if (paperDialog && typeof paperDialog.showModal === 'function') {
    papers.forEach((paper, index) => {
      const heading = paper.querySelector('h3');
      const tags = paper.querySelector('.agentic-paper-tags');
      const year = paper.querySelector('.agentic-paper-year');
      const authors = paper.querySelector('.agentic-authors');
      const abstract = paper.querySelector('.agentic-abstract');
      const link = paper.querySelector('.agentic-paper-link');
      if (!heading || !authors || !abstract || !link) return;

      const title = heading.textContent.trim();
      const fullAuthors = authors.innerHTML;
      // Only collapse explicitly grouped names. Keep co-first authors and Z. Lei visible.
      const extraAuthors = [...authors.querySelectorAll('.agentic-extra-authors')];
      if (extraAuthors.length) {
        const groups = extraAuthors.map((group) => group.textContent);
        const toggle = document.createElement('button');
        authors.id = `agentic-authors-${index}`;
        toggle.className = 'agentic-author-toggle';
        toggle.type = 'button';
        toggle.setAttribute('aria-controls', authors.id);
        const showAll = (expanded) => {
          extraAuthors.forEach((group, i) => {
            group.textContent = expanded ? groups[i] : '…';
          });
          toggle.setAttribute('aria-expanded', String(expanded));
          toggle.textContent = expanded ? 'Show fewer authors' : `Show all ${authors.dataset.authorCount} authors`;
        };
        showAll(false);
        toggle.addEventListener('click', () => showAll(toggle.getAttribute('aria-expanded') !== 'true'));
        authors.after(toggle);
      }

      const trigger = document.createElement('button');
      trigger.className = 'agentic-paper-title-trigger';
      trigger.type = 'button';
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-label', `Open details for ${title}`);
      trigger.textContent = title;
      heading.textContent = '';
      heading.append(trigger);

      trigger.addEventListener('click', () => {
        lastDialogTrigger = trigger;
        dialogTags.innerHTML = tags ? tags.innerHTML : '';
        dialogYear.textContent = year ? year.textContent : '';
        dialogTitle.textContent = title;
        dialogAuthors.innerHTML = fullAuthors;
        dialogAbstract.textContent = abstract.textContent;
        dialogLink.href = link.href;
        const isArxiv = new URL(link.href).hostname.endsWith('arxiv.org');
        dialogLinkLabel.textContent = isArxiv ? 'arXiv' : 'Paper';
        dialogLink.setAttribute('aria-label', `${isArxiv ? 'Open on arXiv' : 'Open paper'}: ${title}`);
        const relatedUrl = paper.dataset.agenticRelatedUrl;
        const relatedLabel = paper.dataset.agenticRelatedLabel || 'Related link';
        if (dialogRelatedLink && dialogRelatedLabel) {
          dialogRelatedLink.hidden = !relatedUrl;
          dialogRelatedLabel.textContent = relatedLabel;
          if (relatedUrl) {
            dialogRelatedLink.href = relatedUrl;
            dialogRelatedLink.setAttribute('aria-label', `Open ${relatedLabel}: ${title}`);
          } else {
            dialogRelatedLink.removeAttribute('href');
            dialogRelatedLink.removeAttribute('aria-label');
          }
        }
        document.documentElement.classList.add('agentic-dialog-open');
        paperDialog.showModal();
      });
    });

    dialogClose.addEventListener('click', () => paperDialog.close());
    paperDialog.addEventListener('click', (event) => {
      if (event.target === paperDialog) paperDialog.close();
    });
    paperDialog.addEventListener('close', () => {
      document.documentElement.classList.remove('agentic-dialog-open');
      if (lastDialogTrigger) lastDialogTrigger.focus({ preventScroll: true });
    });
    root.classList.add('agentic-modal-ready');
  }

  filters.forEach((filter) => {
    filter.addEventListener('click', () => {
      const selected = filter.dataset.agenticFilter;

      filters.forEach((item) => item.setAttribute('aria-pressed', String(item === filter)));
      papers.forEach((paper) => {
        const tags = paper.dataset.agenticTags.split(',');
        const show = selected === 'all' || tags.includes(selected);
        paper.hidden = !show;
      });

      sections.forEach((section) => {
        const visible = section.papers.filter((paper) => !paper.hidden).length;
        const visibleLatest = section.latestPapers.filter((paper) => !paper.hidden).length;
        const visibleMore = section.morePapers.filter((paper) => !paper.hidden).length;

        section.count.textContent = publicationLabel(visible, section.itemLabel);
        section.empty.hidden = visible > 0;
        section.element.querySelector('.agentic-latest-grid').hidden = visibleLatest === 0;
        if (section.moreCount) section.moreCount.textContent = publicationLabel(visibleMore, section.itemLabel);
        if (section.more) section.more.hidden = visibleMore === 0;
        setMoreOpen(section, visibleMore > 0);
      });
      const firstMatch = sections.find((section) => section.papers.some((paper) => !paper.hidden));
      if (firstMatch) firstMatch.element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
})();
