import React from 'react';
import Svg, { Circle, Path, Rect, G, Text as SText, Defs, Pattern, Line } from 'react-native-svg';
import { useApp } from './context';
const stops: Record<string, [number, number]> = {
  'main-gate': [103, 152],
  eng: [199, 81],
  library: [261, 101],
  'library-study': [296, 113],
  yemekhane: [379, 137],
  sports: [462, 83],
};
const streets = [
  'M-30 142Q100 165 174 112T333 99L620 9',
  'M-10 8Q78 77 130 100T309 181L376 220',
  'M181 -20L167 67Q159 114 199 140L252 211',
  'M319 -20L302 51Q307 91 351 119L492 211',
  'M490 -10L471 53Q465 95 497 140L579 222',
  'M38 218L102 146L119 105L89 57L62 -20',
  'M-30 177L121 191L201 171L249 147L315 152L418 165L630 121',
  'M504 95L639 75',
];
const footprints = [
  [8, 57, 32, 16, -18],
  [44, 99, 35, 20, 22],
  [103, 29, 36, 21, -27],
  [127, 58, 24, 14, 19],
  [185, 48, 64, 18, -15],
  [203, 65, 39, 16, -10],
  [215, 104, 28, 16, -13],
  [248, 69, 32, 18, -14],
  [276, 59, 27, 16, -17],
  [272, 118, 30, 17, 24],
  [319, 49, 35, 17, -23],
  [350, 47, 26, 12, -22],
  [344, 79, 41, 20, -21],
  [361, 110, 53, 14, -18],
  [408, 103, 22, 26, -16],
  [390, 169, 34, 17, 27],
  [439, 20, 20, 20, 21],
  [490, 148, 36, 16, 38],
  [534, 116, 44, 16, -18],
  [544, 36, 30, 20, -23],
  [68, 189, 33, 15, 14],
  [152, 150, 20, 12, -23],
  [219, 179, 32, 18, -22],
  [294, 182, 31, 17, 18],
];
export function Atlas({ ids }: { ids: string[] }) {
  const { t } = useApp();
  const visible = ids.filter((id) => stops[id]);
  const path = visible.map((id, i) => (i ? 'L' : 'M') + stops[id].join(' ')).join(' ');
  return (
    <Svg width="100%" height="100%" viewBox="0 0 570 202" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <Pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse">
          <Circle cx="2" cy="2" r=".75" fill="#B0BDA9" />
        </Pattern>
      </Defs>
      <Rect width="570" height="202" fill="#E4EADD" />
      <Path d="M-20 58Q50 9 98 17T179-22H-20Z M311 209Q350 143 425 160T580 77L590 220Z" fill="#C9DABD" />
      <Path d="M-10 205Q42 115 84 139T155 208Z M369-15Q396 30 457 25T563-18Z" fill="#D0E0C5" />
      {Array.from({ length: 12 }, (_, i) => (
        <Path
          key={i}
          d={`M-15 ${50 + i * 4}Q52 ${-12 + i * 4} 94 ${3 + i * 4}T173 ${-31 + i * 4} M310 ${246 + i * 4}Q391 ${133 + i * 4} 437 ${150 + i * 4}T600 ${47 + i * 4}`}
          fill="none"
          stroke="#AABDA2"
          strokeWidth=".85"
        />
      ))}
      <Rect width="570" height="202" fill="url(#dots)" opacity=".38" />
      {streets.map((d, i) => (
        <G key={d}>
          <Path d={d} fill="none" stroke="#C8CFBE" strokeWidth={i === 0 ? 13 : 7} />
          <Path d={d} fill="none" stroke="#F9F9ED" strokeWidth={i === 0 ? 10 : 5} />
        </G>
      ))}
      {footprints.map(([x, y, w, h, r], i) => (
        <G key={i} rotation={r} originX={x + w / 2} originY={y + h / 2}>
          <Rect
            x={x}
            y={y}
            width={w}
            height={h}
            rx={1}
            fill="#C4CCBD"
            stroke="#A8B4A4"
            strokeWidth="1"
          />
          <Line x1={x + 3} x2={x + w - 3} y1={y + 3} y2={y + 3} stroke="#E4E8DE" />
        </G>
      ))}
      <G rotation={-16} originX={490} originY={65}>
        <Rect x={457} y={46} width={72} height={35} rx={15} fill="#B9CFAD" stroke="#9FB698" />
        <Rect x={465} y={50} width={55} height={26} fill="none" stroke="#ECF1E3" />
        <Circle cx={493} cy={63} r={7} fill="none" stroke="#ECF1E3" />
        <Line x1={493} x2={493} y1={51} y2={76} stroke="#ECF1E3" />
      </G>
      <Path d={path} fill="none" stroke="#FAF4F7" strokeWidth={6} strokeLinejoin="round" />
      <Path
        d={path}
        fill="none"
        stroke="#B4236E"
        strokeWidth={2.5}
        strokeDasharray="5 3"
        strokeLinejoin="round"
      />
      {visible.map((id, i) => {
        const [x, y] = stops[id];
        return (
          <G key={id + i}>
            {i === visible.length - 1 && (
              <Circle cx={x} cy={y} r={11} fill="#F7E4EE" stroke="#B4236E" strokeWidth={1} />
            )}
            <Circle cx={x} cy={y} r={5.5} stroke="#B4236E" fill="#FFF" strokeWidth={2.4} />
          </G>
        );
      })}
      {[
        [103, 168, t('Ana giriş', 'Main gate')],
        [198, 40, t('Mühendislik', 'Engineering')],
        [270, 94, t('Kütüphane', 'Library')],
        [375, 155, t('Yemekhane', 'Dining hall')],
        [458, 105, t('Spor salonu', 'Sports hall')],
      ].map(([x, y, s]) => (
        <SText
          key={s}
          x={x as number}
          y={y as number}
          textAnchor="middle"
          fill="#405149"
          fontSize={9}
          fontWeight="bold"
        >
          {s}
        </SText>
      ))}
    </Svg>
  );
}
