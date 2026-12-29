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
const levelElement = document.querySelector("#level");
const levelNameElement = document.querySelector("#level-name");
const objectiveTextElement = document.querySelector("#objective-text");

const LEVELS = [
  {
    id: "amber-chamber",
    name: "Amber Chamber",
    objective: "Training: align the beam at the pulse and activate both bridge switches.",
    trainingLevel: true,
    hardeningResinDrips: false,
    targetAlignments: 2,
    polariscope: { x: 550, y: 310, radius: 96, filterAngle: 0 },
    filterAngles: [0, Math.PI / 2],
    bridges: [
      { x: 310, y: 310, width: 170, height: 18, angle: 0, node: "left" },
      { x: 790, y: 310, width: 170, height: 18, angle: 0, node: "right" },
    ],
    mirrors: [],
    stressLines: [
      { from: [550, 310], to: [310, 310], intensity: 0.72 },
      { from: [550, 310], to: [790, 310], intensity: 0.72 },
    ],
    switches: [
      { id: "amber-left", x: 230, y: 310, active: false, node: "left" },
      { id: "amber-right", x: 870, y: 310, active: false, node: "right" },
    ],
  },
  {
    id: "resin-lab",
    name: "Resin Lab",
    objective: "Synchronize three polariscope nodes and complete the connected resin bridge network.",
    trainingLevel: false,
    hardeningResinDrips: true,
    targetAlignments: 7,
    beatDuration: 0.95,
    polariscope: { x: 550, y: 310, radius: 78, filterAngle: Math.PI / 4 },
    polariscopeNodes: [
      { x: 550, y: 310, radius: 78, filterAngle: Math.PI / 4, label: "Core" },
      { x: 335, y: 235, radius: 58, filterAngle: Math.PI / 2, label: "West" },
      { x: 765, y: 385, radius: 58, filterAngle: Math.PI, label: "East" },
    ],
    filterAngles: [Math.PI / 4, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75],
    bridges: [
      { x: 285, y: 250, width: 160, height: 18, angle: Math.PI / 6 },
      { x: 440, y: 275, width: 150, height: 18, angle: -Math.PI / 12, node: "west-core" },
      { x: 660, y: 345, width: 150, height: 18, angle: -Math.PI / 12, node: "core-east" },
      { x: 815, y: 370, width: 160, height: 18, angle: -Math.PI / 6 },
    ],
    mirrors: [
      { x: 350, y: 390, angle: Math.PI / 4, targetAngle: Math.PI / 4, active: true, connectedSwitch: "resin-a" },
      { x: 750, y: 230, angle: -Math.PI / 4, targetAngle: -Math.PI / 4, active: true, connectedSwitch: "resin-b" },
      { x: 550, y: 470, angle: 0, targetAngle: 0, active: false, connectedSwitch: "resin-core" },
    ],
    stressLines: [
      { from: [215, 420], to: [885, 200], intensity: 0.9 },
      { from: [300, 180], to: [800, 440], intensity: 0.55 },
      { from: [550, 145], to: [550, 475], intensity: 0.35 },
      { from: [335, 235], to: [550, 310], intensity: 0.8 },
      { from: [550, 310], to: [765, 385], intensity: 0.8 },
    ],
    switches: [
      { id: "resin-a", x: 205, y: 270, active: false },
      { id: "resin-b", x: 895, y: 350, active: false },
      { id: "resin-core", x: 550, y: 470, active: false },
    ],
    switchCombinations: [
      { required: ["resin-a", "resin-core"], bridgeNode: "west-core" },
      { required: ["resin-b", "resin-core"], bridgeNode: "core-east" },
    ],
    filterDependencies: [
      { node: "west", requiredFilter: Math.PI / 2, dependentNode: "core" },
      { node: "east", requiredFilter: Math.PI, dependentNode: "core" },
    ],
  },
];

const state = {
  running: false,
  score: 0,
  best: Number(localStorage.getItem("amber-polariscope-best")) || 0,
  levelIndex: 0,
  angle: 0,
  targetAngle: 0,
  pulse: 0,
  timeLeft: 60,
  timerId: null,
  lastFrameTime: 0,
  beatDuration: 1.5,
  beatElapsed: 0,
  beatIndex: 0,
  feedback: "Awaiting rhythm",
  feedbackUntil: 0,
  stability: 100,
  resinCritical: false,
  hazardWarningUntil: 0,
  resinDrips: [],
  resinSpawnElapsed: 0,
  resinSparkles: [],
  switchPulses: [],
  feedbackBursts: [],
  activeOpticalNodes: new Set(),
  validatedLevel: false,
  polariscope: structuredClone(LEVELS[0].polariscope),
  polariscopeNodes: structuredClone(LEVELS[0].polariscopeNodes || []),
  filterAngles: [...LEVELS[0].filterAngles],
  bridges: structuredClone(LEVELS[0].bridges),
  mirrors: structuredClone(LEVELS[0].mirrors),
  stressLines: structuredClone(LEVELS[0].stressLines),
  switches: structuredClone(LEVELS[0].switches),
};

bestElement.textContent = state.best;

context.imageSmoothingEnabled = true;

const atmosphericParticles = Array.from({ length: 54 }, (_, index) => ({
  x: (index * 137.3) % 1100,
  y: (index * 83.7) % 620,
  radius: 1 + (index % 4) * 0.55,
  speed: 5 + (index % 7) * 3,
  drift: ((index % 9) - 4) * 0.55,
  alpha: 0.18 + (index % 5) * 0.11,
}));

