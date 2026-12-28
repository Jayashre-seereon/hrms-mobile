import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { Modal, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CLOCK_FACE,
  clockAngle,
  clockLabel,
  clockValueAt,
  joinTime,
  splitTime,
} from '@/web/features/attendance/data/regularisation';
import { Button } from './components';
import { useColors } from './theme';

const SIZE = 264;
const RADIUS = 104; // of the ring of numbers
const KNOB = 42;
const pad = (n) => String(n).padStart(2, '0');
const nowTime = () => new Date().toTimeString().slice(0, 5);

/** The dial: touch or drag to a number; letting go calls onDone. */
function ClockFace({ mode, value, onPick, onDone }) {
  const c = useColors();
  // the responder is made once: it reads the current props from here
  const live = useRef(null);
  live.current = { mode, onPick, onDone };
  const start = useRef({ x: 0, y: 0 });
  const pan = useRef(null);
  if (!pan.current) {
    const pick = (x, y) => live.current.onPick(clockValueAt(x - SIZE / 2, y - SIZE / 2, live.current.mode));
    pan.current = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        // the numbers do not take touches, so this is measured from the dial's corner
        start.current = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
        pick(start.current.x, start.current.y);
      },
      onPanResponderMove: (_, g) => pick(start.current.x + g.dx, start.current.y + g.dy),
      onPanResponderRelease: () => live.current.onDone(),
    });
  }
  const step = (by) => (mode === 'hour' ? ((value - 1 + by + 12) % 12) + 1 : (value + by + 60) % 60);
  return (
    <View
      {...pan.current.panHandlers}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={mode === 'hour' ? 'Hour' : 'Minute'}
      accessibilityValue={{ text: String(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onPick(step(e.nativeEvent.actionName === 'increment' ? 1 : -1))}
      style={[styles.face, { backgroundColor: c.mutedBg }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {/* a full-height bar turned about the middle; only its upper part is drawn: the hand */}
        <View style={[styles.arm, { transform: [{ rotate: `${clockAngle(value, mode)}deg` }] }]}>
          <View style={[styles.knob, { backgroundColor: c.primary }]} />
          <View style={{ width: 2, height: RADIUS - KNOB / 2, backgroundColor: c.primary }} />
        </View>
        <View style={[styles.middle, { backgroundColor: c.primary }]} />
        {CLOCK_FACE[mode].map((n, i) => {
          const a = (i * 30 * Math.PI) / 180;
          const on = n === value;
          return (
            <View
              key={n}
              style={[
                styles.number,
                { left: SIZE / 2 + RADIUS * Math.sin(a) - KNOB / 2, top: SIZE / 2 - RADIUS * Math.cos(a) - KNOB / 2 },
              ]}>
              <Text style={{ color: on ? c.primaryText : c.text, fontSize: 16, fontWeight: on ? '700' : '500' }}>
                {mode === 'minute' ? pad(n) : n}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** The sheet with the clock. Mounted only while it is open, so it always starts from the field's value. */
function ClockSheet({ label, initial, onSet, onClose }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState('hour');
  const [draft, setDraft] = useState(() => splitTime(initial));
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const part = (key, text) => (
    <Pressable
      onPress={() => setMode(key)}
      accessibilityRole="button"
      accessibilityLabel={`Choose the ${key}`}
      accessibilityState={{ selected: mode === key }}
      style={[styles.part, { backgroundColor: mode === key ? c.primarySoft : c.mutedBg }]}>
      <Text style={{ color: mode === key ? c.primary : c.text, fontSize: 38, fontWeight: '700' }}>{text}</Text>
    </Pressable>
  );
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: c.card, paddingBottom: 20 + insets.bottom }]}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>{label}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          {part('hour', draft.hour)}
          <Text style={{ color: c.text, fontSize: 34, fontWeight: '700' }}>:</Text>
          {part('minute', pad(draft.minute))}
          <View style={[styles.period, { borderColor: c.border }]}>
            {['AM', 'PM'].map((p) => {
              const on = draft.period === p;
              return (
                <Pressable
                  key={p}
                  onPress={() => set({ period: p })}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={{ paddingHorizontal: 14, paddingVertical: 7, backgroundColor: on ? c.primary : 'transparent' }}>
                  <Text style={{ color: on ? c.primaryText : c.muted, fontSize: 14, fontWeight: '700' }}>{p}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <ClockFace
          mode={mode}
          value={draft[mode]}
          onPick={(n) => set({ [mode]: n })}
          onDone={() => mode === 'hour' && setMode('minute')}
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button title="Cancel" variant="outline" onPress={onClose} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Set time" onPress={() => onSet(joinTime(draft))} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/**
 * A time picked on a clock (web ClockTimePicker): `label` above a large time; a tap opens the clock. Value "HH:MM".
 * `start`: the time the clock opens at when there is no value yet (else now).
 */
export function ClockField({ label, value, onChange, start, error, placeholder = 'Set time' }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${clockLabel(value) || 'not set'}`}
        style={({ pressed }) => [
          styles.field,
          { borderColor: error ? c.danger : c.border, backgroundColor: c.card, opacity: pressed ? 0.8 : 1 },
        ]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: c.muted, fontSize: 12.5 }}>{label}</Text>
          <Ionicons name="time-outline" size={17} color={c.muted} />
        </View>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ color: value ? c.text : c.muted, fontSize: 20, fontWeight: value ? '700' : '500' }}>
          {clockLabel(value) || placeholder}
        </Text>
      </Pressable>
      {open ? (
        <ClockSheet
          label={label}
          initial={value || start || nowTime()}
          onClose={() => setOpen(false)}
          onSet={(v) => {
            onChange(v);
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  field: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 4 },
  backdrop: { flex: 1, backgroundColor: '#0008' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, gap: 18 },
  part: { minWidth: 74, alignItems: 'center', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  period: { borderWidth: 1, borderRadius: 10, overflow: 'hidden', marginLeft: 8 },
  face: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignSelf: 'center' },
  arm: {
    position: 'absolute',
    left: SIZE / 2 - KNOB / 2,
    top: SIZE / 2 - RADIUS - KNOB / 2,
    width: KNOB,
    height: 2 * RADIUS + KNOB,
    alignItems: 'center',
  },
  knob: { width: KNOB, height: KNOB, borderRadius: KNOB / 2 },
  middle: { position: 'absolute', left: SIZE / 2 - 4, top: SIZE / 2 - 4, width: 8, height: 8, borderRadius: 4 },
  number: { position: 'absolute', width: KNOB, height: KNOB, alignItems: 'center', justifyContent: 'center' },
});
