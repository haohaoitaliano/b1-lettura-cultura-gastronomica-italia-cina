(() => {
  'use strict';

  const STORAGE_KEY = 'haohao-cultura-cibo-v1';
  const pairColors = ['#285943', '#527b67', '#a16b3f', '#5f6fa5', '#8a5f83'];
  const exercises = {
    one: [
      ['il patrimonio culturale immateriale', '非物质文化遗产'],
      ['la gastronomia', '饮食文化、美食学'],
      ['il riconoscimento', '认可、承认'],
      ['tutelare', '保护、维护'],
      ['tramandare', '传承、代代相传']
    ],
    two: [
      ['la diversità', '多样性'],
      ['la stagionalità', '时令性、季节性'],
      ['le materie prime', '原材料、基础食材'],
      ['la convivialità', '欢聚共享，尤其是一起用餐的乐趣'],
      ["l'identità culturale", '文化认同']
    ]
  };

  const defaultState = () => ({ page: 1, maxPage: 1, scores: { one: null, two: null }, matches: { one: {}, two: {} }, orders: {} });
  let state = loadState();
  let selected = { one: null, two: null };
  let voices = [];
  let readingSession = null;

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return saved && saved.matches && saved.scores ? { ...defaultState(), ...saved } : defaultState();
    } catch { return defaultState(); }
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* The activity still works without storage. */ }
  }

  function shuffledIndexes(length) {
    const values = Array.from({ length }, (_, i) => i);
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
  }

  function ensureOrder(key) {
    if (!Array.isArray(state.orders[key]) || state.orders[key].length !== exercises[key].length) {
      state.orders[key] = shuffledIndexes(exercises[key].length);
      saveState();
    }
  }

  function renderExercise(card) {
    const key = card.dataset.exercise;
    const data = exercises[key];
    ensureOrder(key);
    const italianList = card.querySelector('.italian-list');
    const chineseList = card.querySelector('.chinese-list');
    italianList.innerHTML = '';
    chineseList.innerHTML = '';

    data.forEach(([word], index) => {
      const row = document.createElement('div');
      row.className = 'word-row';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'match-item italian';
      button.dataset.index = index;
      button.textContent = word;
      button.addEventListener('click', () => selectItalian(card, index));
      const speaker = document.createElement('button');
      speaker.type = 'button';
      speaker.className = 'speaker';
      speaker.setAttribute('aria-label', `Ascolta: ${word}`);
      speaker.innerHTML = '<span aria-hidden="true">🔊</span>';
      speaker.addEventListener('click', event => { event.stopPropagation(); speak(word, speaker, card); });
      row.append(button, speaker);
      italianList.append(row);
    });

    state.orders[key].forEach(answerIndex => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'match-item chinese';
      button.dataset.index = answerIndex;
      button.textContent = data[answerIndex][1];
      button.addEventListener('click', () => selectChinese(card, answerIndex));
      chineseList.append(button);
    });
    updateMatchUI(card);
    if (state.scores[key] !== null) verify(card);
  }

  function selectItalian(card, index) {
    const key = card.dataset.exercise;
    if (card.classList.contains('checked')) return;
    selected[key] = selected[key] === index ? null : index;
    updateMatchUI(card);
  }

  function selectChinese(card, answerIndex) {
    const key = card.dataset.exercise;
    if (card.classList.contains('checked')) return;
    const wordIndex = selected[key];
    const status = card.querySelector('.match-status');
    if (wordIndex === null) {
      status.innerHTML = 'Seleziona prima una parola italiana. <span>请先选择一个意大利语词汇。</span>';
      return;
    }
    Object.keys(state.matches[key]).forEach(existingWord => {
      if (state.matches[key][existingWord] === answerIndex) delete state.matches[key][existingWord];
    });
    state.matches[key][wordIndex] = answerIndex;
    selected[key] = null;
    saveState();
    updateMatchUI(card);
  }

  function updateMatchUI(card) {
    const key = card.dataset.exercise;
    const matches = state.matches[key];
    const italianButtons = card.querySelectorAll('.italian');
    const chineseButtons = card.querySelectorAll('.chinese');
    italianButtons.forEach(button => {
      const index = Number(button.dataset.index);
      button.classList.toggle('selected', selected[key] === index);
      decoratePair(button, Object.prototype.hasOwnProperty.call(matches, index) ? index : null, index);
    });
    chineseButtons.forEach(button => {
      const answerIndex = Number(button.dataset.index);
      const wordIndex = Object.keys(matches).find(i => matches[i] === answerIndex);
      decoratePair(button, wordIndex === undefined ? null : Number(wordIndex), answerIndex);
    });
    const count = Object.keys(matches).length;
    const status = card.querySelector('.match-status');
    status.innerHTML = count === 5
      ? 'Tutti gli abbinamenti sono completi. Ora verifica! <span>配对已完成，现在请检查答案。</span>'
      : `${count}/5 abbinamenti completati. <span>已完成 ${count}/5 组配对。</span>`;
    card.querySelector('.verify').disabled = count !== 5;
  }

  function decoratePair(button, pairIndex, ownIndex) {
    button.querySelector('.pair-badge')?.remove();
    button.classList.toggle('matched', pairIndex !== null);
    button.style.removeProperty('--pair-color');
    if (pairIndex !== null) {
      button.style.setProperty('--pair-color', pairColors[pairIndex]);
      const badge = document.createElement('span');
      badge.className = 'pair-badge';
      badge.textContent = pairIndex + 1;
      button.prepend(badge);
    }
    button.setAttribute('aria-pressed', pairIndex !== null && pairIndex === ownIndex ? 'true' : 'false');
  }

  function verify(card) {
    const key = card.dataset.exercise;
    const matches = state.matches[key];
    if (Object.keys(matches).length !== 5) return;
    let score = 0;
    card.classList.add('checked');
    card.querySelectorAll('.italian').forEach(button => {
      const index = Number(button.dataset.index);
      const correct = matches[index] === index;
      if (correct) score++;
      button.classList.add(correct ? 'correct' : 'incorrect');
    });
    card.querySelectorAll('.chinese').forEach(button => {
      const answerIndex = Number(button.dataset.index);
      const wordIndex = Number(Object.keys(matches).find(i => matches[i] === answerIndex));
      button.classList.add(wordIndex === answerIndex ? 'correct' : 'incorrect');
    });
    state.scores[key] = score;
    saveState();
    const result = card.querySelector('.result');
    result.className = `result ${score === 5 ? 'success' : 'error'}`;
    result.textContent = `${score}/5 risposte corrette. ${score === 5 ? 'Ottimo lavoro! Tutto corretto!' : 'Puoi modificare gli abbinamenti e riprovare.'}`;
    card.querySelector('.verify').hidden = true;
    card.querySelector('.retry').hidden = score === 5;
    card.querySelector('.continue-exercise').hidden = score !== 5;
    if (score === 5) {
      state.maxPage = Math.max(state.maxPage, key === 'one' ? 4 : 5);
      saveState();
    }
  }

  function retry(card) {
    const key = card.dataset.exercise;
    card.classList.remove('checked');
    card.querySelectorAll('.match-item').forEach(button => button.classList.remove('correct', 'incorrect'));
    card.querySelector('.result').className = 'result';
    card.querySelector('.result').textContent = '';
    card.querySelector('.verify').hidden = false;
    card.querySelector('.retry').hidden = true;
    state.scores[key] = null;
    saveState();
    updateMatchUI(card);
  }

  function showPage(page, options = {}) {
    stopAllSpeech();
    page = Math.max(1, Math.min(5, Number(page) || 1));
    document.querySelectorAll('.page').forEach(section => {
      const active = Number(section.dataset.page) === page;
      section.hidden = !active;
      section.classList.toggle('active', active);
    });
    state.page = page;
    if (!options.review) state.maxPage = Math.max(state.maxPage, page);
    saveState();
    document.getElementById('progress-label').textContent = `Parte ${page} di 5`;
    document.getElementById('progress-percent').textContent = `${page * 20}%`;
    document.getElementById('progress-fill').style.width = `${page * 20}%`;
    document.querySelectorAll('.steps span').forEach((step, index) => {
      step.classList.toggle('active', index + 1 === page);
      step.classList.toggle('done', index + 1 < page);
    });
    if (page === 5) updateScores();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateScores() {
    const one = state.scores.one ?? 0;
    const two = state.scores.two ?? 0;
    document.getElementById('score-one').textContent = `${one}/5`;
    document.getElementById('score-two').textContent = `${two}/5`;
    document.getElementById('score-total').textContent = `${one + two}/10`;
  }

  function loadVoices() {
    if ('speechSynthesis' in window) voices = window.speechSynthesis.getVoices();
  }

  function getItalianVoice() {
    loadVoices();
    const italianVoices = voices.filter(voice => /^it([-_]|$)/i.test(voice.lang));
    return italianVoices.find(voice => /google.*italiano|italiano.*google/i.test(voice.name)) || italianVoices[0] || null;
  }

  function speechIsSupported() {
    return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  }

  function updateReadingControls(container, mode) {
    container.querySelector('.listen').disabled = mode === 'playing' || mode === 'paused';
    container.querySelector('.pause').disabled = mode !== 'playing';
    container.querySelector('.resume').disabled = mode !== 'paused';
    container.querySelector('.stop').disabled = mode === 'idle';
  }

  function resetReadingUI() {
    document.querySelectorAll('.reading-audio').forEach(container => {
      updateReadingControls(container, 'idle');
      container.querySelector('.audio-status').textContent = '';
    });
  }

  function stopAllSpeech() {
    if (speechIsSupported()) window.speechSynthesis.cancel();
    readingSession = null;
    document.querySelectorAll('.speaker').forEach(item => item.classList.remove('speaking'));
    resetReadingUI();
  }

  function speakReadingParagraph() {
    if (!readingSession) return;
    const session = readingSession;
    if (session.index >= session.paragraphs.length) {
      session.container.querySelector('.audio-status').textContent = 'Lettura completata.';
      updateReadingControls(session.container, 'idle');
      readingSession = null;
      return;
    }
    const utterance = new SpeechSynthesisUtterance(session.paragraphs[session.index]);
    utterance.lang = 'it-IT';
    utterance.rate = session.rate;
    if (session.voice) utterance.voice = session.voice;
    utterance.onend = () => {
      if (readingSession !== session || session.paused) return;
      session.index += 1;
      speakReadingParagraph();
    };
    utterance.onerror = event => {
      if (event.error === 'canceled' || event.error === 'interrupted') return;
      session.container.querySelector('.audio-status').textContent = 'La lettura non è disponibile su questo dispositivo. 设备暂不支持朗读。';
      updateReadingControls(session.container, 'idle');
      if (readingSession === session) readingSession = null;
    };
    session.container.querySelector('.audio-status').textContent = `Lettura in corso · paragrafo ${session.index + 1} di ${session.paragraphs.length}`;
    window.speechSynthesis.speak(utterance);
  }

  function startReading(container, startIndex = 0) {
    stopAllSpeech();
    if (!speechIsSupported()) {
      container.querySelector('.audio-status').textContent = 'La lettura non è disponibile su questo dispositivo. 设备暂不支持朗读。';
      return;
    }
    const key = container.dataset.reading;
    const paragraphs = Array.from(document.querySelectorAll(`[data-reading-text="${key}"] p`), p => p.textContent.trim()).filter(Boolean);
    const voice = getItalianVoice();
    if (!voice && voices.length > 0) {
      container.querySelector('.audio-status').textContent = 'Non è disponibile una voce italiana. 未找到意大利语语音。';
      return;
    }
    readingSession = {
      container,
      paragraphs,
      index: Math.min(startIndex, paragraphs.length - 1),
      rate: Number(container.querySelector('.speech-rate').value),
      voice,
      paused: false
    };
    updateReadingControls(container, 'playing');
    speakReadingParagraph();
  }

  function pauseReading(container) {
    if (!readingSession || readingSession.container !== container) return;
    window.speechSynthesis.pause();
    readingSession.paused = true;
    container.querySelector('.audio-status').textContent = 'Lettura in pausa.';
    updateReadingControls(container, 'paused');
  }

  function resumeReading(container) {
    if (!readingSession || readingSession.container !== container) return;
    readingSession.paused = false;
    window.speechSynthesis.resume();
    container.querySelector('.audio-status').textContent = `Lettura in corso · paragrafo ${readingSession.index + 1} di ${readingSession.paragraphs.length}`;
    updateReadingControls(container, 'playing');
  }

  function speak(text, button, card) {
    const notice = card.querySelector('.speech-notice');
    notice.textContent = '';
    if (!speechIsSupported()) {
      notice.textContent = '此设备暂不支持语音朗读，不影响正常答题。';
      return;
    }
    stopAllSpeech();
    const voice = getItalianVoice();
    if (!voice && voices.length > 0) {
      notice.textContent = '未找到意大利语语音，不影响正常答题。';
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'it-IT';
    utterance.rate = 0.88;
    if (voice) utterance.voice = voice;
    utterance.onstart = () => button.classList.add('speaking');
    utterance.onend = utterance.onerror = () => button.classList.remove('speaking');
    window.speechSynthesis.speak(utterance);
  }

  document.querySelectorAll('.exercise-card').forEach(card => {
    renderExercise(card);
    card.querySelector('.verify').addEventListener('click', () => verify(card));
    card.querySelector('.retry').addEventListener('click', () => retry(card));
  });
  document.querySelectorAll('.reading-audio').forEach(container => {
    container.querySelector('.listen').addEventListener('click', () => startReading(container));
    container.querySelector('.pause').addEventListener('click', () => pauseReading(container));
    container.querySelector('.resume').addEventListener('click', () => resumeReading(container));
    container.querySelector('.stop').addEventListener('click', stopAllSpeech);
    container.querySelector('.speech-rate').addEventListener('change', () => {
      if (readingSession?.container === container) startReading(container, readingSession.index);
    });
  });
  document.querySelectorAll('[data-next]').forEach(button => button.addEventListener('click', () => showPage(button.dataset.next)));
  document.querySelectorAll('.reread').forEach(button => button.addEventListener('click', () => showPage(button.dataset.target, { review: true })));
  document.getElementById('restart').addEventListener('click', () => {
    stopAllSpeech();
    localStorage.removeItem(STORAGE_KEY);
    state = defaultState();
    selected = { one: null, two: null };
    document.querySelectorAll('.exercise-card').forEach(card => {
      card.classList.remove('checked');
      card.querySelector('.result').className = 'result';
      card.querySelector('.result').textContent = '';
      card.querySelector('.verify').hidden = false;
      card.querySelector('.retry').hidden = true;
      card.querySelector('.continue-exercise').hidden = true;
      renderExercise(card);
    });
    showPage(1);
  });
  loadVoices();
  if ('speechSynthesis' in window) window.speechSynthesis.onvoiceschanged = loadVoices;
  showPage(state.page <= state.maxPage ? state.page : state.maxPage);
})();
