const fallbackCards = [
  { front: "forty", back: "bốn mươi" },
  { front: "eighty", back: "tám mươi" },
  { front: "one hundred", back: "một trăm" },
  { front: "plus", back: "cộng" },
  { front: "minus", back: "trừ" },
  { front: "times", back: "nhân" },
  { front: "divided by", back: "chia" },
  { front: "first", back: "thứ nhất" },
  { front: "twelfth", back: "thứ mười hai" },
  { front: "twenty-first", back: "thứ hai mươi mốt" },
  { front: "the fifteenth of June", back: "ngày 15 tháng 6" },
];

const fileInput = document.querySelector("#fileInput");
const cardButton = document.querySelector("#cardButton");
const cardCounter = document.querySelector("#cardCounter");
const cardText = document.querySelector("#cardText");
const meaningText = document.querySelector("#meaningText");
const statusText = document.querySelector("#statusText");
const nextZone = document.querySelector("#nextZone");
const modeButtons = [...document.querySelectorAll(".mode-button")];
const musicButton = document.querySelector("#musicButton");
const correctButton = document.querySelector("#correctButton");
const wrongButton = document.querySelector("#wrongButton");
const correctCount = document.querySelector("#correctCount");
const wrongCount = document.querySelector("#wrongCount");
const scoreCount = document.querySelector("#scoreCount");
const comboCount = document.querySelector("#comboCount");
const levelText = document.querySelector("#levelText");
const progressText = document.querySelector("#progressText");
const accuracyText = document.querySelector("#accuracyText");
const progressFill = document.querySelector("#progressFill");
const resetButton = document.querySelector("#resetButton");
const shuffleButton = document.querySelector("#shuffleButton");
const replayButton = document.querySelector("#replayButton");
const revealButton = document.querySelector("#revealButton");
const autoButton = document.querySelector("#autoButton");
const allCardsButton = document.querySelector("#allCardsButton");
const previewList = document.querySelector("#previewList");
const feedbackBurst = document.querySelector("#feedbackBurst");
const answerForm = document.querySelector("#answerForm");
const answerInput = document.querySelector("#answerInput");
const autoStatus = document.querySelector("#autoStatus");
const musicVolume = document.querySelector("#musicVolume");
const effectVolume = document.querySelector("#effectVolume");
const wrongList = document.querySelector("#wrongList");
const practiceWrongButton = document.querySelector("#practiceWrongButton");

const pdfWorkerUrl = "vendor/pdf.worker.min.js";
const storageKey = "quan-flashcards-progress-v2";

if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

let allCards = fallbackCards;
let cards = fallbackCards;
let currentIndex = 0;
let revealed = false;
let studyMode = "meaning";
let scoredCurrent = false;
let currentResult = null;
let score = { correct: 0, wrong: 0, combo: 0, bestCombo: 0 };
let wrongCards = [];
let audioContext = null;
let musicGain = null;
let musicTimer = null;
let musicStep = 0;
let feedbackTimer = null;
let autoTimer = null;
let autoRemaining = 5;
let musicVolumeValue = 0.28;
let effectVolumeValue = 1;

function cleanCell(value) {
  return String(value ?? "")
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .trim();
}

function cardKey(card) {
  return `${card.front}\u0000${card.back}`;
}

