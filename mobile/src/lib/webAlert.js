import { Alert, Platform } from 'react-native';
import { useDialogs } from './dialogs';

/**
 * react-native-web ships Alert.alert as a no-op, so every confirm / message (sign out, delete, submit…) silently did
 * nothing in the Expo web preview. On web only, queue it for the app's own dialog (ui/AppDialog), which looks and
 * behaves like the phone one instead of the browser's "localhost says" popup.
 * Android / iOS keep the native Alert untouched.
 */
if (Platform.OS === 'web') {
  Alert.alert = (title, message, buttons, options) => {
    useDialogs.getState().show({ title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }], options });
  };
}
