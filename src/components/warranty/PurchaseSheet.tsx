import { useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { Icon } from '@/components/Icon';
import { todayISO } from '@/engine/dates';
import { useWarranty } from '@/state/warranty';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';
import type { Purchase } from '@/warranty/warranty';
import { form } from './form';

const t = strings.warranty.purchase;

/** Purchase date, dealer and whether the warranty is registered. */
export function PurchaseSheet({ purchase, onClose }: { purchase: Purchase | null; onClose: () => void }) {
  return (
    <BottomSheet visible={purchase != null} onClose={onClose}>
      {purchase && <PurchaseForm purchase={purchase} onDone={onClose} />}
    </BottomSheet>
  );
}

function PurchaseForm({ purchase, onDone }: { purchase: Purchase; onDone: () => void }) {
  const save = useWarranty((x) => x.setPurchase);
  const [date, setDate] = useState(purchase.purchasedOn);
  const [dealer, setDealer] = useState(purchase.dealerName ?? '');
  const [phone, setPhone] = useState(purchase.dealerPhone ?? '');
  const [registered, setRegistered] = useState(purchase.registered);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      await save({ purchasedOn: date, dealerName: dealer.trim() || null, dealerPhone: phone.trim() || null, registered });
      onDone();
    } catch {
      setSaving(false);
      Alert.alert(strings.backup.errors.failed.title, strings.backup.errors.failed.body);
    }
  };

  return (
    <View style={form.wrap}>
      <View style={form.header}>
        <Text style={type.title} accessibilityRole="header">
          {t.sheetTitle}
        </Text>
        <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel={strings.common.close} style={form.close}>
          <Icon name="close" size={20} />
        </Pressable>
      </View>
      <Text style={[type.body, form.muted]}>{t.sheetBody}</Text>
      <View style={form.card}>
        {date ? (
          <DateField label={t.boughtOn} value={date} onChange={setDate} />
        ) : (
          <View style={form.row}>
            <Text style={[type.body, form.muted]}>{t.boughtOn}</Text>
            <Button label={t.setDate} variant="ghost" compact onPress={() => setDate(todayISO())} />
          </View>
        )}
        <View style={form.row}>
          <Text style={[type.body, form.muted]}>{t.dealer}</Text>
          <TextInput
            value={dealer}
            onChangeText={setDealer}
            placeholder={t.dealerPlaceholder}
            placeholderTextColor={colors.muted}
            accessibilityLabel={t.dealer}
            maxLength={60}
            style={form.input}
          />
        </View>
        <View style={form.row}>
          <Text style={[type.body, form.muted]}>{t.dealerPhone}</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder={t.phonePlaceholder}
            placeholderTextColor={colors.muted}
            keyboardType="phone-pad"
            accessibilityLabel={t.dealerPhone}
            maxLength={24}
            style={form.input}
          />
        </View>
        <View style={[form.row, form.last]}>
          <Text style={[type.body, form.muted]}>{t.registered}</Text>
          <Switch value={registered} onValueChange={setRegistered} trackColor={{ true: colors.pine, false: colors.line }} accessibilityLabel={t.registered} />
        </View>
      </View>
      {date && <Button label={t.noDate} variant="ghost" onPress={() => setDate(null)} />}
      <Button label={t.save} onPress={submit} disabled={saving} />
    </View>
  );
}
