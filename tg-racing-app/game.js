// Игра «Гонки» из лабораторной (задание 11), переделанная под Telegram Mini App
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const levelText = document.getElementById('level');
const scoreText = document.getElementById('score');
const startBtn = document.getElementById('startBtn');
const bestText = document.getElementById('best');
const stage = document.getElementById('stage');

// ===== Telegram =====
// Вне Telegram (в обычном браузере) игра тоже работает
const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();   // сообщаем, что приложение загрузилось
  tg.expand();  // разворачиваем на всю высоту
  // чтобы свайп во время игры не закрывал приложение
  if (tg.isVersionAtLeast('7.7')) tg.disableVerticalSwipes();
  const user = tg.initDataUnsafe?.user;
  if (user) document.getElementById('hello').textContent = 'Гонки: ' + user.first_name;
}

// Вибрация телефона
function vibrate(type) {
  if (!tg || !tg.isVersionAtLeast('6.1')) return;
  if (type === 'crash') tg.HapticFeedback.notificationOccurred('error');
  else tg.HapticFeedback.impactOccurred('light');
}

// ===== Рекорд (хранится на устройстве) =====
let best = 0;
try { best = Number(localStorage.getItem('best')) || 0; } catch (e) {}
bestText.textContent = best;

function saveBest() {
  if (score <= best) return false;
  best = score;
  bestText.textContent = best;
  try { localStorage.setItem('best', best); } catch (e) {}
  return true;
}

const CELL = 30;            // размер «кирпичика»
const COLS = 11, ROWS = 20; // размер поля в клетках
const LANES = [1, 4, 7];    // левая колонка каждого из трёх рядов
const PLAYER_Y = ROWS - 4;  // строка машины игрока
const LEVEL_TIME = 10;      // каждые 10 секунд новый уровень

// Форма машинки в стиле «Тетриса» (3×4 клетки)
const CAR = [
  [0, 1, 0],
  [1, 1, 1],
  [0, 1, 0],
  [1, 0, 1]
];

let playerLane, enemies, level, score, time, stepTimer, sinceSpawn, roadShift;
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
  sinceSpawn = 10; // чтобы первая машина появилась сразу
  roadShift = 0;
  updateInfo();
}

function updateInfo() {
  levelText.textContent = level;
  scoreText.textContent = score;
}

// Интервал между шагами (сек): чем выше уровень, тем быстрее
function stepDelay() {
  return Math.max(0.2 * Math.pow(0.88, level - 1), 0.05);
}

function drawCell(x, y, color) {
  const px = x * CELL, py = y * CELL;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(px + 3, py + 3, CELL - 6, CELL - 6);
  ctx.fillStyle = color;
  ctx.fillRect(px + 9, py + 9, CELL - 18, CELL - 18);
}

function drawCar(lane, y, color) {
  CAR.forEach((row, dy) => row.forEach((filled, dx) => {
    if (filled) drawCell(LANES[lane] + dx, y + dy, color);
  }));
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Движущиеся обочины
  for (let y = 0; y < ROWS; y++) {
    if ((y - roadShift + 4) % 4 !== 0) {
      drawCell(0, y, '#333');
      drawCell(COLS - 1, y, '#333');
    }
  }

  enemies.forEach(e => drawCar(e.lane, e.y, '#7a1010'));
  drawCar(playerLane, PLAYER_Y, '#000');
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

// Столкновение: та же полоса и пересечение по вертикали
function crashed() {
  return enemies.some(e => e.lane === playerLane && Math.abs(e.y - PLAYER_Y) < CAR.length);
}

// Досрочная остановка (кнопка «Стоп», Esc или сворачивание приложения)
function stop() {
  running = false;
  saveBest();
  draw();
  message('Остановлено', 'Нажмите «Старт»');
  startBtn.textContent = 'Старт';
}

function gameOver() {
  running = false;
  const record = saveBest();
  vibrate('crash');
  draw();
  message(record ? 'Новый рекорд!' : 'Авария!', 'Уровень: ' + level + ', очки: ' + score);
  startBtn.textContent = 'Заново';
}

// Один шаг игры: всё сдвигается на клетку вниз
function step() {
  roadShift = (roadShift + 1) % 4;
  enemies.forEach(e => e.y++);

  // Пройденные машины приносят очки
  const before = enemies.length;
  enemies = enemies.filter(e => e.y < ROWS);
  score += before - enemies.length;

  // Дистанция 9 клеток гарантирует, что всегда можно объехать
  sinceSpawn++;
  if (sinceSpawn >= 9) {
    enemies.push({ lane: Math.floor(Math.random() * LANES.length), y: -CAR.length });
    sinceSpawn = 0;
  }
  updateInfo();
}

function loop(now) {
  if (!running) return;
  const dt = Math.min((now - lastFrame) / 1000, 0.1);
  lastFrame = now;

  // Сложность растёт со временем
  time += dt;
  const newLevel = 1 + Math.floor(time / LEVEL_TIME);
  if (newLevel !== level) {
    level = newLevel;
    updateInfo();
  }

  stepTimer += dt;
  if (stepTimer >= stepDelay()) {
    stepTimer = 0;
    step();
    if (crashed()) return gameOver();
  }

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
  lastFrame = performance.now();
  frameId = requestAnimationFrame(loop);
}

// Перестроение на соседнюю полосу (dir: -1 влево, 1 вправо)
function move(dir) {
  if (!running) return;
  const next = Math.min(Math.max(playerLane + dir, 0), LANES.length - 1);
  if (next === playerLane) return;
  playerLane = next;
  vibrate('move');
  if (crashed()) return gameOver();
  draw();
}

// Кнопки на экране (pointerdown срабатывает без задержки)
document.getElementById('leftBtn').addEventListener('pointerdown', () => move(-1));
document.getElementById('rightBtn').addEventListener('pointerdown', () => move(1));

// Касание поля слева или справа от машины
canvas.addEventListener('pointerdown', function (e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * COLS;
  const center = LANES[playerLane] + 1.5;
  if (x < center - 1.5) move(-1);
  else if (x > center + 1.5) move(1);
});

// Клавиатура (для Telegram на компьютере)
document.addEventListener('keydown', function (e) {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') move(-1);
  if (e.code === 'ArrowRight' || e.code === 'KeyD') move(1);
  if (e.code === 'Escape' && running) stop();
  if (e.code === 'Enter' || e.code === 'Space') {
    e.preventDefault();
    start();
  }
});

startBtn.addEventListener('click', function () {
  if (running) stop();
  else start();
});

// Свернули приложение — останавливаем игру
document.addEventListener('visibilitychange', function () {
  if (document.hidden && running) stop();
});

// Подгоняем поле под размер экрана, сохраняя пропорции
function fit() {
  const scale = Math.min((stage.clientWidth - 8) / canvas.width,
    (stage.clientHeight - 8) / canvas.height);
  canvas.style.width = canvas.width * scale + 8 + 'px';
  canvas.style.height = canvas.height * scale + 8 + 'px';
}
new ResizeObserver(fit).observe(stage);

reset();
draw();
message('Гонки', 'Нажмите «Старт»');
