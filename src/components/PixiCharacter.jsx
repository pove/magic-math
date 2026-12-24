import { Suspense, lazy } from 'react'

// pixi.js is by far the heaviest 2D dependency, so it loads on its own once a
// 2D character is actually on screen instead of delaying the first paint.
const PixiCharacterCanvas = lazy(() => import('./PixiCharacterCanvas'))

export default function PixiCharacter(props) {
  const { size = 200 } = props
  return (
    // Same box as the canvas (200x350 at scale 1) so nothing jumps
    <Suspense fallback={<div style={{ display: 'inline-block', width: size, height: size * 1.75 }} />}>
      <PixiCharacterCanvas {...props} />
    </Suspense>
  )
}
