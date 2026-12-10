// The cherry blossom mark (same five petals as ../../gui/build/icon.svg).
import React from 'react'
import Svg, { Circle, G, Path } from 'react-native-svg'
import { useTheme } from './theme'

const PETAL = 'M0 -2.5 C -6.5 -7 -6.5 -13 -3 -14.5 L 0 -12 L 3 -14.5 C 6.5 -13 6.5 -7 0 -2.5 Z'

export function Blossom({ size = 48, color, center, hollow = false, strokeColor }: { size?: number; color?: string; center?: string; hollow?: boolean; strokeColor?: string }) {
  const { c } = useTheme()
  const fill = color ?? c.primary
  const stroke = strokeColor ?? c.ink
  return (
    <Svg width={size} height={size} viewBox="-16 -16 32 32" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <G fill={hollow ? 'none' : fill} stroke={hollow ? stroke : 'none'} strokeWidth={hollow ? 1.2 : 0}>
        {[0, 72, 144, 216, 288].map((a) => <Path key={a} d={PETAL} transform={`rotate(${a})`} />)}
      </G>
      <Circle r={2.2} fill={center ?? c.bg} />
    </Svg>
  )
}
