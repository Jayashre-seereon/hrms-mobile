import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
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
import { Button, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { Fields, join, Section } from './parts';

const dateTime = (v) =>
  v
    ? new Date(v).toLocaleString([], {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';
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

/** One line of a list: title and muted detail on the left, `side` (a button or a word) on the right. */
function Item({ title, sub, side, first }) {
  const c = useColors();
  return (
    <View style={[styles.item, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: c.text, fontSize: 14.5, fontWeight: '600' }}>{title}</Text>
        {[].concat(sub ?? []).filter(Boolean).map((s, i) => (
          <Muted key={i} style={{ fontSize: 13 }}>
            {s}
          </Muted>
        ))}
      </View>
      {side}
    </View>
  );
}

/** The change-password form (web MyProfileView SecurityCard). `onDone` closes it. */
function ChangePassword({ onDone }) {
  const c = useColors();
  const qc = useQueryClient();
  const passwordChanged = useSession((s) => s.passwordChanged);
  const policy = useQuery({ queryKey: ['password-policy'], queryFn: getPasswordPolicy });
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  // A 429 (too many wrong current passwords) locks the form and shows the reason.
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
      qc.invalidateQueries({ queryKey: ['me', 'security'] });
      Alert.alert('Password', res?.message || 'Password updated.');
      onDone();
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
    <View style={{ gap: 12, marginTop: 8 }}>
      {policy.data ? <Muted style={{ fontSize: 13 }}>{policyHint(policy.data)}</Muted> : null}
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
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button title="Cancel" variant="outline" disabled={save.isPending} onPress={onDone} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Update"
            onPress={submit}
            loading={save.isPending}
            disabled={!cur || !next || !confirm || !!nextError || !!confirmError || !!locked}
          />
        </View>
      </View>
    </View>
  );
}

/** When the password was changed, when it expires, and the form behind "Change password". */
function Password({ sec }) {
  const [open, setOpen] = useState(false);
  return (
    <Section title="Password">
      <Fields
        empty=""
        items={[
          ['Last changed', dateTime(sec?.password_last_changed_at)],
          ['Expires', sec ? dateTime(sec.password_expires_at) || 'Never' : null],
        ]}
      />
      {open ? (
        <ChangePassword onDone={() => setOpen(false)} />
      ) : (
        <View style={{ marginTop: 8, alignSelf: 'flex-start' }}>
          <Button title="Change password" icon="key-outline" size="sm" variant="outline" onPress={() => setOpen(true)} />
        </View>
      )}
    </Section>
  );
}

/** Devices signed in to this account (web SessionsCard). */
function Sessions({ sessions }) {
  const qc = useQueryClient();
  const signOut = useSession((s) => s.signOut);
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
  const confirm = (title, message, onPress) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress },
    ]);
  return (
    <Section title="Active sessions">
      {sessions.length ? null : <Muted>No active sessions.</Muted>}
      {sessions.map((s, i) => (
        <Item
          key={s.id}
          first={i === 0}
          title={`${join(s.device, s.browser) || 'Device'}${s.current ? ' (this device)' : ''}`}
          sub={[join(s.ip, s.location), s.last_active_at ? `Active ${dateTime(s.last_active_at)}` : '']}
          side={
            <Button
              title="Sign out"
              size="sm"
              variant="outline"
              disabled={revoke.isPending}
              onPress={() =>
                confirm('Sign out', s.current ? 'Sign out of this device?' : 'Sign out of that device?', () =>
                  revoke.mutate(s),
                )
              }
            />
          }
        />
      ))}
      {sessions.some((s) => !s.current) ? (
        <View style={{ marginTop: 8 }}>
          <Button
            title="Sign out all other devices"
            size="sm"
            variant="outline"
            loading={others.isPending}
            onPress={() => confirm('Other devices', 'Sign out of all other devices?', () => others.mutate())}
          />
        </View>
      ) : null}
    </Section>
  );
}

/** The last ten sign-ins. Only a failed one gets a colour: it is the one worth noticing. */
function History() {
  const c = useColors();
  const q = useQuery({ queryKey: ['me', 'security', 'history'], queryFn: () => getLoginHistory(10) });
  const rows = q.data ?? [];
  return (
    <Section title="Recent sign-ins">
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorText>{errorMessage(q.error, 'Could not load the sign-in history.')}</ErrorText> : null}
      {!q.isLoading && !q.error && !rows.length ? <Muted>No sign-ins recorded.</Muted> : null}
      {rows.map((h, i) => (
        <Item
          key={`${h.at}-${i}`}
          first={i === 0}
          title={dateTime(h.at) || 'Sign-in'}
          sub={join(h.device, h.ip)}
          side={
            <Text style={{ color: h.status === 'success' ? c.muted : c.danger, fontSize: 13, fontWeight: '600' }}>
              {h.status === 'success' ? 'Success' : 'Failed'}
            </Text>
          }
        />
      ))}
    </Section>
  );
}

/** Security tab (web MyProfileView SecurityCard + SessionsCard): sign-in, password, devices, recent sign-ins. */
export function Security() {
  const q = useQuery({ queryKey: ['me', 'security'], queryFn: getMySecurity });
  const sec = q.data;
  return (
    <View style={{ gap: 16 }}>
      {q.isLoading ? <Loading /> : null}
      {q.error && !sec ? (
        <Section>
          <ErrorText>{errorMessage(q.error, 'Could not load the security details.')}</ErrorText>
          <View style={{ marginTop: 8, alignSelf: 'flex-start' }}>
            <Button title="Try again" size="sm" variant="outline" onPress={() => q.refetch()} />
          </View>
        </Section>
      ) : null}
      {sec ? (
        <Section title="Sign-in">
          <Fields
            items={[
              ['Login email', sec.login_email],
              ['Last sign-in', dateTime(sec.last_login_at)],
              ['From', sec.last_login_ip],
              ['Two-step verification', sec.mfa?.enabled ? sec.mfa.method || 'On' : null],
            ]}
          />
        </Section>
      ) : null}
      <Password sec={sec} />
      {sec ? <Sessions sessions={sec.active_sessions ?? []} /> : null}
      <History />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
});
