import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space, type } from '../../theme/tokens';

export function ListRow({
  title,
  meta,
  onPress,
  trailing,
  tone = 'default',
}: {
  title: string;
  meta?: string;
  onPress?: () => void;
  trailing?: ReactNode;
  tone?: 'default' | 'priority' | 'emergency';
}) {
  const body = (
    <View
      style={[
        styles.row,
        tone === 'priority' && styles.priority,
        tone === 'emergency' && styles.emergency,
      ]}
    >
      <View style={styles.textCol}>
        <Text
          style={[
            styles.title,
            tone === 'emergency' && styles.titleOnDark,
            tone === 'priority' && styles.titlePriority,
          ]}
          numberOfLines={3}
        >
          {title}
        </Text>
        {meta ? (
          <Text
            style={[styles.meta, tone === 'emergency' && styles.metaOnDark]}
            numberOfLines={2}
          >
            {meta}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button">
        {body}
      </Pressable>
    );
  }
  return body;
}

export function SectionLabel({ children }: { children: string }) {
  return <Text style={styles.section}>{children}</Text>;
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: space.md,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  priority: {
    borderColor: '#e0c4a8',
    backgroundColor: colors.dangerSoft,
  },
  emergency: {
    backgroundColor: colors.emergency,
    borderColor: colors.emergency,
  },
  textCol: { flex: 1, gap: 2 },
  title: { ...type.rowTitle },
  titleOnDark: { color: colors.onEmergency },
  titlePriority: { color: colors.priorityHigh },
  meta: { ...type.meta },
  metaOnDark: { color: '#b0b0b0' },
  section: {
    ...type.kicker,
    marginTop: space.sm,
  },
});
