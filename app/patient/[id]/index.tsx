import { Link, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export default function PatientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Patient {id}</Text>
      <Text style={styles.lede}>
        Request a complete chart package from a provincial health authority.
      </Text>

      <Link href={`/patient/${id}/foiWizard`} asChild>
        <Pressable style={styles.cta}>
          <Text style={styles.ctaText}>Start FOI / Access Request</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 12 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f3d3e' },
  lede: { fontSize: 15, color: '#355556', lineHeight: 21, marginBottom: 8 },
  cta: {
    backgroundColor: '#0f3d3e',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: 'center',
  },
  ctaText: { color: '#f4f7f5', fontWeight: '600', fontSize: 16 },
});
