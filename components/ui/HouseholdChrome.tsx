import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../../theme/tokens';
import { PersonScopeChips } from './PersonScopeChips';

/** Chips + section body for every household tab. */
export function HouseholdChrome({ children }: { children: ReactNode }) {
  return (
    <View style={styles.root}>
      <PersonScopeChips />
      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  body: { flex: 1 },
});
