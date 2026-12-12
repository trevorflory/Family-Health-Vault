import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { HomeAgendaItem } from '../utils/homeAgenda';
import { personScopedAgendaLabel } from '../utils/homeAgenda';

export type PersonWeekChecklistProps = {
  items: HomeAgendaItem[];
  nickname?: string;
  onToggle: (itemId: string, done: boolean) => void;
  title?: string;
};

/**
 * One person’s week to-dos — same agenda-mark store as My Week / Home.
 */
export function PersonWeekChecklist({
  items,
  nickname,
  onToggle,
  title,
}: PersonWeekChecklistProps) {
  return (
    <View style={styles.card}>
      {title ? <Text style={styles.cardTitle}>{title}</Text> : null}
      {items.length === 0 ? (
        <Text style={styles.meta}>No open items this week</Text>
      ) : (
        items.map((item) => {
          const label = personScopedAgendaLabel(item.label, nickname);
          return (
            <View key={item.id} style={styles.row}>
              <Pressable
                onPress={() => onToggle(item.id, !item.done)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.done }}
              >
                <View style={[styles.checkbox, item.done && styles.checkboxOn]}>
                  {item.done ? (
                    <Text style={styles.checkboxMark}>✓</Text>
                  ) : null}
                </View>
              </Pressable>
              {item.href ? (
                <Link href={item.href} asChild>
                  <Pressable style={styles.textWrap}>
                    <Text
                      style={[styles.line, item.done && styles.lineDone]}
                      numberOfLines={3}
                    >
                      {label}
                    </Text>
                  </Pressable>
                </Link>
              ) : (
                <View style={styles.textWrap}>
                  <Text
                    style={[styles.line, item.done && styles.lineDone]}
                    numberOfLines={3}
                  >
                    {label}
                  </Text>
                </View>
              )}
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#d5e2e2',
    gap: 4,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#143536',
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 6,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#0f3d3e',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxOn: { backgroundColor: '#0f3d3e' },
  checkboxMark: { color: '#f4f7f5', fontSize: 13, fontWeight: '700' },
  textWrap: { flex: 1 },
  line: { fontSize: 15, color: '#143536', lineHeight: 21 },
  lineDone: { color: '#5a7374', textDecorationLine: 'line-through' },
  meta: { fontSize: 13, color: '#5a7374', lineHeight: 18 },
});
