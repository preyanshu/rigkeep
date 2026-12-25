import { Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, lineLimit, minimumScaleFactor, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';
import type { WidgetProps } from './snapshot';

/** Next job (small): the one thing to do, on pine. Tapping opens its Log sheet. */
const NextJobWidget = (p: WidgetProps) => {
  'widget';
  const PINE = '#0E3B32';
  const CREAM = '#FFF6E2';
  const SUN = '#FFB938';

  if (p.state === 'setup' || !p.next) {
    return (
      <VStack alignment="leading" spacing={6} modifiers={[containerBackground(PINE, 'widget'), widgetURL(p.url)]}>
        <Image systemName="checkmark.circle" size={26} color={SUN} />
        <Spacer />
        <Text modifiers={[font({ weight: 'bold', size: 18 }), foregroundStyle(CREAM)]}>
          {p.state === 'setup' ? p.labels.setupTitle : p.labels.caughtUp}
        </Text>
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={4} modifiers={[containerBackground(PINE, 'widget'), widgetURL(p.next.url)]}>
      <Image systemName={p.next.symbol} size={26} color={SUN} />
      <Spacer />
      <Text modifiers={[font({ weight: 'bold', size: 19 }), foregroundStyle(CREAM), lineLimit(2), minimumScaleFactor(0.8)]}>
        {p.next.title}
      </Text>
      <Text modifiers={[font({ weight: 'semibold', size: 14 }), foregroundStyle(SUN), lineLimit(1)]}>{p.next.line}</Text>
    </VStack>
  );
};

export default createWidget('NextJobWidget', NextJobWidget);
