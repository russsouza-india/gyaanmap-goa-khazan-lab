import { MIN_TIDE, MAX_TIDE, SEASONS, initialState, waterMovement, advancePond } from "./model.js";

const byId = (id) => document.getElementById(id);
const slider = byId("tide");
const gateSelect = byId("gate-mode");
const playButton = byId("play-tide");
const landscape = byId("landscape");
const riverWater = byId("river-water");
const pondWater = byId("pond-water");
const gateBlade = byId("gate-blade");
const status = byId("gate-status");
const stateIcon = byId("state-icon");
const stateTitle = byId("state-title");
const stateExplanation = byId("state-explanation");
const flowLeft = byId("flow-left");
const flowRight = byId("flow-right");
const tideReading = byId("tide-reading");
const riverReading = byId("river-level");
const pondReading = byId("pond-level");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

const messages = {
  draining: {
    icon: "←",
    title: "Poiem to nhoi",
    text: "The pond is higher. Its water pushes the gate open and drains towards the river.",
    manual: "The gate is held open towards the nhoi and the pond is higher, so water drains towards the river.",
  },
  entering: {
    icon: "→",
    title: "Nhoi to poiem",
    text: "The river is higher. Brackish water flows into the pond through the gate held open by hand towards the nhoi.",
  },
  blocked: {
    icon: "■",
    title: "Rising tide held back",
    text: "The river is higher than the pond. Water presses the gate shut and stays on the river side.",
  },
  held: {
    icon: "■",
    title: "Water stays on each side",
    text: "The gate is held shut. Rain can still raise the pond level.",
    dry: "The gate is held shut. Switch to “Open by hand” to let water pass between the river and pond.",
  },
  equal: {
    icon: "—",
    title: "Levels are nearly equal",
    text: "There is too little difference between the two levels to show a clear flow.",
  },
};

const cycleLength = 18000;
const tideMiddle = (MIN_TIDE + MAX_TIDE) / 2;
const tideAmplitude = (MAX_TIDE - MIN_TIDE) / 2;
let state = initialState();
let playing = false;
let cycleStarted = 0;
let cyclePhase = 0;
let riverDrawn = state.tide;
let pondDrawn = state.pond;
let lastMovement = "";
let lastTime;

function setPlaying(active) {
  if (active) {
    cycleStarted = performance.now();
    cyclePhase = Math.asin((state.tide - tideMiddle) / tideAmplitude);
  }
  playing = active;
  playButton.setAttribute("aria-pressed", String(active));
  byId("play-icon").textContent = active ? "Ⅱ" : "▶";
  byId("play-text").textContent = active ? "Pause the tide" : "Play the tide";
}

function setTide(value) {
  setPlaying(false);
  state.tide = value;
  renderReadings();
  renderMovement();
}

const manualControls = document.createElement("div");
manualControls.className = "quick-controls";
manualControls.style.marginTop = "8px";
const manualOpen = document.createElement("button");
const manualClose = document.createElement("button");
manualOpen.type = manualClose.type = "button";
manualOpen.textContent = "Open by hand";
manualClose.textContent = "Close by hand";
manualControls.append(manualOpen, manualClose);
gateSelect.after(manualControls);
function syncManualButtons() {
  manualOpen.setAttribute("aria-pressed", String(state.gate === "manual"));
  manualClose.setAttribute("aria-pressed", String(state.gate === "hold"));
}
function setManualGate(mode) {
  if (state.season !== "dry") return;
  state.gate = mode;
  gateSelect.value = mode;
  syncManualButtons();
  renderMovement();
}
manualOpen.addEventListener("click", () => setManualGate("manual"));
manualClose.addEventListener("click", () => setManualGate("hold"));

