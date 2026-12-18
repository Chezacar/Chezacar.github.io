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
    const control = demo.querySelector('.agentic-demo-control');
    const stages = [...demo.querySelectorAll('[data-start]')];
    const status = demo.querySelector('[data-signal]');
    const caption = demo.querySelector('.agentic-demo-label span');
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
      if (!slider.parentElement.hidden) status.textContent = 'Scaling RL · ' + batch + (batch === 1 ? ' simulation' : ' simulations');
    }
    slider.addEventListener('input', () => {
      enabled = false;
      seek(updateStart + (Number(slider.value) + .25) * updateLength / steps);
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
    const scene = demo.querySelector('.agentic-scene');
    const canvas = scene.querySelector('.agent-orbit');
    const ctx = canvas.getContext('2d');
    const model = scene.querySelector('.workcell-model');
    const feedback = scene.querySelector('.agentic-feedback');
    const tau = Math.PI * 2;
    const { cos, sin, PI } = Math;
    const dot = (x, y, radius, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, tau);
      ctx.fill();
    };
    function stroke(color, width) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }

    // Project a moving field of meridians onto the central sphere.
    function nucleus(t, dark) {
      ctx.save();
      ctx.translate(540, 347);
      const accent = dark ? '#7aeaff' : '#066696';
      const r = 123 + 2.3 * sin(t * PI);
      const angle = t * PI / 6;
      const glass = ctx.createRadialGradient(-42, -52, 5, 2, 4, r + 8);
      glass.addColorStop(0, '#227ac5');
      glass.addColorStop(.42, '#133b91');
      glass.addColorStop(.8, '#081f5c');
      glass.addColorStop(.96, '#036bb7');
      glass.addColorStop(1, '#78ebff');
      dot(0, 0, r, glass);
      ctx.save();
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 3; j++) {
        ctx.rotate(2.094);
        const tint = ['#1fc2ec', '#575df4', '#1299da'][j];
        for (let n = 0; n < 22; n++) {
          const phi = n / 21;
          ctx.beginPath();
          for (let i = 0; i <= 72; i++) {
            const a = tau * i / 72;
            const v = a + .77 * sin(2 * a + angle + j) + phi * .4;
            const width = r * (.81 + .17 * cos(3 * a + phi * 4 + angle));
            const x = width * cos(v);
            const y = width * sin(v) * (.42 + .42 * phi) + 51 * sin(2 * a - angle + phi * 2.1);
            ctx.lineTo(x, y);
          }
          stroke(tint + (n % 5 === 0 ? 'b3' : '49'), n % 5 === 0 ? 2.3 : 1.1);
        }
      }
      ctx.restore();
      const nodes = [];
      for (let i = 0; i < 62; i++) {
        const h = (i + .5) / 31 - 1;
        const d = Math.sqrt(1 - h * h), phase = i * 2.39996 + angle;
        const x = d * cos(phase), z = d * sin(phase);
        if (z < -.06) continue;
        nodes.push([r * (x * .87 - h * .49), r * (x * .49 + h * .87), z]);
      }
      ctx.beginPath();
      for (let i = 0; i < nodes.length; i++) {
        const [x,y,z] = nodes[i];
        for (let k = 0; k < i; k++) {
          const [u,v,w] = nodes[k];
          if (Math.hypot(x-u,y-v,(z-w)*r) < 65) { ctx.moveTo(x,y); ctx.lineTo(u,v); }
        }
      }
      stroke('#c3efff7f',1.4);
      for (const [x,y,z] of nodes) dot(x,y,2.4+z*1.6,'#eefbff');
      ctx.beginPath();ctx.arc(0,0,r,0,tau);stroke(dark?'#a4ffff':'#0d80bf',2.3);
      for (let j = 0; j < 2; j++) {
        ctx.save();
        ctx.rotate((j ? -.62 : .49) + .13 * sin(angle));
        const a = (j ? -1 : 1) * 2 * angle + j;
        ctx.beginPath();
        ctx.ellipse(0,0,168,78,0,0,PI);
        stroke(accent + '9d',2.1);
        ctx.beginPath();
        ctx.ellipse(0,0,168,78,0,PI,tau);
        stroke(accent + '55',1.5);
        dot(168*cos(a),78*sin(a),6,j ? (dark?'#c1a5ff':'#7354cb') : accent);
        ctx.restore();
      }
      ctx.restore();
    }

    function drawOrbit(t) {
      ctx.clearRect(0,0,1080,800);
      const dark = document.documentElement.dataset.theme === 'dark';
      const primary = dark ? '#69e5ff' : '#007795';
      const alarm = dark ? '#ff9575' : '#c64324';
      const green = dark ? '#5de6b3' : '#007957';
      const purple = dark ? '#c4a3ff' : '#7752cd';
      const fault = (t >= 4.81 && t < 6.82) || (t >= 8.34 && t < 9.5);
      const deploying = t >= 24.7;
      const reward = t >= 13.5 && t < 18.3;
      const trainingNow = t >= 18.3 && t < 24.7;
      // Each branch is anchored to a particular station. Feedback travels inward.
      function branch(x, y, bx, by, active, reverse, color) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(bx, by, 540, 347);
        if (!active) ctx.setLineDash([5,8]);
        stroke(color + (active ? 'a8' : '69'), active ? 3.6 : 2.2);
        ctx.setLineDash([]);
        dot(x,y,4.6,color);
        if (!active) return;
        for (let i = 0; i < 2; i++) {
          let a = ((t * 2 / 3 + i / 2) % 1) * .67;
          if (!reverse) a = .67 - a;
          const b = 1 - a;
          const px = b*b*x + 2*b*a*bx + a*a*540;
          const py = b*b*y + 2*b*a*by + a*a*347;
          dot(px,py,14,color+'32'); dot(px,py,7,color);
        }
      }
      branch(342,220,414,213,t<9.5 || deploying,fault || t>=34.36,fault ? alarm : deploying ? green : primary);
      branch(738,220,666,213,t>=9.5 && t<26.5,t>=11.75 && t<18.3 || deploying,primary);
      branch(187,456,253,351,reward || fault,fault, fault ? alarm : primary);
      branch(892,456,832,351,trainingNow || t>=24.7 && t<26.88,t>=23.9,purple);
      nucleus(t,dark);
      if (t < 13.5) {
        // Normalized contact and insertion-depth traces from the illustrated attempts.
        const pulse=(x,mean,width)=>Math.exp(-(((x-mean)/width)**2));
        for (let i=0;i<3;i++) {
          ctx.beginPath();ctx.moveTo(36,574+i*48);ctx.lineTo(339,574+i*48);
          stroke(primary+'35',1.6);
        }
        for (let i=0;i<2;i++) {
          ctx.beginPath();
          for(let k=0;k<=100;k++){
            const x=k*.135;
            const v=i===0 ? .85*pulse(x,5.34,.35)+.34*pulse(x,8.11,.27) :
              .28*pulse(x,5.4,.61)+.94*pulse(x,8.1,.68);
            ctx.lineTo(36+k*3.03,669-99*v-i*14);
          }
          stroke(i===0?alarm:primary,3.8);
        }
        const x=36+t/13.5*303;
        ctx.beginPath();ctx.moveTo(x,562);ctx.lineTo(x,675);
        stroke(primary,2);dot(x,564,5,primary);
      }
    }
    // A single playhead drives the 3D poses, signal flow and the policy chart.
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let enabled = !reducedMotion.matches;
    let inView = false;
    let request = 0;
    let lastFrame = 0;
    let position = 0;
    let renderCell;
    let lastPose = -1;
    let activeCue;
    let currentStep = -1;
    const duration = 36;
    const isPlaying = () => enabled && inView && !document.hidden;
    function drawScene(force = false) {
      if (renderCell && (force || Math.abs(position - lastPose) >= (position >= 19.24 && position < 24.7 ? .068 : .032))) {
        renderCell(position, document.documentElement.dataset.theme === 'light');
        lastPose = position;
      }
      drawOrbit(position);
      const cue = cues.filter(item => position >= item[0]).pop();
      const changed = cue !== activeCue;
      if (changed) {
        activeCue = cue;
        status.textContent = cue[1];
        status.dataset.signal = cue[3] || 'plan';
        caption.textContent = cue[2];
        const current = stages.filter(stage => position >= Number(stage.dataset.start)).pop();
        stages.forEach(stage => {
          if (stage === current) stage.setAttribute('aria-current', 'step');
          else stage.removeAttribute('aria-current');
        });
        if (position >= 24.7 && !validatePolicy()) {
          enabled = false;
          status.textContent = 'Validation failed';
          caption.textContent = 'Keep the policy in simulation.';
        }
        feedback.hidden = position >= 13.5;
        design.hidden = !feedback.hidden;
        slider.parentElement.hidden = position < 18.3 || position >= 24.7;
      }
      if (!design.hidden) {
        rules.forEach((row,i)=>row.classList.toggle('revealed',position >= [13.5,14.47,15.64,16.53][i]));
      }
      const step = Math.max(0,Math.min(steps,Math.floor((position-updateStart)*steps/updateLength)));
      if (changed || step !== currentStep || force) {
        currentStep = step;
        updatePolicy(step);
      }
    }
    function frame(now) {
      if (!isPlaying()) return;
      if (!lastFrame) lastFrame = now;
      if (now - lastFrame >= 32) {
        position = (position + Math.min(now-lastFrame,150)/1000) % duration;
        lastFrame = now;
        drawScene();
      }
      request = requestAnimationFrame(frame);
    }
    function syncPlayback() {
      cancelAnimationFrame(request);
      lastFrame = 0;
      const playing = isPlaying();
      control.classList.toggle('playing', playing);
      control.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
      if (playing) request = requestAnimationFrame(frame);
    }
    function seek(time) {
      position = time;
      lastFrame = 0;
      drawScene(true);
      syncPlayback();
    }
    stages.forEach(stage=>stage.addEventListener('click',()=>seek(Number(stage.dataset.start)+.04)));
    control.addEventListener('click',()=>{ enabled = !enabled; syncPlayback(); });
    reducedMotion.addEventListener('change',()=>{enabled=!reducedMotion.matches;syncPlayback();});
    document.addEventListener('visibilitychange',syncPlayback);
    root.addEventListener('themechange',()=>drawScene(true));
    const fallback = () => {
      renderCell = null;
      model.classList.add('static');
    };
    model.addEventListener('webglcontextlost', event => {event.preventDefault();fallback();});
    function prepareCell() {
      try {
        renderCell = window.createWorkcell(model);
        model.classList.remove('static');
        drawScene(true);
      } catch (error) {
        fallback();
        console.warn('Using the transparent workcell illustration.', error);
      }
    }
    model.addEventListener('webglcontextrestored', prepareCell);
    control.hidden=false;
    stages[0].parentElement.hidden=false;
    new IntersectionObserver(([entry])=>{
      inView=entry.isIntersecting;
      syncPlayback();
    }).observe(demo);
    if (window.createWorkcell) prepareCell();
    else window.addEventListener('agent-model-ready', prepareCell, {once:true});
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