function normalizeAnswer(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function editDistance(first, second) {
  const previous = Array.from({ length: second.length + 1 }, (_, index) => index);
  const current = Array(second.length + 1).fill(0);

  for (let i = 1; i <= first.length; i += 1) {
    current[0] = i;

    for (let j = 1; j <= second.length; j += 1) {
      const cost = first[i - 1] === second[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }

    previous.splice(0, previous.length, ...current);
  }

  return previous[second.length];
}

function isCloseAnswer(input, expected) {
  const answer = normalizeAnswer(input);
  const target = normalizeAnswer(expected);

  if (!answer || !target) {
    return false;
  }

  if (answer === target) {
    return true;
  }

  if (Math.min(answer.length, target.length) >= 3 && (target.includes(answer) || answer.includes(target))) {
    return true;
  }

  const longest = Math.max(answer.length, target.length);
  const similarity = 1 - editDistance(answer, target) / longest;
  return similarity >= 0.78;
}

function isTypedAnswerCorrect(input) {
  const card = cards[currentIndex];
  const possibleAnswers = [card.front, card.back]
    .flatMap((value) => String(value).split(/\s*(?:\/|;|\||,|\bor\b)\s*/i))
    .filter(Boolean);

  return possibleAnswers.some((answer) => isCloseAnswer(input, answer));
}

function saveState() {
  const state = {
    allCards,
    cards,
    currentIndex,
    revealed,
    studyMode,
    scoredCurrent,
    currentResult,
    score,
    wrongCards,
    musicVolumeValue,
    effectVolumeValue,
  };

  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    statusText.textContent = "Trình duyệt không lưu được tiến độ, nhưng vẫn học tiếp được.";
  }
}

function restoreState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");

    if (!saved?.cards?.length) {
      return;
    }

    allCards = saved.allCards?.length ? saved.allCards : saved.cards;
    cards = saved.cards;
    currentIndex = Math.min(saved.currentIndex || 0, cards.length - 1);
    revealed = Boolean(saved.revealed);
    studyMode = saved.studyMode || "meaning";
    scoredCurrent = Boolean(saved.scoredCurrent);
    currentResult = saved.currentResult || null;
    score = { correct: 0, wrong: 0, combo: 0, bestCombo: 0, ...saved.score };
    wrongCards = Array.isArray(saved.wrongCards) ? saved.wrongCards : [];
    musicVolumeValue = Number.isFinite(saved.musicVolumeValue) ? saved.musicVolumeValue : 0.28;
    effectVolumeValue = Number.isFinite(saved.effectVolumeValue) ? saved.effectVolumeValue : 1;
    statusText.textContent = "Đã khôi phục tiến độ lần học trước.";
  } catch {
    statusText.textContent = "Không đọc được tiến độ cũ, đang dùng bộ mẫu.";
  }
}

function getObjectValue(card, keys) {
  const normalized = Object.fromEntries(
    Object.entries(card).map(([key, value]) => [key.toLowerCase().trim(), value]),
  );

  for (const key of keys) {
    if (normalized[key] !== undefined) {
      return normalized[key];
    }
  }

  return "";
}

function normalizeCards(items) {
  return items
    .map((item) => {
      if (Array.isArray(item)) {
        return { front: cleanCell(item[0]), back: cleanCell(item[1]) };
      }

      if (typeof item === "object" && item !== null) {
        return {
          front: cleanCell(
            getObjectValue(item, ["english", "en", "front", "word", "term", "question", "tu"]),
          ),
          back: cleanCell(
            getObjectValue(item, ["meaning", "vietnamese", "vi", "back", "answer", "definition", "nghia"]),
          ),
        };
      }

      return null;
    })
    .filter((item) => item && item.front && item.back);
}

function splitDelimitedLine(line, delimiter) {
  const cells = [];
  let current = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"' && next === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      quoted = !quoted;
      continue;
    }

    if (char === delimiter && !quoted) {
      cells.push(cleanCell(current));
      current = "";
      continue;
    }

    current += char;
  }

  cells.push(cleanCell(current));
  return cells;
}

function guessDelimiter(lines) {
  const delimiters = ["\t", ",", ";", "|"];
  let best = ",";
  let bestScore = 0;

  for (const delimiter of delimiters) {
    const score = lines.reduce((total, line) => total + Math.max(0, splitDelimitedLine(line, delimiter).length - 1), 0);

    if (score > bestScore) {
      best = delimiter;
      bestScore = score;
    }
  }

  return best;
}

