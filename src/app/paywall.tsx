import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import * as Notifications from 'expo-notifications';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { Button } from '@/components/Button';
import { GlassIconButton } from '@/components/glass/GlassPill';
import { Icon, type IconName } from '@/components/Icon';
import { Roamy } from '@/components/Roamy';
import { Scene } from '@/components/scene/Scene';
import { getDatabase } from '@/db/database';
import { setNotificationPermission } from '@/db/repo';
import { addDays, todayISO } from '@/engine/dates';
import { longDate } from '@/format';
import { easings, useLoop, useLoopsActive } from '@/motion/motion';
import { Rise } from '@/motion/Rise';
import { useIsPro, usePro } from '@/state/pro';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

const t = strings.paywall;
const SOFT = '#C9DAD6';
const G = 198;

type Plan = 'annual' | 'monthly';

/**
 * Paywall: once at the end of onboarding, then from "Add another rig" and
 * "Export PDF". Honest by design: close from the first frame, Stay on Free,
 * the renewal price and date by the button, Restore and Terms.
 */
export default function Paywall() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const offer = usePro((x) => x.offer);
  const buy = usePro((x) => x.buy);
  const restorePurchases = usePro((x) => x.restorePurchases);
  const loadRig = useRig((x) => x.load);
  const alreadyPro = useIsPro();
  const [plan, setPlan] = useState<Plan>('annual');
  const [busy, setBusy] = useState(false);
  const [notify, setNotify] = useState<'on' | 'ask' | 'off'>('on');
  const top = insets.top - 47;
  const trial = offer.annual.trialDays;
  const renews = longDate(addDays(todayISO(), trial), todayISO());

  useEffect(() => {
    Notifications.getPermissionsAsync().then((p) => setNotify(p.granted ? 'on' : p.canAskAgain ? 'ask' : 'off'));
  }, []);

  const leave = () => (from === 'onboarding' ? router.replace('/home') : router.back());

  // The Day 5 promise: offer to turn reminders on; if refused, say so honestly.
  const askReminders = async () => {
    const p = await Notifications.requestPermissionsAsync();
    await setNotificationPermission(await getDatabase(), p.granted);
    setNotify(p.granted ? 'on' : 'off');
    await loadRig();
  };

  const start = async () => {
    if (busy) return;
    setBusy(true);
    const outcome = await buy(plan);
    setBusy(false);
    if (outcome === 'purchased') {
      await loadRig(); // schedules the Day 5 reminder
      leave();
    } else if (outcome === 'unavailable') Alert.alert(t.unavailableTitle, t.unavailableBody);
    else if (outcome === 'failed') Alert.alert(t.failed);
  };

  const onRestore = async () => {
    const r = await restorePurchases();
    if (r.outcome === 'restored') {
      Alert.alert(t.restored);
      await loadRig();
      leave();
    } else if (r.outcome === 'unavailable') Alert.alert(t.unavailableTitle, t.unavailableBody);
    else Alert.alert(r.outcome === 'none' ? t.nothingToRestore : t.restoreFailed);
  };

  // Already Pro (e.g. restored on a new phone): nothing to sell at the end of setup.
  if (alreadyPro && from === 'onboarding') return <Redirect href="/home" />;

  const price = plan === 'annual' ? offer.annual.price : offer.monthly.price;
  const fine =
    trial > 0
      ? (plan === 'annual' ? t.fineTrialYear : t.fineTrialMonth)(trial, price, renews)
      : (plan === 'annual' ? t.fineYear : t.fineMonth)(price, renews);

  const timeline: { icon: IconName; lead: string; body: string; on?: boolean; onPress?: () => void }[] = [
    { icon: 'lock', lead: t.today, body: t.todayBody, on: true },
    notify === 'on'
      ? { icon: 'bell', lead: t.day5, body: t.day5Body }
      : notify === 'ask'
        ? { icon: 'bell', lead: t.day5, body: t.day5Ask, onPress: askReminders }
        : { icon: 'bell', lead: t.day5, body: t.day5Off },
    { icon: 'star', lead: t.day7(trial), body: t.day7Body },
  ];

  return (
    <View style={styles.screen}>
      <Scene time="night" height={256 + top} groundY={G + top} scale={0.5} horizonY={109 + top} sun={{ cx: 206, cy: 67 + top, r: 22 }} road={false}>
        <Campfire left={40} top={158 + top} />
        <Roamy size={196} mood="sleep" driving={false} driveIn style={{ position: 'absolute', left: width / 2 - 45, top: 98 + top }} />
      </Scene>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Rise index={1}>
          <Text style={styles.title} accessibilityRole="header">
            {t.title}
          </Text>
        </Rise>
        <Rise index={3} style={styles.perks}>
          {t.perks.map((p) => (
            <View key={p} style={styles.perk}>
              <Icon name="check" size={19} color={colors.sun} />
              <Text style={styles.perkText}>{p}</Text>
            </View>
          ))}
        </Rise>
        {trial > 0 && (
          <View>
            {timeline.map((row, i) => (
              <Rise key={row.lead} index={5 + i}>
                <Pressable
                  disabled={!row.onPress}
                  onPress={row.onPress}
                  style={styles.step}
                  accessibilityRole={row.onPress ? 'button' : 'text'}
                  accessibilityLabel={`${row.lead}${row.body}`}
                >
                  {i < timeline.length - 1 && <View style={styles.connector} />}
                  <View style={[styles.stepDot, row.on ? styles.stepDotOn : styles.stepDotOff]}>
                    <Icon name={row.icon} size={18} color={row.on ? colors.ink : colors.sun} />
                  </View>
                  <Text style={[styles.stepText, row.onPress && styles.underline]}>
                    <Text style={styles.bold}>{row.lead}</Text>
                    {row.body}
                  </Text>
                </Pressable>
              </Rise>
            ))}
          </View>
        )}
        <Rise index={8} style={styles.plans}>
          <PlanCard
            name={t.yearly}
            price={offer.annual.price}
            sub={t.perMonth(offer.annual.perMonth)}
            badge={offer.savePercent > 0 ? t.save(offer.savePercent) : null}
            selected={plan === 'annual'}
            onPress={() => setPlan('annual')}
          />
          <PlanCard name={t.monthly} price={offer.monthly.price} sub={t.billedMonthly} badge={null} selected={plan === 'monthly'} onPress={() => setPlan('monthly')} />
        </Rise>
        {!offer.live && <Text style={styles.placeholder}>{t.placeholder}</Text>}
      </ScrollView>

      <Rise index={10} style={[styles.footer, { paddingBottom: Math.max(insets.bottom - 20, 8) }]}>
        <Button label={trial > 0 ? t.startTrial(trial) : t.subscribe} onPress={start} disabled={busy} />
        <Text style={styles.fine}>{fine}</Text>
        <View style={styles.links}>
          <Button label={t.stayFree} variant="ghost" ghostColor={colors.cream} onPress={leave} />
          <Button label={t.restore} variant="ghost" ghostColor={SOFT} onPress={onRestore} />
          <Button label={t.terms} variant="ghost" ghostColor={SOFT} onPress={() => Linking.openURL(t.termsUrl)} />
          <Button label={strings.privacy.link} variant="ghost" ghostColor={SOFT} onPress={() => router.push('/privacy')} />
        </View>
      </Rise>

      <GlassIconButton
        icon="close"
        tone="dark"
        accessibilityLabel={strings.common.close}
        onPress={leave}
        style={[styles.close, { top: insets.top + 5 }]}
      />
    </View>
  );
}

