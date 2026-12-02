import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Field } from './components';
import { useColors } from './theme';

/**
 * Text field with suggestions (the web's `<input list>`): opening it offers every option, typing narrows them down, and
 * any other text may still be typed. Returns the field and its list apart, so the list can span the whole row.
 */
export function useSuggestions({ value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(false);
  const closing = useRef(null);
  useEffect(() => () => clearTimeout(closing.current), []);
  const shown = options.filter((o) => o && o !== value && (!typed || o.startsWith(value)));
  const inputProps = {
    value,
    onFocus: () => {
      clearTimeout(closing.current);
      setTyped(false);
      setOpen(true);
    },
    // Tapping a suggestion takes the focus first: close a moment later, so the tap still lands.
    onBlur: () => {
      closing.current = setTimeout(() => setOpen(false), 200);
    },
    onChangeText: (x) => {
      setTyped(true);
      onChange(x);
    },
  };
  const choose = (x) => {
    clearTimeout(closing.current);
    onChange(x);
    setOpen(false);
  };
  return { inputProps, list: open && shown.length ? { options: shown, onChoose: choose } : null };
}

export function SuggestField({ inputProps, ...props }) {
  return <Field autoCapitalize="none" autoCorrect={false} {...props} {...inputProps} />;
}

export function SuggestionList({ options, onChoose, render = (o) => o }) {
  const c = useColors();
  return (
    <View style={[styles.list, { borderColor: c.border, backgroundColor: c.card }]}>
      {options.map((o, i) => (
        <Pressable
          key={o}
          onPress={() => onChoose(o)}
          accessibilityRole="menuitem"
          style={({ pressed }) => [
            styles.option,
            { backgroundColor: pressed ? c.mutedBg : 'transparent', borderTopColor: c.border },
            i ? { borderTopWidth: StyleSheet.hairlineWidth } : null,
          ]}>
          <Text style={{ color: c.text, fontSize: 15 }}>{render(o)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  option: { paddingHorizontal: 14, paddingVertical: 11 },
});