function parseMarkdownTable(lines) {
  const tableRows = lines
    .filter((line) => line.trim().startsWith("|") && line.trim().endsWith("|"))
    .map((line) => splitDelimitedLine(line.trim().slice(1, -1), "|"))
    .filter((cells) => cells.length >= 2 && !cells.every((cell) => /^:?-{3,}:?$/.test(cell)));

  if (tableRows.length < 2) {
    return [];
  }

  const [header, ...rows] = tableRows;
  const frontIndex = header.findIndex((cell) => /english|front|word|term|tiếng anh|tu/i.test(cell));
  const backIndex = header.findIndex((cell) => /meaning|back|answer|definition|nghĩa|vietnamese|tiếng việt/i.test(cell));

  return rows
    .map((row) => ({
      front: cleanCell(row[frontIndex >= 0 ? frontIndex : 0]),
      back: cleanCell(row[backIndex >= 0 ? backIndex : 1]),
    }))
    .filter((card) => card.front && card.back);
}

function parseTextCards(text) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const markdownCards = parseMarkdownTable(lines);
  if (markdownCards.length) {
    return markdownCards;
  }

  const delimiter = guessDelimiter(lines);
  const delimiterRows = lines
    .map((line) => splitDelimitedLine(line, delimiter))
    .filter((cells) => cells.length >= 2);
  const delimiterHeader = delimiterRows[0] || [];
  const frontIndex = delimiterHeader.findIndex((cell) => /english|front|word|term|tiếng anh|tu/i.test(cell));
  const backIndex = delimiterHeader.findIndex((cell) => /meaning|back|answer|definition|nghĩa|vietnamese|tiếng việt/i.test(cell));
  const hasHeader =
    frontIndex >= 0 ||
    backIndex >= 0 ||
    ["english", "front", "word", "term", "tiếng anh"].includes(delimiterHeader[0]?.toLowerCase());
  const delimiterCards = (hasHeader ? delimiterRows.slice(1) : delimiterRows)
    .map((cells) => ({
      front: cleanCell(cells[frontIndex >= 0 ? frontIndex : 0]),
      back: cleanCell(backIndex >= 0 ? cells[backIndex] : cells.slice(1).join(" ")),
    }))
    .filter((card) => card.front && card.back);

  if (delimiterCards.length) {
    return delimiterCards;
  }

  return lines
    .map((line) => {
      const match = line.match(/^(.+?)\s*(?:->|=>|–|-|:|=)\s*(.+)$/);
      return match ? { front: cleanCell(match[1]), back: cleanCell(match[2]) } : null;
    })
    .filter(Boolean);
}

function parseCards(text) {
  try {
    const data = JSON.parse(text);
    const jsonCards = normalizeCards(Array.isArray(data) ? data : data.cards);
    if (jsonCards.length) {
      return jsonCards;
    }
  } catch {
    // Not JSON, continue with text parsing.
  }

  return parseTextCards(text);
}

function isPdfFile(file) {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

async function extractPdfText(file) {
  if (!window.pdfjsLib) {
    throw new Error("Chưa tải được thư viện đọc PDF. Hãy kiểm tra kết nối mạng rồi thử lại.");
  }

  const buffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
  const pageTexts = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => item.str)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    if (pageText) {
      pageTexts.push(pageText);
    }
  }

  return pageTexts.join("\n");
}

async function readFlashcardSource(file) {
  if (isPdfFile(file)) {
    statusText.textContent = "Đang đọc chữ trong PDF...";
    return extractPdfText(file);
  }

  return file.text();
}

function renderScore() {
  const level = Math.floor(score.correct / 5) + 1;
  const stars = "★".repeat(Math.min(5, level));

  correctCount.textContent = score.correct;
  wrongCount.textContent = score.wrong;
  scoreCount.textContent = Math.max(0, score.correct * 10 - score.wrong * 3);
  comboCount.textContent = score.combo;
  levelText.textContent = `${level} ${stars}`;
}

