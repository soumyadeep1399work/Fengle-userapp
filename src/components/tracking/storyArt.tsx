import React from 'react';
import Svg, { Circle, Ellipse, Path, Rect, Text as SvgText } from 'react-native-svg';
import { colors } from '../../theme';

const INK = '#251C21';
const DEEP = '#2A0F63';
const LAVENDER = '#E3D4F7';
const SKIN = '#E8B48E';

/** Size of the street scene's drawing; the scooter and bag are placed in the same units. */
export const STREET = { width: 360, height: 220 };

/** The partner kitchen's shopfront on a street. Deliberately a generic, unnamed kitchen. */
export function KitchenStreet({ width, height }: { width: number; height: number }) {
  const stripes = [0, 1, 2, 3, 4, 5, 6, 7];
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${STREET.width} ${STREET.height}`}>
      {/* soft city behind */}
      <Path d="M0 178V132h26v-22h30v38h24v-26h22v56z" fill={LAVENDER} />
      <Path d="M112 178v-38h28v-18h26v56z" fill={LAVENDER} opacity={0.7} />
      {/* chimney and shop */}
      <Rect x={314} y={38} width={16} height={30} rx={2} fill={DEEP} />
      <Rect x={196} y={66} width={150} height={112} rx={6} fill="#FFFFFF" stroke={colors.primary} strokeWidth={2} />
      <Rect x={190} y={56} width={162} height={40} rx={8} fill={colors.primary} />
      <SvgText x={271} y={73} fill="#F2C25B" fontSize={11} fontWeight="bold" textAnchor="middle">★ FENGLE PARTNER ★</SvgText>
      <SvgText x={271} y={88} fill="#FFFFFF" fontSize={13} fontWeight="bold" textAnchor="middle">KITCHEN</SvgText>
      {/* awning */}
      {stripes.map((i) => (
        <Path key={i} d={`M${193 + i * 19.5} 96h19.5v14a9.75 9.75 0 01-19.5 0z`} fill={i % 2 ? '#FFFFFF' : colors.gold} />
      ))}
      {/* door */}
      <Rect x={208} y={128} width={38} height={50} rx={4} fill={colors.primaryMid} />
      <Circle cx={238} cy={154} r={2.4} fill="#F2C25B" />
      {/* serving window with a pot on the counter */}
      <Rect x={260} y={126} width={72} height={36} rx={5} fill="#FFF3D9" stroke={colors.gold} strokeWidth={2} />
      <Rect x={282} y={142} width={28} height={16} rx={3} fill={DEEP} />
      <Rect x={278} y={139} width={36} height={4} rx={2} fill={DEEP} />
      <Circle cx={296} cy={136} r={2.6} fill={DEEP} />
      <Rect x={256} y={162} width={80} height={6} rx={3} fill={colors.primary} />
      {/* pavement and road */}
      <Rect x={0} y={178} width={STREET.width} height={8} fill="#CBB8EA" />
      <Rect x={0} y={186} width={STREET.width} height={30} fill="#BCA6E0" />
      {[10, 74, 138, 202, 266, 330].map((x) => (
        <Rect key={x} x={x} y={200} width={30} height={3} rx={1.5} fill="#FFFFFF" />
      ))}
    </Svg>
  );
}

/** Size of the scooter drawing. */
export const SCOOTER = { width: 112, height: 92 };

/** Side view of a Fengle delivery partner, facing right. */
export function Scooter({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${SCOOTER.width} ${SCOOTER.height}`}>
      <Ellipse cx={56} cy={87} rx={46} ry={4} fill={DEEP} opacity={0.18} />
      {/* delivery box */}
      <Rect x={4} y={32} width={34} height={31} rx={5} fill={colors.gold} />
      <Rect x={4} y={32} width={34} height={7} rx={3.5} fill="#B97F0E" />
      <SvgText x={21} y={55} fill="#FFFFFF" fontSize={15} fontWeight="bold" textAnchor="middle">F</SvgText>
      {/* scooter body */}
      <Path d="M12 62h30c8 0 10 8 18 8h20l8-26 8 2-7 30H30c-3-8-10-11-18-8z" fill={colors.primary} />
      <Rect x={36} y={56} width={26} height={8} rx={4} fill={INK} />
      <Path d="M86 46l-4-12h12" stroke={INK} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx={95} cy={47} r={4} fill="#F2C25B" />
      {/* rider */}
      <Path d="M48 56l18 2 8 16" stroke={INK} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M48 56l6-26" stroke={colors.primaryMid} strokeWidth={15} strokeLinecap="round" fill="none" />
      <Path d="M56 34l16 10 12-9" stroke={colors.primaryMid} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx={58} cy={18} r={9} fill={SKIN} />
      <Path d="M47 18a11 11 0 0122-1l-9 0-3 7h-9z" fill={colors.gold} />
      {/* wheels */}
      {[22, 90].map((cx) => (
        <React.Fragment key={cx}>
          <Circle cx={cx} cy={75} r={12} fill={INK} />
          <Circle cx={cx} cy={75} r={4.5} fill={LAVENDER} />
        </React.Fragment>
      ))}
    </Svg>
  );
}

/** The packed food waiting at the door. */
export function FoodBag({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 28 32">
      <Path d="M9 11V8a5 5 0 0110 0v3" stroke="#8A5A0A" strokeWidth={2.2} fill="none" />
      <Path d="M3 10h22l-2 21H5z" fill={colors.gold} />
      <Circle cx={14} cy={21} r={5} fill="#FFFFFF" />
      <SvgText x={14} y={24} fill={colors.primary} fontSize={8} fontWeight="bold" textAnchor="middle">F</SvgText>
    </Svg>
  );
}