function drawCaveWalls() {
  const wallGradient = context.createLinearGradient(0, 0, 0, 620);
  wallGradient.addColorStop(0, "#080504");
  wallGradient.addColorStop(0.38, "#1a0d08");
  wallGradient.addColorStop(1, "#080504");
  context.fillStyle = wallGradient;
  context.fillRect(0, 0, 1100, 620);

  context.fillStyle = "#120907";
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(165, 0);
  context.lineTo(210, 75);
  context.lineTo(160, 145);
  context.lineTo(225, 220);
  context.lineTo(170, 305);
  context.lineTo(215, 395);
  context.lineTo(150, 490);
  context.lineTo(185, 620);
  context.lineTo(0, 620);
  context.closePath();
  context.fill();

  context.beginPath();
  context.moveTo(1100, 0);
  context.lineTo(935, 0);
  context.lineTo(890, 80);
  context.lineTo(940, 150);
  context.lineTo(875, 235);
  context.lineTo(930, 320);
  context.lineTo(885, 410);
  context.lineTo(950, 510);
  context.lineTo(915, 620);
  context.lineTo(1100, 620);
  context.closePath();
  context.fill();

  context.strokeStyle = "rgba(184, 111, 32, 0.22)";
  context.lineWidth = 3;
  for (let x = 35; x < 260; x += 56) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x + 38, 95);
    context.lineTo(x - 18, 185);
    context.lineTo(x + 22, 275);
    context.stroke();
  }

  function drawTrainingGuides() {
    if (!LEVELS[state.levelIndex].trainingLevel) return;

    context.save();
    context.fillStyle = "rgba(255, 217, 138, 0.68)";
    context.font = "600 15px system-ui";
    context.textAlign = "center";
    context.fillText("NODE 1", 230, 270);
    context.fillText("NODE 2", 870, 270);
    context.fillStyle = "rgba(102, 231, 239, 0.72)";
    context.fillText("Align beam", 550, 210);
    context.restore();
  }
  for (let x = 840; x < 1080; x += 62) {
    context.beginPath();
    context.moveTo(x, 620);
    context.lineTo(x - 35, 515);
    context.lineTo(x + 24, 420);
    context.lineTo(x - 18, 330);
    context.stroke();
  }
}