function renderProgress() {
  const total = cards.length || 1;
  const done = score.correct + score.wrong;
  const accuracy = done ? Math.round((score.correct / done) * 100) : 0;

  progressText.textContent = `${currentIndex + 1} / ${total} thẻ`;
  accuracyText.textContent = done ? `Độ đúng ${accuracy}%` : "Chưa chấm điểm";
  progressFill.style.width = `${((currentIndex + 1) / total) * 100}%`;
}

function renderPreview() {
  previewList.innerHTML = "";

  cards.slice(0, 12).forEach((card) => {
    const item = document.createElement("li");
    item.textContent = `${card.front} - ${card.back}`;
    previewList.append(item);
  });

  if (cards.length > 12) {
    const moreItem = document.createElement("li");
    moreItem.textContent = `Còn ${cards.length - 12} thẻ nữa...`;
    previewList.append(moreItem);
  }
}

function renderWrongCards() {
  wrongList.innerHTML = "";
  practiceWrongButton.disabled = wrongCards.length === 0;

  if (!wrongCards.length) {
    const item = document.createElement("li");
    item.textContent = "Chưa có thẻ sai.";
    wrongList.append(item);
    return;
  }

  wrongCards.slice(0, 20).forEach((card) => {
    const item = document.createElement("li");
    item.textContent = `${card.front} - ${card.back}`;
    wrongList.append(item);
  });

  if (wrongCards.length > 20) {
    const moreItem = document.createElement("li");
    moreItem.textContent = `Còn ${wrongCards.length - 20} thẻ sai nữa...`;
    wrongList.append(moreItem);
  }
}

function speakEnglish(text) {
  if (!("speechSynthesis" in window)) {
    statusText.textContent = "Trình duyệt này chưa hỗ trợ đọc tiếng Anh.";
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  utterance.lang = "en-US";
  utterance.rate = 0.82;
  utterance.pitch = 1.08;
  utterance.voice =
    voices.find((voice) => voice.lang.toLowerCase().startsWith("en-us")) ||
    voices.find((voice) => voice.lang.toLowerCase().startsWith("en")) ||
    null;

  window.speechSynthesis.speak(utterance);
}

function replayCurrentCard() {
  speakEnglish(cards[currentIndex].front);
}

function getAudioContextClass() {
  return window.AudioContext || window.webkitAudioContext;
}

function playTone(frequency, startTime, duration, type = "triangle", volume = 0.16) {
  if (!audioContext || !musicGain) {
    return;
  }

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startTime);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume * musicVolumeValue), startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  oscillator.connect(gain);
  gain.connect(musicGain);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.03);
}

function playEffectTone(context, frequency, startTime, duration, type, volume) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startTime);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume * effectVolumeValue), startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.04);
}

function playAnswerSound(isCorrect) {
  const AudioContextClass = getAudioContextClass();

  if (!AudioContextClass) {
    return;
  }

  const context = audioContext && audioContext.state !== "closed" ? audioContext : new AudioContextClass();
  const shouldClose = context !== audioContext;

  if (context.state === "suspended") {
    context.resume();
  }

  const now = context.currentTime + 0.01;

  if (isCorrect) {
    playEffectTone(context, 523.25, now, 0.12, "triangle", 0.18);
    playEffectTone(context, 659.25, now + 0.1, 0.12, "triangle", 0.18);
    playEffectTone(context, 783.99, now + 0.2, 0.18, "sine", 0.2);
    playEffectTone(context, 1046.5, now + 0.32, 0.16, "sine", 0.12);
  } else {
    playEffectTone(context, 220, now, 0.16, "sawtooth", 0.13);
    playEffectTone(context, 164.81, now + 0.13, 0.18, "sawtooth", 0.12);
    playEffectTone(context, 130.81, now + 0.3, 0.22, "square", 0.08);
  }

  if (shouldClose) {
    window.setTimeout(() => context.close(), 850);
  }
}

