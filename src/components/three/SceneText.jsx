import { Suspense } from 'react'
import { Text } from '@react-three/drei'

/**
 * drei's <Text> suspends until its font has downloaded. Without a boundary of
 * its own that bubbles out of the Canvas and blanks the whole screen, loading
 * curtain included — here only the label itself waits.
 */
export default function SceneText(props) {
  return (
    <Suspense fallback={null}>
      <Text {...props} />
    </Suspense>
  )
}
