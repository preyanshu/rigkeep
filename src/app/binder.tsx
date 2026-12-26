import { useCallback, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { docStatus, nhtsaRecallUrl, type Doc, type RigIds } from '@/binder/binder';
import { ApplianceSheet, type ApplianceTarget } from '@/components/binder/ApplianceSheet';
import { DocSheet, type DocTarget } from '@/components/binder/DocSheet';
import { IdsSheet } from '@/components/binder/IdsSheet';
import { Button } from '@/components/Button';
import { Tag, type TagTone } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { todayISO } from '@/engine/dates';
import { fullDate } from '@/format';
import { photoFileUri } from '@/photos';
import { useBinder } from '@/state/binder';
import { strings } from '@/strings';
import { colors, radii, shadows, tierColors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.binder;
const EMPTY_IDS: RigIds = { vin: null, make: null, model: null, plate: null };

/** Rig binder: IDs and recalls, papers with renewals, appliance serials. All offline. */
export default function Binder() {
  const insets = useSafeAreaInsets();
  const data = useBinder((x) => x.data);
  const [idsEdit, setIdsEdit] = useState<RigIds | null>(null);
  const [docTarget, setDocTarget] = useState<DocTarget | null>(null);
  const [applianceTarget, setApplianceTarget] = useState<ApplianceTarget | null>(null);

  useFocusEffect(
    useCallback(() => {
      useBinder.getState().load().catch(() => undefined);
    }, []),
  );

  const ids = data?.ids ?? EMPTY_IDS;
  const docs = data?.docs ?? [];
  const appliances = data?.appliances ?? [];
  const today = todayISO();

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
        <Text style={[type.body, styles.muted, styles.pad]}>{t.intro}</Text>

        <Text style={[type.section, styles.heading]} accessibilityRole="header">
          {t.ids.title}
        </Text>
        <Pressable
          onPress={() => setIdsEdit(ids)}
          accessibilityRole="button"
          accessibilityHint={t.ids.edit}
          style={({ pressed }) => [styles.card, { transform: [{ scale: pressed ? 0.99 : 1 }] }]}
        >
          <Info label={t.ids.vin} value={ids.vin ?? t.ids.notSet} mono={!!ids.vin} />
          <Info label={t.ids.make} value={ids.make ?? t.ids.notSet} />
          <Info label={t.ids.model} value={ids.model ?? t.ids.notSet} />
          <Info label={t.ids.plate} value={ids.plate ?? t.ids.notSet} last />
        </Pressable>

        <Text style={[type.section, styles.heading]} accessibilityRole="header">
          {t.recalls.title}
        </Text>
        <View style={[styles.card, styles.recall]}>
          <Text style={[type.caption, styles.muted]}>{ids.vin ? t.recalls.body : t.recalls.needVin}</Text>
          <Button
            label={t.recalls.check}
            icon="share"
            variant={ids.vin ? 'dark' : 'muted'}
            compact
            disabled={!ids.vin}
            onPress={() => ids.vin && Linking.openURL(nhtsaRecallUrl(ids.vin))}
          />
          <Text style={[type.caption, styles.muted]}>{t.recalls.parts}</Text>
        </View>

        <Text style={[type.section, styles.heading]} accessibilityRole="header">
          {t.docs.title}
        </Text>
        {docs.length === 0 && <Text style={[type.body, styles.muted, styles.pad]}>{t.docs.empty}</Text>}
        {docs.map((d) => (
          <DocRow key={d.id} doc={d} today={today} onPress={() => setDocTarget({ doc: d })} />
        ))}
        <Button label={t.docs.add} variant="outline" icon="plus" onPress={() => setDocTarget({ doc: null })} />

        <Text style={[type.section, styles.heading]} accessibilityRole="header">
          {t.appliances.title}
        </Text>
        {appliances.length === 0 && <Text style={[type.body, styles.muted, styles.pad]}>{t.appliances.empty}</Text>}
        {appliances.map((a) => {
          const name = [a.brand, t.appliances.kinds[a.kind]].filter(Boolean).join(' ');
          const line = t.appliances.line(a.model, a.serial) || t.appliances.noNumbers;
          return (
            <Pressable
              key={a.id}
              onPress={() => setApplianceTarget({ appliance: a })}
              accessibilityRole="button"
              accessibilityLabel={`${name}. ${line}`}
              style={({ pressed }) => [styles.card, styles.item, { transform: [{ scale: pressed ? 0.99 : 1 }] }]}
            >
              {a.photos[0] ? <Image source={{ uri: photoFileUri(a.photos[0]) }} style={styles.thumb} /> : null}
              <View style={styles.flex}>
                <Text style={type.label}>{name}</Text>
                <Text style={[type.caption, styles.muted]} selectable>
                  {line}
                </Text>
              </View>
              <Icon name="forward" size={16} color={colors.muted} />
            </Pressable>
          );
        })}
        <Button label={t.appliances.add} variant="outline" icon="plus" onPress={() => setApplianceTarget({ appliance: null })} />
      </ScrollView>

      <IdsSheet ids={idsEdit} onClose={() => setIdsEdit(null)} />
      <DocSheet target={docTarget} onClose={() => setDocTarget(null)} />
      <ApplianceSheet target={applianceTarget} onClose={() => setApplianceTarget(null)} />
    </View>
  );
}

function Info({ label, value, mono = false, last = false }: { label: string; value: string; mono?: boolean; last?: boolean }) {
  return (
    <View style={[styles.info, last && styles.infoLast]}>
      <Text style={[type.body, styles.muted]}>{label}</Text>
      <Text style={[type.label, styles.value, mono && styles.mono]} numberOfLines={1} selectable>
        {value}
      </Text>
    </View>
  );
}

const DOC_TONE: Record<string, TagTone> = { soon: 'seasonal', expired: 'critical', permanent: 'routine' };

function DocRow({ doc, today, onPress }: { doc: Doc; today: string; onPress: () => void }) {
  const s = docStatus(doc, today);
  const when =
    s.state === 'permanent'
      ? t.docs.permanentTag
      : s.state === 'none'
        ? t.docs.noExpiry
        : s.state === 'expired'
          ? t.docs.expired(fullDate(doc.expiresOn as string))
          : t.docs.expires(fullDate(doc.expiresOn as string));
  const line = [doc.provider, doc.number, when].filter(Boolean).join(' · ');
  const tag =
    s.state === 'soon' && s.daysLeft != null
      ? t.docs.daysLeft(s.daysLeft)
      : s.state === 'expired'
        ? t.tagRenew
        : s.state === 'permanent'
          ? t.docs.permanentTag
          : null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${doc.title}. ${line}`}
      style={({ pressed }) => [styles.card, styles.item, { transform: [{ scale: pressed ? 0.99 : 1 }] }]}
    >
      {doc.photos[0] ? <Image source={{ uri: photoFileUri(doc.photos[0]) }} style={styles.thumb} /> : null}
      <View style={styles.flex}>
        <Text style={type.label}>{doc.title}</Text>
        <Text style={[type.caption, styles.muted]} numberOfLines={2}>
          {line}
        </Text>
      </View>
      {tag && <Tag tone={DOC_TONE[s.state] ?? 'neutral'} label={tag} />}
      {doc.phone && (
        <Pressable
          onPress={() => Linking.openURL(`tel:${doc.phone?.replace(/[^\d+]/g, '')}`)}
          accessibilityRole="button"
          accessibilityLabel={t.docs.call(doc.provider ?? doc.title)}
          hitSlop={8}
          style={styles.call}
        >
          <Icon name="phone" size={16} color={tierColors.routine.fg} />
        </Pressable>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 8 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.closeFill, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 16, paddingTop: 8, gap: 12 },
  heading: { marginTop: 12, paddingHorizontal: 8 },
  pad: { paddingHorizontal: 8 },
  flex: { flex: 1, gap: 2 },
  muted: { color: colors.muted },
  card: { backgroundColor: colors.white, borderRadius: radii.card, boxShadow: shadows.card, paddingHorizontal: 18, paddingVertical: 4 },
  info: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  infoLast: { borderBottomWidth: 0 },
  value: { flexShrink: 1 },
  mono: { letterSpacing: 1 },
  recall: { paddingVertical: 16, gap: 12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  thumb: { width: 44, height: 44, borderRadius: 10 },
  call: { width: 32, height: 32, borderRadius: 16, backgroundColor: tierColors.routine.bg, alignItems: 'center', justifyContent: 'center' },
});