function playMusicStep() {
  const melody = [523.25, 659.25, 783.99, 659.25, 698.46, 880, 783.99, 659.25];
  const bass = [261.63, 261.63, 349.23, 349.23, 392, 392, 329.63, 329.63];
  const now = audioContext.currentTime;
  const note = melody[musicStep % melody.length];
  const bassNote = bass[musicStep % bass.length];

  playTone(note, now, 0.18, "triangle", 0.13);
  playTone(note * 2, now + 0.03, 0.11, "sine", 0.055);

  if (musicStep % 2 === 0) {
    playTone(bassNote, now, 0.2, "square", 0.045);
  }

  musicStep += 1;
}

async function toggleMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
    musicButton.classList.remove("is-playing");
    musicButton.textContent = "Bật nhạc";

    if (audioContext) {
      await audioContext.close();
      audioContext = null;
      musicGain = null;
    }

    return;
  }

  const AudioContextClass = getAudioContextClass();

  if (!AudioContextClass) {
    statusText.textContent = "Trình duyệt này chưa hỗ trợ nhạc nền.";
    return;
  }

  audioContext = new AudioContextClass();
  musicGain = audioContext.createGain();
  musicGain.gain.value = 1;
  musicGain.connect(audioContext.destination);
  musicStep = 0;
  playMusicStep();
  musicTimer = window.setInterval(playMusicStep, 230);
  musicButton.classList.add("is-playing");
  musicButton.textContent = "Tắt nhạc";
}

function updateModeButtons() {
  modeButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.mode === studyMode);
  });
}

function switchMode(nextMode) {
  studyMode = nextMode;
  revealed = false;
  scoredCurrent = false;
  currentResult = null;
  answerInput.value = "";
  updateModeButtons();
  render();
  saveState();

  if (studyMode === "listen") {
    replayCurrentCard();
  }
}

function showFeedback(type) {
  window.clearTimeout(feedbackTimer);
  feedbackBurst.textContent = type === "correct" ? "Đúng!" : "Sai!";
  feedbackBurst.className = `feedback-burst ${type}`;
  void feedbackBurst.offsetWidth;
  feedbackBurst.classList.add("show");
  feedbackTimer = window.setTimeout(() => {
    feedbackBurst.classList.remove("show");
  }, 720);
}

function renderAutoStatus() {
  autoStatus.textContent = autoTimer
    ? `Tự chạy: còn ${autoRemaining}s cho bước hiện tại.`
    : "Tự chạy đang tắt.";
  autoButton.textContent = autoTimer ? "Tắt tự chạy" : "Tự chạy 5s";
}

function stopAutoRun() {
  if (autoTimer) {
    window.clearInterval(autoTimer);
    autoTimer = null;
  }

  autoRemaining = 5;
  renderAutoStatus();
  saveState();
}

function autoStep() {
  autoRemaining -= 1;

  if (autoRemaining > 0) {
    renderAutoStatus();
    return;
  }

  if (!revealed) {
    revealCard();
  } else {
    nextCard();
  }

  autoRemaining = 5;
  renderAutoStatus();
}

function toggleAutoRun() {
  if (autoTimer) {
    stopAutoRun();
    statusText.textContent = "Đã tắt tự chạy.";
    return;
  }

  autoRemaining = 5;
  autoTimer = window.setInterval(autoStep, 1000);
  renderAutoStatus();
  statusText.textContent = "Đã bật tự chạy: 5 giây hiện đáp án, 5 giây sang thẻ tiếp theo.";
  saveState();
}

