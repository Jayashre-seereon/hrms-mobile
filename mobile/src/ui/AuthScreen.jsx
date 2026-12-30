/**
 * The blue look of the screens before the app opens: sign in and set a new password. The splash screen uses the same
 * `deep` blue (app.json → expo-splash-screen backgroundColor). Inside the app the company's own colours apply.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Enter } from './Enter';

export const BLUE = { sky: '#4FC5FE', bright: '#1767F0', main: '#0945D8', deep: '#082998', night: '#020C3B' };

/** Flowing bands from the bottom corner, back to front: how far the round shape is turned, its place and its blues. */
const BANDS = [
  { turn: '-32deg', bottom: -250, colors: [BLUE.main, BLUE.deep], edge: '#3AACFD66' },
  { turn: '-24deg', bottom: -330, colors: [BLUE.bright, '#032FC9'], edge: '#4FC5FE88' },
  { turn: '-16deg', bottom: -410, colors: ['#3AACFD', BLUE.bright], edge: '#8FDCFFAA' },
  { turn: '-8deg', bottom: -490, colors: ['#0660F6', '#03187F'], edge: BLUE.sky },
];

export function AuthScreen({ children }) {
  return (
    <View style={{ flex: 1, backgroundColor: BLUE.deep }}>
      <StatusBar style="light" />
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', pointerEvents: 'none' }]}>
        <LinearGradient colors={[BLUE.night, BLUE.deep, BLUE.main]} style={StyleSheet.absoluteFill} />
        {BANDS.map((b) => (
          <LinearGradient
            key={b.turn}
            colors={b.colors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0.6 }}
            style={[styles.band, { bottom: b.bottom, borderColor: b.edge, transform: [{ rotate: b.turn }] }]}
          />
        ))}
      </View>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Enter duration={450} style={styles.column}>{children}</Enter>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', left: '-30%', width: '190%', height: 520, borderRadius: 220, borderTopWidth: 2 },
  content: { flexGrow: 1, justifyContent: 'center', padding: 20, paddingBottom: 48 },
  column: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 20 },
});
