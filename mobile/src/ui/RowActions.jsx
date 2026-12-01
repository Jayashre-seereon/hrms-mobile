import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Platform, Pressable, View } from 'react-native';
import { useColors } from './theme';

/** In a browser a click on a switch also reaches the card around it, which would open its View. */
export const ownTouch = Platform.OS === 'web' ? { onClick: (e) => e.stopPropagation() } : {};

/** Plain icon of a list row, without a box, with a 38-wide touch area. `label` is read by screen readers ("View HR"). */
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
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
      })}>
      {busy ? <ActivityIndicator size="small" color={color} /> : <Ionicons name={icon} size={20} color={color} />}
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
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingTop: 4, marginRight: -9 }}>
      <View style={{ flex: 1, alignItems: 'flex-start' }}>
        <View {...ownTouch}>{left}</View>
      </View>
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