function scoreAnswer(isCorrect) {
  if (!revealed || scoredCurrent) {
    return;
  }

  if (isCorrect) {
    score.correct += 1;
    score.combo += 1;
    score.bestCombo = Math.max(score.bestCombo, score.combo);
    currentResult = "correct";
    statusText.textContent = "Đã tick đúng. Click phía dưới màn hình để sang thẻ tiếp theo.";
  } else {
    score.wrong += 1;
    score.combo = 0;
    currentResult = "wrong";
    if (!wrongCards.some((card) => cardKey(card) === cardKey(cards[currentIndex]))) {
      wrongCards.push(cards[currentIndex]);
    }
    statusText.textContent = "Đã tick sai. Click phía dưới màn hình để sang thẻ tiếp theo.";
  }

  scoredCurrent = true;
  renderScore();
  renderProgress();
  renderWrongCards();
  render();
  showFeedback(currentResult);
  playAnswerSound(isCorrect);
  saveState();
}

function resetScore() {
  score = { correct: 0, wrong: 0, combo: 0, bestCombo: 0 };
  currentIndex = 0;
  revealed = false;
  scoredCurrent = false;
  currentResult = null;
  answerInput.value = "";
  statusText.textContent = "Đã reset điểm và quay về thẻ đầu tiên.";
  renderScore();
  renderProgress();
  render();
  saveState();
}

function shuffleCards() {
  for (let index = cards.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [cards[index], cards[randomIndex]] = [cards[randomIndex], cards[index]];
  }

  currentIndex = 0;
  revealed = false;
  scoredCurrent = false;
  currentResult = null;
  answerInput.value = "";
  statusText.textContent = "Đã xáo trộn flashcards.";
  renderPreview();
  renderProgress();
  render();
  saveState();

  if (studyMode === "listen") {
    replayCurrentCard();
  }
}

function practiceWrongCards() {
  if (!wrongCards.length) {
    statusText.textContent = "Chưa có thẻ sai để luyện lại.";
    return;
  }

  cards = [...wrongCards];
  currentIndex = 0;
  revealed = false;
  scoredCurrent = false;
  currentResult = null;
  answerInput.value = "";
  statusText.textContent = `Đang luyện ${cards.length} thẻ sai.`;
  renderPreview();
  renderProgress();
  render();
  saveState();
}

function showAllCards() {
  cards = [...allCards];
  currentIndex = 0;
  revealed = false;
  scoredCurrent = false;
  currentResult = null;
  answerInput.value = "";
  statusText.textContent = `Đã quay lại toàn bộ ${cards.length} thẻ.`;
  renderPreview();
  renderProgress();
  render();
  saveState();
}

function checkTypedAnswer(event) {
  event.preventDefault();

  const value = answerInput.value.trim();

  if (!value) {
    statusText.textContent = "Hãy nhập đáp án trước khi bấm Check.";
    return;
  }

  if (!revealed) {
    revealed = true;
  }

  scoreAnswer(isTypedAnswerCorrect(value));
}

function updateVolumes() {
  musicVolumeValue = Number(musicVolume.value) / 100;
  effectVolumeValue = Number(effectVolume.value) / 100;
  saveState();
}

function render() {
  const total = cards.length;
  const card = cards[currentIndex];

  cardCounter.textContent = `${currentIndex + 1} / ${total}`;
  cardText.textContent = studyMode === "listen" && !revealed ? "Nghe và đoán" : card.front;
  correctButton.disabled = !revealed || scoredCurrent;
  wrongButton.disabled = !revealed || scoredCurrent;
  revealButton.disabled = revealed;
  cardButton.classList.toggle("is-correct", currentResult === "correct");
  cardButton.classList.toggle("is-wrong", currentResult === "wrong");

  if (!revealed && studyMode === "meaning") {
    meaningText.textContent = "Đoán nghĩa tiếng Việt, rồi click flashcard để hiện đáp án.";
  } else if (!revealed && studyMode === "speak") {
    meaningText.textContent = "Tự đọc từ tiếng Anh, rồi click flashcard để nghe máy đọc.";
  } else if (!revealed && studyMode === "listen") {
    meaningText.textContent = "Nghe máy đọc, đoán từ/nghĩa, rồi bấm Hiện đáp án.";
  } else if (studyMode === "meaning") {
    meaningText.textContent = card.back;
  } else if (studyMode === "listen") {
    meaningText.textContent = card.back;
  } else {
    meaningText.textContent = "Đang đọc tiếng Anh. Click flashcard thêm lần nữa để nghe lại.";
  }

  renderProgress();
  renderAutoStatus();
}

