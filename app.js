(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const screens = ["homeScreen", "teamScreen", "quizScreen", "resultScreen"].map($);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const TIME_LIMIT = 30;
  const URGENT_AT = 8;
  const TEAMS = {
    blue: { name: "Синие", cls: "blue" },
    orange: { name: "Оранжевые", cls: "orange" }
  };
  const LEVELS = ["", "Начальный уровень", "Средний уровень", "Продвинутый уровень"];

  const pool = Array.isArray(window.QUESTION_BANK) ? window.QUESTION_BANK : [];
  // В каждой игре: сколько вопросов каждого уровня. Состав одинаковый у всех, значит, максимум тоже.
  const QUOTA = { 1: 7, 2: 8, 3: 5 };
  const TOTAL = QUOTA[1] + QUOTA[2] + QUOTA[3];
  const MAX_SCORE = QUOTA[1] * 1 + QUOTA[2] * 2 + QUOTA[3] * 3;

  const state = {
    team: "blue", index: 0, score: 0, correct: 0, wrong: 0,
    locked: false, deadline: 0, timer: null,
    quiz: [], order: [], misses: []
  };

  // ---------- вспомогательные функции ----------
  const plural = (n, forms) => {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  };
  const points = n => `${n} ${plural(n, ["балл", "балла", "баллов"])}`;
  const pad = n => String(n);

  const shuffle = arr => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  let toastTimer;
  function toast(message) {
    const t = $("toast");
    t.textContent = message;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2800);
  }

  function show(id) {
    screens.forEach(s => s.classList.toggle("active", s.id === id));
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function stopTimer() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
  }

  // ---------- проверка данных ----------
  const valid = pool.length > 0 && pool.every(q =>
    q && typeof q.q === "string" && Array.isArray(q.a) && q.a.length === 4 &&
    Number.isInteger(q.c) && q.c >= 0 && q.c < 4 && [1, 2, 3].includes(q.level)) &&
    [1, 2, 3].every(l => pool.filter(q => q.level === l).length >= QUOTA[l]);

  document.querySelectorAll(".js-count").forEach(el => { el.textContent = TOTAL; });
  document.querySelectorAll(".js-max-text").forEach(el => { el.textContent = points(MAX_SCORE); });

  if (!valid) {
    console.error("Список вопросов повреждён: у каждого вопроса должно быть 4 варианта, индекс верного ответа c и уровень 1-3, а вопросов каждого уровня должно хватать на одну игру (7, 8 и 5).");
    $("startButton").disabled = true;
    toast("Не удалось загрузить вопросы");
    return;
  }

  // Набор на одну игру: случайные вопросы каждого уровня, уровни идут по возрастанию.
  function buildQuiz() {
    return [1, 2, 3].flatMap(l => shuffle(pool.filter(q => q.level === l)).slice(0, QUOTA[l]));
  }

  // ---------- графика главного экрана ----------
  function coin(cx, y, rx, ry, t, top, side, edge) {
    return `<path d="M${cx - rx} ${y}v${t}a${rx} ${ry} 0 0 0 ${2 * rx} 0v${-t}z" fill="${side}"/>` +
      `<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${ry}" fill="${top}" stroke="${edge}" stroke-width="1.5"/>` +
      `<ellipse cx="${cx}" cy="${y}" rx="${rx * .62}" ry="${ry * .62}" fill="none" stroke="${edge}" stroke-opacity=".45"/>`;
  }
  function stack(cx, n, palette) {
    let out = `<ellipse cx="${cx}" cy="338" rx="74" ry="16" fill="#000" opacity=".28"/>`;
    for (let i = 0; i < n; i++) {
      out += coin(cx, 326 - i * 15, 62, 19, 15, palette.top, palette.side, palette.edge);
    }
    return out;
  }
  function drawHero() {
    const art = $("heroArt");
    if (!art) return;
    art.innerHTML = `
      <svg viewBox="0 0 480 400" role="presentation" focusable="false">
        <defs>
          <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#e0a22f"/>
          </linearGradient>
        </defs>
        ${stack(105, 6, { top: "#7ea3ff", side: "#3d62c9", edge: "#a9c1ff" })}
        ${stack(375, 6, { top: "#ffb27a", side: "#c96a2c", edge: "#ffd2b0" })}
        <g class="hero-coin">
          <circle cx="240" cy="218" r="76" fill="url(#gold)" stroke="#fff1c4" stroke-width="2"/>
          <circle cx="240" cy="218" r="58" fill="none" stroke="#a8741a" stroke-opacity=".55" stroke-width="2"/>
          <text x="240" y="247" text-anchor="middle" font-family="Manrope, system-ui, sans-serif" font-size="84" font-weight="800" fill="#6b4710">₽</text>
        </g>
        <text x="105" y="378" text-anchor="middle" font-family="Manrope, system-ui, sans-serif" font-size="21" font-weight="700" fill="#9fb8ff">Синие</text>
        <text x="375" y="378" text-anchor="middle" font-family="Manrope, system-ui, sans-serif" font-size="21" font-weight="700" fill="#ffc193">Оранжевые</text>
      </svg>`;
  }
  drawHero();

  // ---------- навигация ----------
  $("startButton").addEventListener("click", () => show("teamScreen"));
  $("backHome").addEventListener("click", () => show("homeScreen"));
  $("brandHome").addEventListener("click", e => { e.preventDefault(); stopTimer(); show("homeScreen"); });

  document.querySelectorAll(".team-card").forEach(btn => btn.addEventListener("click", () => {
    const key = btn.dataset.team;
    Object.assign(state, { team: key, index: 0, score: 0, correct: 0, wrong: 0, misses: [], locked: false, quiz: buildQuiz() });
    $("quizTeam").className = "quiz-team " + TEAMS[key].cls;
    $("quizTeamName").textContent = TEAMS[key].name;
    show("quizScreen");
    renderQuestion();
  }));

  // ---------- вопрос ----------
  function renderQuestion() {
    const q = state.quiz[state.index];
    if (!q) { finish(); return; }
    state.locked = false;
    state.order = shuffle([0, 1, 2, 3]);   // order[i] = индекс исходного варианта, показанного на позиции i

    $("questionNumber").textContent = pad(state.index + 1);
    $("category").textContent = q.cat;
    $("difficulty").className = "difficulty level-" + q.level;
    $("difficultyText").textContent = `${LEVELS[q.level]}, ${points(q.level)}`;
    $("coins").innerHTML = Array.from({ length: 3 }, (_, i) =>
      `<svg class="coin ${i < q.level ? "on" : ""}"><use href="#i-coin"/></svg>`).join("");
    $("questionText").textContent = q.q;

    const feedback = $("feedback");
    feedback.hidden = true;
    feedback.className = "feedback";
    $("nextButton").hidden = true;
    $("questionHint").hidden = false;

    const box = $("answers");
    box.innerHTML = "";
    state.order.forEach((orig, pos) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "answer";
      const letter = document.createElement("span");
      letter.className = "answer-letter";
      letter.textContent = "ABCD"[pos];
      const txt = document.createElement("span");
      txt.className = "answer-text";
      txt.textContent = q.a[orig];
      b.append(letter, txt);
      b.addEventListener("click", () => choose(pos));
      box.appendChild(b);
    });

    updateProgress();
    startTimer();
  }

  function secondsLeft() { return Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000)); }

  function paintTime() {
    const s = secondsLeft();
    $("timeLeft").textContent = s;
    $("timer").classList.toggle("urgent", s <= URGENT_AT);
    $("timeBar").classList.toggle("urgent", s <= URGENT_AT);
  }

  function startTimer() {
    stopTimer();
    // Отсчёт по часам, а не по числу тиков: вкладка в фоне или тормозящий телефон не растягивают время.
    state.deadline = Date.now() + TIME_LIMIT * 1000;
    const fill = $("timeFill");
    fill.style.animation = "none";
    void fill.offsetWidth;
    fill.style.animation = `drain ${TIME_LIMIT}s linear forwards`;
    $("timeBar").classList.remove("paused");
    paintTime();
    state.timer = setInterval(() => {
      paintTime();
      if (secondsLeft() <= 0) { stopTimer(); choose(-1); }
    }, 200);
  }

  function choose(pos) {
    if (state.locked) return;
    state.locked = true;
    stopTimer();
    $("timeBar").classList.add("paused");

    const q = state.quiz[state.index];
    const correctPos = state.order.indexOf(q.c);
    const isRight = pos === correctPos;
    const buttons = [...document.querySelectorAll("#answers .answer")];

    buttons.forEach((b, i) => {
      b.disabled = true;
      if (i === correctPos) b.classList.add("correct");
      else if (i === pos) b.classList.add("wrong");
    });

    const fb = $("feedback");
    if (isRight) {
      state.correct++;
      state.score += q.level;
      fb.classList.add("good");
      $("feedbackTitle").textContent = `Верно, +${points(q.level)}`;
    } else {
      state.wrong++;
      state.misses.push({ q: q.q, right: q.a[q.c], note: q.e, timeout: pos === -1 });
      fb.classList.add("bad");
      $("feedbackTitle").textContent = pos === -1 ? "Время вышло" : "Неверно";
    }
    $("feedbackText").textContent = q.e || "";
    fb.hidden = false;
    $("questionHint").hidden = true;

    const last = state.index + 1 >= TOTAL;
    $("nextLabel").textContent = last ? "Показать результат" : "Дальше";
    const next = $("nextButton");
    next.hidden = false;
    updateProgress();
    next.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
    next.focus({ preventScroll: true });
  }

  $("nextButton").addEventListener("click", () => {
    if (!state.locked) return;
    state.index++;
    if (state.index >= TOTAL) finish(); else renderQuestion();
  });

  function updateProgress() {
    const done = state.index + (state.locked ? 1 : 0);
    const pct = Math.round(done / TOTAL * 100);
    $("progressFill").style.width = pct + "%";
    $("progressPercent").textContent = pct + "%";
    $("progressRing").style.setProperty("--p", pct * 3.6 + "deg");
    $("answeredCount").textContent = `${done} из ${TOTAL}`;
    $("liveScore").textContent = points(state.score);
  }

  // Клавиши 1-4 и A-D выбирают ответ, Enter переходит дальше.
  document.addEventListener("keydown", e => {
    if (!$("quizScreen").classList.contains("active") || e.ctrlKey || e.metaKey || e.altKey) return;
    const map = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3, KeyA: 0, KeyB: 1, KeyC: 2, KeyD: 3 };
    if (!state.locked && e.code in map) { e.preventDefault(); choose(map[e.code]); }
  });

  // ---------- результат ----------
  function gradeTitle(pct) {
    if (pct >= 90) return "Почти без ошибок";
    if (pct >= 70) return "Сильный результат";
    if (pct >= 40) return "Хорошая база";
    return "Есть что подтянуть";
  }

  function finish() {
    stopTimer();
    const team = TEAMS[state.team];
    const pct = Math.round(state.score / MAX_SCORE * 100);

    $("resultTeam").textContent = `Команда «${team.name}»`;
    $("resultTitle").textContent = gradeTitle(pct);
    $("finalScore").textContent = state.score;
    $("scoreOf").textContent = `из ${MAX_SCORE}`;
    $("scoreWord").textContent = plural(state.score, ["балл", "балла", "баллов"]);
    $("scoreRing").style.setProperty("--p", pct * 3.6 + "deg");
    $("scoreRing").className = "score-ring " + team.cls;
    $("correctCount").textContent = state.correct;
    $("wrongCount").textContent = state.wrong;
    $("accuracy").textContent = Math.round(state.correct / TOTAL * 100) + "%";

    const review = $("review"), list = $("reviewList");
    list.innerHTML = "";
    review.open = false;
    if (state.misses.length) {
      state.misses.forEach(m => {
        const li = document.createElement("li");
        const qEl = document.createElement("p"); qEl.className = "review-q"; qEl.textContent = m.q;
        const aEl = document.createElement("p"); aEl.className = "review-a";
        aEl.textContent = (m.timeout ? "Время вышло. " : "") + "Верный ответ: " + m.right;
        const nEl = document.createElement("p"); nEl.className = "review-n"; nEl.textContent = m.note || "";
        li.append(qEl, aEl, nEl);
        list.appendChild(li);
      });
      $("reviewSummary").textContent = `Разбор ошибок (${state.misses.length})`;
      review.hidden = false;
    } else {
      review.hidden = true;
    }
    show("resultScreen");
  }

  $("copyResult").addEventListener("click", async () => {
    const line = `Финансовая битва. Команда «${TEAMS[state.team].name}»: ${state.score} из ${MAX_SCORE} баллов, верных ответов ${state.correct} из ${TOTAL}.`;
    try {
      await navigator.clipboard.writeText(line);
      toast("Результат скопирован");
    } catch (err) {
      // запасной способ для браузеров без доступа к буферу обмена
      const ta = document.createElement("textarea");
      ta.value = line;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
      document.body.removeChild(ta);
      toast(ok ? "Результат скопирован" : line);
    }
  });

  $("restartButton").addEventListener("click", () => { stopTimer(); show("homeScreen"); });
})();
