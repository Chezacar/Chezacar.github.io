(() => {
  const root = document.getElementById('zixing-agentic-research');
  if (!root) return;
  // Resolve the preference before switching the animation to its matching render.
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  const themeButtons = [...root.querySelectorAll('[data-mode]')];
  let preference = 'system';
  try { preference = localStorage.getItem('zixing-theme') || preference; } catch {}
  function applyTheme() {
    if (!themeButtons.some(button => button.dataset.mode === preference)) preference = 'system';
    const theme = preference === 'system' ? (systemTheme.matches ? 'dark' : 'light') : preference;
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#080f19' : '#f8fbfe';
    themeButtons.forEach(button => button.setAttribute('aria-pressed', button.dataset.mode === preference));
    root.dispatchEvent(new CustomEvent('themechange', {detail: theme}));
  }
  themeButtons.forEach(button => button.addEventListener('click', () => {
    preference = button.dataset.mode;
    try { localStorage.setItem('zixing-theme', preference); } catch {}
    applyTheme();
  }));
  root.querySelector('.theme-switch').hidden = false;
  systemTheme.addEventListener('change', applyTheme);
  window.addEventListener('storage', event => {
    if (event.key === 'zixing-theme' || event.key === null) {
      preference = event.newValue || 'system';
      applyTheme();
    }
  });

  const demo = root.querySelector('.agentic-demo');
  if (demo) {
    const video = demo.querySelector('video');
    const control = demo.querySelector('.agentic-demo-control');
    const stages = [...demo.querySelectorAll('[data-start]')];
    const status = demo.querySelector('[data-signal]');
    const caption = demo.querySelector('.agentic-demo-label');
    // A small illustrative policy over complete insertion plans. Each plan has
    // a fixed simulated return. The scene is pre-rendered, the chart is computed here.
    const plans = [
      { align: true, lock: true },
      { align: true, lock: false },
      { align: false, lock: false }
    ];
    const rewards = plans.map(plan => !plan.align ? -1 : plan.lock ? 1 : -0.25);
    const chart = demo.querySelector('.agentic-policy');
    const bars = [...chart.querySelectorAll('div')];
    const slider = chart.querySelector('input');
    const steps = Number(slider.max);
    const training = [];
    let logits = plans.map(() => 0);
    for (let step = 0; step <= steps; step++) {
      const weights = logits.map(Math.exp);
      const sum = weights.reduce((a, b) => a + b);
      const policy = weights.map(weight => weight / sum);
      training.push(policy);
      // Exact gradient of the expected return under a categorical softmax policy.
      const expected = policy.reduce((mean, prob, i) => mean + prob * rewards[i], 0);
      logits = logits.map((logit, i) => logit + 0.54 * policy[i] * (rewards[i] - expected));
    }
    function updatePolicy(step) {
      slider.value = step;
      slider.nextElementSibling.textContent = step + '/' + steps;
      bars.forEach((bar, i) => {
        const width = (training[step][i] * 100).toFixed(1) + '%';
        bar.querySelector('output').textContent = width;
        bar.style.setProperty('--probability', width);
      });
    }
    const updateStart = 14.15;
    const updateLength = 2.21;
    slider.addEventListener('input', () => {
      enabled = false;
      video.pause();
      const step = Number(slider.value);
      updatePolicy(step);
      video.currentTime = updateStart + (step + 0.25) * updateLength / steps;
    });
    const cues = [
      [0, 'Dual-arm assembly', 'A general agent coordinates both arms.'],
      [1.4, 'Unlock → Extract', 'One arm removes the old module.'],
      [2.8, 'Swap modules', 'The other arm brings in its replacement.'],
      [4.35, 'Trial 1 · Press directly', 'The pins hit the rim of the socket.'],
      [4.92, 'Misaligned · −1', 'The agent withdraws and rotates the module.', 'feedback'],
      [6.45, 'Trial 2 · Align only', 'The pins fit, but the spring pushes back.'],
      [7.59, 'Unlocked · −0.25', 'The module springs out without a twist.', 'memory'],
      [8.91, 'Trial 3 · Align + lock', 'Press down and turn the module 90°.'],
      [10.22, 'Secure the latch', 'The left arm tightens the retaining bolt.'],
      [12.08, 'Power restored · +1', 'The full sequence earns a positive reward.', 'success'],
      [13.7, 'Policy gradient', 'Simulated rewards guide the policy update.'],
      [16.36, 'Policy updated', 'The policy now favors aligning and locking.', 'success'],
      [17.99, 'Transfer · Rotated socket', 'The new socket faces a different direction.'],
      [20.21, 'Realign the pins', 'The agent adapts the angle before insertion.'],
      [22.14, 'Press → Twist', 'The module locks on the first try.'],
      [23.98, 'Fasten the bolt', 'The left arm adjusts to the new bolt position.'],
      [25.7, 'Power restored · +1', 'The same sequence works on a new fixture.', 'success']
    ];
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let enabled = !reducedMotion.matches;
    let inView = false;
    let activeCue;
    let position = 0;
    const updatePlayback = () => {
      if (!enabled || !inView || document.hidden) video.pause();
      else video.play().catch(() => {});
    };
    function showStage() {
      if (!video.readyState || video.seeking) return;
      position = video.currentTime;
      chart.hidden = position < 13.7 || position >= 17.55;
      if (!chart.hidden) {
        updatePolicy(Math.max(0, Math.min(steps, Math.floor((position - updateStart) * steps / updateLength))));
      }
      const cue = cues.filter(item => position >= item[0]).pop();
      if (!cue || cue === activeCue) return;
      activeCue = cue;
      status.textContent = cue[1];
      status.dataset.signal = cue[3] || 'plan';
      caption.textContent = cue[2];
      const current = stages.filter(stage => position >= Number(stage.dataset.start)).pop();
      stages.forEach(stage => {
        if (stage === current) stage.setAttribute('aria-current', 'step');
        else stage.removeAttribute('aria-current');
      });
    }
    const updateControl = () => {
      control.classList.toggle('playing', !video.paused);
      control.setAttribute('aria-label', video.paused ? 'Play animation' : 'Pause animation');
    };
    root.addEventListener('themechange', ({detail: theme}) => {
      if (video.dataset.theme === theme) return;
      if (video.readyState) position = video.currentTime;
      video.dataset.theme = theme;
      video.poster = 'media/assembly-' + theme + '.webp';
      video.preload = position > 0 ? 'auto' : 'none';
      video.src = 'media/assembly-' + theme + '.mp4';
      if (position > 0) video.currentTime = position;
      control.hidden = false;
      updatePlayback();
    });
    control.addEventListener('click', () => {
      enabled = video.paused;
      updatePlayback();
    });
    stages.forEach(stage => stage.addEventListener('click', () => {
      position = Number(stage.dataset.start) + .04;
      video.currentTime = position;
      updatePlayback();
    }));
    video.addEventListener('loadeddata', () => {
      stages[0].parentElement.hidden = false;
      showStage();
    });
    video.addEventListener('playing', updateControl);
    video.addEventListener('pause', updateControl);
    video.addEventListener('timeupdate', showStage);
    video.addEventListener('seeked', showStage);
    video.addEventListener('error', () => {
      control.hidden = true;
      stages[0].parentElement.hidden = true;
    });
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
  applyTheme();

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