function revealCard() {
  if (revealed && (studyMode === "speak" || studyMode === "listen")) {
    speakEnglish(cards[currentIndex].front);
    return;
  }

  revealed = true;

  if (studyMode === "speak") {
    speakEnglish(cards[currentIndex].front);
  }

  render();
  saveState();
}

function nextCard() {
  if (!cards.length) {
    return;
  }

  currentIndex = (currentIndex + 1) % cards.length;
  revealed = false;
  scoredCurrent = false;
  currentResult = null;
  answerInput.value = "";
  render();
  saveState();

  if (studyMode === "listen") {
    replayCurrentCard();
  }
}

function useCards(nextCards, sourceName) {
  allCards = nextCards;
  cards = nextCards;
  currentIndex = 0;
  revealed = false;
  scoredCurrent = false;
  currentResult = null;
  answerInput.value = "";
  score = { correct: 0, wrong: 0, combo: 0, bestCombo: 0 };
  wrongCards = [];
  statusText.textContent = `Đã tải ${cards.length} flashcards từ ${sourceName}.`;
  renderScore();
  renderProgress();
  renderWrongCards();
  renderPreview();
  render();
  saveState();
}

fileInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];

  if (!file) {
    return;
  }

  try {
    const text = await readFlashcardSource(file);
    const nextCards = parseCards(text);

    if (!nextCards.length) {
      statusText.textContent =
        "Chưa đọc được flashcards. PDF cần có chữ thật và nên có dạng: English, Nghĩa hoặc English - Nghĩa.";
      return;
    }

    useCards(nextCards, file.name);
  } catch (error) {
    statusText.textContent = `Không mở được file: ${error.message}`;
  }
});

cardButton.addEventListener("click", revealCard);
nextZone.addEventListener("click", nextCard);
musicButton.addEventListener("click", toggleMusic);
correctButton.addEventListener("click", () => scoreAnswer(true));
wrongButton.addEventListener("click", () => scoreAnswer(false));
resetButton.addEventListener("click", resetScore);
shuffleButton.addEventListener("click", shuffleCards);
replayButton.addEventListener("click", replayCurrentCard);
revealButton.addEventListener("click", revealCard);
autoButton.addEventListener("click", toggleAutoRun);
allCardsButton.addEventListener("click", showAllCards);
answerForm.addEventListener("submit", checkTypedAnswer);
practiceWrongButton.addEventListener("click", practiceWrongCards);
musicVolume.addEventListener("input", updateVolumes);
effectVolume.addEventListener("input", updateVolumes);

modeButtons.forEach((button) => {
  button.addEventListener("click", () => switchMode(button.dataset.mode));
});

document.addEventListener("keydown", (event) => {
  if (event.key === "ArrowRight" || event.key === " ") {
    event.preventDefault();
    nextCard();
  }

  if (event.key === "Enter") {
    revealCard();
  }

  if (event.key === "1") {
    scoreAnswer(true);
  }

  if (event.key === "2") {
    scoreAnswer(false);
  }

  if (event.key.toLowerCase() === "r") {
    replayCurrentCard();
  }
});

renderScore();
restoreState();
musicVolume.value = Math.round(musicVolumeValue * 100);
effectVolume.value = Math.round(effectVolumeValue * 100);
renderScore();
renderProgress();
renderPreview();
renderWrongCards();
renderAutoStatus();
updateModeButtons();
render();
