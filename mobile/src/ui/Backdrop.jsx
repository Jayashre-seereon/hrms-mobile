import { View } from 'react-native';
import { useColors } from './theme';

/** Wraps every screen (navigator `screenLayout`) in the page colour. */
export function ScreenBackdrop({ children }) {
  const c = useColors();
  return <View style={{ flex: 1, backgroundColor: c.background }}>{children}</View>;
}
