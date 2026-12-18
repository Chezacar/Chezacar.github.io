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
    // Illustrative event-level model. The 3D motion is choreographed, not robot telemetry.
    const plans = [
      { align: true, lock: true },
      { align: true, lock: false },
      { align: false, lock: false }
    ];
    function simulate(plan, socket) {
      const error = plan.align ? socket.sensorError : socket.offset;
      const seated = Math.abs(error) <= socket.clearance;
      const locked = seated && plan.lock && socket.torque >= socket.resistance;
      return { error, contact: !seated, seated, rebound: seated && !locked, locked };
    }
    const fixture = { offset: 90, sensorError: 0, clearance: 5, torque: 1, resistance: .8 };
    const failures = [simulate(plans[2], fixture), simulate(plans[1], fixture)];
    // Rule-based diagnosis maps failed contact and lost retention to reward terms.
    function designReward(traces) {
      const jam = traces.some(row => row.contact && Math.abs(row.error) > fixture.clearance);
      const slip = traces.some(row => row.seated && row.rebound);
      return { contact: jam ? -1 : 0, seated: jam ? .25 : 0, rebound: slip ? -.5 : 0, locked: slip ? .75 : 0 };
    }
    const terms = designReward(failures);
    const reward = events => Object.entries(terms).reduce((r, [event, value]) => r + (events[event] ? value : 0), 0);
    const chart = demo.querySelector('.agentic-policy');
    const bars = [...chart.querySelectorAll('div')];
    const slider = chart.querySelector('input');
    const steps = Number(slider.max);
    const diagnosis = demo.querySelector('.agentic-diagnosis');
    const design = demo.querySelector('.agentic-rewards');
    const rules = [...design.querySelectorAll('span')];
    Object.values(terms).forEach((value, i) => {
      rules[i].querySelector('b').textContent = (value > 0 ? '+' : '−') + Math.abs(value);
      rules[i].classList.toggle('positive', value > 0);
    });

    // Reproducible domain randomization. Average returns over increasingly large batches,
    // then take the exact categorical policy gradient for those mean returns.
    let seed = 1729;
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const training = [];
    let logits = plans.map(() => 0);
    function trainTo(step) {
      while (training.length <= step) {
        const i = training.length;
        const batch = i < 2 ? 1 : i < 6 ? 4 : i < 9 ? 16 : i < 12 ? 64 : 256;
        const weights = logits.map(Math.exp);
        const total = weights.reduce((a, b) => a + b);
        const policy = weights.map(w => w / total);
        training.push({ policy, batch });
        if (i === steps) break;
        const returns = plans.map(() => 0);
        for (let j = 0; j < batch; j++) {
          const socket = {
            offset: random() * 180 - 90,
            sensorError: random() * 8 - 4,
            clearance: 3 + 4 * random(),
            torque: 1,
            resistance: .62 + .4 * random()
          };
          plans.forEach((plan, k) => { returns[k] += reward(simulate(plan, socket)) / batch; });
        }
        const mean = policy.reduce((r, p, k) => r + p * returns[k], 0);
        logits = logits.map((logit, k) => logit + .54 * policy[k] * (returns[k] - mean));
      }
      return training[step];
    }
    const updateStart = 18.58;
    const updateLength = 5.35;
    function updatePolicy(step) {
      const { policy, batch } = trainTo(step);
      slider.value = step;
      slider.nextElementSibling.textContent = step + '/' + steps;
      bars.forEach((bar, i) => {
        const width = (policy[i] * 100).toFixed(1) + '%';
        bar.querySelector('output').textContent = width;
        bar.style.setProperty('--probability', width);
      });
      status.textContent = 'Scaling RL · ' + batch + (batch === 1 ? ' simulation' : ' simulations');
    }
    slider.addEventListener('input', () => {
      enabled = false;
      video.pause();
      const step = Number(slider.value);
      updatePolicy(step);
      video.currentTime = updateStart + (step + .25) * updateLength / steps;
    });
    function validatePolicy() {
      const {policy} = trainTo(steps);
      const chosen = plans[policy.indexOf(Math.max(...policy))];
      return simulate(chosen, { ...fixture, offset: 32 }).locked;
    }
    const cues = [
      [0, 'Coordinate both arms', 'Replace the module and restore power.'],
      [2.55, 'Inspect the insertion', 'Check pin alignment and insertion depth.'],
      [4.81, 'Fault 01 · Rim contact', 'The pins hit the rim. Rotate them 90°.', 'feedback'],
      [6.82, 'Retry after alignment', 'The pins now slide into the slots.'],
      [8.34, 'Fault 02 · Spring-back', 'The module rebounds. The latch never locked.', 'feedback'],
      [9.5, 'Real2Sim · Build a twin', 'Reconstruct the socket and replay both faults.'],
      [11.75, 'Real2Sim · Check the twin', 'Both faults recur in simulation.'],
      [13.5, 'Design the reward', 'Penalize contact and reward full insertion.'],
      [15.64, 'Add a retention test', 'Penalize rebound. Reward a secure lock.'],
      [18.3, 'Scaling RL', 'Vary the angle, clearance and latch resistance.'],
      [21.63, 'Scaling RL', 'Higher rewards favor the twist-lock plan.'],
      [24.7, 'Sim2Real · Deploy policy', 'Send the validated plan to both arms.'],
      [26.88, 'Execute on the robot', 'The socket is now rotated by 32°.'],
      [29.28, 'Align before pressing', 'Adjust the wrist to the new socket angle.'],
      [31.26, 'Engage the lock', 'Press down and turn the module 90°.'],
      [32.85, 'Tighten the bolt', 'The left arm secures the retaining bolt.'],
      [34.36, 'Verify · Power restored', 'The arms confirm the module stayed locked.', 'success']
    ];
    // The agent remains in view throughout. Pulses reverse when the robot reports a fault.
    const canvas = demo.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const points = Array.from({ length: 27 }, (_, i) => {
      const y = (i + .5) / 13.5 - 1;
      const r = Math.sqrt(1 - y * y);
      return [r * Math.cos(i * 2.4), y, r * Math.sin(i * 2.4)];
    });
    function drawAgent(time) {
      const dark = document.documentElement.dataset.theme === 'dark';
      const accent = dark ? '#6ce9ff' : '#006489';
      const returnSignal = (time >= 4.81 && time < 6.82) || (time >= 8.34 && time < 9.5);
      const deployment = time >= 24.7 && time < 27.3;
      const signal = returnSignal ? (dark ? '#ff8d70' : '#c94219') :
        (deployment || time >= 34.36) ? (dark ? '#49f6b6' : '#00805f') : accent;
      ctx.clearRect(0, 0, 1080, 900);
      const dot = (x, y, r, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fill();
      };
      const x0 = 98, y0 = 83;
      const network = points.map(([x, y, z]) => {
        const angle = time * Math.PI / 3;
        return [x0 + 45 * (x * Math.cos(angle) - z * Math.sin(angle)), y0 + 45 * y, z * Math.cos(angle) + x * Math.sin(angle)];
      });
      const light = ctx.createRadialGradient(x0, y0, 0, x0, y0, 77);
      light.addColorStop(0, accent + '65');
      light.addColorStop(1, accent + '00');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, 180, 165);
      ctx.lineWidth = 1.5;
      network.forEach(([x, y, z], i) => {
        ctx.beginPath();
        network.slice(i + 1).forEach(([a, b, c]) => {
          if (Math.hypot(a - x, b - y, (c - z) * 45) < 43) {
            ctx.moveTo(x, y);
            ctx.lineTo(a, b);
          }
        });
        ctx.strokeStyle = accent + (z < 0 ? '63' : 'c0');
        ctx.stroke();
        dot(x, y, 3.4 + z * 1.7, accent);
      });
      const angle = time * Math.PI;
      ctx.strokeStyle = signal;
      ctx.lineWidth = 2.7;
      ctx.beginPath();
      ctx.arc(x0, y0, 57, angle, angle + 4.8);
      ctx.stroke();
      dot(x0 + 57 * Math.cos(angle), y0 + 57 * Math.sin(angle), 5, signal);
      if (time > 35.28) return;
      const destinations = deployment ? [[277, 383], [800, 383]] :
        time < 3.6 ? [[364, 432], [806, 459]] :
        time < 9.5 ? [[523, 619]] :
        time < 11.75 || time > 27.3 ? [[540, 528]] : [[269, 474]];
      destinations.forEach(([x, y]) => {
        ctx.beginPath();
        ctx.setLineDash([5, 9]);
        ctx.lineWidth = 2.9;
        ctx.strokeStyle = signal + 'b0';
        ctx.moveTo(x0, y0 + 57);
        ctx.quadraticCurveTo(x0, y, x, y);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let j = 0; j < 2; j++) {
          let t = (time * .92 + j / 2) % 1;
          if (returnSignal || time >= 34.36 || (time > 9.5 && time < 13.5)) t = 1 - t;
          const dx = x0 + t * t * (x - x0);
          const dy = y + (1 - t) ** 2 * (y0 + 57 - y);
          dot(dx, dy, 13, signal + '42');
          dot(dx, dy, 6, signal);
        }
      });
    }
    let frame = 0;
    function animateAgent() {
      cancelAnimationFrame(frame);
      drawAgent(video.currentTime);
      if (!video.paused && !document.hidden) frame = requestAnimationFrame(animateAgent);
    }
    video.addEventListener('playing', animateAgent);
    video.addEventListener('seeked', animateAgent);
    root.addEventListener('themechange', animateAgent);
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
      const cue = cues.filter(item => position >= item[0]).pop();
      if (!cue) return;
      if (cue !== activeCue) {
        activeCue = cue;
        status.textContent = cue[1];
        status.dataset.signal = cue[3] || 'plan';
        caption.textContent = cue[2];
        if (cue[0] === 24.7 && !validatePolicy()) {
          enabled = false;
          video.pause();
          status.textContent = 'Validation failed';
          caption.textContent = 'Keep the policy in simulation.';
        }
        const current = stages.filter(stage => position >= Number(stage.dataset.start)).pop();
        stages.forEach(stage => {
          if (stage === current) stage.setAttribute('aria-current', 'step');
          else stage.removeAttribute('aria-current');
        });
      }
      diagnosis.hidden = position < 11.75 || position >= 13.5;
      design.hidden = position < 13.5 || position >= 18.3;
      if (!design.hidden) {
        rules.forEach((row, i) => row.classList.toggle('revealed', position >= [13.5, 14.47, 15.64, 16.53][i]));
      }
      chart.hidden = position < 18.3 || position >= 24.7;
      if (!chart.hidden) {
        updatePolicy(Math.max(0, Math.min(steps, Math.floor((position - updateStart) * steps / updateLength))));
      }
    }
    const updateControl = () => {
      control.classList.toggle('playing', !video.paused);
      control.setAttribute('aria-label', video.paused ? 'Play animation' : 'Pause animation');
    };
    root.addEventListener('themechange', ({detail: theme}) => {
      if (video.dataset.theme === theme) return;
      if (video.readyState) position = video.currentTime;
      video.dataset.theme = theme;
      video.poster = 'media/agent-cycle-' + theme + '.webp';
      video.preload = position > 0 ? 'auto' : 'none';
      video.src = 'media/agent-cycle-' + theme + '.mp4';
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
