import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { changeMyPassword, getPasswordPolicy } from '@/api/auth';
import {
  getLoginHistory,
  getMySecurity,
  parseApiError,
  revokeMySession,
  revokeOtherSessions,
} from '@/api/profile';
import { errorMessage } from '@/lib/api';
import { useSession } from '@/store/session';
import { Button, Card, ErrorText, Field, Loading, Muted, Row } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
const dateTime = (v) => (v ? new Date(v).toLocaleString() : '—');
const RULES = [
  ['require_upper', /[A-Z]/, 'an uppercase letter'],
  ['require_lowercase', /[a-z]/, 'a lowercase letter'],
  ['require_number', /[0-9]/, 'a number'],
  ['require_symbol', /[^A-Za-z0-9]/, 'a symbol'],
];
function policyHint(p) {
  if (!p) return '';
  const parts = RULES.filter(([k]) => p[k]).map(([, , l]) => l);
  return `Minimum ${p.min_length} characters${parts.length ? ` with ${parts.join(', ')}` : ''}.`;
}
function policyError(p, pw) {
  if (!p || !pw) return '';
  if (pw.length < p.min_length) return `Use at least ${p.min_length} characters.`;
  const failed = RULES.find(([k, re]) => p[k] && !re.test(pw));
  return failed ? `Add ${failed[2]}.` : '';
}
function ChangePassword() {
  const c = useColors();
  const qc = useQueryClient();
  const passwordChanged = useSession((s) => s.passwordChanged);
  const policy = useQuery({ queryKey: ['password-policy'], queryFn: getPasswordPolicy });
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  // Web MyProfileView SecurityCard: a 429 (too many wrong current passwords) locks the form and shows the reason.
  const [locked, setLocked] = useState('');
  const nextError = policyError(policy.data, next);
  const confirmError = confirm && next !== confirm ? 'New password and confirmation do not match.' : '';
  const save = useMutation({
    mutationFn: async () => {
      const res = await changeMyPassword({ current_password: cur, new_password: next, confirm_password: confirm });
      // Every other device was signed out: keep this one signed in with the new tokens.
      await passwordChanged(res ?? {});
      return res;
    },
    onSuccess: (res) => {
      setCur('');
      setNext('');
      setConfirm('');
      qc.invalidateQueries({ queryKey: ['me', 'security'] });
      Alert.alert('Password', res?.message || 'Password updated.');
    },
    onError: (err) => {
      const { status, fields, general } = parseApiError(err);
      if (status === 429) {
        setLocked(fields.current_password || general || errorMessage(err, 'Too many attempts. Try again later.'));
        return;
      }
      setErrors(fields);
      const shown = ['current_password', 'new_password', 'confirm_password'].some((k) => fields[k]);
      setError(shown ? '' : errorMessage(err, 'Could not change the password.'));
    },
  });
  const submit = () => {
    setErrors({});
    setError('');
    save.mutate();
  };
  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>Change password</Text>
      <Muted>{policyHint(policy.data)}</Muted>
      {locked ? (
        <View
          accessibilityRole="alert"
          style={{ borderWidth: 1, borderColor: c.danger, backgroundColor: c.dangerSoft, borderRadius: 10, padding: 12 }}>
          <Text style={{ color: c.danger, fontSize: 13 }}>{locked}</Text>
        </View>
      ) : null}
      <Field
        label="Current password"
        value={cur}
        onChangeText={setCur}
        secureTextEntry
        editable={!locked}
        error={errors.current_password}
      />
      <Field
        label="New password"
        value={next}
        onChangeText={setNext}
        secureTextEntry
        editable={!locked}
        error={nextError || errors.new_password}
      />
      <Field
        label="Confirm new password"
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        editable={!locked}
        error={confirmError || errors.confirm_password}
      />
      <ErrorText>{error}</ErrorText>
      <Button
        title="Change password"
        onPress={submit}
        loading={save.isPending}
        disabled={!cur || !next || !confirm || !!nextError || !!confirmError || !!locked}
      />
    </Card>
  );
}
function Sessions() {
  const c = useColors();
  const qc = useQueryClient();
  const signOut = useSession((s) => s.signOut);
  const q = useQuery({ queryKey: ['me', 'security'], queryFn: getMySecurity });
  const refresh = () => qc.invalidateQueries({ queryKey: ['me', 'security'] });
  const revoke = useMutation({
    mutationFn: (s) => revokeMySession(s.id),
    onSuccess: (_, s) => (s.current ? signOut() : refresh()),
    onError: (err) => Alert.alert('Sessions', errorMessage(err, 'Could not sign out that device.')),
  });
  const others = useMutation({
    mutationFn: () => revokeOtherSessions(),
    onSuccess: refresh,
    onError: (err) => Alert.alert('Sessions', errorMessage(err, 'Could not sign out the other devices.')),
  });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <ErrorText>{errorMessage(q.error, 'Could not load the security details.')}</ErrorText>;
  const sec = q.data;
  const sessions = sec.active_sessions ?? [];
  const confirm = (title, message, onPress) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress },
    ]);
  return (
    <>
      <Card style={{ gap: 0 }}>
        <Row label="Login email" value={sec.login_email} />
        <Row label="Password last changed" value={dateTime(sec.password_last_changed_at)} />
        <Row label="Password expires" value={sec.password_expires_at ? dateTime(sec.password_expires_at) : 'Never'} />
        <Row label="Last sign-in" value={dateTime(sec.last_login_at)} />
        <Row label="Last sign-in IP" value={sec.last_login_ip} />
        {sec.mfa?.enabled ? <Row label="Two-step verification" value={sec.mfa.method || 'On'} /> : null}
      </Card>
      <Card style={{ gap: 12 }}>
        <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>Active sessions</Text>
        {sessions.length ? null : <Muted>No active sessions.</Muted>}
        {sessions.map((s) => (
          <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontWeight: '600' }}>
                {[s.device, s.browser].filter(Boolean).join(' · ') || 'Device'}
                {s.current ? ' (this device)' : ''}
              </Text>
              <Muted>{[s.ip, s.location, dateTime(s.last_active_at)].filter(Boolean).join(' · ')}</Muted>
            </View>
            <Pressable
              hitSlop={8}
              disabled={revoke.isPending}
              onPress={() =>
                confirm('Sign out', s.current ? 'Sign out of this device?' : 'Sign out of that device?', () =>
                  revoke.mutate(s),
                )
              }>
              <Text style={{ color: c.danger, fontWeight: '600' }}>Sign out</Text>
            </Pressable>
          </View>
        ))}
        {sessions.some((s) => !s.current) ? (
          <Button
            title="Sign out all other devices"
            variant="outline"
            loading={others.isPending}
            onPress={() => confirm('Other devices', 'Sign out of all other devices?', () => others.mutate())}
          />
        ) : null}
      </Card>
    </>
  );
}
function History() {
  const c = useColors();
  const q = useQuery({ queryKey: ['me', 'security', 'history'], queryFn: () => getLoginHistory(10) });
  const rows = q.data ?? [];
  return (
    <Card>
      <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>Recent sign-in activity</Text>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorText>{errorMessage(q.error, 'Could not load the sign-in history.')}</ErrorText> : null}
      {!q.isLoading && !q.error && !rows.length ? <Muted>No sign-ins recorded.</Muted> : null}
      {rows.map((h, i) => (
        <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text }}>{dateTime(h.at)}</Text>
            <Muted>{[h.device, h.ip].filter(Boolean).join(' · ')}</Muted>
          </View>
          <Badge
            label={h.status === 'success' ? 'Success' : 'Failed'}
            tone={h.status === 'success' ? 'success' : 'danger'}
          />
        </View>
      ))}
    </Card>
  );
}
/** Sign-in & security tab (web MyProfileView SecurityCard + SessionsCard). */
export function Security() {
  return (
    <View style={{ gap: 16 }}>
      <ChangePassword />
      <Sessions />
      <History />
    </View>
  );
}
