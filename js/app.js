/* ===== 컵 셔플 — 기억력 게임 =====
   순수 JavaScript. 외부 라이브러리 없음.
*/
(function () {
  "use strict";

  // ---- 설정 ----
  var CUP_COUNT = 3;
  var BEST_KEY = "cupShuffle.best";
  var GAP = 120; // 컵 사이 가로 간격(px) — 화면 폭에 맞춰 동적 계산

  // 스테이지가 오를수록 더 빠르고 많이 섞임
  function shuffleCount(stage) { return Math.min(4 + stage, 12); }
  function shuffleSpeed(stage) { return Math.max(420 - stage * 22, 170); } // ms

  // ---- 상태 ----
  var state = {
    phase: "idle",   // idle | memorize | shuffling | pick | reveal
    stage: 1,
    score: 0,
    best: loadBest(),
    ballAt: 0,       // 공이 있는 슬롯 인덱스
    order: [],       // order[slot] = 화면상의 위치(0=왼쪽 … n-1=오른쪽)
    nextFresh: true, // 다음 시작이 처음부터인지
  };

  // ---- DOM ----
  var cupsEl = document.getElementById("cups");
  var msgEl = document.getElementById("message");
  var btnEl = document.getElementById("action-btn");
  var statStage = document.getElementById("stat-stage");
  var statScore = document.getElementById("stat-score");
  var statBest = document.getElementById("stat-best");

  var cups = [];  // 컵 버튼 (슬롯 고정)
  var balls = []; // 슬롯별 공

  // ---- 초기화 ----
  buildCups();
  renderStats();
  setMessage("버튼을 눌러 게임을 시작하세요", "");
  btnEl.addEventListener("click", onAction);

  // 화면 회전/크기 변경 시 컵 위치 재계산
  window.addEventListener("resize", function () {
    recalcGap();
    layout();
  });

  function buildCups() {
    cupsEl.innerHTML = "";
    cups = [];
    balls = [];
    for (var i = 0; i < CUP_COUNT; i++) {
      var ball = document.createElement("span");
      ball.className = "ball";

      var cup = document.createElement("button");
      cup.className = "cup";
      cup.type = "button";
      cup.disabled = true;
      cup.dataset.slot = String(i);
      cup.setAttribute("aria-label", (i + 1) + "번 컵");

      var body = document.createElement("span");
      body.className = "cup-body";
      cup.appendChild(body);
      cup.addEventListener("click", onPick);

      cupsEl.appendChild(ball);
      cupsEl.appendChild(cup);
      balls.push(ball);
      cups.push(cup);
    }
    state.order = identityOrder();
    recalcGap();
    layout();
  }

  // 컵이 화면 밖으로 나가지 않도록 간격을 컨테이너 폭에 맞춰 계산
  function recalcGap() {
    var cw = cupsEl.clientWidth;
    var cupW = (cups[0] && cups[0].offsetWidth) || 96;
    var max = Math.floor((cw - cupW) / 2) - 6;
    GAP = Math.max(64, Math.min(120, max));
  }

  function identityOrder() {
    var arr = [];
    for (var i = 0; i < CUP_COUNT; i++) arr.push(i);
    return arr;
  }

  // order[slot] 위치에 따라 translateX 적용
  function layout() {
    var center = (CUP_COUNT - 1) / 2;
    for (var slot = 0; slot < CUP_COUNT; slot++) {
      var x = (state.order[slot] - center) * GAP;
      var shown = balls[slot].classList.contains("show");
      cups[slot].style.transform = "translateX(" + x + "px)";
      balls[slot].style.transform =
        "translateX(" + x + "px) scale(" + (shown ? 1 : 0.6) + ")";
    }
  }

  // ---- 게임 흐름 ----
  function onAction() {
    if (state.phase !== "idle" && state.phase !== "reveal") return;
    var fresh = state.nextFresh;
    startStage(fresh);
  }

  function startStage(fresh) {
    if (fresh) {
      state.stage = 1;
      state.score = 0;
    }
    renderStats();

    state.phase = "memorize";
    state.order = identityOrder();
    clearCupMarks();
    hideAllBalls();
    layout();

    state.ballAt = Math.floor(Math.random() * CUP_COUNT);
    setMessage("공의 위치를 기억하세요", "");
    btnEl.disabled = true;
    cupsEl.classList.remove("pickable");

    // 공이 든 컵을 들어 올려 잠시 보여주기
    showBall(state.ballAt, true);
    cups[state.ballAt].classList.add("lift");

    window.setTimeout(function () {
      cups[state.ballAt].classList.remove("lift");
      window.setTimeout(function () {
        hideAllBalls();
        beginShuffle();
      }, 450);
    }, 1100);
  }

  function beginShuffle() {
    state.phase = "shuffling";
    setMessage("잘 따라가세요…", "");

    var swaps = shuffleCount(state.stage);
    var speed = shuffleSpeed(state.stage);
    setSwapSpeed(speed);

    var done = 0;
    function step() {
      if (done >= swaps) {
        setSwapSpeed(420); // 기본 속도 복원
        enablePick();
        return;
      }
      swapTwo();
      layout();
      done++;
      window.setTimeout(step, speed + 30);
    }
    window.setTimeout(step, 250);
  }

  function swapTwo() {
    var a = Math.floor(Math.random() * CUP_COUNT);
    var b = Math.floor(Math.random() * CUP_COUNT);
    while (b === a) b = Math.floor(Math.random() * CUP_COUNT);
    var tmp = state.order[a];
    state.order[a] = state.order[b];
    state.order[b] = tmp;
  }

  function setSwapSpeed(ms) {
    var t = (ms / 1000).toFixed(3) + "s";
    for (var i = 0; i < cups.length; i++) {
      cups[i].style.transitionDuration = t;
      balls[i].style.transitionDuration = t;
    }
  }

  function enablePick() {
    state.phase = "pick";
    setMessage("공이 있는 컵을 고르세요", "");
    cupsEl.classList.add("pickable");
    for (var i = 0; i < cups.length; i++) cups[i].disabled = false;
  }

  function onPick(e) {
    if (state.phase !== "pick") return;
    revealResult(Number(e.currentTarget.dataset.slot));
  }

  function revealResult(pickedSlot) {
    state.phase = "reveal";
    cupsEl.classList.remove("pickable");
    for (var i = 0; i < cups.length; i++) cups[i].disabled = true;

    var correct = pickedSlot === state.ballAt;

    showBall(state.ballAt, true);
    cups[state.ballAt].classList.add("lift", correct ? "correct" : "wrong");
    if (!correct) cups[pickedSlot].classList.add("wrong");

    if (correct) {
      state.score += 10 + (state.stage - 1) * 2;
      state.stage += 1;
      state.nextFresh = false;
      updateBest();
      renderStats();
      setMessage("정답! 다음 스테이지로", "good");
      btnEl.textContent = "다음 스테이지";
    } else {
      state.nextFresh = true;
      updateBest();
      renderStats();
      setMessage("아쉽네요. 다시 도전해 보세요", "bad");
      btnEl.textContent = "다시 시작";
    }
    btnEl.disabled = false;
  }

  // ---- 공 표시 ----
  function showBall(slot, on) {
    balls[slot].classList.toggle("show", on);
    layout();
  }
  function hideAllBalls() {
    for (var i = 0; i < balls.length; i++) balls[i].classList.remove("show");
    layout();
  }
  function clearCupMarks() {
    for (var i = 0; i < cups.length; i++) {
      cups[i].classList.remove("lift", "correct", "wrong");
    }
  }

  // ---- 점수 / 최고 기록 ----
  function renderStats() {
    statStage.textContent = String(Math.max(state.stage, 1));
    statScore.textContent = String(state.score);
    statBest.textContent = String(state.best);
  }
  function updateBest() {
    if (state.score > state.best) {
      state.best = state.score;
      saveBest(state.best);
    }
  }
  function loadBest() {
    try {
      var v = window.localStorage.getItem(BEST_KEY);
      return v ? (parseInt(v, 10) || 0) : 0;
    } catch (e) { return 0; }
  }
  function saveBest(v) {
    try { window.localStorage.setItem(BEST_KEY, String(v)); } catch (e) {}
  }

  // ---- 메시지 ----
  function setMessage(text, kind) {
    msgEl.textContent = text;
    msgEl.className = "message" + (kind ? " " + kind : "");
  }
})();
