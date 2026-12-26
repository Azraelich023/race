
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const levelText = document.getElementById('level');
const scoreText = document.getElementById('score');
const startBtn = document.getElementById('startBtn');
const bestText = document.getElementById('best');
const stage = document.getElementById('stage');
const rocketBtn = document.getElementById('rocketBtn');
const shieldBtn = document.getElementById('shieldBtn');
const shieldStatus = document.getElementById('shieldStatus');

const tg = window.Telegram?.WebApp;

if (tg) {
  tg.ready();
  tg.expand();

  if (tg.isVersionAtLeast('7.7')) tg.disableVerticalSwipes();

  const user = tg.initDataUnsafe?.user;
  if (user) {
    document.getElementById('hello').textContent = 'Гонки: ' + user.first_name;
  }
}

function vibrate(type) {
  if (!tg || !tg.isVersionAtLeast('6.1')) return;

  if (type === 'crash') {
    tg.HapticFeedback.notificationOccurred('error');
  } else {
    tg.HapticFeedback.impactOccurred('light');
  }
}

let best = 0;

try {
  best = Number(localStorage.getItem('best')) || 0;
} catch (e) {}

bestText.textContent = best;

function saveBest() {
  if (score <= best) return false;

  best = score;
  bestText.textContent = best;

  try {
    localStorage.setItem('best', best);
  } catch (e) {}

  return true;
}

const CELL = 30;
const COLS = 11;
const ROWS = 20;
const LANES = [1, 4, 7];
const PLAYER_Y = ROWS - 4;
const LEVEL_TIME = 10;

const ROCKET_PRICE = 10;
const SHIELD_PRICE = 10;
const SHIELD_DURATION = 5;

const CAR = [
  [0, 1, 0],
  [1, 1, 1],
  [0, 1, 0],
  [1, 0, 1]
];

let playerLane;
let enemies;
let level;
let score;
let time;
let stepTimer;
let sinceSpawn;
let roadShift;
let shieldTime;
let running = false;
let lastFrame = 0;
let frameId = 0;

function reset() {
  playerLane = 1;
  enemies = [];
  level = 1;
  score = 0;
  time = 0;
  stepTimer = 0;
  sinceSpawn = 10;
  roadShift = 0;
  shieldTime = 0;

  updateInfo();
  updatePowerups();
}

function updateInfo() {
  levelText.textContent = level;
  scoreText.textContent = score;
  updatePowerups();
}

function updatePowerups() {
  rocketBtn.disabled = !running || score < ROCKET_PRICE;
  shieldBtn.disabled = !running || score < SHIELD_PRICE;

  if (shieldTime > 0) {
    shieldStatus.textContent = '🛡️ Щит: ' + shieldTime.toFixed(1) + ' сек.';
  } else {
    shieldStatus.textContent = '';
  }
}

function stepDelay() {
  return Math.max(0.2 * Math.pow(0.88, level - 1), 0.05);
}

function drawCell(x, y, color) {
  const px = x * CELL;
  const py = y * CELL;

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(px + 3, py + 3, CELL - 6, CELL - 6);

  ctx.fillStyle = color;
  ctx.fillRect(px + 9, py + 9, CELL - 18, CELL - 18);
}

function drawCar(lane, y, color) {
  CAR.forEach((row, dy) => {
    row.forEach((filled, dx) => {
      if (filled) {
        drawCell(LANES[lane] + dx, y + dy, color);
      }
    });
  });
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < ROWS; y++) {
    if ((y - roadShift + 4) % 4 !== 0) {
      drawCell(0, y, '#333');
      drawCell(COLS - 1, y, '#333');
    }
  }

  enemies.forEach(e => {
    drawCar(e.lane, e.y, '#7a1010');
  });

  drawCar(playerLane, PLAYER_Y, shieldTime > 0 ? '#168bd2' : '#000');

  if (shieldTime > 0) {
    ctx.strokeStyle = '#168bd2';
    ctx.lineWidth = 3;
    ctx.strokeRect(
      LANES[playerLane] * CELL + 1,
      PLAYER_Y * CELL + 1,
      CELL * 3 - 2,
      CELL * 4 - 2
    );
  }
}

function message(title, subtitle) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
  ctx.fillRect(0, 230, canvas.width, 130);

  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px Arial';
  ctx.fillText(title, canvas.width / 2, 280);

  ctx.font = '18px Arial';
  ctx.fillText(subtitle, canvas.width / 2, 325);
}

function crashed() {
  return enemies.some(e =>
    e.lane === playerLane &&
    Math.abs(e.y - PLAYER_Y) < CAR.length
  );
}

function stop() {
  running = false;
  saveBest();
  draw();
  message('Остановлено', 'Нажмите «Старт»');
  startBtn.textContent = 'Старт';
  updatePowerups();
}

