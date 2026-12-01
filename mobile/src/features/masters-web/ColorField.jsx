/** Colour input of the web forms (`<input type="color">` + hex box): a swatch grid and a hex field. */
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Field, Muted } from '@/ui/components';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { forDarkMode, hslToHex, isValidHex, THEME_PRESETS } from '@/web/features/administration/data/appearance';

const HUES = [0, 15, 30, 45, 55, 90, 140, 165, 190, 215, 235, 265, 295, 330];
const LEVELS = [0.18, 0.28, 0.38, 0.5, 0.64, 0.78];
const GRID = [
  ...new Set([
    ...THEME_PRESETS.flatMap((p) => [p.primary, p.primaryDark, p.gold]),
    ...[0, 0.15, 0.3, 0.5, 0.75, 1].map((l) => hslToHex(0, 0, l)),
    ...HUES.flatMap((h) => LEVELS.map((l) => hslToHex(h, 0.72, l))),
  ]),
];

function Sample({ color }) {
  const c = useColors();
  return (
    <View
      style={{ width: 32, height: 16, borderRadius: 4, borderWidth: 1, borderColor: c.border, backgroundColor: color }}
    />
  );
}

/**
 * `darkLevel` shows the web's "light · dark mode" samples under the field. With `emptyColor` the field may be left
 * empty (no colour of its own): the swatch then shows that colour.
 */
export function ColorField({ label, hint, value, onChange, disabled, darkLevel, emptyColor }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const valid = isValidHex(String(value ?? ''));
  const unset = Boolean(emptyColor) && !value;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
        <Pressable
          onPress={() => setOpen(true)}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`Pick ${label}`}
          style={{
            width: 48,
            height: 48,
            borderRadius: 12,
            borderWidth: 2,
            borderColor: c.border,
            backgroundColor: valid ? value : (emptyColor ?? '#000000'),
            opacity: disabled ? 0.5 : 1,
          }}
        />
        <View style={{ flex: 1 }}>
          <Field
            label={label}
            value={String(value ?? '')}
            onChangeText={onChange}
            editable={!disabled}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={7}
            placeholder={emptyColor}
            error={valid || unset ? undefined : 'Use a 6-digit hex colour, e.g. #0F6B50'}
          />
        </View>
      </View>
      {hint ? <Muted style={{ fontSize: 12 }}>{hint}</Muted> : null}
      {darkLevel && valid ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Sample color={value} />
          <Muted style={{ fontSize: 11 }}>light ·</Muted>
          <Sample color={forDarkMode(value, darkLevel)} />
          <Muted style={{ fontSize: 11 }}>dark mode</Muted>
        </View>
      ) : null}
      <Sheet visible={open} title={label} hint="Tap a colour, or type the hex code." onClose={() => setOpen(false)}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {GRID.map((hex) => {
            const on = hex.toLowerCase() === String(value ?? '').toLowerCase();
            return (
              <Pressable
                key={hex}
                accessibilityLabel={hex}
                onPress={() => {
                  onChange(hex);
                  setOpen(false);
                }}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  borderWidth: on ? 3 : 1,
                  borderColor: on ? c.text : c.border,
                  backgroundColor: hex,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                {on ? <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>✓</Text> : null}
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </View>
  );
}
