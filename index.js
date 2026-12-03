// Canvas & Context
const canvas = document.getElementById('canvas');
const ctx    = canvas.getContext('2d');
canvas.width  = window.innerWidth;
canvas.height = window.innerHeight;

// State & Configuration
let traits = { color: false, spawner: false, position: false, copy: false, transform: false };
let totalSteps        = 0;
let totalClones       = 0;
let spawnerStepProgress = 0;
let nextSeqId         = 1;

const MAX_LIFESPAN   = 125;
const totalColors    = 8;
const directionOffsets = [
  { x:  0, y: -1 }, { x:  1, y: -1 }, { x: 1, y: 0 }, { x: 1, y:  1 },
  { x:  0, y:  1 }, { x: -1, y:  1 }, { x:-1, y: 0 }, { x:-1, y: -1 }
];

// DOM Elements
const stepDisplay   = document.getElementById('step-counter');
const cloneDisplay  = document.getElementById('clone-counter');
const spawner       = document.getElementById('spawner');
const xButton       = spawner.querySelector('.x-button');
const hoverBox      = document.getElementById('hoverBox');

// Locator
let locatorEnabled = false;
let targetId       = null;
document.getElementById('locator-toggle').addEventListener('change', e => {
  locatorEnabled = e.target.checked;
});
document.getElementById('locator-id').addEventListener('input', e => {
  let v = parseInt(e.target.value);
  targetId = isNaN(v) ? null : v;
});

// Sequence Store
const seqs = [{
  id:          0,
  x:           canvas.width / 2,
  y:           canvas.height / 2,
  radius:      5,
  gitterTimer: 0,
  orientation: 0,
  colorHue:    Math.floor(((1 + 0) % totalColors) / totalColors * 360),
  birthStep:   0,
  bio:         'B: 0'
}];

// Trait Calculations
function analyzeTrait(seq) {
  // IS: colorHue + rounded position
  seq.isVal = seq.colorHue + Math.round(seq.x + seq.y);

  // extract numbers from bio
  const nums = (seq.bio.match(/\d+/g) || []).map(Number);
  const bioSum = nums.reduce((s, n) => s + n, 0);

  // L value = IS + bioSum
  seq.lVal = seq.isVal + bioSum;

  // gender: count even vs odd digits
  const digits = String(seq.lVal).split('').map(d => +d);
  const evens  = digits.filter(d => d % 2 === 0).length;
  const odds   = digits.length - evens;
  seq.gender   = evens > odds ? 'Girl' : 'Boy';
}

// Selection: each BM picks closest L
function assignSelections() {
  const bms = seqs.filter(s => s.bio.startsWith('BM:'));
  for (let s of bms) {
    let best = null, bestDiff = Infinity;
    for (let o of bms) {
      if (o.id === s.id) continue;
      const d = Math.abs(s.lVal - o.lVal);
      if (d < bestDiff) { bestDiff = d; best = o; }
    }
    s.selectionTarget = best ? best.id : null;
  }
}