function drawResinFormation(x, y, scale, glow) {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  const resinGradient = context.createRadialGradient(0, 0, 5, 0, 0, 58);
  resinGradient.addColorStop(0, "#ffd98a");
  resinGradient.addColorStop(0.28, "#e79b34");
  resinGradient.addColorStop(0.72, "rgba(184, 111, 32, 0.72)");
  resinGradient.addColorStop(1, "rgba(184, 111, 32, 0)");
  context.shadowBlur = glow;
  context.shadowColor = "#ffb43c";
  context.fillStyle = resinGradient;
  context.beginPath();
  context.moveTo(-42, 32);
  context.quadraticCurveTo(-48, -12, -18, -40);
  context.quadraticCurveTo(2, -58, 20, -34);
  context.quadraticCurveTo(52, 0, 38, 35);
  context.quadraticCurveTo(0, 50, -42, 32);
  context.fill();
  context.restore();

  if (bridge.completed) {
    context.save();
    context.strokeStyle = "#66e7ef";
    context.shadowColor = "#66e7ef";
    context.shadowBlur = 22;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(bridge.x, bridge.y, Math.max(bridge.width, bridge.height) * 0.58, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }
}

function drawFossils() {
  context.save();
  context.strokeStyle = "rgba(255, 226, 173, 0.16)";
  context.fillStyle = "rgba(255, 226, 173, 0.08)";
  context.lineWidth = 5;

  context.beginPath();
  context.ellipse(125, 355, 48, 22, -0.28, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.beginPath();
  context.moveTo(88, 348);
  context.lineTo(58, 322);
  context.moveTo(98, 372);
  context.lineTo(72, 402);
  context.stroke();

  context.beginPath();
  context.ellipse(975, 225, 42, 18, 0.34, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.restore();
}

function drawCrystals() {
  const crystalData = [
    [80, 525, 34, 82, -0.18],
    [118, 545, 26, 60, 0.12],
    [985, 500, 38, 95, 0.16],
    [1030, 520, 24, 68, -0.12],
  ];

  crystalData.forEach(([x, y, width, height, angle]) => {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    const crystalGradient = context.createLinearGradient(-width / 2, 0, width / 2, 0);
    crystalGradient.addColorStop(0, "rgba(102, 231, 239, 0.12)");
    crystalGradient.addColorStop(0.5, "rgba(102, 231, 239, 0.55)");
    crystalGradient.addColorStop(1, "rgba(255, 226, 173, 0.18)");
    context.fillStyle = crystalGradient;
    context.beginPath();
    context.moveTo(0, -height);
    context.lineTo(width / 2, 0);
    context.lineTo(0, height * 0.28);
    context.lineTo(-width / 2, 0);
    context.closePath();
    context.fill();
    context.restore();
  });
}

function drawParticles(deltaTime) {
  atmosphericParticles.forEach((particle) => {
    particle.y -= particle.speed * deltaTime;
    particle.x += particle.drift * deltaTime;
    if (particle.y < -5) particle.y = 625;
    if (particle.x < -5) particle.x = 1105;
    if (particle.x > 1105) particle.x = -5;

    context.beginPath();
    context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    context.fillStyle = `rgba(255, 217, 138, ${particle.alpha})`;
    context.shadowColor = "#ffb43c";
    context.shadowBlur = 8;
    context.fill();
  });
  context.shadowBlur = 0;
}

function drawRadialLighting() {
  const lighting = context.createRadialGradient(550, 310, 60, 550, 310, 470);
  lighting.addColorStop(0, "rgba(255, 180, 60, 0.13)");
  lighting.addColorStop(0.55, "rgba(184, 111, 32, 0.07)");
  lighting.addColorStop(1, "rgba(8, 5, 4, 0)");
  context.fillStyle = lighting;
  context.fillRect(0, 0, 1100, 620);
}

function getFilterAlignment() {
  const difference = Math.abs(Math.atan2(
    Math.sin(state.angle - state.targetAngle),
    Math.cos(state.angle - state.targetAngle),
  ));
  return Math.max(0, 1 - difference / Math.PI);
}

function getMirrorAlignment() {
  if (!state.mirrors.length) return 0;
  const alignedMirrors = state.mirrors.filter((mirror) => {
    const quarterTurns = Math.round(mirror.angle / (Math.PI / 4));
    return Math.abs(mirror.angle - quarterTurns * (Math.PI / 4)) < 0.04
      && mirror.active;
  }).length;
  return alignedMirrors / state.mirrors.length;
}

function getOpticalConfiguration() {
  const filterAlignment = getFilterAlignment();
  const mirrorAlignment = getMirrorAlignment();
  const activeSwitches = state.switches.filter((switchConfig) => switchConfig.active).length;
  const switchAlignment = state.switches.length
    ? activeSwitches / state.switches.length
    : 0;
  const bridgeIllumination = Math.min(
    1,
    filterAlignment * 0.55 + mirrorAlignment * 0.3 + switchAlignment * 0.15,
  );
  return {
    filterAlignment,
    mirrorAlignment,
    switchAlignment,
    bridgeIllumination,
    isCorrect: filterAlignment > 0.94
      && mirrorAlignment > 0.99
      && switchAlignment > 0.99,
  };
}

function getNormalizedAngle(angle) {
  const fullTurn = Math.PI * 2;
  return ((angle % fullTurn) + fullTurn) % fullTurn;
}

function isFortyFiveDegreeAligned(angle) {
  const normalized = getNormalizedAngle(angle);
  const step = Math.PI / 4;
  const nearest = Math.round(normalized / step) * step;
  return Math.abs(getNormalizedAngle(normalized - nearest)) < 0.055;
}

function getActiveOpticalNodes() {
  const activeNodes = new Set();
  state.polariscopeNodes.forEach((node) => {
    const effectiveAngle = getNormalizedAngle(node.filterAngle + state.angle * 0.45);
    if (isFortyFiveDegreeAligned(effectiveAngle)) activeNodes.add(node.label);
  });
  return activeNodes;
}

function getSwitchCombinationState() {
  return state.switchCombinations.reduce((result, combination) => {
    const active = combination.required.every((switchId) =>
      state.switches.some((switchConfig) => switchConfig.id === switchId && switchConfig.active)
    );
    result[combination.bridgeNode] = active;
    return result;
  }, {});
}

function getFilterDependencyState() {
  return state.filterDependencies.every((dependency) => {
    const sourceNode = state.polariscopeNodes.find((node) => node.label.toLowerCase() === dependency.node);
    const dependentNode = state.polariscopeNodes.find((node) => node.label.toLowerCase() === dependency.dependentNode);
    if (!sourceNode || !dependentNode) return false;
    const sourceAngle = getNormalizedAngle(sourceNode.filterAngle + state.angle * 0.45);
    const targetAngle = getNormalizedAngle(dependency.requiredFilter);
    return Math.abs(Math.atan2(Math.sin(sourceAngle - targetAngle), Math.cos(sourceAngle - targetAngle))) < 0.055;
  });
}

function propagateStressAlongNetwork() {
  const combinationState = getSwitchCombinationState();
  const dependencyState = getFilterDependencyState();
  const activeNodes = getActiveOpticalNodes();

  state.stressLines.forEach((line) => {
    const sourceActive = line.from.some((coordinate) => coordinate > 0);
    const endActive = line.to.some((coordinate) => coordinate > 0);
    line.propagating = Boolean(sourceActive && endActive && dependencyState);
  });

  state.bridges.forEach((bridge) => {
    const combinationActive = !bridge.node || Boolean(combinationState[bridge.node]);
    bridge.opticalConnection = combinationActive
      && dependencyState
      && activeNodes.size >= Math.min(3, state.polariscopeNodes.length);
  });

  state.activeOpticalNodes = activeNodes;
  return { combinationState, dependencyState, activeNodes };
}

function validateLevelConfiguration() {
  const requiredNodes = state.polariscopeNodes.length;
  const activeNodes = state.activeOpticalNodes.size;
  const completedBridges = state.bridges.filter((bridge) => bridge.completed).length;
  state.validatedLevel = requiredNodes === 0
    || (activeNodes === requiredNodes
      && completedBridges === state.bridges.length
      && getFilterDependencyState());
  return state.validatedLevel;
}

function drawOpticalAlignmentFeedback() {
  const configuration = getOpticalConfiguration();
  if (!configuration.isCorrect) return;

  context.save();
  context.strokeStyle = "rgba(102, 231, 239, 0.72)";
  context.shadowColor = "#66e7ef";
  context.shadowBlur = 24;
  context.lineWidth = 3;
  context.setLineDash([18, 10]);
  context.lineDashOffset = -performance.now() * 0.025;
  context.beginPath();
  context.moveTo(260, 310);
  context.lineTo(840, 310);
  context.stroke();
  context.setLineDash([]);
  context.restore();
}

function drawBridge(bridge, alignment) {
  const opticalConfiguration = getOpticalConfiguration();
  const opticalConnection = bridge.opticalConnection !== false;
  const illumination = Math.max(alignment, bridge.illuminationProgress || 0);
  context.save();
  context.translate(bridge.x, bridge.y);
  context.rotate(bridge.angle);

  const glass = context.createLinearGradient(-bridge.width / 2, 0, bridge.width / 2, 0);
  glass.addColorStop(0, "rgba(255, 226, 173, 0.06)");
  glass.addColorStop(0.45, `rgba(255, 217, 138, ${0.09 + illumination * 0.22})`);
  glass.addColorStop(0.72, `rgba(102, 231, 239, ${0.10 + illumination * 0.22})`);
  glass.addColorStop(1, "rgba(255, 226, 173, 0.05)");
  context.fillStyle = glass;
  context.fillRect(-bridge.width / 2, -bridge.height / 2, bridge.width, bridge.height);

  context.strokeStyle = opticalConnection
    ? `rgba(255, 226, 173, ${0.28 + illumination * 0.42})`
    : "rgba(184, 111, 32, 0.22)";
  context.lineWidth = 2;
  context.strokeRect(-bridge.width / 2, -bridge.height / 2, bridge.width, bridge.height);

  context.strokeStyle = `rgba(255, 180, 60, ${0.18 + illumination * 0.48})`;
  context.shadowColor = "#ffb43c";
  context.shadowBlur = 7 + illumination * 18;
  context.beginPath();
  context.moveTo(-bridge.width / 2 + 8, -bridge.height / 2 + 2);
  context.lineTo(bridge.width / 2 - 8, -bridge.height / 2 + 2);
  context.stroke();
  context.shadowBlur = 0;

  context.strokeStyle = "rgba(255, 226, 173, 0.19)";
  context.lineWidth = 1;
  for (let x = -bridge.width / 2 + 24; x < bridge.width / 2; x += 42) {
    context.beginPath();
    context.moveTo(x, -bridge.height / 2);
    context.lineTo(x - 12, bridge.height / 2);
    context.stroke();
  }
  context.restore();

  if (bridge.obstructed) {
    context.save();
    context.strokeStyle = "rgba(184, 111, 32, 0.92)";
    context.lineWidth = 12;
    context.shadowColor = "#b86f20";
    context.shadowBlur = 18;
    context.beginPath();
    context.moveTo(bridge.x - bridge.width / 2, bridge.y);
    context.lineTo(bridge.x + bridge.width / 2, bridge.y);
    context.stroke();
    context.restore();
  }
}

function drawStressLines(alignment) {
  const opticalConfiguration = getOpticalConfiguration();
  const visibilityFactor = Math.max(alignment, opticalConfiguration.bridgeIllumination);
  propagateStressAlongNetwork();
  state.stressLines.forEach((line, index) => {
    const pulse = 0.5 + Math.sin(performance.now() * 0.0025 + index) * 0.22;
    const visibility = Math.max(
      0.05,
      line.intensity * visibilityFactor * pulse * (line.propagating ? 1.35 : 0.55),
    );
    context.save();
    context.strokeStyle = `rgba(102, 231, 239, ${visibility})`;
    context.shadowColor = "#66e7ef";
    context.shadowBlur = 5 + alignment * 16;
    context.lineWidth = 1 + visibilityFactor * 2.5;
    context.setLineDash([12, 7]);
    context.lineDashOffset = -performance.now() * 0.018;
    context.beginPath();
    context.moveTo(...line.from);
    context.lineTo(...line.to);
    context.stroke();
    context.setLineDash([]);

    const angle = Math.atan2(line.to[1] - line.from[1], line.to[0] - line.from[0]);
    const midX = (line.from[0] + line.to[0]) / 2;
    const midY = (line.from[1] + line.to[1]) / 2;
    context.translate(midX, midY);
    context.rotate(angle);
    context.strokeStyle = `rgba(255, 180, 60, ${visibility * 0.7})`;
    context.beginPath();
    context.moveTo(-18, -7);
    context.lineTo(0, 0);
    context.lineTo(-18, 7);
    context.stroke();
    context.restore();
  });
}

function drawPolariscope(alignment) {
  const { x, y, radius } = state.polariscope;
  const feedbackColor = alignment > 0.82 ? "#66e7ef" : "#ffd98a";

  context.save();
  context.translate(x, y);

  const housingGradient = context.createRadialGradient(0, 0, radius * 0.2, 0, 0, radius);
  housingGradient.addColorStop(0, "rgba(255, 217, 138, 0.2)");
  housingGradient.addColorStop(0.55, "rgba(184, 111, 32, 0.46)");
  housingGradient.addColorStop(1, "rgba(8, 5, 4, 0.88)");
  context.fillStyle = housingGradient;
  context.shadowColor = "#ffb43c";
  context.shadowBlur = 18 + alignment * 18;
  context.beginPath();
  context.arc(0, 0, radius, 0, Math.PI * 2);
  context.fill();

  context.shadowBlur = 0;
  context.strokeStyle = "rgba(255, 226, 173, 0.72)";
  context.lineWidth = 4;
  context.beginPath();
  context.arc(0, 0, radius, 0, Math.PI * 2);
  context.stroke();

  context.strokeStyle = feedbackColor;
  context.shadowColor = feedbackColor;
  context.shadowBlur = 8 + alignment * 22;
  context.lineWidth = 2;
  context.beginPath();
  context.arc(0, 0, radius * 0.78 + state.pulse * 9, 0, Math.PI * 2);
  context.stroke();

  context.save();
  context.rotate(state.angle);
  const filterGradient = context.createRadialGradient(0, 0, 8, 0, 0, radius * 0.68);
  filterGradient.addColorStop(0, "rgba(255, 226, 173, 0.42)");
  filterGradient.addColorStop(0.52, "rgba(255, 180, 60, 0.16)");
  filterGradient.addColorStop(1, "rgba(102, 231, 239, 0.08)");
  context.fillStyle = filterGradient;
  context.beginPath();
  context.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "rgba(255, 226, 173, 0.78)";
  context.lineWidth = 8;
  context.beginPath();
  context.moveTo(-radius * 0.62, 0);
  context.lineTo(radius * 0.62, 0);
  context.moveTo(0, -radius * 0.62);
  context.lineTo(0, radius * 0.62);
  context.stroke();

  context.strokeStyle = feedbackColor;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(-radius * 0.48, -radius * 0.48);
  context.lineTo(radius * 0.48, radius * 0.48);
  context.moveTo(radius * 0.48, -radius * 0.48);
  context.lineTo(-radius * 0.48, radius * 0.48);
  context.stroke();
  context.restore();

  context.shadowBlur = 0;
  context.strokeStyle = "rgba(255, 180, 60, 0.58)";
  context.lineWidth = 1;
  for (let marker = 0; marker < 12; marker += 1) {
    const markerAngle = marker * Math.PI / 6;
    context.beginPath();
    context.moveTo(Math.cos(markerAngle) * radius * 0.86, Math.sin(markerAngle) * radius * 0.86);
    context.lineTo(Math.cos(markerAngle) * radius * 0.94, Math.sin(markerAngle) * radius * 0.94);
    context.stroke();
  }

  context.rotate(-state.angle);
  context.fillStyle = feedbackColor;
  context.shadowColor = feedbackColor;
  context.shadowBlur = alignment > 0.82 ? 18 : 8;
  context.beginPath();
  context.arc(radius * 0.94, 0, 6, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawAdvancedPolariscopeNodes(alignment) {
  if (!state.polariscopeNodes.length) return;

  state.polariscopeNodes.forEach((node, index) => {
    context.save();
    context.translate(node.x, node.y);
    context.rotate(node.filterAngle + (state.levelIndex === 1 ? state.angle * 0.45 : 0));
    context.strokeStyle = index === 0 ? "#66e7ef" : "rgba(255, 217, 138, 0.82)";
    context.shadowColor = context.strokeStyle;
    context.shadowBlur = 10 + alignment * 14;
    context.lineWidth = index === 0 ? 3 : 2;
    context.beginPath();
    context.arc(0, 0, node.radius, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(-node.radius * 0.72, 0);
    context.lineTo(node.radius * 0.72, 0);
    context.moveTo(0, -node.radius * 0.72);
    context.lineTo(0, node.radius * 0.72);
    context.stroke();
    context.restore();

    context.save();
    context.fillStyle = "rgba(255, 226, 173, 0.72)";
    context.font = "600 11px system-ui";
    context.textAlign = "center";
    context.fillText(node.label, node.x, node.y + node.radius + 18);
    context.restore();
  });
}

function spawnResinDrip() {
  const bridgeTargets = state.bridges.filter((bridge) => !bridge.completed);
  const target = bridgeTargets[Math.floor(Math.random() * bridgeTargets.length)]
    || state.bridges[0];
  if (!target) return;

  state.resinDrips.push({
    x: target.x + (Math.random() - 0.5) * target.width * 0.7,
    y: 45,
    length: 34 + Math.random() * 26,
    speed: 72 + Math.random() * 38,
    width: 5 + Math.random() * 5,
    targetBridge: target,
    collided: false,
  });
  state.hazardWarningUntil = performance.now() + 1200;
  setFeedback("Resin hazard incoming", 1.2);
}

function updateResinDrips(deltaTime) {
  if (!state.hardeningResinDrips || !state.running) return;

  state.resinSpawnElapsed += deltaTime;
  if (state.resinSpawnElapsed >= 3.2) {
    state.resinSpawnElapsed = 0;
    spawnResinDrip();
  }

  state.resinDrips.forEach((drip) => {
    drip.y += drip.speed * deltaTime;
    const bridge = drip.targetBridge;
    const bridgeTop = bridge.y - bridge.height / 2;
    const bridgeBottom = bridge.y + bridge.height / 2;
    const withinBridgeX = Math.abs(drip.x - bridge.x) <= bridge.width / 2;
    const hitBridge = withinBridgeX
      && drip.y + drip.length >= bridgeTop
      && drip.y <= bridgeBottom;

    if (hitBridge && !drip.collided) {
      drip.collided = true;
      bridge.active = false;
      bridge.illuminationProgress = Math.max(0, (bridge.illuminationProgress || 0) - 0.35);
      bridge.obstructed = true;
      state.stability = Math.max(0, state.stability - 22);
      setFeedback("Stability impact", 1.1);
    }

    if (drip.collided && bridge.obstructed) {
      bridge.obstructedDuration = (bridge.obstructedDuration || 0) + deltaTime;
      if (bridge.obstructedDuration >= 2.5) {
        bridge.obstructed = false;
        bridge.obstructedDuration = 0;
      }
    }

    if (drip.y > 625) drip.collided = true;
  });

  state.resinDrips = state.resinDrips.filter((drip) => drip.y <= 625 + drip.length);
  if (state.stability <= 0) {
    state.resinCritical = true;
    finish(false);
  }
}

function drawHardeningResinDrips() {
  if (!state.hardeningResinDrips) return;
  context.save();
  context.lineCap = "round";
  state.resinDrips.forEach((drip) => {
    context.strokeStyle = drip.collided ? "rgba(184, 111, 32, 0.78)" : "rgba(255, 180, 60, 0.88)";
    context.shadowColor = "#ffb43c";
    context.shadowBlur = 16;
    context.lineWidth = drip.width;
    context.beginPath();
    context.moveTo(drip.x, drip.y - drip.length);
    context.quadraticCurveTo(drip.x + 7, drip.y - drip.length * 0.45, drip.x, drip.y);
    context.stroke();
  });
  context.restore();

  if (state.hazardWarningUntil > performance.now()) {
    const warningPulse = 0.5 + Math.sin(performance.now() * 0.012) * 0.5;
    context.save();
    context.fillStyle = `rgba(102, 231, 239, ${warningPulse})`;
    context.font = "700 16px system-ui";
    context.textAlign = "center";
    context.fillText("RESIN HAZARD", 550, 95);
    context.restore();
  }

  function spawnResinSparkles(x, y, count = 12) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 85;
      state.resinSparkles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        life: 0.45 + Math.random() * 0.55,
        radius: 1 + Math.random() * 2.5,
        color: index % 3 === 0 ? "#66e7ef" : "#ffb43c",
      });
    }
  }

  function updateFeedbackParticles(deltaTime) {
    state.resinSparkles.forEach((particle) => {
      particle.x += particle.vx * deltaTime;
      particle.y += particle.vy * deltaTime;
      particle.vy += 40 * deltaTime;
      particle.life -= deltaTime;
    });
    state.resinSparkles = state.resinSparkles.filter((particle) => particle.life > 0);

    state.switchPulses.forEach((pulse) => {
      pulse.radius += 90 * deltaTime;
      pulse.life -= deltaTime;
    });
    state.switchPulses = state.switchPulses.filter((pulse) => pulse.life > 0);

    state.feedbackBursts.forEach((burst) => {
      burst.radius += 70 * deltaTime;
      burst.life -= deltaTime;
    });
    state.feedbackBursts = state.feedbackBursts.filter((burst) => burst.life > 0);
  }

  function drawFeedbackParticles() {
    state.resinSparkles.forEach((particle) => {
      context.save();
      context.globalAlpha = Math.max(0, particle.life);
      context.fillStyle = particle.color;
      context.shadowColor = particle.color;
      context.shadowBlur = 10;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      context.fill();
      context.restore();
    });

    state.switchPulses.forEach((pulse) => {
      context.save();
      context.globalAlpha = Math.max(0, pulse.life);
      context.strokeStyle = pulse.active ? "#66e7ef" : "#ffb43c";
      context.shadowColor = context.strokeStyle;
      context.shadowBlur = 14;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    });

    state.feedbackBursts.forEach((burst) => {
      context.save();
      context.globalAlpha = Math.max(0, burst.life);
      context.strokeStyle = "#ffd98a";
      context.shadowColor = "#ffb43c";
      context.shadowBlur = 18;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(burst.x, burst.y, burst.radius, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    });
  }
}

function drawRhythmIndicator() {
  if (!state.running) return;
  const beatPosition = (state.beatElapsed % state.beatDuration) / state.beatDuration;
  const targetPosition = state.polariscope.x + (beatPosition - 0.5) * 420;
  const beatSize = 7 + (1 - Math.abs(beatPosition - 0.5) * 2) * 8;

  context.save();
  context.strokeStyle = "rgba(255, 226, 173, 0.24)";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(state.polariscope.x - 210, 535);
  context.lineTo(state.polariscope.x + 210, 535);
  context.stroke();

  context.fillStyle = "#66e7ef";
  context.shadowColor = "#66e7ef";
  context.shadowBlur = 14;
  context.beginPath();
  context.arc(targetPosition, 535, beatSize, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#ffd98a";
  context.shadowColor = "#ffb43c";
  context.beginPath();
  context.arc(state.polariscope.x, 535, 10, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function loadLevel(index) {
  const level = LEVELS[index];
  state.levelIndex = index;
  state.polariscope = structuredClone(level.polariscope);
  state.polariscopeNodes = structuredClone(level.polariscopeNodes || []);
  state.beatDuration = level.beatDuration || 1.5;
  state.filterAngles = [...level.filterAngles];
  state.bridges = structuredClone(level.bridges);
  state.mirrors = structuredClone(level.mirrors);
  state.stressLines = structuredClone(level.stressLines);
  state.switches = structuredClone(level.switches);
  state.switchCombinations = structuredClone(level.switchCombinations || []);
  state.filterDependencies = structuredClone(level.filterDependencies || []);
  state.activeOpticalNodes = new Set();
  state.validatedLevel = false;
  state.targetAlignments = level.targetAlignments;
  state.hardeningResinDrips = level.hardeningResinDrips;
  state.bridges = state.bridges.map((bridge) => ({
    ...bridge,
    active: false,
    completed: false,
    illuminationProgress: 0,
  }));
  state.angle = level.polariscope.filterAngle;
  state.targetAngle = level.filterAngles[1];
  levelElement.textContent = `Level ${index + 1} / ${LEVELS.length}`;
  levelNameElement.textContent = level.name;
  objectiveTextElement.textContent = level.objective;
  updateControls();
}

function updateBridgeProgress() {
  const configuration = getOpticalConfiguration();
  propagateStressAlongNetwork();
  const activeStressLines = state.stressLines.filter((line) =>
    line.propagating && line.intensity * configuration.bridgeIllumination > 0.42
  ).length;

  state.bridges.forEach((bridge, index) => {
    const requiredSwitch = state.switches[index];
    bridge.active = configuration.isCorrect
      && bridge.opticalConnection
      && (!requiredSwitch || requiredSwitch.active)
      && activeStressLines > 0
      && index < Math.ceil(configuration.bridgeIllumination * state.bridges.length);
    bridge.completed = bridge.active && bridge.illuminationProgress >= 1;
  });

  state.bridges.forEach((bridge) => {
    if (bridge.active && !bridge.obstructed) {
      bridge.illuminationProgress = Math.min(
        1,
        (bridge.illuminationProgress || 0) + 0.025,
      );
    } else {
      bridge.illuminationProgress = Math.max(
        0,
        (bridge.illuminationProgress || 0) - 0.04,
      );
    }
  });

  state.objectiveProgress = state.bridges.length
    ? state.bridges.filter((bridge) => bridge.completed).length / state.bridges.length
    : 0;

  state.bridges.forEach((bridge) => {
    bridge.completed = bridge.active && bridge.illuminationProgress >= 1;
  });
  state.objectiveProgress = state.bridges.length
    ? state.bridges.filter((bridge) => bridge.completed).length / state.bridges.length
    : 0;
  return state.objectiveProgress;
}

function toggleConnectedSwitch(switchConfig) {
  switchConfig.active = !switchConfig.active;

  state.switchPulses.push({
    x: switchConfig.x,
    y: switchConfig.y,
    radius: 18,
    life: 0.7,
    active: switchConfig.active,
  });
  spawnResinSparkles(switchConfig.x, switchConfig.y, 14);

  state.mirrors
    .filter((mirror) => mirror.connectedSwitch === switchConfig.id)
    .forEach((mirror) => {
      mirror.active = switchConfig.active;
      mirror.targetAngle += Math.PI / 4;
    });

  switchStatus.textContent = switchConfig.active
    ? `${switchConfig.id} switched on`
    : `${switchConfig.id} switched off`;
  updateControls();
}

function updateMirrorAnimation(deltaTime) {
  const rotationSpeed = 3.2;
  state.mirrors.forEach((mirror) => {
    const difference = mirror.targetAngle - mirror.angle;
    if (Math.abs(difference) < 0.001) {
      mirror.angle = mirror.targetAngle;
      return;
    }
    mirror.angle += difference * Math.min(1, deltaTime * rotationSpeed);
  });
}

function resizeCanvas() {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = 1100 * pixelRatio;
  canvas.height = 620 * pixelRatio;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  draw();
}

function draw() {
  context.clearRect(0, 0, 1100, 620);
  const alignment = getFilterAlignment();
  updateBridgeProgress();
  drawCaveWalls();
  drawResinFormation(105, 170, 1.15, 24);
  drawResinFormation(995, 170, 0.95, 20);
  drawResinFormation(550, 535, 0.72, 18);
  drawFossils();
  drawCrystals();
  drawRadialLighting();
  drawTrainingGuides();

  state.bridges.forEach((bridge) => drawBridge(bridge, alignment));

  state.mirrors.forEach((mirror) => {
    context.save();
    context.translate(mirror.x, mirror.y);
    context.rotate(mirror.angle);
    context.strokeStyle = mirror.active ? "#66e7ef" : "#d99a45";
    context.shadowColor = context.strokeStyle;
    context.shadowBlur = mirror.active ? 12 : 4;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(-28, 0);
    context.lineTo(28, 0);
    context.stroke();
    context.restore();
  });

  drawStressLines(alignment);
  drawOpticalAlignmentFeedback();

  state.switches.forEach((switchConfig) => {
    context.beginPath();
    context.arc(switchConfig.x, switchConfig.y, 12, 0, Math.PI * 2);
    context.fillStyle = switchConfig.active ? "#66e7ef" : "#b86f20";
    context.fill();

    context.strokeStyle = switchConfig.active ? "#66e7ef" : "rgba(255, 226, 173, 0.45)";
    context.lineWidth = switchConfig.active ? 3 : 1;
    context.beginPath();
    context.arc(switchConfig.x, switchConfig.y, 18, 0, Math.PI * 2);
    context.stroke();

    context.fillStyle = switchConfig.active ? "#dfffff" : "#160d08";
    context.beginPath();
    context.arc(switchConfig.x, switchConfig.y, 5, 0, Math.PI * 2);
    context.fill();
  });

  drawPolariscope(alignment);
  drawAdvancedPolariscopeNodes(alignment);
  drawRhythmIndicator();
}

function getTimingQuality() {
  const beatPosition = (state.beatElapsed % state.beatDuration) / state.beatDuration;
  const distanceFromBeat = Math.min(beatPosition, 1 - beatPosition);
  if (distanceFromBeat <= 0.08) return "perfect";
  if (distanceFromBeat <= 0.18) return "good";
  return "early";
}

function setFeedback(message, duration = 0.8) {
  state.feedback = message;
  state.feedbackUntil = performance.now() + duration * 1000;
  switchStatus.textContent = message;
}

function align() {
  if (!state.running) return;

  const difference = Math.abs(Math.atan2(
    Math.sin(state.angle - state.targetAngle),
    Math.cos(state.angle - state.targetAngle),
  ));
  const timingQuality = getTimingQuality();
  const angleMatched = difference < 0.18;

  if (angleMatched && timingQuality !== "early") {
    const timingPoints = timingQuality === "perfect" ? 2 : 1;
    state.score += timingPoints;
    state.targetAngle = state.filterAngles[state.score % state.filterAngles.length];
    state.beatIndex += 1;
    state.beatElapsed = 0;
    state.switches.forEach((switchConfig, index) => {
      const activeSwitches = (state.score - 1) % state.switches.length + 1;
      const shouldBeActive = index < activeSwitches;
      if (switchConfig.active !== shouldBeActive) toggleConnectedSwitch(switchConfig);
    });
    state.pulse = 1;
    state.feedbackBursts.push({
      x: state.polariscope.x,
      y: state.polariscope.y,
      radius: state.polariscope.radius,
      life: 0.85,
    });
    spawnResinSparkles(state.polariscope.x, state.polariscope.y, 24);
    setFeedback(timingQuality === "perfect" ? "Perfect resonance" : "Good resonance");
  } else {
    state.score = Math.max(0, state.score - 1);
    setFeedback(angleMatched ? "Catch the beat" : "Angle not aligned");
  }

  state.best = Math.max(state.best, state.score);
  localStorage.setItem("amber-polariscope-best", String(state.best));
  scoreElement.textContent = state.score;
  bestElement.textContent = state.best;
  if (state.score >= state.targetAlignments) {
    const levelValidated = validateLevelConfiguration();
    if (levelValidated) finish(true);
    else setFeedback("Complete optical network", 1.4);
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

  const alignment = getFilterAlignment();
  const degrees = Math.round(state.angle * 180 / Math.PI);
  const normalizedDegrees = ((degrees % 360) + 360) % 360;
  rotationValue.textContent = `${normalizedDegrees}°`;
  stabilityValue.textContent = `${Math.round(state.stability)}%`;
  stabilityFill.style.width = `${state.stability}%`;
  stabilityMeter.setAttribute("aria-valuenow", String(Math.round(state.stability)));

  const configuration = getOpticalConfiguration();
  const network = propagateStressAlongNetwork();
  validateLevelConfiguration();
  const activeSwitchCount = state.switches.filter((switchConfig) => switchConfig.active).length;
  const switchSummary = `${activeSwitchCount}/${state.switches.length} switches`;
  if (configuration.isCorrect) {
    switchStatus.textContent = network.dependencyState
      ? "Optical network aligned"
      : "Filter dependency pending";
  }

  objectiveTextElement.textContent = `${LEVELS[state.levelIndex].objective} Progress: ${Math.round((state.objectiveProgress || 0) * 100)}%. Nodes: ${state.activeOpticalNodes.size}/${state.polariscopeNodes.length}. ${switchSummary}.`;
}

function loop(timestamp) {
  const deltaTime = state.lastFrameTime
    ? Math.min((timestamp - state.lastFrameTime) / 1000, 0.1)
    : 0;
  state.lastFrameTime = timestamp;

  if (state.running) {
    state.beatElapsed += deltaTime;
    if (state.beatElapsed >= state.beatDuration) {
      state.beatElapsed %= state.beatDuration;
      state.beatIndex += 1;
      setFeedback("Beat");
    }
  }
  state.pulse = Math.max(0, state.pulse - deltaTime * 0.75);
  updateMirrorAnimation(deltaTime);
  updateResinDrips(deltaTime);
  updateFeedbackParticles(deltaTime);
  draw();
  drawHardeningResinDrips();
  drawFeedbackParticles();
  drawParticles(deltaTime);
  if (state.feedbackUntil && performance.now() >= state.feedbackUntil) {
    state.feedbackUntil = 0;
    state.feedback = "Awaiting rhythm";
  }
  requestAnimationFrame(loop);
}

function finish(won) {
  state.running = false;
  clearInterval(state.timerId);
  state.timerId = null;
  if (state.resinCritical) loseOverlay.querySelector("p:not(.eyebrow)").textContent =
    "Critical resin hardening occurred. Restore stability and reconnect the bridge network.";
  (won ? winOverlay : loseOverlay).hidden = false;
  switchStatus.textContent = won ? "Cavern restored" : "Sequence expired";
}

function start() {
  clearInterval(state.timerId);
  state.running = true;
  state.score = 0;
  state.beatElapsed = 0;
  state.beatIndex = 0;
  state.feedbackUntil = 0;
  state.stability = 100;
  state.resinCritical = false;
  state.hazardWarningUntil = 0;
  state.resinDrips = [];
  state.resinSpawnElapsed = 0;
  state.resinSparkles = [];
  state.switchPulses = [];
  state.feedbackBursts = [];
  loadLevel(state.levelIndex);
  state.objectiveProgress = 0;
  state.bridges.forEach((bridge) => {
    bridge.active = false;
    bridge.completed = false;
    bridge.illuminationProgress = 0;
  });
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

function rotateFilter(direction) {
  if (!state.running) return;
  state.angle += direction * Math.PI / 4;
  state.polariscopeNodes.forEach((node) => {
    node.filterAngle = getNormalizedAngle(node.filterAngle + direction * Math.PI / 4);
  });
  updateControls();
}

function canvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) * (1100 / bounds.width),
    y: (event.clientY - bounds.top) * (620 / bounds.height),
  };
}

function findSwitchAtPoint(point) {
  return state.switches.find((switchConfig) =>
    Math.hypot(point.x - switchConfig.x, point.y - switchConfig.y) <= 28
  );
}

function findPolariscopeNodeAtPoint(point) {
  return state.polariscopeNodes.find((node) =>
    Math.hypot(point.x - node.x, point.y - node.y) <= node.radius + 12
  );
}

function activateFocusedSwitch() {
  const activeSwitch = state.switches.find((switchConfig) =>
    switchConfig.id === canvas.dataset.focusedSwitch
  );
  if (activeSwitch) toggleConnectedSwitch(activeSwitch);
}

function setCanvasKeyboardFocus() {
  canvas.tabIndex = 0;
  canvas.setAttribute(
    "aria-label",
    "Amber polariscope. Use arrow keys to rotate, Space to align, and Enter to toggle the focused switch.",
  );
}

window.addEventListener("keydown", (event) => {
  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    event.preventDefault();
    rotateFilter(-1);
  } else if (event.code === "ArrowRight" || event.code === "KeyD") {
    event.preventDefault();
    rotateFilter(1);
  } else if (event.code === "Space") {
    event.preventDefault();
    align();
  } else if (event.code === "Enter") {
    event.preventDefault();
    activateFocusedSwitch();
  }
  updateControls();
});

canvas.addEventListener("click", (event) => {
  if (!state.running) return;
  const switchConfig = findSwitchAtPoint(canvasPoint(event));
  if (switchConfig) {
    canvas.dataset.focusedSwitch = switchConfig.id;
    toggleConnectedSwitch(switchConfig);
    return;
  }

  const node = findPolariscopeNodeAtPoint(canvasPoint(event));
  if (node) {
    state.angle = node.filterAngle;
    updateControls();
  }
});

canvas.addEventListener("pointermove", (event) => {
  const point = canvasPoint(event);
  canvas.style.cursor = findSwitchAtPoint(point) || findPolariscopeNodeAtPoint(point)
    ? "pointer"
    : "crosshair";
});

canvas.addEventListener("pointerleave", () => {
  canvas.style.cursor = "crosshair";
});

startButton.addEventListener("click", start);
restartButton.addEventListener("click", start);
playAgainButtons.forEach((button) => button.addEventListener("click", start));
window.addEventListener("resize", resizeCanvas);
setCanvasKeyboardFocus();
loadLevel(state.levelIndex);
updateControls();
resizeCanvas();
requestAnimationFrame(loop);
