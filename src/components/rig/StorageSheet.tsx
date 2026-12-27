import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { Icon } from '@/components/Icon';
import { form } from '@/components/warranty/form';
import { todayISO, type ISODate } from '@/engine/dates';
import type { StoragePeriod } from '@/engine/storage';
import { fullDate } from '@/format';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { type } from '@/theme/typography';

const t = strings.storage;

/** Put the rig in storage, or bring it back (then offer the pre-trip check). */
export function StorageSheet({ visible, current, onClose }: { visible: boolean; current: StoragePeriod | null; onClose: () => void }) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      {visible && <StorageForm current={current} onDone={onClose} />}
    </BottomSheet>
  );
}

function StorageForm({ current, onDone }: { current: StoragePeriod | null; onDone: () => void }) {
  const setStored = useRig((x) => x.setStored);
  const [date, setDate] = useState<ISODate>(todayISO());
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      await setStored(!current, date);
      onDone();
      if (current) {
        // Back from storage: the season's first trip deserves the full check.
        setTimeout(
          () =>
            Alert.alert(t.welcomeTitle, t.welcomeBody, [
              { text: t.welcomeLater, style: 'cancel' },
              { text: t.welcomeGo, onPress: () => router.navigate('/pretrip') },
            ]),
          450,
        );
      }
    } catch {
      setSaving(false);
      Alert.alert(strings.generator.saveError);
    }
  };

  return (
    <View style={form.wrap}>
      <View style={form.header}>
        <Text style={type.title} accessibilityRole="header">
          {t.title}
        </Text>
        <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel={strings.common.close} style={form.close}>
          <Icon name="close" size={20} />
        </Pressable>
      </View>
      <Text style={[type.body, form.muted]}>{current ? t.bodyOn(fullDate(current.from)) : t.bodyOff}</Text>
      <View style={form.card}>
        <DateField label={current ? t.until : t.since} value={date} onChange={setDate} min={current?.from} last />
      </View>
      {!current && <Text style={[type.caption, form.muted]}>{t.winterizeTip}</Text>}
      <Button label={current ? t.end : t.start} icon={current ? 'rig' : 'snow'} onPress={submit} disabled={saving} />
    </View>
  );
}
