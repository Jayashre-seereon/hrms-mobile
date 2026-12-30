import { useState } from 'react';
import { Text, View } from 'react-native';
import { changeMyPassword } from '@/api/auth';
import { errorMessage } from '@/lib/api';
import { useSession } from '@/store/session';
import { AuthScreen, BLUE } from '@/ui/AuthScreen';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
/** Shown after login when the account has a temporary / admin-reset password (same rule as the web app). */
export default function ChangePasswordScreen() {
  const passwordChanged = useSession((s) => s.passwordChanged);
  const signOut = useSession((s) => s.signOut);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit() {
    if (!current || !next || !confirm) return setError('Fill in all three fields.');
    if (next !== confirm) return setError('New password and confirmation do not match.');
    setBusy(true);
    setError('');
    try {
      const res = await changeMyPassword({ current_password: current, new_password: next, confirm_password: confirm });
      await passwordChanged(res);
    } catch (err) {
      setError(errorMessage(err, 'Could not change the password.'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthScreen>
      <View style={{ gap: 6 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 24, fontWeight: '700' }}>Set a new password</Text>
        <Muted style={{ color: '#D6E6FF' }}>You signed in with a temporary password. Choose a new one to continue.</Muted>
      </View>
      <Card style={{ gap: 16 }}>
        <Field label="Current (temporary) password" value={current} onChangeText={setCurrent} secureTextEntry />
        <Field label="New password" value={next} onChangeText={setNext} secureTextEntry />
        <Field label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry />
        <ErrorText>{error}</ErrorText>
        <Button title="Save password" onPress={submit} loading={busy} color={BLUE.main} />
        <Button title="Sign out" variant="outline" onPress={signOut} />
      </Card>
    </AuthScreen>
  );
}