function PlanCard(props: { name: string; price: string; sub: string; badge: string | null; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={props.onPress}
      style={[styles.plan, props.selected ? styles.planOn : styles.planOff]}
      accessibilityRole="radio"
      accessibilityState={{ selected: props.selected }}
      accessibilityLabel={t.planA11y(props.name, props.price, props.selected)}
    >
      {props.badge && (
        <View style={styles.badge}>
          <Text style={[type.tag, { color: colors.ink }]}>{props.badge}</Text>
        </View>
      )}
      <Text style={styles.planName}>{props.name}</Text>
      <Text style={styles.planPrice}>{props.price}</Text>
      <Text style={styles.planSub}>{props.sub}</Text>
    </Pressable>
  );
}

/** The campfire from the paywall design; the flame flickers (transform only). */
function Campfire({ left, top }: { left: number; top: number }) {
  const { active } = useLoopsActive();
  const f = useSharedValue(0);
  useLoop(f, active, () =>
    withRepeat(withSequence(withTiming(1, { duration: 250, easing: easings.inOut }), withTiming(0, { duration: 250, easing: easings.inOut })), -1),
  );
  const flame = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + 0.18 * f.value }, { scaleX: 1 - 0.08 * f.value }] }));
  return (
    <View style={{ position: 'absolute', left, top, width: 90, height: 70 }} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={90} height={70} style={StyleSheet.absoluteFill}>
        <Ellipse cx={45} cy={58} rx={44} ry={9} fill={colors.sun} opacity={0.22} />
        <Path d="M22 62l46-8M22 54l46 8" stroke="#7A4B2E" strokeWidth={6} strokeLinecap="round" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [45, 60, 0] }, flame]}>
        <Svg width={90} height={70}>
          <Path d="M45 12c4 12 17 17 17 31a17 17 0 0 1-34 0c0-8 5-11 8-17 1 6 4 8 6 8 2-8-1-14 3-22Z" fill={colors.coral} />
          <Path d="M45 34c2 6 8 8 8 15a8 8 0 0 1-16 0c0-6 6-8 8-15Z" fill="#FFDB7A" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#062021' },
  body: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 16, gap: 14 },
  title: { fontFamily: fonts.headingHeavy, fontSize: 32, lineHeight: 33.3, letterSpacing: 32 * -0.025, color: colors.cream },
  perks: { gap: 7 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  perkText: { ...type.body, fontFamily: fonts.medium, color: colors.cream, flex: 1 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  connector: { position: 'absolute', left: 16, top: 36, width: 3, height: 18, backgroundColor: colors.sun, opacity: 0.45 },
  stepDot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  stepDotOn: { backgroundColor: colors.sun },
  stepDotOff: { backgroundColor: 'rgba(255,185,56,0.18)' },
  stepText: { ...type.body, fontSize: 14, color: colors.cream, flex: 1 },
  underline: { textDecorationLine: 'underline' },
  bold: { fontFamily: fonts.bold },
  plans: { flexDirection: 'row', gap: 10, marginTop: 6 },
  plan: { flex: 1, height: 86, borderRadius: 22, borderWidth: 3, paddingHorizontal: 14, justifyContent: 'center', gap: 1 },
  planOn: { borderColor: colors.sun, backgroundColor: 'rgba(255,185,56,0.14)' },
  planOff: { borderColor: 'rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.05)' },
  badge: {
    position: 'absolute',
    right: 12,
    top: -12,
    height: 22,
    paddingHorizontal: 10,
    borderRadius: 11,
    backgroundColor: colors.sun,
    justifyContent: 'center',
  },
  planName: { fontFamily: fonts.semibold, fontSize: 14, color: colors.cream },
  planPrice: { fontFamily: fonts.headingHeavy, fontSize: 22, lineHeight: 24, color: colors.cream },
  planSub: { fontFamily: fonts.regular, fontSize: 12.5, color: SOFT },
  placeholder: { ...type.caption, color: SOFT, textAlign: 'center' },
  footer: { paddingHorizontal: 24, paddingTop: 8, backgroundColor: '#062021' },
  fine: { ...type.caption, color: SOFT, textAlign: 'center', marginTop: 8 },
  links: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 2 },
  close: { position: 'absolute', right: 16 },
});
