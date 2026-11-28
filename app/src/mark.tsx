import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';
import { colors as c } from './theme';
export function Mark({ size = 36, color = c.accent }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path
        d="M32 18a12 12 0 1 0-12 14h9"
        fill="none"
        stroke={color}
        strokeWidth={4.2}
        strokeLinecap="round"
      />
      <Path
        d="M20 23.5a4.7 4.7 0 1 1 4.6-5.4"
        fill="none"
        stroke={color}
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      <Path
        d="M20 20 34 6m-6 0h6v6"
        fill="none"
        stroke={color}
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
export function Contours() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 400 240"
      preserveAspectRatio="xMaxYMin slice"
      style={{ position: 'absolute', top: 0, right: 0 }}
    >
      {Array.from({ length: 20 }, (_, i) => (
        <Path
          key={i}
          d={`M ${135 + i * 9} -40 C ${65 + i * 10} 60 ${390 + i * 6} 16 ${287 + i * 7} 97 S ${195 + i * 9} 150 ${260 + i * 11} 228 S ${381 + i * 5} 260 450 255`}
          fill="none"
          stroke="#7F9B8D"
          strokeWidth={0.8}
          opacity={0.37}
        />
      ))}
    </Svg>
  );
}