function configureGate() {
  const season = SEASONS[state.season];
  gateSelect.replaceChildren(...season.gates.map(([value, label]) => new Option(label, value)));
  gateSelect.value = state.gate;
  byId("mode-hint").textContent = season.hint;
  manualControls.hidden = state.season !== "dry";
  manualControls.style.display = state.season === "dry" ? "flex" : "none";
  syncManualButtons();
  landscape.classList.toggle("is-dry", state.season === "dry");
}

function setText(element, text) {
  if (element.textContent !== String(text)) element.textContent = text;
}

function renderReadings() {
  const rounded = Math.round(state.tide);
  const tideName = rounded <= 35 ? "Low" : rounded >= 70 ? "High" : "Mid tide";
  const valueText = `${rounded} out of 100, ${tideName.toLowerCase()}`;
  if (slider.valueAsNumber !== rounded) slider.value = rounded;
  if (slider.getAttribute("aria-valuetext") !== valueText) slider.setAttribute("aria-valuetext", valueText);
  setText(tideReading, tideName);
  setText(riverReading, rounded);
  setText(pondReading, Math.round(state.pond));
}

function renderMovement() {
  const movement = waterMovement(state);
  const movementKey = `${state.season}:${state.gate}:${movement.message}`;
  if (movementKey === lastMovement) return;

  lastMovement = movementKey;
  const copy = messages[movement.message];
  const text = (state.gate === "manual" && copy.manual) || (state.season === "dry" && copy.dry) || copy.text;
  stateIcon.textContent = copy.icon;
  stateTitle.textContent = copy.title;
  stateExplanation.textContent = text;
  status.textContent = movement.open ? (state.gate === "manual" ? "Manually open" : "Gate open") : "Gate shut";
  status.classList.toggle("closed", !movement.open);
  flowLeft.classList.toggle("is-hidden", movement.direction !== -1);
  flowRight.classList.toggle("is-hidden", movement.direction !== 1);

  // Both automatic and manual opening swing the shutter towards the nhoi (left).
  const gateAngle = movement.open ? (state.gate === "manual" ? 63 : 57) : 0;
  gateBlade.style.transform = `rotate(${gateAngle}deg)`;
}

function drawWater() {
  riverWater.setAttribute("transform", `translate(0 ${(280 - riverDrawn * 1.07).toFixed(2)})`);
  pondWater.setAttribute("transform", `translate(0 ${(280 - pondDrawn * 1.07).toFixed(2)})`);
}

function animate(time) {
  const seconds = lastTime === undefined ? 0 : Math.min((time - lastTime) / 1000, .05);
  lastTime = time;
  if (playing) {
    const phase = cyclePhase + (time - cycleStarted) / cycleLength * 2 * Math.PI;
    state.tide = tideMiddle + Math.sin(phase) * tideAmplitude;
  }
  state.pond = advancePond(state, seconds);
  const settle = reduceMotion.matches ? 1 : 1 - Math.exp(-seconds * 15);
  riverDrawn += (state.tide - riverDrawn) * settle;
  pondDrawn += (state.pond - pondDrawn) * settle;
  drawWater();
  renderReadings();
  renderMovement();
  requestAnimationFrame(animate);
}

slider.addEventListener("input", () => setTide(slider.valueAsNumber));
byId("low-tide").addEventListener("click", () => setTide(MIN_TIDE));
byId("high-tide").addEventListener("click", () => setTide(MAX_TIDE));
document.querySelectorAll('input[name="season"]').forEach((input) => {
  input.addEventListener("change", () => {
    state.season = input.value;
    state.gate = SEASONS[input.value].gates[0][0];
    state.pond = SEASONS[input.value].initialPond;
    configureGate();
    renderReadings();
    renderMovement();
  });
});
gateSelect.addEventListener("change", () => {
  state.gate = gateSelect.value;
  syncManualButtons();
  renderMovement();
});
playButton.addEventListener("click", () => setPlaying(!playing));
byId("reset").addEventListener("click", () => {
  state = initialState();
  document.querySelector('input[name="season"][value="monsoon"]').checked = true;
  setPlaying(false);
  configureGate();
  renderReadings();
  renderMovement();
});

