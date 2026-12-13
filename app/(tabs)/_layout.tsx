import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { C } from '@/theme';

export default function TabsLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.yellow,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: { backgroundColor: C.slate, borderTopColor: C.slateLight },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabHome'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={size} color={(color ?? '#64748b') as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="videos"
        options={{
          title: t('tabVideos'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="play-circle" size={size} color={(color ?? '#64748b') as string} />
          ),
        }}
      />
    </Tabs>
  );
}