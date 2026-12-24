import { useState, useRef, useCallback, useEffect, lazy, Suspense } from 'react'
import { Navigate, useNavigate, useLocation } from 'react-router'
import { motion, AnimatePresence } from 'framer-motion'
import { useGame } from '../context/GameContext'
import { generateQuestion, getMaxUniqueQuestions } from '../engine/mathEngine'
import { getNormalRoomCount } from '../engine/floorConfig'
import { hasRoomScene3D } from '../engine/roomScenes3d'
import { DEFAULT_LIVES } from '../engine/gameConfig'
import { FLOOR_INTRO, ROOM_INTRO, ROOM_LEAVE, FLOOR_INTRO_3D, ROOM_INTRO_3D, ROOM_LEAVE_3D } from '../engine/roomAnimations'
import { SKINS } from '../data/skins'
import useViewport from '../hooks/useViewport'
import useCastleViewMode from '../hooks/useCastleViewMode'
import FloorBackground from '../components/FloorBackground'
import SceneBackground from '../components/SceneBackground'
import Particles from '../components/Particles'
import { sfx } from '../engine/sfx'
import Character from '../components/PixiCharacter'
import DirectorMago from '../components/DirectorMago'
import QuestionCard from '../components/QuestionCard'
import AnswerPanel from '../components/AnswerPanel'
import HeartsBar from '../components/HeartsBar'
import TimerBar from '../components/TimerBar'
import VisualAid from '../components/VisualAid'
import ProgressBar from '../components/ProgressBar'
import RewardModal from '../components/RewardModal'

// three.js + fiber/drei are only paid for by profiles that picked a 3D character.
const CharacterStage3D = lazy(() => import('../components/character3d/CharacterStage3D'))
// Experimental 3D take on the room background — for now only floor 1 has one.
const RoomScene3D = lazy(() => import('../components/RoomScene3D'))

const QUESTIONS_NORMAL = 5
const QUESTIONS_BOSS = 8

const RETURN_MESSAGES = [
  '¡Vamos, tú puedes!',
  '¡Esta vez sí lo consigues!',
  '¡Los magos no se rinden!',
  '¡Inténtalo de nuevo!',
  '¡La magia está de tu lado!',
]

function generateNewQuestion(ageMode, floor, room, currentMode, askedTexts) {
  let q
  let attempts = 0
  do {
    q = generateQuestion(ageMode, floor, room, currentMode)
    attempts++
  } while (askedTexts.has(q.questionText) && attempts < 30)
  return q
}