configureGate();
drawWater();
renderReadings();
renderMovement();
requestAnimationFrame(animate);

const questions = [
  {
    prompt: "In automatic drainage mode, when can the poiem drain into the nhoi?",
    choices: ["When the pond is higher than the river", "When the river is higher than the pond", "When the levels are equal"],
    correct: 0,
    why: "The higher pond pushes the gate open so water can drain to the river.",
  },
  {
    prompt: "In automatic drainage mode, what happens when the nhoi rises above the poiem?",
    choices: ["The pond drains faster", "The river pushes the gate shut", "The river flows into the pond"],
    correct: 1,
    why: "The higher river pushes the gate shut and holds tidal water back.",
  },
  {
    prompt: "It is non-monsoon. You open the gate by hand while the river is higher. Where does water go?",
    choices: ["From the pond to the river", "It stays on both sides", "From the river to the pond"],
    correct: 2,
    why: "An open gate lets water move from the higher river to the lower pond.",
  },
  {
    prompt: "Which khazan feature is the raised bank that protects the land?",
    choices: ["The bandh", "The poiem", "The manos"],
    correct: 0,
    why: "The bandh is the raised bank. The manos is the sluice gate fitted into an opening in it.",
  },
];

const quiz = { index: 0, score: 0, answered: false };
const progress = byId("quiz-progress");
const question = byId("question-heading");
const options = byId("quiz-options");
const feedback = byId("quiz-feedback");
const nextButton = byId("quiz-next");
const restartButton = byId("quiz-restart");

function quizSteps() {
  byId("quiz-steps").replaceChildren(...questions.map((_, index) => {
    const step = document.createElement("span");
    if (index < quiz.index) step.className = "complete";
    if (index === quiz.index) step.className = "current";
    return step;
  }));
}

function renderQuiz(focusHeading = false) {
  quiz.answered = false;
  nextButton.hidden = true;
  quizSteps();

  const item = questions[quiz.index];
  restartButton.hidden = Boolean(item);
  if (!item) {
    progress.textContent = "Quiz complete";
    question.textContent = `You got ${quiz.score} of ${questions.length} correct.`;
    options.replaceChildren();
    feedback.textContent = "Try the quiz again to practise the flow of water and the Konkani terms.";
  } else {
    progress.textContent = `Question ${quiz.index + 1} of ${questions.length}`;
    question.textContent = item.prompt;
    options.replaceChildren(...item.choices.map((choice, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "quiz-option";
      const letter = document.createElement("span");
      letter.className = "option-letter";
      letter.textContent = "ABC"[index];
      letter.setAttribute("aria-hidden", "true");
      button.append(letter, choice);
      button.addEventListener("click", () => answerQuiz(index));
      return button;
    }));
    feedback.textContent = "";
  }
  if (focusHeading) question.focus();
}

function answerQuiz(index) {
  if (quiz.answered) return;
  quiz.answered = true;

  const item = questions[quiz.index];
  const correct = index === item.correct;
  if (correct) quiz.score += 1;
  [...options.children].forEach((button, optionIndex) => {
    button.setAttribute("aria-disabled", "true");
    button.classList.toggle("is-correct", optionIndex === item.correct);
    button.classList.toggle("is-wrong", !correct && optionIndex === index);
  });
  feedback.textContent = `${correct ? "Correct!" : "Try this reasoning."} ${item.why}`;
  nextButton.textContent = quiz.index === questions.length - 1 ? "See my result" : "Next question";
  nextButton.hidden = false;
}

nextButton.addEventListener("click", () => {
  quiz.index += 1;
  renderQuiz(true);
});
restartButton.addEventListener("click", () => {
  quiz.index = 0;
  quiz.score = 0;
  renderQuiz(true);
});
renderQuiz();
