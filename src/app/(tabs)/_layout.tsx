import { Tabs } from 'expo-router';
import { GlassTabBar, type TabKey } from '@/components/glass/GlassTabBar';

const KEYS: readonly TabKey[] = ['home', 'pretrip', 'history', 'rig'];

/** Four tabs under the floating glass tab bar. */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state, navigateToTab }) => {
        const active = (state.routes[state.index]?.name ?? 'home') as TabKey;
        return (
          <GlassTabBar
            active={KEYS.includes(active) ? active : 'home'}
            onSelect={(name) => {
              const route = state.routes.find((r) => r.name === name);
              if (route) navigateToTab(route.key);
            }}
          />
        );
      }}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="pretrip" />
      <Tabs.Screen name="history" />
      <Tabs.Screen name="rig" />
    </Tabs>
  );
}
