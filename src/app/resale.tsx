import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Roamy } from '@/components/Roamy';
import { DEFAULT_OPTIONS, type PacketOptions } from '@/resale/packet';
import { shareResalePacket } from '@/resale/share';
import { useIsPro } from '@/state/pro';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors, radii, shadows } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.resale;
const KEYS: readonly (keyof PacketOptions)[] = ['costs', 'photos', 'notes', 'openIssues', 'plate'];

/** Resale packet: choose what goes in, then share one PDF with a buyer. */
export default function Resale() {
  const insets = useSafeAreaInsets();
  const input = useRig((x) => x.input);
  const evaluation = useRig((x) => x.evaluation);
  const isPro = useIsPro();
  const [options, setOptions] = useState<PacketOptions>(DEFAULT_OPTIONS);
  const [busy, setBusy] = useState(false);

  const make = async () => {
    if (!isPro) {
      router.push({ pathname: '/paywall', params: { from: 'pdf' } });
      return;
    }
    if (!input || !evaluation) return;
    setBusy(true);
    try {
      await shareResalePacket(input, evaluation, options);
    } catch {
      Alert.alert(t.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top > 30 ? 16 : insets.top + 8 }]}>
      <View style={styles.header}>
        <Text style={type.h1} accessibilityRole="header">
          {t.title}
        </Text>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={strings.common.close} style={styles.close}>
          <Icon name="close" size={20} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
        <Roamy size={110} mood="happy" still />
        <Text style={[type.body, styles.muted]}>{t.intro}</Text>
        <Text style={[type.section, styles.heading]} accessibilityRole="header">
          {t.sections}
        </Text>
        <View style={styles.card}>
          {KEYS.map((k, i) => (
            <View key={k} style={[styles.row, i === KEYS.length - 1 && styles.last]}>
              <View style={styles.flex}>
                <Text style={type.label}>{t.options[k].title}</Text>
                <Text style={[type.caption, styles.muted]}>{t.options[k].sub}</Text>
              </View>
              <Switch
                value={options[k]}
                onValueChange={(v) => setOptions((o) => ({ ...o, [k]: v }))}
                trackColor={{ true: colors.pine, false: colors.line }}
                accessibilityLabel={t.options[k].title}
                accessibilityHint={t.options[k].sub}
              />
            </View>
          ))}
        </View>
        <Button
          label={busy ? t.working : t.make}
          icon="document"
          disabled={busy || !input}
          accessibilityHint={isPro ? undefined : strings.common.pro}
          onPress={make}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 8 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.closeFill, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 24, gap: 14 },
  heading: { marginTop: 6 },
  flex: { flex: 1, gap: 2 },
  muted: { color: colors.muted },
  card: { backgroundColor: colors.white, borderRadius: radii.card, boxShadow: shadows.card, paddingHorizontal: 18, paddingVertical: 4 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  last: { borderBottomWidth: 0 },
});
