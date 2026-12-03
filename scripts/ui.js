(function () {
  'use strict'

  const game = window.GameLayer
  const state = game.state
  const audio = window.AudioLayer

  const EXTRA_KEYS = { KeyQ: 10, KeyW: 11, KeyE: 12 }

  function el(id) { return document.getElementById(id) }

  const dom = {
    screens: {
      start:   el('screen-start'),
      game:    el('screen-game'),
      results: el('screen-results')
    },
    btnStart:  el('btn-start'),
    btnAction: el('btn-action'),
    iconPlay:  el('icon-play'),
    iconNext:  el('icon-next'),
    actionHint: el('action-hint'),
    btnAgain:  el('btn-again'),
    btnHome:   el('btn-home'),
    feedback:  el('feedback'),
    answers:   el('answers'),
    hudScore:  el('hud-score'),
    hudStreak: el('hud-streak'),
    hudRound:  el('hud-round'),
    hudRounds: el('hud-rounds'),
    progress:  el('progress'),
    progressBar: el('progress-bar'),
    resScore:  el('res-score'),
    resAccuracy: el('res-accuracy'),
    resBest:   el('res-best'),
    resRounds: el('res-rounds')
  }

  const ICONS = {
    check: '<svg class="answer__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>',
    cross: '<svg class="answer__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>'
  }

  function showScreen(name) {
    Object.entries(dom.screens).forEach(function (entry) {
      const key = entry[0]
      const node = entry[1]
      node.classList.toggle('screen--active', key === name)
    })
  }

  function renderHud() {
    dom.hudScore.textContent = state.score
    dom.hudStreak.textContent = state.streak
    dom.hudRound.textContent = state.round
    dom.hudRounds.textContent = state.totalRounds

    dom.progress.setAttribute('aria-valuemax', String(state.totalRounds))
    dom.progress.setAttribute('aria-valuenow', String(state.round))
    dom.progressBar.style.width = (state.round / state.totalRounds * 100) + '%'
  }

  function buildAnswers() {
    dom.answers.innerHTML = ''
    state.currentOptions.forEach(function (note, i) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'answer'
      btn.dataset.note = note
      btn.dataset.index = String(i + 1)

      const label = document.createElement('span')
      label.className = 'answer__text'
      label.textContent = audio.NOTE_LABELS[note]
      btn.appendChild(label)

      btn.title = audio.NOTE_FULL[note]
      const keyHint = i + 1 <= 9 ? String(i + 1) : ['Q', 'W', 'E'][i - 9]
      btn.setAttribute('aria-label', audio.NOTE_FULL[note] + ', клавиша ' + keyHint)

      btn.addEventListener('click', function () { handleAnswer(note, btn) })
      dom.answers.appendChild(btn)
    })
  }

  function setAnswersDisabled(disabled) {
    dom.answers.querySelectorAll('.answer').forEach(function (b) {
      b.disabled = disabled
    })
  }

  function clearAnswerStates() {
    dom.answers.querySelectorAll('.answer').forEach(function (b) {
      b.classList.remove('answer--correct', 'answer--wrong')
      const icon = b.querySelector('.answer__icon')
      if (icon) icon.remove()
    })
  }

  function markAnswer(btn, kind) {
    btn.classList.add(kind === 'correct' ? 'answer--correct' : 'answer--wrong')
    btn.insertAdjacentHTML('beforeend', kind === 'correct' ? ICONS.check : ICONS.cross)
  }

  function setActionToPlay() {
    dom.iconPlay.classList.remove('hidden')
    dom.iconNext.classList.add('hidden')
    dom.actionHint.textContent = 'Space — повторить ноту'
    dom.btnAction.setAttribute('aria-label', 'Воспроизвести ноту')
    dom.btnAction.disabled = false
  }

  function setActionToNext() {
    dom.iconPlay.classList.add('hidden')
    dom.iconNext.classList.remove('hidden')
    dom.actionHint.textContent = 'Enter — следующий раунд'
    dom.btnAction.setAttribute('aria-label', 'Следующий раунд')
    dom.btnAction.disabled = false
  }

  async function startGame() {
    dom.btnStart.disabled = true
    dom.btnAgain.disabled = true

    await audio.initAudio()
    audio.setSoundEnabled(state.soundEnabled)
    game.resetState()
    showScreen('game')
    nextRound()

    dom.btnStart.disabled = false
    dom.btnAgain.disabled = false
  }

  function nextRound() {
    if (game.isGameFinished()) {
      showResults()
      return
    }
    clearAnswerStates()
    game.startRound()
    buildAnswers()
    setAnswersDisabled(false)
    dom.feedback.textContent = ''
    dom.feedback.className = 'feedback'
    setActionToPlay()
    renderHud()
    audio.playNote(state.currentNote)
  }

  function handleAnswer(note, btn) {
    const result = game.submitAnswer(note)
    if (!result) return

    setAnswersDisabled(true)
    setActionToNext()

    if (result.isCorrect) {
      markAnswer(btn, 'correct')
      dom.feedback.textContent = 'Верно: ' + audio.NOTE_FULL[result.correctNote]
      dom.feedback.className = 'feedback feedback--correct'
    } else {
      markAnswer(btn, 'wrong')
      dom.answers.querySelectorAll('.answer').forEach(function (b) {
        if (b.dataset.note === result.correctNote) markAnswer(b, 'correct')
      })
      dom.feedback.textContent = 'Мимо. Правильно: ' + audio.NOTE_FULL[result.correctNote]
      dom.feedback.className = 'feedback feedback--wrong'
    }
    renderHud()
  }

  function showResults() {
    dom.resScore.textContent = state.score
    dom.resAccuracy.textContent = game.getAccuracy() + '%'
    dom.resBest.textContent = state.bestStreak
    dom.resRounds.textContent = state.totalRounds
    game.persist()
    showScreen('results')
  }

  dom.btnStart.addEventListener('click', startGame)
  dom.btnAgain.addEventListener('click', startGame)
  dom.btnHome.addEventListener('click', function () { showScreen('start') })

  dom.btnAction.addEventListener('click', function () {
    const isPlayMode = !dom.iconPlay.classList.contains('hidden')
    if (isPlayMode) {
      if (state.currentNote) audio.playNote(state.currentNote)
    } else if (game.isGameFinished()) {
      showResults()
    } else {
      nextRound()
    }
  })

  document.addEventListener('keydown', function (e) {
    if (!dom.screens.game.classList.contains('screen--active')) return

    const active = document.activeElement
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return
    if (e.code === 'Enter' && active === dom.btnAction) return

    if (e.code === 'Space') {
      e.preventDefault()
      if (!dom.btnAction.disabled && !dom.iconPlay.classList.contains('hidden')) {
        dom.btnAction.click()
      }
      return
    }

    if (e.code === 'Enter') {
      e.preventDefault()
      if (!dom.btnAction.disabled && dom.iconPlay.classList.contains('hidden')) {
        dom.btnAction.click()
      }
      return
    }

    let index = 0
    if (/^Digit[1-9]$/.test(e.code)) index = Number(e.code.slice(5))
    else if (EXTRA_KEYS[e.code]) index = EXTRA_KEYS[e.code]
    if (!index) return

    const btn = dom.answers.querySelectorAll('.answer')[index - 1]
    if (btn && !btn.disabled) btn.click()
  })

  game.loadPersisted()
  audio.setSoundEnabled(state.soundEnabled)
  renderHud()
})()
