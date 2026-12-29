const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");
const scoreElement = document.querySelector("#score");
const bestElement = document.querySelector("#best");
const startButton = document.querySelector("#start-button");
const restartButton = document.querySelector("#restart-button");
const rotationValue = document.querySelector("#rotation-value");
const rotationMarker = document.querySelector("#rotation-marker");
const stabilityValue = document.querySelector("#stability-value");
const stabilityFill = document.querySelector("#stability-fill");
const stabilityMeter = document.querySelector(".stability-meter");
const switchStatus = document.querySelector("#switch-status");
const timerElement = document.querySelector("#timer");
const startScreen = document.querySelector("#start-screen");
const winOverlay = document.querySelector("#win-overlay");
const loseOverlay = document.querySelector("#lose-overlay");
const playAgainButtons = document.querySelectorAll(".play-again-button");

const state = {
  running: false,
  score: 0,
  best: Number(localStorage.getItem("amber-polariscope-best")) || 0,
  angle: 0,
  targetAngle: 0,
  pulse: 0,
  timeLeft: 60,
  timerId: null,
};

bestElement.textContent = state.best;

function draw() {
  context.clearRect(0, 0, canvas.width, canvas.height);

  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  const gradient = context.createRadialGradient(centerX, centerY, 10, centerX, centerY, 310);
  gradient.addColorStop(0, "rgba(255, 217, 138, 0.28)");
  gradient.addColorStop(1, "rgba(255, 180, 60, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.save();
  context.translate(centerX, centerY);
  context.rotate(state.angle);
  context.fillStyle = "#ffd98a";
  context.fillRect(-18, -140, 36, 280);
  context.restore();

  context.beginPath();
  context.arc(centerX, centerY, 94 + state.pulse * 12, 0, Math.PI * 2);
  context.strokeStyle = `rgba(255, 180, 60, ${0.45 + state.pulse * 0.35})`;
  context.lineWidth = 3;
  context.stroke();

  context.beginPath();
  context.arc(centerX, centerY, 22, 0, Math.PI * 2);
  context.fillStyle = "#ffb43c";
  context.shadowBlur = 28;
  context.shadowColor = "#ffb43c";
  context.fill();
  context.shadowBlur = 0;
}

function align() {
  if (!state.running) return;

  const difference = Math.abs(Math.atan2(
    Math.sin(state.angle - state.targetAngle),
    Math.cos(state.angle - state.targetAngle),
  ));
  if (difference < 0.18) {
    state.score += 1;
    state.targetAngle = Math.random() * Math.PI * 2;
    state.pulse = 1;
  } else {
    state.score = Math.max(0, state.score - 1);
  }

  state.best = Math.max(state.best, state.score);
  localStorage.setItem("amber-polariscope-best", String(state.best));
  scoreElement.textContent = state.score;
  bestElement.textContent = state.best;
  switchStatus.textContent = difference < 0.18 ? "Switch aligned" : "Switch missed";

  if (state.score >= 5) {
    finish(true);
  }
}

function updateControls() {
  const degrees = Math.round(state.angle * 180 / Math.PI);
  const normalizedDegrees = ((degrees % 360) + 360) % 360;
  rotationValue.textContent = `${normalizedDegrees}°`;
  rotationMarker.style.left = `${normalizedDegrees / 360 * 100}%`;
  stabilityValue.textContent = "100%";
  stabilityFill.style.width = "100%";
  stabilityMeter.setAttribute("aria-valuenow", "100");
}

function loop() {
  state.pulse *= 0.94;
  draw();
  requestAnimationFrame(loop);
}

function finish(won) {
  state.running = false;
  clearInterval(state.timerId);
  state.timerId = null;
  (won ? winOverlay : loseOverlay).hidden = false;
  switchStatus.textContent = won ? "Cavern restored" : "Sequence expired";
}

function start() {
  clearInterval(state.timerId);
  state.running = true;
  state.score = 0;
  state.angle = 0;
  state.targetAngle = Math.PI / 2;
  state.timeLeft = 60;
  winOverlay.hidden = true;
  loseOverlay.hidden = true;
  startScreen.hidden = true;
  scoreElement.textContent = "0";
  timerElement.textContent = String(state.timeLeft);
  switchStatus.textContent = "Switch ready";
  updateControls();

  state.timerId = setInterval(() => {
    if (!state.running) return;
    state.timeLeft -= 1;
    timerElement.textContent = String(Math.max(0, state.timeLeft));
    if (state.timeLeft <= 0) finish(false);
  }, 1000);
}

window.addEventListener("keydown", (event) => {
  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    state.angle -= 0.12;
  } else if (event.code === "ArrowRight" || event.code === "KeyD") {
    state.angle += 0.12;
  } else if (event.code === "Space") {
    event.preventDefault();
    align();
  }
  updateControls();
});

startButton.addEventListener("click", start);
restartButton.addEventListener("click", start);
playAgainButtons.forEach((button) => button.addEventListener("click", start));
updateControls();
loop();
