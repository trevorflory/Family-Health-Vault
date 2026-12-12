import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useHouseholdScope } from '../../hooks/useHouseholdScope';
import { colors, radius, space, type } from '../../theme/tokens';

/**
 * Sticky All | Me | Dad | … control for the sandwich shell.
 */
export function PersonScopeChips() {
  const { scopeId, setScopeId, people } = useHouseholdScope();

  return (
    <View style={styles.wrap} accessibilityRole="tablist">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {people.map((p) => {
          const active = p.id === scopeId;
          return (
            <Pressable
              key={p.id}
              onPress={() => setScopeId(p.id)}
              style={[styles.chip, active && styles.chipOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Show ${p.label}`}
            >
              <Text style={[styles.chipText, active && styles.chipTextOn]}>
                {p.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.canvas,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: space.sm,
  },
  row: {
    paddingHorizontal: space.screen,
    gap: space.sm,
    alignItems: 'center',
  },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.chipIdle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: {
    backgroundColor: colors.chipActive,
    borderColor: colors.chipActive,
  },
  chipText: {
    ...type.meta,
    fontWeight: '700',
    color: colors.ink,
  },
  chipTextOn: {
    color: colors.onBrand,
  },
});
