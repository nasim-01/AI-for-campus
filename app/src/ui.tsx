import React, { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextStyle,
  type ViewStyle,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors as c, fonts } from './theme';
export { c };
export type IconName = React.ComponentProps<typeof Ionicons>['name'];
export function Icon({
  name,
  size = 20,
  color = c.ink,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return <Ionicons name={name} size={size} color={color} />;
}
export function Txt({
  children,
  size = 16,
  color = c.ink,
  bold = false,
  display = false,
  style,
  lines,
}: {
  children?: ReactNode;
  size?: number;
  color?: string;
  bold?: boolean;
  display?: boolean;
  style?: TextStyle;
  lines?: number;
}) {
  return (
    <Text
      numberOfLines={lines}
      style={[
        {
          fontFamily: display ? fonts.display : bold ? fonts.bodyBold : fonts.body,
          fontSize: size,
          lineHeight: Math.round(size * (display ? 1.11 : 1.38)),
          color,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Stack({
  children,
  gap = 12,
  style,
}: {
  children: ReactNode;
  gap?: number;
  style?: ViewStyle;
}) {
  return <View style={[{ gap }, style]}>{children}</View>;
}
export function Row({
  children,
  gap = 10,
  wrap = false,
  style,
}: {
  children: ReactNode;
  gap?: number;
  wrap?: boolean;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Action({
  label,
  onPress,
  icon,
  endIcon,
  tone = 'dark',
  small,
  disabled,
  busy,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  endIcon?: IconName;
  tone?: 'dark' | 'light' | 'accent' | 'flat' | 'white';
  small?: boolean;
  disabled?: boolean;
  busy?: boolean;
  style?: ViewStyle;
}) {
  const fg = tone === 'dark' || tone === 'accent' ? 'white' : tone === 'flat' ? c.accentInk : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: small ? 43 : 48,
          paddingHorizontal: small ? 13 : 18,
          paddingVertical: 8,
          borderRadius: 12,
          borderWidth: tone === 'light' ? 1 : 0,
          borderColor: c.line,
          backgroundColor:
            tone === 'dark'
              ? c.ink
              : tone === 'accent'
                ? c.accent
                : tone === 'white' || tone === 'light'
                  ? c.surface
                  : 'transparent',
          opacity: disabled ? 0.45 : pressed ? 0.78 : 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={fg} size="small" />
      ) : icon ? (
        <Icon name={icon} color={fg} size={18} />
      ) : null}
      <Txt color={fg} bold size={15} style={{ flexShrink: 1 }}>
        {label}
      </Txt>
      {endIcon ? <Icon name={endIcon} color={fg} size={17} /> : null}
    </Pressable>
  );
}
export function IButton({
  name,
  label,
  onPress,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        minWidth: 44,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name={name} />
    </Pressable>
  );
}
export function Chip({
  label,
  onPress,
  active = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  icon?: IconName;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 42,
        borderRadius: 22,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderWidth: 1,
        borderColor: active ? c.accent : c.line,
        backgroundColor: active ? c.accentSoft : c.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {icon && <Icon name={icon} size={16} color={active ? c.accentInk : c.inkMuted} />}
      <Txt size={14} bold color={active ? c.accentInk : c.ink}>
        {label}
      </Txt>
    </Pressable>
  );
}
export function Tag({
  label,
  icon,
  tone = 'neutral',
}: {
  label: string;
  icon?: IconName;
  tone?: 'pink' | 'green' | 'neutral' | 'blue' | 'orange';
}) {
  const [bg, fg] =
    tone === 'pink'
      ? [c.accentSoft, c.accentInk]
      : tone === 'green'
        ? [c.match.strongSoft, c.match.strongInk]
        : tone === 'blue'
          ? [c.secretSoft, c.secretInk]
          : tone === 'orange'
            ? [c.lostSoft, c.lostInk]
            : [c.paperDeep, c.inkMuted];
  return (
    <Row
      gap={5}
      style={{
        alignSelf: 'flex-start',
        backgroundColor: bg,
        borderRadius: 7,
        paddingHorizontal: 8,
        paddingVertical: 4,
      }}
    >
      {icon && <Icon name={icon} size={13} color={fg} />}
      <Txt size={12} bold color={fg}>
        {label}
      </Txt>
    </Row>
  );
}
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View
      style={[
        {
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.line,
          borderRadius: 18,
          padding: 20,
          gap: 14,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Head({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  const compact = useWindowDimensions().width < 700;
  return (
    <Row wrap style={{ justifyContent: 'space-between', alignItems: 'flex-end', paddingBottom: 3 }}>
      <Stack gap={5} style={{ flexGrow: 1, flexShrink: 1 }}>
        <Txt display size={compact ? 40 : 52}>
          {title}
        </Txt>
        {sub && (
          <Txt size={15} color={c.inkMuted}>
            {sub}
          </Txt>
        )}
      </Stack>
      {action}
    </Row>
  );
}
export function Section({ title, icon, extra }: { title: string; icon?: IconName; extra?: ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Row style={{ flexShrink: 1 }}>
        {icon && <Icon name={icon} color={c.accent} />}
        <Txt display size={26}>
          {title}
        </Txt>
      </Row>
      {extra}
    </Row>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <Stack gap={6}>
      <Txt bold size={14}>
        {label}
      </Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.inkMuted}
        {...props}
        style={[
          {
            fontFamily: fonts.body,
            fontSize: 16,
            color: c.ink,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.line,
            borderRadius: 10,
            paddingVertical: 11,
            paddingHorizontal: 13,
            minHeight: 46,
            textAlignVertical: props.multiline ? 'top' : 'center',
          },
          props.style,
        ]}
      />
    </Stack>
  );
}
export function Screen({
  children,
  scrollRef,
}: {
  children: ReactNode;
  scrollRef?: React.Ref<ScrollView>;
}) {
  const wide = useWindowDimensions().width >= 980;
  return (
    <ScrollView
      ref={scrollRef}
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1 }}
      contentContainerStyle={{
        width: '100%',
        maxWidth: 1430,
        alignSelf: 'center',
        paddingHorizontal: wide ? 36 : 18,
        paddingTop: wide ? 29 : 18,
        paddingBottom: 34,
        gap: 21,
      }}
    >
      {children}
    </ScrollView>
  );
}
export function TwoCol({
  left,
  right,
  ratio = 1.55,
}: {
  left: ReactNode;
  right: ReactNode;
  ratio?: number;
}) {
  const wide = useWindowDimensions().width >= 1050;
  return (
    <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'stretch', gap: 18 }}>
      <View style={wide ? { flex: ratio, minWidth: 0 } : {}}>{left}</View>
      <View style={wide ? { flex: 1, minWidth: 0 } : {}}>{right}</View>
    </View>
  );
}
export function Message({ text, retry, label }: { text: string; retry?: () => void; label?: string }) {
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ gap: 7, padding: 14, backgroundColor: c.paperDeep, borderRadius: 10 }}
    >
      <Txt size={14}>{text}</Txt>
      {retry && <Action tone="light" small onPress={retry} label={label || '↻'} />}
    </View>
  );
}
export function Progress({ value, color = c.accent }: { value: number; color?: string }) {
  return (
    <View style={{ height: 6, backgroundColor: c.paperDeep, borderRadius: 3, overflow: 'hidden' }}>
      <View
        style={{
          height: '100%',
          width: (Math.min(100, Math.max(0, value)) + '%') as any,
          backgroundColor: color,
        }}
      />
    </View>
  );
}
export function DataLine({ label, value }: { label: string; value?: string | number | null }) {
  if (value == null || value === '') return null;
  return (
    <Row style={{ alignItems: 'flex-start', justifyContent: 'space-between' }}>
      <Txt size={14} color={c.inkMuted} style={{ flex: 1 }}>
        {label}
      </Txt>
      <Txt bold size={14} style={{ flex: 1.45, textAlign: 'right' }}>
        {value}
      </Txt>
    </Row>
  );
}
