import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';
import { BottomSheet } from '../BottomSheet';
import { Button } from '../Button';

const s = strings.rig;

/** The owner's lug nut torque spec, typed by them. The app never suggests a value. */
export function LugSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      {visible && <LugForm onDone={onClose} />}
    </BottomSheet>
  );
}

function LugForm({ onDone }: { onDone: () => void }) {
  const current = useRig((x) => x.input?.rig.lugTorqueSpec ?? null);
  const setLugSpec = useRig((x) => x.setLugSpec);
  const [text, setText] = useState(current ?? '');

  const save = async (value: string | null) => {
    await setLugSpec(value);
    onDone();
  };

  return (
    <View style={styles.wrap}>
      <Text style={type.title} accessibilityRole="header">
        {s.lugTitle}
      </Text>
      <Text style={[type.body, styles.muted]}>{s.lugBody}</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={s.lugPlaceholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel={s.lugTitle}
        maxLength={40}
        autoFocus
        style={styles.input}
      />
      <Button label={s.save} onPress={() => save(text)} disabled={!text.trim()} variant={text.trim() ? 'primary' : 'muted'} />
      {current && <Button label={s.lugClear} variant="ghost" onPress={() => save(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  muted: { color: colors.muted },
  input: {
    height: 48,
    borderBottomWidth: 2,
    borderBottomColor: colors.pine,
    fontFamily: fonts.headingBold,
    fontSize: 20,
    color: colors.ink,
    padding: 0,
  },
});
