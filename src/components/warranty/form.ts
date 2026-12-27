import { StyleSheet } from 'react-native';
import { colors, radii, shadows } from '@/theme/tokens';
import { fonts } from '@/theme/typography';

/** Shared look for the warranty sheets: a white card of label/value rows. */
export const form = StyleSheet.create({
  wrap: { gap: 14, paddingBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.closeFill, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.white, borderRadius: radii.card, boxShadow: shadows.card, paddingVertical: 4, paddingHorizontal: 18 },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  last: { borderBottomWidth: 0 },
  input: { flex: 1, height: 44, textAlign: 'right', fontFamily: fonts.bold, fontSize: 16, color: colors.ink, padding: 0 },
  title: { height: 48, borderBottomWidth: 2, borderBottomColor: colors.pine, fontFamily: fonts.headingBold, fontSize: 20, color: colors.ink, padding: 0 },
  note: {
    minHeight: 80,
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.line,
    padding: 14,
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  muted: { color: colors.muted },
  danger: { color: '#9A2E10' },
});
