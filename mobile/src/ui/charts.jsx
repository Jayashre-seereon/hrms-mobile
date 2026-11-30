import { Text, View } from 'react-native';
import { Muted } from './components';
import { useColors, useScheme } from './theme';

/** Series colours in fixed order (checked for colour-blind separation on the light and dark cards). */
const SERIES = { light: ['#0A7D55', '#B7791F'], dark: ['#2E9E74', '#B98A22'] };
export const useSeriesColors = () => SERIES[useScheme() === 'dark' ? 'dark' : 'light'];

function Track({ children, value }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1, flexDirection: 'row', gap: 2, height: 10 }}>{children}</View>
      <Text style={{ color: c.text, fontWeight: '700', fontSize: 13, minWidth: 28, textAlign: 'right' }}>{value}</Text>
    </View>
  );
}

const bar = (share, color, last) => (
  <View
    style={{
      width: `${share}%`,
      backgroundColor: color,
      borderTopRightRadius: last ? 4 : 0,
      borderBottomRightRadius: last ? 4 : 0,
    }}
  />
);

/** One measure per name: [{ name, value }], longest bar = largest value. */
export function BarList({ data, format = String, empty = 'No data yet.' }) {
  const c = useColors();
  const [color] = useSeriesColors();
  const max = Math.max(0, ...data.map((d) => d.value));
  if (!data.length || !max) return <Muted>{empty}</Muted>;
  return (
    <View style={{ gap: 10 }}>
      {data.map((d) => (
        <View key={d.name} accessible accessibilityLabel={`${d.name}: ${format(d.value)}`} style={{ gap: 4 }}>
          <Text style={{ color: c.text, fontSize: 13 }}>{d.name}</Text>
          <Track value={format(d.value)}>{d.value ? bar((d.value / max) * 100, color, true) : null}</Track>
        </View>
      ))}
    </View>
  );
}

/** Two or more measures stacked per name: keys = [{ key, label }] (at most two colours). */
export function StackedBarList({ data, keys, empty = 'No data yet.' }) {
  const c = useColors();
  const colors = useSeriesColors();
  const total = (d) => keys.reduce((sum, k) => sum + (d[k.key] ?? 0), 0);
  const max = Math.max(0, ...data.map(total));
  if (!data.length || !max) return <Muted>{empty}</Muted>;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        {keys.map((k, i) => (
          <View key={k.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: colors[i] }} />
            <Muted style={{ fontSize: 12 }}>{k.label}</Muted>
          </View>
        ))}
      </View>
      {data.map((d) => {
        const shown = keys.map((k, i) => ({ ...k, color: colors[i], value: d[k.key] ?? 0 })).filter((k) => k.value);
        const label = keys.map((k) => `${k.label} ${d[k.key] ?? 0}`).join(', ');
        return (
          <View key={d.name} accessible accessibilityLabel={`${d.name}: ${label}`} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: c.text, fontSize: 13, flexShrink: 1 }}>{d.name}</Text>
              <Muted style={{ fontSize: 12 }}>{label}</Muted>
            </View>
            <Track value={total(d)}>
              {shown.map((k, i) => (
                <View
                  key={k.key}
                  style={{
                    width: `${(k.value / max) * 100}%`,
                    backgroundColor: k.color,
                    borderTopRightRadius: i === shown.length - 1 ? 4 : 0,
                    borderBottomRightRadius: i === shown.length - 1 ? 4 : 0,
                  }}
                />
              ))}
            </Track>
          </View>
        );
      })}
    </View>
  );
}