function gameOver() {
  running = false;

  const record = saveBest();

  vibrate('crash');
  draw();

  message(
    record ? 'Новый рекорд!' : 'Авария!',
    'Уровень: ' + level + ', очки: ' + score
  );

  startBtn.textContent = 'Заново';
  updatePowerups();
}

function step() {
  roadShift = (roadShift + 1) % 4;

  enemies.forEach(e => {
    e.y++;
  });

  const before = enemies.length;

  enemies = enemies.filter(e => e.y < ROWS);

  score += before - enemies.length;

  sinceSpawn++;

  if (sinceSpawn >= 9) {
    enemies.push({
      lane: Math.floor(Math.random() * LANES.length),
      y: -CAR.length
    });

    sinceSpawn = 0;
  }

  updateInfo();
}

function useRocket() {
  if (!running || score < ROCKET_PRICE) return;

  const targets = enemies
    .filter(e => e.lane === playerLane && e.y < PLAYER_Y)
    .sort((a, b) => b.y - a.y);

  if (targets.length === 0) {
    shieldStatus.textContent = '🚀 Впереди нет машин!';
    return;
  }

  score -= ROCKET_PRICE;

  const target = targets[0];
  enemies.splice(enemies.indexOf(target), 1);

  vibrate('move');
  updateInfo();
  draw();
}

function useShield() {
  if (!running || score < SHIELD_PRICE) return;

  if (shieldTime > 0) {
    shieldStatus.textContent = 'Щит уже активен!';
    return;
  }

  score -= SHIELD_PRICE;
  shieldTime = SHIELD_DURATION;

  vibrate('move');
  updateInfo();
  draw();
}

function loop(now) {
  if (!running) return;

  const dt = Math.min((now - lastFrame) / 1000, 0.1);
  lastFrame = now;

  time += dt;

  if (shieldTime > 0) {
    shieldTime = Math.max(0, shieldTime - dt);
  }

  const newLevel = 1 + Math.floor(time / LEVEL_TIME);

  if (newLevel !== level) {
    level = newLevel;
    updateInfo();
  }

  stepTimer += dt;

  if (stepTimer >= stepDelay()) {
    stepTimer = 0;
    step();

    if (crashed()) {
      if (shieldTime > 0) {
        enemies = enemies.filter(e =>
          !(e.lane === playerLane &&
            Math.abs(e.y - PLAYER_Y) < CAR.length)
        );
      } else {
        return gameOver();
      }
    }
  }

  updatePowerups();
  draw();

  frameId = requestAnimationFrame(loop);
}

function start() {
  if (running) return;

  cancelAnimationFrame(frameId);
  reset();

  running = true;
  startBtn.textContent = 'Стоп';
  startBtn.blur();

  updatePowerups();

  lastFrame = performance.now();
  frameId = requestAnimationFrame(loop);
}

function move(dir) {
  if (!running) return;

  const next = Math.min(
    Math.max(playerLane + dir, 0),
    LANES.length - 1
  );

  if (next === playerLane) return;

  playerLane = next;
  vibrate('move');

  if (crashed()) {
    if (shieldTime > 0) {
      enemies = enemies.filter(e =>
        !(e.lane === playerLane &&
          Math.abs(e.y - PLAYER_Y) < CAR.length)
      );
    } else {
      return gameOver();
    }
  }

  draw();
}

document.getElementById('leftBtn').addEventListener('pointerdown', () => {
  move(-1);
});

document.getElementById('rightBtn').addEventListener('pointerdown', () => {
  move(1);
});

rocketBtn.addEventListener('click', useRocket);
shieldBtn.addEventListener('click', useShield);

canvas.addEventListener('pointerdown', function(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * COLS;
  const center = LANES[playerLane] + 1.5;

  if (x < center - 1.5) {
    move(-1);
  } else if (x > center + 1.5) {
    move(1);
  }
});

document.addEventListener('keydown', function(e) {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') move(-1);
  if (e.code === 'ArrowRight' || e.code === 'KeyD') move(1);

  if (e.code === 'Escape' && running) stop();

  if (e.code === 'Enter' || e.code === 'Space') {
    e.preventDefault();
    start();
  }
});

startBtn.addEventListener('click', function() {
  if (running) {
    stop();
  } else {
    start();
  }
});

document.addEventListener('visibilitychange', function() {
  if (document.hidden && running) stop();
});

function fit() {
  const scale = Math.min(
    (stage.clientWidth - 8) / canvas.width,
    (stage.clientHeight - 8) / canvas.height
  );

  canvas.style.width = canvas.width * scale + 8 + 'px';
  canvas.style.height = canvas.height * scale + 8 + 'px';
}

new ResizeObserver(fit).observe(stage);

reset();
draw();
message('Гонки', 'Нажмите «Старт»');
