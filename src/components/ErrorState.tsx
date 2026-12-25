import { StyleSheet, Text, View } from 'react-native';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';
import { Button } from './Button';
import { Roamy } from './Roamy';

/** Something went wrong loading local data: say so plainly and offer a retry. */
export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.wrap} accessibilityLiveRegion="polite">
      <Roamy size={150} mood="sleep" driving={false} />
      <Text style={type.title} accessibilityRole="header">
        {strings.errors.loadTitle}
      </Text>
      <Text style={[type.body, styles.body]}>{strings.errors.loadBody}</Text>
      <Button label={strings.errors.retry} onPress={onRetry} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 32, backgroundColor: colors.paper },
  body: { color: colors.muted, textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: 12 },
});