// Main Draw + Clone Logic
function drawSeqs() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Assign selections before drawing
  seqs.forEach(analyzeTrait);
  assignSelections();

  // Draw each sequence
  for (let i = seqs.length - 1; i >= 0; i--) {
    const seq = seqs[i];
    const age = totalSteps - seq.birthStep;
    if (age >= MAX_LIFESPAN) {
      seqs.splice(i, 1);
      continue;
    }

    // jitter effect
    let jx = 0, jy = 0;
    if (seq.gitterTimer > 0) {
      jx = Math.random() * 4 - 2;
      jy = Math.random() * 4 - 2;
      seq.gitterTimer--;
    }

    // locator highlight
    if (locatorEnabled && targetId === seq.id) {
      ctx.beginPath();
      ctx.arc(seq.x, seq.y, seq.radius + 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,255,100,0.3)';
      ctx.fill();
    }

    // draw circle
    ctx.beginPath();
    ctx.arc(seq.x + jx, seq.y + jy, seq.radius, 0, Math.PI * 2);
    ctx.fillStyle = traits.color
      ? `hsl(${seq.colorHue},100%,50%)`
      : 'white';
    ctx.fill();
    ctx.strokeStyle = 'black';
    ctx.lineWidth = 1;
    ctx.stroke();

    // draw gender label
    ctx.fillStyle = seq.gender === 'Girl' ? 'pink' : 'lightblue';
    ctx.font = '12px sans-serif';
    ctx.fillText(
      seq.gender,
      seq.x - seq.radius,
      seq.y + seq.radius + 14
    );

    // draw selection glow
    if (traits.transform && seq.selectionTarget != null) {
      const target = seqs.find(s => s.id === seq.selectionTarget);
      if (target) {
        ctx.beginPath();
        ctx.arc(
          target.x,
          target.y,
          target.radius + 8,
          0,
          Math.PI * 2
        );
        ctx.strokeStyle = 'rgba(255,200,0,0.6)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  }

  // update counters
  stepDisplay.textContent  = `Steps: ${totalSteps}`;
  cloneDisplay.textContent = `Clones: ${totalClones}`;

  // copy + clone logic
  if (traits.copy) {
    const clones = [];
    const toRemove = new Set();
    for (let i = 0; i < seqs.length; i++) {
      for (let j = i + 1; j < seqs.length; j++) {
        const a = seqs[i], b = seqs[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (
          dist < 10 &&
          a.colorHue === b.colorHue &&
          !toRemove.has(a.id) &&
          !toRemove.has(b.id)
        ) {
          const bio = traits.transform
            ? `BM: ${a.id},${b.id}`
            : `B: ${nextSeqId}`;
          clones.push({
            id:          nextSeqId++,
            x:           (a.x + b.x) / 2 + (Math.random() * 4 - 2),
            y:           (a.y + b.y) / 2 + (Math.random() * 4 - 2),
            radius:      5,
            gitterTimer: 10,
            orientation: Math.floor(Math.random() * 8),
            colorHue:    a.colorHue,
            birthStep:   totalSteps,
            bio
          });
          toRemove.add(a.id);
          toRemove.add(b.id);
        }
      }
    }
    // remove old
    seqs.forEach((_, idx) => {
      if (toRemove.has(seqs[idx].id)) seqs.splice(idx, 1);
    });
    // add new
    for (let c of clones) {
      seqs.push(c);
      totalClones++;
    }
  }
}

// Advance one step of movement + spawning
function advanceStep() {
  totalSteps++;
  // move if not locked
  if (!traits.position) {
    seqs.forEach(seq => {
      const d = directionOffsets[seq.orientation];
      seq.x += d.x;
      seq.y += d.y;
    });
  }
}

// Draggable Spawner Logic
let dragging = false, offsetX = 0, offsetY = 0, lastX = 0, lastY = 0;
xButton.addEventListener('click', () => {
  traits.spawner = false;
  document.getElementById('spawnerToggle').checked = false;
  spawner.classList.add('hidden');
});
spawner.addEventListener('mousedown', e => {
  if (e.target !== xButton) {
    dragging = true;
    offsetX = e.clientX - spawner.offsetLeft;
    offsetY = e.clientY - spawner.offsetTop;
    lastX = e.clientX;
    lastY = e.clientY;
  }
});
document.addEventListener('mousemove', e => {
  if (!dragging || traits.position) return;
  // move spawner
  spawner.style.left = `${e.clientX - offsetX}px`;
  spawner.style.top  = `${e.clientY - offsetY}px`;
  // spawn by drag distance
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  spawnerStepProgress += Math.hypot(dx, dy);
  lastX = e.clientX; lastY = e.clientY;
  while (spawnerStepProgress >= 70) {
    advanceStep();
    // spawn new
    const sx = spawner.offsetLeft + 6;
    const sy = spawner.offsetTop + 6;
    const hueIndex = (nextSeqId + 1) % totalColors;
    seqs.push({
      id:          nextSeqId++,
      x:           sx,
      y:           sy,
      radius:      5,
      gitterTimer: 10,
      orientation: Math.floor(Math.random() * 8),
      colorHue:    Math.floor((hueIndex / totalColors) * 360),
      birthStep:   totalSteps,
      bio:         `B: ${nextSeqId}`
    });
    spawnerStepProgress -= 70;
  }
});
document.addEventListener('mouseup', () => {
  dragging = false;
});

// UI Toggles
document.getElementById('colorToggle').addEventListener('change', e => {
  traits.color = e.target.checked;
  seqs.forEach(s => s.gitterTimer = 10);
});
document.getElementById('spawnerToggle').addEventListener('change', e => {
  traits.spawner = e.target.checked;
  spawner.classList.toggle('hidden', !traits.spawner);
});
document.getElementById('positionToggle').addEventListener('change', e => {
  traits.position = e.target.checked;
  if (traits.position) {
    // group by hue
    const piles = {};
    seqs.forEach(s => {
      s.originalX = s.x; s.originalY = s.y;
      const g = Math.round(s.colorHue / 45) % 8;
      (piles[g] = piles[g] || []).push(s);
    });
    let col = 0;
    const startX = 100, startY = 100, sx = 80, sy = 20;
    for (let g in piles) {
      piles[g].forEach((s, i) => {
        s.x = startX + col * sx;
        s.y = startY + i * sy;
      });
      col++;
    }
  } else {
    // restore
    seqs.forEach(s => {
      if (s.originalX != null) {
        s.x = s.originalX;
        s.y = s.originalY;
      }
    });
  }
});
document.getElementById('copyToggle').addEventListener('change', e => {
  traits.copy = e.target.checked;
});
document.getElementById('transformToggle')?.addEventListener('change', e => {
  traits.transform = e.target.checked;
});

// Hover Info Box
canvas.addEventListener('mousemove', e => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const hovered = seqs.find(s => Math.hypot(s.x - mx, s.y - my) < s.radius + 4);
  if (hovered) {
    analyzeTrait(hovered);
    hoverBox.style.display = 'block';
    hoverBox.style.left  = `${e.pageX + 12}px`;
    hoverBox.style.top   = `${e.pageY + 12}px`;
    hoverBox.innerHTML = `
      <strong>ID:</strong> ${hovered.id}<br>
      <strong>BIO:</strong> ${hovered.bio}<br>
      <strong>IS:</strong> ${hovered.isVal}<br>
      <strong>L:</strong> ${hovered.lVal}<br>
      <strong>Gender:</strong> ${hovered.gender}<br>
      <strong>Age:</strong> ${totalSteps - hovered.birthStep}
    `;
  } else {
    hoverBox.style.display = 'none';
  }
});

// Animation Loop
function animate() {
  drawSeqs();
  requestAnimationFrame(animate);
}
animate();

// Resize Handler
window.addEventListener('resize', () => {
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  seqs.forEach(s => {
    s.x = canvas.width / 2;
    s.y = canvas.height / 2;
  });
});
