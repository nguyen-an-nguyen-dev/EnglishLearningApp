import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import LearningWebScreen from '@/components/LearningWebScreen';
import Colors from '@/constants/Colors';
import { useAppTheme } from '@/contexts/theme-context';

export default function GaraScreen() {
  const { theme } = useAppTheme();
  const [attempt, setAttempt] = useState(0);
  const colors = Colors[theme];

  return (
    <LearningWebScreen
      key={attempt}
      mode="gara"
      fallback={(
        <View style={[styles.state, { backgroundColor: colors.background }]}>
          <Text accessibilityRole="alert" style={{ color: colors.text }}>Không thể mở Gara.</Text>
          <Pressable accessibilityRole="button" style={styles.retry} onPress={() => setAttempt((current) => current + 1)}>
            <Text style={{ color: colors.tint }}>Thử lại</Text>
          </Pressable>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  state: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
});
