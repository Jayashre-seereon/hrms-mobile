import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useColors } from './theme';

/** Round icon button of a list row. `label` is read by screen readers ("View Finance"). */
export function IconAction({ icon, label, onPress, danger, disabled, busy }) {
  const c = useColors();
  const color = danger ? c.danger : c.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: 38,
        height: 38,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: danger ? c.dangerSoft : c.primarySoft,
        opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
      })}>
      {busy ? <ActivityIndicator size="small" color={color} /> : <Ionicons name={icon} size={18} color={color} />}
    </Pressable>
  );
}

/**
 * The web tables' "Actions" column: View, Edit and Delete icons, each shown only when its handler is given. `extra` are
 * more icons between Edit and Delete ({ icon, label, onPress }); `left` is drawn at the start of the row.
 */
export function RowActions({ name, onView, onEdit, onDelete, deleting, deleteDisabled, extra = [], left }) {
  if (!onView && !onEdit && !onDelete && !extra.length && !left) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8 }}>
      <View style={{ flex: 1 }}>{left}</View>
      {onView ? <IconAction icon="eye-outline" label={`View ${name}`} onPress={onView} /> : null}
      {onEdit ? <IconAction icon="pencil-outline" label={`Edit ${name}`} onPress={onEdit} /> : null}
      {extra.map((x) => (
        <IconAction key={x.label} {...x} />
      ))}
      {onDelete ? (
        <IconAction
          icon="trash-outline"
          label={`Delete ${name}`}
          danger
          busy={deleting}
          disabled={deleteDisabled}
          onPress={onDelete}
        />
      ) : null}
    </View>
  );
}
