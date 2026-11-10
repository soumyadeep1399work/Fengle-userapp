import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

interface IconProps {
  color: string;
  size?: number;
}

// Plain line icons for the Account screen, drawn a little heavier (2.2) so they read clearly.
function Base({ color, size = 24, children }: IconProps & { children: React.ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </Svg>
  );
}

export const UserIcon = (p: IconProps) => (
  <Base {...p}>
    <Circle cx={12} cy={8} r={3.4} />
    <Path d="M5.5 20c0-3.6 3-6 6.5-6s6.5 2.4 6.5 6" />
  </Base>
);

export const MapPinIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M12 21s-6-5.4-6-10a6 6 0 0112 0c0 4.6-6 10-6 10z" />
    <Circle cx={12} cy={11} r={2.3} />
  </Base>
);

export const WalletIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M17 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2h11a2 2 0 002-2v-2" />
    <Path d="M20.5 12v4H16a2 2 0 010-4z" />
  </Base>
);

export const HeartLineIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />
  </Base>
);

export const SettingsIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M12 3l1.6 2.2 2.7-.5.8 2.6 2.5 1.2-.9 2.6.9 2.6-2.5 1.2-.8 2.6-2.7-.5L12 21l-1.6-2.2-2.7.5-.8-2.6-2.5-1.2.9-2.6-.9-2.6 2.5-1.2.8-2.6 2.7.5z" />
    <Circle cx={12} cy={12} r={3} />
  </Base>
);

export const HeadsetIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M4 14v-2a8 8 0 0116 0v2" />
    <Rect x={3.5} y={14} width={4} height={6} rx={1.4} />
    <Rect x={16.5} y={14} width={4} height={6} rx={1.4} />
    <Path d="M20.5 19c0 1.8-1.8 2.5-4.5 2.5h-2" />
  </Base>
);

export const FileTextIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
    <Path d="M14 3v5h5M9 13h6M9 17h6" />
  </Base>
);

export const ShieldLockIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
    <Rect x={9.4} y={11} width={5.2} height={4.2} rx={1} />
    <Path d="M10.4 11V9.8a1.6 1.6 0 013.2 0V11" />
  </Base>
);

export const LogoutIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M10 4H6a2 2 0 00-2 2v12a2 2 0 002 2h4" />
    <Path d="M15 8l4 4-4 4M19 12H9" />
  </Base>
);

export const ChevronRightIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M9 6l6 6-6 6" />
  </Base>
);