export default function RoomScreen() {
  const { activeProfile, loseLife, resetFloor, advanceRoom, unlockSkin, updateProfile } = useGame()
  const navigate = useNavigate()
  const location = useLocation()
  const { isCompact, isShort, isSnug, isTight } = useViewport()
  const { mode: castleViewMode } = useCastleViewMode()

  // Repasar una planta ya superada desde el castillo entra en "modo práctica":
  // se puede jugar esa planta sin tocar el progreso real (vidas, planta actual,
  // puntuación ni disfraces ya desbloqueados).
  const isPractice = !!location.state?.practiceFloor
  const [practiceLives, setPracticeLives] = useState(() => location.state?.practiceLives ?? DEFAULT_LIVES)

  const floor = isPractice ? location.state.practiceFloor : (activeProfile?.currentFloor || 1)
  const room = isPractice ? (location.state.practiceRoom || 1) : (activeProfile?.currentRoom || 1)
  const normalRooms = getNormalRoomCount(floor)
  const bossRoom = normalRooms + 1
  const isBoss = room === bossRoom
  // The wizard is the emotional anchor of the game, so it stays on screen at
  // every size — it just shrinks, and moves above the question in portrait.
  // The boss room also shows the exam-giving mago next to it, which needs
  // more vertical room than a solo character, so both shrink further there
  // to leave space for the answer panel (worst case: the tall numeric
  // keyboard) below on short/narrow phones.
  const characterSize = isBoss
    ? (isShort ? 62 : isTight ? 56 : isCompact ? 68 : 110)
    : (isShort ? 86 : isTight ? 60 : isSnug ? 84 : isCompact ? 96 : 110)
  const magoSize = isShort ? 68 : isTight ? 60 : isCompact ? 74 : 155
  // Mirrors the castle's own 2D/3D toggle — switching the castle back to 2D
  // should show the 2D sprite in rooms too, even if a 3D character is saved.
  const is3D = castleViewMode === '3d'
  // Falls back to the 2D procedural scene for any floor that doesn't have a
  // 3D room yet (see src/engine/roomScenes3d.js for the current rollout).
  const use3DRoom = is3D && hasRoomScene3D(floor)
  const SceneComponent = use3DRoom ? RoomScene3D : SceneBackground
  // A 3D scene (camera margin, floor, perspective falloff) reads much smaller
  // than a flat 2D sprite at the same pixel box — needs a noticeably bigger
  // box to be legible at all. These sizes were measured against the actual
  // layout's leftover space at each breakpoint (see RoomScreen's character
  // column vs. question column split) rather than picked by eye, so the
  // character fills most of its column instead of floating in empty space.
  const character3dSize = isBoss
    ? (isShort ? 140 : isTight ? 105 : isSnug ? 145 : isCompact ? 175 : 260)
    : (isShort ? 195 : isTight ? 105 : isSnug ? 165 : isCompact ? 235 : 340)
  // No pedir más preguntas de las que hay combinaciones únicas posibles (p.ej. la
  // planta 1 solo repasa la tabla del 2 hasta ×5 → como mucho 5 preguntas, sin repetir).
  const maxUnique = getMaxUniqueQuestions(activeProfile?.ageMode, floor, room, activeProfile?.currentMode)
  const totalQuestions = Math.min(isBoss ? QUESTIONS_BOSS : QUESTIONS_NORMAL, maxUnique)
  const lives = isPractice ? practiceLives : (activeProfile?.lives ?? DEFAULT_LIVES)
  // Left with 0 lives before reaching the defeat screen (e.g. back button)
  const [startedDefeated] = useState(() => !isPractice && lives <= 0)
  // First room of a floor gets the big "arriving at a new floor" flourish;
  // any other room gets a quicker "walking into the next room" settle.
  const isNewFloor = room === 1
  // 3D rooms run their own, longer choreography (camera tour, door, run-in)
  const introCfg = use3DRoom ? (isNewFloor ? FLOOR_INTRO_3D : ROOM_INTRO_3D) : isNewFloor ? FLOOR_INTRO : ROOM_INTRO
  const leaveCfg = use3DRoom ? ROOM_LEAVE_3D : ROOM_LEAVE
  const titleTotalMs = introCfg.titleFadeMs * 2 + introCfg.titleHoldMs
  // Sequential beats: title fades out → character flies in → question fades in.
  const charDelayMs = introCfg.charDelayMs ?? introCfg.titleDelayMs + titleTotalMs
  const contentDelayMs = charDelayMs + introCfg.charDurationMs
  // A 3D room first shows a loading screen; the whole choreography (title,
  // character, question) starts counting only once it reports ready.
  const [sceneReady, setSceneReady] = useState(!use3DRoom)
  const contentFadeProps = {
    initial: { opacity: 0 },
    animate: { opacity: sceneReady ? 1 : 0 },
    transition: { duration: introCfg.contentFadeMs / 1000, delay: contentDelayMs / 1000 },
  }

  const askedQuestionsRef = useRef(new Set())
  const [question, setQuestion] = useState(() => {
    const q = generateNewQuestion(activeProfile?.ageMode, floor, room, activeProfile?.currentMode, askedQuestionsRef.current)
    askedQuestionsRef.current.add(q.questionText)
    return q
  })
  const [answered, setAnswered] = useState(0)
  const [animState, setAnimState] = useState('idle')
  const [disabled, setDisabled] = useState(false)
  const [feedback, setFeedback] = useState(null)
  // Options the player has already tried (and gotten wrong) on the current
  // question — removed from the multiple-choice panel so a second guess has
  // fewer, better odds instead of just re-showing the same full set. Not
  // used for the numeric keyboard (there's no discrete "wrong button" to
  // remove there, per interfaceType === 'keyboard' in AnswerPanel).
  const [wrongOptions, setWrongOptions] = useState([])
  const [rewardSkinId, setRewardSkinId] = useState(null)
  const [timerKey, setTimerKey] = useState(0)
  const [particles, setParticles] = useState(null)
  const [showReturnMsg] = useState(() => RETURN_MESSAGES[Math.floor(Math.random() * RETURN_MESSAGES.length)])
  // entering: the character is still flying/walking in — inputs stay disabled
  // leaving: the character is flying off happily before we navigate away
  const [entering, setEntering] = useState(true)
  const [leaving, setLeaving] = useState(false)
  // In a 3D room the characters live inside the scene: this slot is the
  // empty box the layout keeps for them, which the scene frames them onto.
  const actorSlotRef = useRef(null)
  const [actorPhase, setActorPhase] = useState('waiting')

  // Room entrance choreography: play the arrival chime when the "Entrando
  // en..." title pops in, and re-enable input once the question has faded in.
  useEffect(() => {
    if (!sceneReady) return undefined
    const titleTimer = setTimeout(() => sfx.magic(), introCfg.titleDelayMs)
    const readyTimer = setTimeout(() => setEntering(false), contentDelayMs + introCfg.contentFadeMs)
    const walkTimer = setTimeout(() => setActorPhase('entering'), charDelayMs)
    const standTimer = setTimeout(() => setActorPhase((p) => (p === 'entering' ? 'playing' : p)), charDelayMs + introCfg.charDurationMs)
    return () => { clearTimeout(titleTimer); clearTimeout(readyTimer); clearTimeout(walkTimer); clearTimeout(standTimer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneReady])

  // Feedback and exit beats run on timers; cancel them all when leaving the
  // room so none of them can navigate the player away from another screen.
  const pendingTimers = useRef(new Set())
  const later = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      pendingTimers.current.delete(id)
      fn()
    }, ms)
    pendingTimers.current.add(id)
  }, [])
  useEffect(() => {
    const timers = pendingTimers.current
    return () => {
      timers.forEach(clearTimeout)
      timers.clear()
    }
  }, [])

  const nextQuestion = useCallback(() => {
    const q = generateNewQuestion(activeProfile?.ageMode, floor, room, activeProfile?.currentMode, askedQuestionsRef.current)
    askedQuestionsRef.current.add(q.questionText)
    setQuestion(q)
    setDisabled(false)
    setFeedback(null)
    setWrongOptions([])
    setTimerKey((k) => k + 1)
  }, [activeProfile, floor, room])

  // Shared by wrong answers and running out of time. The life is taken right
  // away, so walking out during the feedback doesn't dodge the penalty.
  const failAttempt = useCallback(() => {
    setAnimState('wrongAnswer')
    setFeedback('wrong')
    setParticles({ type: 'wrong', key: Date.now() })
    sfx.wrong()
    const remaining = lives - 1
    if (isPractice) setPracticeLives(remaining)
    else loseLife(activeProfile.id)
    later(() => {
      setAnimState('idle')
      if (remaining <= 0) {
        navigate(isPractice ? '/castle' : '/defeat')
        return
      }
      setDisabled(false)
      setFeedback(null)
      setTimerKey((k) => k + 1)
    }, 700)
  }, [lives, isPractice, activeProfile, loseLife, navigate, later])

  const handleAnswer = useCallback((answer) => {
    if (disabled) return
    setDisabled(true)
    const correct = String(answer).trim() === String(question.correctAnswer).trim()

    if (correct) {
      setAnimState('correctAnswer')
      setFeedback('correct')
      setParticles({ type: 'correct', key: Date.now() })
      sfx.correct()
      if (!isPractice) updateProfile(activeProfile.id, { score: (activeProfile.score || 0) + 10 })

      later(() => {
        setAnimState('idle')
        const newAnswered = answered + 1
        setAnswered(newAnswered)
        if (newAnswered >= totalQuestions) {
          // Room complete
          const accessory = SKINS.find(
            (s) => s.unlockedAtFloor === floor && s.unlockedAtRoom === room && room !== bossRoom
          )
          const isNewAccessory = !isPractice && accessory && !activeProfile.unlockedSkins.includes(accessory.id)
          if (isNewAccessory) unlockSkin(activeProfile.id, accessory.id)
          // The mid-floor accessory reward (hair/hat/glasses/...) is only
          // visible on the 2D sprite — a 3D character shows no skins at all,
          // so popping up "¡Nuevo complemento!" there would announce
          // something the player can't see. Still unlock it silently (so it's
          // waiting in the Armario if they switch back to 2D later); the 3D
          // equivalent reward — a new pet/monster — is already announced on
          // VictoryFloorScreen once the whole floor (and its boss) is done.
          if (isNewAccessory && !is3D) {
            setRewardSkinId(accessory.id)
          } else {
            finishRoom()
          }
        } else {
          nextQuestion()
        }
      }, 600)
    } else {
      // Cross the chosen option off the panel (multiple-choice only —
      // AnswerPanel ignores this list for the numeric keyboard), so trying
      // again has one fewer wrong option to pick from.
      setWrongOptions((prev) => [...prev, answer])
      failAttempt()
    }
  }, [disabled, question, answered, totalQuestions, activeProfile, floor, room, bossRoom, isPractice, unlockSkin, nextQuestion, updateProfile, is3D, later, failAttempt])

  // Plays the "character flies off happily" beat, then runs the given action
  // once it's off-screen — so the finished-room state (e.g. a 100% progress
  // bar) is visible for a beat before the screen actually changes.
  const leaveThen = useCallback((action) => {
    setLeaving(true)
    setActorPhase('leaving')
    sfx.whoosh()
    setParticles({ type: 'magic', key: Date.now() + 1 })
    later(action, leaveCfg.navigateDelayMs)
  }, [later, leaveCfg])

  const advanceAndGo = useCallback((path, state) => {
    leaveThen(() => {
      if (!isPractice) advanceRoom(activeProfile.id)
      navigate(path, state ? { state } : undefined)
    })
  }, [leaveThen, isPractice, activeProfile, advanceRoom, navigate])

  const finishRoom = useCallback(() => {
    if (isPractice) {
      // No se toca el progreso real: ni planta actual, ni vidas, ni disfraces.
      if (isBoss) {
        leaveThen(() => navigate('/castle'))
      } else if (room >= normalRooms) {
        advanceAndGo('/boss', { practiceFloor: floor, practiceRoom: bossRoom, practiceLives })
      } else {
        advanceAndGo('/room', { practiceFloor: floor, practiceRoom: room + 1, practiceLives })
      }
      return
    }
    if (isBoss) {
      const outfitItems = SKINS.filter((s) => s.unlockedAtFloor === floor && s.unlockedAtRoom === bossRoom)
      const newlyUnlocked = outfitItems.filter((item) => !activeProfile.unlockedSkins.includes(item.id))
      leaveThen(() => {
        newlyUnlocked.forEach((item) => unlockSkin(activeProfile.id, item.id))
        advanceRoom(activeProfile.id)
        if (floor >= 12) {
          navigate('/victory-game')
        } else {
          navigate('/victory-floor', { state: { newSkinIds: newlyUnlocked.map((i) => i.id) } })
        }
      })
    } else if (room >= normalRooms) {
      advanceAndGo('/boss')
    } else {
      advanceAndGo('/room')
    }
  }, [isPractice, isBoss, floor, room, normalRooms, bossRoom, practiceLives, activeProfile, unlockSkin, advanceRoom, navigate, advanceAndGo, leaveThen])

  const handleTimeUp = useCallback(() => {
    if (disabled) return
    setDisabled(true)
    failAttempt()
  }, [disabled, failAttempt])

  if (!activeProfile) return null
  if (startedDefeated) return <Navigate to="/defeat" replace />

  const roomLabel = isBoss ? 'Examen del Mago' : `Habitación ${room} de ${normalRooms}`
  const magoState = animState === 'correctAnswer' ? 'applaud' : animState === 'wrongAnswer' ? 'sad' : 'idle'

  return (
    <div className="h-dvh w-full overflow-hidden">
      <Suspense fallback={<div className="fixed inset-0 bg-[#1a0533]" />}>
      <SceneComponent
        floor={floor}
        room={room}
        introLevel={isNewFloor ? 'floor' : 'room'}
        {...(use3DRoom && {
          onReady: () => setSceneReady(true),
          actors: {
            anchorRef: actorSlotRef,
            profile: activeProfile,
            phase: actorPhase,
            enterMs: introCfg.charDurationMs,
            leaveMs: leaveCfg.charDurationMs,
            action: animState,
            questionKey: `${answered}:${question.questionText}`,
            wizard: true,
          },
        })}
      >
        {/* "Entrando en..." title card, then it fades out before the question shows */}
        <motion.div
          // In 3D the title sits near the top so the camera tour stays visible
          className={`pointer-events-none absolute inset-0 z-20 flex justify-center px-6 ${use3DRoom ? 'items-start pt-[9vh]' : 'items-center'}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: sceneReady ? [0, 1, 1, 0] : 0 }}
          transition={{
            duration: titleTotalMs / 1000,
            delay: introCfg.titleDelayMs / 1000,
            times: [
              0,
              introCfg.titleFadeMs / titleTotalMs,
              (introCfg.titleFadeMs + introCfg.titleHoldMs) / titleTotalMs,
              1,
            ],
          }}
        >
          <div
            className="font-title text-amber-300 text-2xl sm:text-4xl text-center px-5 py-4 sm:px-8 sm:py-5 rounded-3xl bg-black/50 backdrop-blur-sm border-2 border-amber-400/40 shadow-2xl"
            style={{ textShadow: '0 3px 14px rgba(0,0,0,0.7)' }}
          >
            {isBoss ? '¡Entrando al Examen del Mago!' : `Entrando en la Habitación ${room}`}
          </div>
        </motion.div>

        {/*
          NOTE: this layout div itself is never faded — only specific pieces
          inside it are (via contentFadeProps below). The character's own
          entrance motion must NOT sit inside an opacity:0 ancestor, or it
          plays invisibly and appears to "pop in" together with the question.
        */}
        <div className="h-full flex flex-col p-2 sm:p-3 short:p-1 gap-2 sm:gap-3 short:gap-1">
          {/* Header - fades in with the question, once the character has landed */}
          <motion.div className="flex items-center justify-between gap-2 sm:gap-4 flex-wrap" {...contentFadeProps}>
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                onClick={() => navigate('/castle')}
                // The room is being completed: leaving now would lose it
                disabled={leaving || feedback === 'correct'}
                className="disabled:opacity-30 p-2 -m-1 text-white/50 hover:text-white/90 text-xl leading-none transition-colors"
                title="Volver al castillo"
              >🏰</button>
              <div className="min-w-0">
                <div className="font-title text-amber-400 text-base sm:text-lg short:text-sm flex items-center gap-2">
                  Planta {floor}
                  {isPractice && (
                    <span className="text-[10px] sm:text-xs font-body bg-purple-500/30 text-purple-200 px-2 py-0.5 rounded-full whitespace-nowrap">
                      🔁 <span className="hidden sm:inline">Modo </span>práctica
                    </span>
                  )}
                </div>
                <div className="font-body text-white/70 text-xs sm:text-sm short:text-[11px] truncate">{roomLabel}</div>
              </div>
            </div>
            <HeartsBar lives={lives} />
            <ProgressBar current={answered} total={totalQuestions} />
          </motion.div>

          {/* Timer */}
          {question.timeLimit && (
            <motion.div {...contentFadeProps}>
              <TimerBar key={timerKey} timeLimit={question.timeLimit} onTimeUp={handleTimeUp} active={!entering && !leaving && (!disabled || feedback === null)} />
            </motion.div>
          )}

          {/*
            Main area. Landscape keeps the original two-column split; portrait
            stacks the character above the question, where there is vertical
            room to spare and no width to give away.
          */}
          <div className="flex-1 flex flex-col landscape:flex-row gap-2 landscape:gap-4 short:landscape:gap-2 items-center landscape:[align-items:safe_center] [justify-content:safe_center] min-h-0 overflow-y-auto overflow-x-hidden">
            {/* Character (+ the wizard, in the boss exam) - animates independently of the question/answers fade */}
            {/* flex-wrap: on the narrowest phones, the 3D character (with a
                companion) plus the boss exam's wizard can be wider than the
                screen — wrapping the wizard onto its own line beats clipping
                either of them off-screen. */}
            <div className="flex flex-wrap items-end justify-center shrink-0 gap-1 sm:gap-2 w-full landscape:w-auto">
              <motion.div
                // The 3D character's box is measured by react-three-fiber via
                // getBoundingClientRect, which (unlike layout width/height)
                // DOES include CSS transforms — animating scale/rotate/x/y
                // here would get baked into the canvas's pixel size at
                // whatever mid-animation value it happened to be measured
                // at. So for is3D, only fade the box in (no transform at
                // all) — the actual "walks in, growing" motion happens for
                // real inside the character's own 3D viewport instead (see
                // PlayerAvatar3D's walkIn tween), driven by the same
                // charDelayMs/charDurationMs so both stay in sync.
                initial={
                  isNewFloor
                    ? { opacity: 0, ...(is3D ? {} : { y: 140, scale: 0.55 }) }
                    : { opacity: 0, ...(is3D ? {} : { x: -120, scale: 0.7, rotate: -12 }) }
                }
                animate={
                  leaving
                    ? { opacity: 0, y: -220, x: 170, ...(is3D ? {} : { rotate: 24, scale: 0.5 }) }
                    : { opacity: 1, y: 0, x: 0, ...(is3D ? {} : { scale: 1, rotate: 0 }) }
                }
                transition={
                  leaving
                    ? { duration: leaveCfg.charDurationMs / 1000, ease: 'easeIn' }
                    : is3D
                      // The box itself just needs to appear — the walk/grow
                      // motion happens inside it (PlayerAvatar3D's walkIn
                      // tween), so this fade stays short regardless of how
                      // long that takes.
                      ? { duration: 0.35, delay: charDelayMs / 1000, ease: 'easeOut' }
                      : {
                          duration: introCfg.charDurationMs / 1000,
                          delay: charDelayMs / 1000,
                          ease: [0.34, 1.56, 0.64, 1],
                        }
                }
              >
                {use3DRoom ? (
                  // Empty on purpose: the player and the Mago are drawn by
                  // the 3D room itself, framed onto this box.
                  <div ref={actorSlotRef} style={{ width: Math.round(character3dSize * 1.5), height: character3dSize, maxWidth: 'calc(100vw - 24px)' }} />
                ) : is3D ? (
                  <Suspense fallback={<div style={{ width: character3dSize, height: character3dSize }} />}>
                    <CharacterStage3D
                      profile={activeProfile}
                      size={character3dSize}
                      walking={entering}
                      walkInDelayMs={charDelayMs}
                      walkInDurationMs={introCfg.charDurationMs}
                    />
                  </Suspense>
                ) : (
                  <Character
                    gender={activeProfile.gender}
                    equippedSkins={activeProfile.equippedSkins}
                    animationState={animState}
                    size={characterSize}
                  />
                )}
              </motion.div>

              {isBoss && !use3DRoom && (
                <motion.div
                  initial={{ opacity: 0, x: 100, scale: 0.7, rotate: 8 }}
                  animate={
                    leaving
                      ? { opacity: 0, scale: 0.6 }
                      : { opacity: 1, x: 0, scale: 1, rotate: 0 }
                  }
                  transition={
                    leaving
                      ? { duration: leaveCfg.charDurationMs / 1000, ease: 'easeIn' }
                      : {
                          duration: introCfg.charDurationMs / 1000,
                          delay: charDelayMs / 1000,
                          ease: [0.34, 1.56, 0.64, 1],
                        }
                  }
                >
                  <DirectorMago animationState={magoState} size={magoSize} />
                </motion.div>
              )}
            </div>

            {/* Question + answers */}
            {/* Capped width + a little right-hand room, so the card's corner
                sparkles and the buttons' hover zoom never poke past the screen */}
            <motion.div className="w-full landscape:flex-1 landscape:max-w-[34rem] flex flex-col gap-3 sm:gap-4 short:gap-1.5 tight:gap-1.5 min-w-0 px-1 sm:px-2" {...contentFadeProps}>
              <QuestionCard questionText={question.questionText} ageMode={activeProfile.ageMode} />

              {question.visualAid && (
                <div className="flex justify-center">
                  <VisualAid type={question.visualAid.type} count={question.visualAid.count} a={question.visualAid.a} b={question.visualAid.b} />
                </div>
              )}

              {/* Upright, the message floats over the answers: taking up a row of
                  its own would push the keyboard off small phones. */}
              <div className="relative">
              <AnimatePresence>
                {feedback && (
                  <motion.div
                    className={`text-center font-title text-xl sm:text-3xl portrait:absolute portrait:z-10 portrait:inset-x-0 portrait:top-0 portrait:mx-auto portrait:w-fit portrait:max-w-full portrait:px-4 portrait:py-2 portrait:rounded-2xl portrait:bg-[#1a0533]/95 landscape:mb-3 short:mb-1 ${feedback === 'correct' ? 'text-emerald-400' : 'text-red-400'}`}
                    initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
                  >
                    {feedback === 'correct' ? '¡CORRECTO! ✨' : '¡VUELVE A INTENTARLO! 💫'}
                  </motion.div>
                )}
              </AnimatePresence>
              <AnswerPanel
                interfaceType={question.interfaceType}
                options={question.options}
                excludedOptions={wrongOptions}
                onAnswer={handleAnswer}
                disabled={disabled || entering || leaving}
                ageMode={activeProfile.ageMode}
              />
              </div>
            </motion.div>
          </div>
        </div>
      </SceneComponent>
      </Suspense>

      <Particles key={particles?.key || 'none'} trigger={particles} type={particles?.type} />

      {/* Reward modal for accessories */}
      {rewardSkinId && (
        <RewardModal
          skinId={rewardSkinId}
          onClose={() => { setRewardSkinId(null); finishRoom() }}
          isOutfit={false}
        />
      )}
    </div>
  )
}
