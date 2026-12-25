import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';
import { Icon, type IconName } from '../Icon';
import { Roamy } from '../Roamy';
import { GlassSurface, type GlassMode, type GlassTone } from './Glass';

type PillProps = {
  rigName: string;
  /** Opens the rig switcher; without it the pill is a label. */
  onPress?: () => void;
  onLongPress?: () => void;
  mode?: GlassMode;
  style?: StyleProp<ViewStyle>;
};

/** Rig switcher pill floating over the Home landscape. */
export function GlassPill({ rigName, onPress, onLongPress, mode, style }: PillProps) {
  const body = (
    <GlassSurface radius={22} interactive={!!onPress} mode={mode} style={styles.pill}>
      <View style={styles.pillRow}>
        <Roamy size={34} still accessibilityLabel="" />
        <Text style={[type.label, styles.pillText]} numberOfLines={1}>
          {rigName}
        </Text>
        {onPress && <Icon name="chevronDown" size={16} color={colors.ink} />}
      </View>
    </GlassSurface>
  );
  if (!onPress) {
    return (
      <View style={style} accessible accessibilityLabel={strings.home.rigA11y(rigName)}>
        {body}
      </View>
    );
  }
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={strings.common.switchRig(rigName)} style={style}>
      {body}
    </Pressable>
  );
}

type IconButtonProps = {
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  tone?: GlassTone;
  mode?: GlassMode;
  style?: StyleProp<ViewStyle>;
};

/** 44 pt round glass button (bell, close on Paywall / Trip Ready, scan controls). */
export function GlassIconButton({
  icon,
  accessibilityLabel,
  onPress,
  tone = 'light',
  mode,
  style,
}: IconButtonProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={style}>
      <GlassSurface radius={22} tone={tone} interactive mode={mode} shadow={tone === 'light'} style={styles.round}>
        <Icon name={icon} size={tone === 'light' ? 21 : 22} color={tone === 'light' ? colors.ink : colors.white} />
      </GlassSurface>
    </Pressable>
  );
}

/** Glass label used on the My rig illustration ("Roof, late"). */
export function GlassLabel({ text, mode }: { text: string; mode?: GlassMode }) {
  return (
    <GlassSurface radius={16} mode={mode} style={styles.label}>
      <Text style={[type.label, { color: colors.ink }]}>{text}</Text>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  pill: { height: 44, justifyContent: 'center', paddingLeft: 8, paddingRight: 14 },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pillText: { fontFamily: fonts.bold, color: colors.ink, flexShrink: 1 },
  round: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  label: { height: 32, paddingHorizontal: 12, justifyContent: 'center', alignSelf: 'flex-start' },
});
