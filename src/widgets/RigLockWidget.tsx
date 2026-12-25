import { Gauge, HStack, Image, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, gaugeStyle, lineLimit, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { WidgetProps } from './snapshot';

/**
 * Lock Screen: circular gauge, rectangular next job, and an inline line
 * ("78% · Roof seal, 12 days late"). The system tints these; no fixed colors.
 */
const RigLockWidget = (p: WidgetProps, env: WidgetEnvironment) => {
  'widget';
  const bg = containerBackground({ type: 'material', material: 'ultraThin' }, 'widget');

  if (env.widgetFamily === 'accessoryInline') {
    return <Text modifiers={[widgetURL(p.next?.url ?? p.url)]}>{p.inline}</Text>;
  }

  if (env.widgetFamily === 'accessoryCircular') {
    return (
      <Gauge
        value={p.health}
        min={0}
        max={100}
        currentValueLabel={<Text modifiers={[font({ weight: 'bold', size: 18 })]}>{`${p.health}`}</Text>}
        modifiers={[gaugeStyle('circular'), bg, widgetURL(p.url)]}
      />
    );
  }

  if (p.state === 'setup' || !p.next) {
    return (
      <VStack alignment="leading" modifiers={[bg, widgetURL(p.url)]}>
        <Text modifiers={[font({ weight: 'bold', size: 15 })]}>{p.state === 'setup' ? p.labels.setupTitle : p.labels.caughtUp}</Text>
        <Text modifiers={[font({ size: 13 })]}>{`${p.labels.rigHealth} ${p.health}%`}</Text>
      </VStack>
    );
  }

  return (
    <HStack spacing={10} modifiers={[bg, widgetURL(p.next.url)]}>
      <Image systemName={p.next.symbol} size={22} />
      <VStack alignment="leading" spacing={1}>
        <Text modifiers={[font({ weight: 'bold', size: 15 }), lineLimit(1)]}>{p.next.title}</Text>
        <Text modifiers={[font({ size: 13 }), lineLimit(1)]}>{p.next.line}</Text>
      </VStack>
    </HStack>
  );
};

export default createWidget('RigLockWidget', RigLockWidget);
