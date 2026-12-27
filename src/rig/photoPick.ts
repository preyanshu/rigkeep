import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { strings } from '@/strings';

const t = strings.photoPick;

/** Asks camera or library, then returns the picked photo's URI (or null). */
export function pickPhoto(): Promise<string | null> {
  return new Promise((resolve) => {
    const from = async (camera: boolean) => {
      try {
        if (camera) {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            Alert.alert(t.deniedTitle, t.deniedBody);
            return resolve(null);
          }
        }
        const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
        const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
        resolve(res.canceled ? null : (res.assets[0]?.uri ?? null));
      } catch {
        resolve(null);
      }
    };
    Alert.alert(t.title, undefined, [
      { text: t.camera, onPress: () => from(true) },
      { text: t.library, onPress: () => from(false) },
      { text: t.cancel, style: 'cancel', onPress: () => resolve(null) },
    ]);
  });
}
