import { Gauge, HStack, Image, Link, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  lineLimit,
  padding,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { WidgetProps } from './snapshot';

/**
 * Rig Health (small and medium). Small: the gauge over the day sky.
 * Medium: the gauge plus the next three jobs. Runs in the widget runtime:
 * everything it needs is declared inside or comes in through props.
 */
const RigHealthWidget = (p: WidgetProps, env: WidgetEnvironment) => {
  'widget';
  const SKY = '#D3ECE9';
  const PAPER = '#F3F6F2';
  const INK = '#10251F';
  const MUTED = '#51625B';
  const SUN = '#FFB938';
  const PINE = '#0E3B32';
  const LATE = '#9A2E10';

  if (p.state === 'setup') {
    return (
      <VStack alignment="leading" spacing={6} modifiers={[containerBackground(SKY, 'widget'), widgetURL(p.url)]}>
        <Text modifiers={[font({ weight: 'bold', size: 16 }), foregroundStyle(INK)]}>{p.labels.setupTitle}</Text>
        <Text modifiers={[font({ size: 13 }), foregroundStyle(MUTED)]}>{p.labels.setupBody}</Text>
      </VStack>
    );
  }

  const gauge = (
    <VStack spacing={4}>
      <Gauge
        value={p.health}
        min={0}
        max={100}
        currentValueLabel={<Text modifiers={[font({ weight: 'heavy', size: 22 }), foregroundStyle(INK)]}>{`${p.health}%`}</Text>}
        modifiers={[gaugeStyle('circularCapacity'), tint(SUN), frame({ width: 76, height: 76 })]}
      />
      <Text modifiers={[font({ weight: 'semibold', size: 12 }), foregroundStyle(INK)]}>
        {p.tripReady ? p.labels.tripReady : p.labels.rigHealth}
      </Text>
    </VStack>
  );

  if (env.widgetFamily === 'systemMedium') {
    return (
      <HStack spacing={0} modifiers={[containerBackground(PAPER, 'widget')]}>
        <VStack modifiers={[frame({ maxWidth: 140, maxHeight: 400 }), background(SKY), widgetURL(p.url)]}>{gauge}</VStack>
        <VStack alignment="leading" spacing={8} modifiers={[padding({ horizontal: 12, vertical: 10 })]}>
          {p.upcoming.length === 0 && (
            <Text modifiers={[font({ weight: 'semibold', size: 15 }), foregroundStyle(INK)]}>{p.labels.caughtUp}</Text>
          )}
          {p.upcoming.map((j) => (
            <Link key={j.url} destination={j.url}>
              <HStack spacing={10}>
                <Image
                  systemName={j.symbol}
                  size={15}
                  color={j.fg}
                  modifiers={[frame({ width: 32, height: 32 }), background(j.bg), clipShape('roundedRectangle', 9)]}
                />
                <VStack alignment="leading" spacing={1}>
                  <Text modifiers={[font({ weight: 'semibold', size: 14 }), foregroundStyle(INK), lineLimit(1)]}>{j.title}</Text>
                  <Text modifiers={[font({ size: 12 }), foregroundStyle(j.late ? LATE : MUTED), lineLimit(1)]}>{j.line}</Text>
                </VStack>
                <Spacer />
              </HStack>
            </Link>
          ))}
        </VStack>
      </HStack>
    );
  }

  return (
    <VStack spacing={2} modifiers={[containerBackground(SKY, 'widget'), widgetURL(p.url)]}>
      {gauge}
      {p.next && !p.tripReady && (
        <Text modifiers={[font({ size: 11 }), foregroundStyle(p.next.late ? LATE : PINE), lineLimit(1)]}>
          {`${p.next.title} · ${p.next.line}`}
        </Text>
      )}
    </VStack>
  );
};

export default createWidget('RigHealthWidget', RigHealthWidget);
