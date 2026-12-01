import { SymbolView } from 'expo-symbols';
import { Tabs } from 'expo-router';
import Colors from '@/constants/Colors';
import { useAppTheme } from '@/contexts/theme-context';
import { interceptArenaNavigation } from '@/services/arena-navigation';

const tabSymbols = {
  learning: { ios: 'book.fill', android: 'menu_book', web: 'menu_book' },
  ranking: { ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' },
  video: { ios: 'play.rectangle.fill', android: 'smart_display', web: 'smart_display' },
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
        tabBarLabelPosition: 'below-icon',
        tabBarActiveTintColor: colors.tabIconSelected,
        tabBarInactiveTintColor: colors.tabIconDefault,
        tabBarStyle: {
          height: 68,
          paddingHorizontal: 6,
          paddingTop: 7,
          paddingBottom: 7,
          backgroundColor: colors.tabBarBackground,
          borderTopColor: colors.border,
        },
        tabBarItemStyle: {
          flex: 1,
          minWidth: 0,
          alignItems: 'center',
          justifyContent: 'center',
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
          textAlign: 'center',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Học Tập',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.learning} tintColor={color} size={21} />
          ),
        }}
      />
      <Tabs.Screen
        name="talk"
        options={{
          title: 'Video',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.video} tintColor={color} size={21} />
          ),
        }}
      />
      <Tabs.Screen
        name="translate"
        options={{
          title: 'Dịch',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.translate} tintColor={color} size={21} />
          ),
        }}
      />
      <Tabs.Screen
        name="arena"
        options={{
          title: 'Thi Đua',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.arena} tintColor={color} size={21} />
          ),
        }}
      />
      <Tabs.Screen
        name="ranking"
        options={{
          title: 'Xếp Hạng',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.ranking} tintColor={color} size={21} />
          ),
        }}
      />
      <Tabs.Screen
        name="gara"
        options={{
          title: 'Gara',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.gara} tintColor={color} size={21} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => (
            <SymbolView name={tabSymbols.settings} tintColor={color} size={21} />
          ),
        }}
      />
    </Tabs>
  );
}
