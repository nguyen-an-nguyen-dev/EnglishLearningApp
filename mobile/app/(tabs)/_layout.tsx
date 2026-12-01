import { SymbolView } from 'expo-symbols';
import { Tabs } from 'expo-router';
import Colors from '@/constants/Colors';
import { useAppTheme } from '@/contexts/theme-context';
import { interceptArenaNavigation } from '@/services/arena-navigation';

const tabSymbols = {
  learning: { ios: 'map.fill', android: 'map', web: 'map' },
  ranking: { ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' },
  video: { ios: 'play.rectangle.fill', android: 'video_library', web: 'video_library' },
  translate: { ios: 'character.bubble.fill', android: 'translate', web: 'translate' },
  arena: { ios: 'bolt.fill', android: 'bolt', web: 'bolt' },
  gara: { ios: 'storefront.fill', android: 'storefront', web: 'storefront' },
  settings: { ios: 'person.crop.circle.fill', android: 'account_circle', web: 'account_circle' },
} as const;

export default function TabLayout() {
  const { theme } = useAppTheme();
  const colors = Colors[theme];

  return (
    <Tabs
      screenListeners={({ navigation, route }) => ({
        tabPress: (event) => {
          if (route.name !== 'arena' && interceptArenaNavigation(() => navigation.navigate(route.name))) {
            event.preventDefault();
          }
        },
      })}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.tabIconSelected,
        tabBarInactiveTintColor: colors.tabIconDefault,
        tabBarStyle: {
          height: 68,
          paddingTop: 7,
          paddingBottom: 7,
          backgroundColor: colors.cardBackground,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Học tập',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.learning} tintColor={color} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="arena"
        options={{
          title: 'Thi đua',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.arena} tintColor={color} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="ranking"
        options={{
          title: 'Xếp hạng',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.ranking} tintColor={color} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="talk"
        options={{
          title: 'Học video',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.video} tintColor={color} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="translate"
        options={{
          title: 'Dịch',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.translate} tintColor={color} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="gara"
        options={{
          title: 'Gara',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.gara} tintColor={color} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Hồ sơ',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.settings} tintColor={color} size={22} />
          ),
        }}
      />
    </Tabs>
  );
}
