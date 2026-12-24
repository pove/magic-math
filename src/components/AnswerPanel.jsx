import { useState } from 'react'
import { motion } from 'framer-motion'
import { sfx } from '../engine/sfx'

function OptionButton({ value, onClick, disabled, ageMode, index = 0 }) {
  const isYoung = ageMode === 'young'
  return (
    <motion.button
      onClick={() => { sfx.click(); onClick(value) }}
      disabled={disabled}
      className="relative min-h-[52px] sm:min-h-[56px] short:min-h-[40px] bg-gradient-to-b from-white/25 to-white/10 hover:from-amber-300/30 hover:to-white/15 backdrop-blur-md rounded-2xl border-2 border-white/30 hover:border-amber-400 font-title text-white shadow-lg shadow-purple-900/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors overflow-hidden"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, type: 'spring', stiffness: 300, damping: 20 }}
      whileHover={disabled ? {} : { scale: 1.03, rotate: [-0.5, 0.5, 0] }}
      whileTap={disabled ? {} : { scale: 0.92 }}
    >
      <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-white/50 to-transparent" />
      <span
        className={isYoung ? 'text-lg sm:text-xl short:text-base py-3 short:py-1.5 px-3 inline-block uppercase' : 'text-base sm:text-lg short:text-sm py-2.5 short:py-1.5 px-3 inline-block'}
        style={{ textShadow: '0 2px 6px rgba(0,0,0,0.7)' }}
      >
        {isYoung ? String(value).toUpperCase() : value}
      </span>
    </motion.button>
  )
}

function VirtualKeyboard({ onAnswer, disabled }) {
  const [input, setInput] = useState('')

  const handleKey = (k) => {
    if (disabled) return
    sfx.click()
    if (k === '⌫') { setInput((p) => p.slice(0, -1)); return }
    if (k === '✓') { if (input !== '') { onAnswer(Number(input)); setInput('') }; return }
    if (input.length < 5) setInput((p) => p + k)
  }

  const keys = ['7','8','9','4','5','6','1','2','3','0','⌫','✓']

  return (
    <div className="flex flex-col short:flex-row short:justify-center items-center gap-3 short:gap-2 tight:gap-1.5 w-full">
      <div
        className="bg-gradient-to-b from-white/25 to-white/10 backdrop-blur-md rounded-2xl border-2 border-white/30 px-6 py-3 portrait:py-2 short:py-1 tight:py-0.5 font-title text-white text-3xl short:text-2xl tight:text-2xl min-w-[120px] text-center min-h-[56px] portrait:min-h-[52px] short:min-h-[34px] tight:min-h-[40px]"
        style={{ textShadow: '0 2px 6px rgba(0,0,0,0.7)' }}
      >
        {input || <span className="opacity-40">?</span>}
      </div>
      {/* Portrait has vertical room to spare, so the keys get fatter targets;
          landscape on a phone does not, so they stay compact there. The size
          follows the screen height so the ✓ row is never cut off. */}
      <div className="grid grid-cols-3 gap-2 short:gap-1 w-full max-w-[240px] portrait:max-w-[280px]">
        {keys.map((k) => (
          <motion.button
            key={k}
            onClick={() => handleKey(k)}
            disabled={disabled}
            className={`disabled:opacity-50 disabled:cursor-not-allowed rounded-xl border-2 backdrop-blur-md font-title text-white shadow-lg shadow-purple-900/40 transition-colors min-h-[48px] short:min-h-[clamp(28px,10dvh,36px)] portrait:min-h-[clamp(40px,7dvh,58px)] text-xl short:text-base
              ${k === '✓' ? 'bg-emerald-600 border-emerald-400 hover:bg-emerald-500' :
                k === '⌫' ? 'bg-red-700/60 border-red-400/50 hover:bg-red-600/80' :
                'bg-gradient-to-b from-white/30 to-white/15 border-white/30 hover:from-amber-300/30 hover:to-white/20 hover:border-amber-400'}`}
            style={{ textShadow: '0 2px 6px rgba(0,0,0,0.7)' }}
            whileHover={disabled ? {} : { scale: 1.05 }}
            whileTap={disabled ? {} : { scale: 0.9 }}
          >
            {k}
          </motion.button>
        ))}
      </div>
    </div>
  )
}

export default function AnswerPanel({ interfaceType, options = [], excludedOptions = [], onAnswer, disabled = false, ageMode = 'young' }) {
  if (interfaceType === 'keyboard') {
    // No discrete "wrong button" to remove on the numeric keyboard — the
    // question just stays up so they can type the right answer instead.
    return (
      <div className="flex justify-center">
        <VirtualKeyboard onAnswer={onAnswer} disabled={disabled} />
      </div>
    )
  }

  // Cross off options the player already tried and got wrong, so a second
  // guess has fewer (and better) options instead of the full original set.
  const visibleOptions = options.filter(
    (opt) => !excludedOptions.some((wrong) => String(wrong).trim() === String(opt).trim())
  )

  // Six options across three columns leaves ~110px per button on a phone in
  // portrait, which is below a comfortable tap target — drop to two columns
  // there and let the extra row use the vertical room portrait actually has.
  const cols = interfaceType === '6_options' ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'

  return (
    <div className={`grid ${cols} gap-2 sm:gap-3`}>
      {visibleOptions.map((opt, i) => (
        <OptionButton
          key={opt}
          value={opt}
          onClick={onAnswer}
          disabled={disabled}
          ageMode={ageMode}
          index={i}
        />
      ))}
    </div>
  )
}
