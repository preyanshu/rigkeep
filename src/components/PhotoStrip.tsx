import { Image, Pressable, StyleSheet, View } from 'react-native';
import { photoFileUri } from '@/photos';
import { pickPhoto } from '@/rig/photoPick';
import { colors } from '@/theme/tokens';
import { Icon } from './Icon';

type Props = {
  /** Stored paths ("log-photos/…") or freshly picked file URIs. */
  photos: string[];
  onChange: (photos: string[]) => void;
  max: number;
  labels: { add: string; remove: (n: number) => string; photo: (n: number) => string };
};

const uriOf = (p: string) => (p.startsWith('log-photos/') ? photoFileUri(p) : p);

/** Thumbnails with a remove badge, and a dashed tile to add one (camera or library). */
export function PhotoStrip({ photos, onChange, max, labels }: Props) {
  return (
    <View style={styles.row}>
      {photos.map((p, i) => (
        <View key={`${p}-${i}`}>
          <Image source={{ uri: uriOf(p) }} style={styles.photo} accessibilityLabel={labels.photo(i + 1)} accessibilityIgnoresInvertColors />
          <Pressable
            onPress={() => onChange(photos.filter((_, j) => j !== i))}
            accessibilityRole="button"
            accessibilityLabel={labels.remove(i + 1)}
            hitSlop={8}
            style={styles.remove}
          >
            <Icon name="close" size={12} color={colors.white} />
          </Pressable>
        </View>
      ))}
      {photos.length < max && (
        <Pressable
          onPress={async () => {
            const uri = await pickPhoto();
            if (uri) onChange([...photos, uri].slice(0, max));
          }}
          accessibilityRole="button"
          accessibilityLabel={labels.add}
          style={[styles.photo, styles.add]}
        >
          <Icon name="camera" size={22} color={colors.muted} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: { width: 72, height: 72, borderRadius: 16 },
  add: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  remove: { position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
});
