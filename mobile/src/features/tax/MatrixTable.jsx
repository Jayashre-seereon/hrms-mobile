import { ScrollView, Text, View } from 'react-native';
import { useColors } from '@/ui/theme';

const LABEL_WIDTH = 132;
const CELL_WIDTH = 96;
const HEIGHT = { head: 36, group: 36, row: 40 };

/**
 * A statement grid with a frozen label column; the periods scroll sideways.
 * groups: [{ name, rows: [{ label, values: [text], total, strong, zeros: [bool] }] }]
 */
export function MatrixTable({ corner, columns, groups, totalLabel }) {
  const c = useColors();
  const heads = totalLabel ? [...columns, totalLabel] : columns;
  const line = { borderTopWidth: 1, borderTopColor: c.border, justifyContent: 'center' };
  const text = (extra) => ({ color: c.text, fontSize: 12, ...extra });
  return (
    <View
      style={{
        flexDirection: 'row',
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 14,
        overflow: 'hidden',
        backgroundColor: c.card,
      }}>
      <View style={{ width: LABEL_WIDTH, borderRightWidth: 1, borderRightColor: c.border }}>
        <View style={{ height: HEIGHT.head, justifyContent: 'center', paddingHorizontal: 8, backgroundColor: c.mutedBg }}>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={text({ fontWeight: '700' })}>
            {corner}
          </Text>
        </View>
        {groups.map((g) => (
          <View key={g.name}>
            <View style={[line, { height: HEIGHT.group, paddingHorizontal: 8, backgroundColor: c.primarySoft }]}>
              <Text
                numberOfLines={2}
                maxFontSizeMultiplier={1.1}
                style={{ color: c.primary, fontSize: 11, fontWeight: '700' }}>
                {g.name}
              </Text>
            </View>
            {g.rows.map((r) => (
              <View key={r.label} style={[line, { height: HEIGHT.row, paddingHorizontal: 8 }]}>
                <Text
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.1}
                  style={text({ fontWeight: r.strong ? '700' : '400' })}>
                  {r.label}
                </Text>
              </View>
            ))}
          </View>
        ))}
      </View>
      <ScrollView horizontal style={{ flex: 1 }}>
        <View style={{ width: CELL_WIDTH * heads.length }}>
          <View style={{ height: HEIGHT.head, flexDirection: 'row', alignItems: 'center', backgroundColor: c.mutedBg }}>
            {heads.map((h) => (
              <Text
                key={h}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
                style={text({ width: CELL_WIDTH, textAlign: 'right', paddingRight: 8, fontWeight: '700' })}>
                {h}
              </Text>
            ))}
          </View>
          {groups.map((g) => (
            <View key={g.name}>
              <View style={[line, { height: HEIGHT.group, backgroundColor: c.primarySoft }]} />
              {g.rows.map((r) => (
                <View key={r.label} style={[line, { height: HEIGHT.row }]}>
                  <View style={{ flexDirection: 'row' }}>
                    {(totalLabel ? [...r.values, r.total] : r.values).map((v, i) => (
                      <Text
                        key={i}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        maxFontSizeMultiplier={1.1}
                        style={text({
                          width: CELL_WIDTH,
                          textAlign: 'right',
                          paddingRight: 8,
                          fontWeight: r.strong || (totalLabel && i === r.values.length) ? '700' : '400',
                          color: r.zeros?.[i] ? c.muted : c.text,
                        })}>
                        {v}
                      </Text>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
