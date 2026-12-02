import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { setBranchAdmin } from '@/api/admin/masters-extra';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field, Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { EMAIL_REGEX } from './validation';

/** POST /super-admin/branches/{id}/admin — creates or replaces the Branch Admin login. */
export function BranchAdminModal({ branch, onClose, onDone }) {
  const c = useColors();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const save = useMutation({
    mutationFn: () =>
      setBranchAdmin(branch.id, {
        admin_name: name.trim(),
        admin_email: email.trim().toLowerCase(),
        admin_phone: phone.trim(),
      }),
    onSuccess: (res) => {
      setName('');
      setEmail('');
      setPhone('');
      onDone(res);
    },
    onError: (err) => setError(errorMessage(err, 'Could not set the branch admin')),
  });
  const submit = () => {
    if (!name.trim() || !EMAIL_REGEX.test(email.trim())) return setError("Enter the admin's name and a valid email");
    setError('');
    save.mutate();
  };
  return (
    <Modal visible={!!branch} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: '#0006' }} onPress={onClose} />
      <View
        style={{
          backgroundColor: c.card,
          padding: 16,
          paddingBottom: 32,
          gap: 12,
          borderTopLeftRadius: 16,
          borderTopRightRadius: 16,
        }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Branch admin — {branch?.name}</Text>
        <Muted>Creates the branch admin login. If one already exists, that account is deactivated and replaced.</Muted>
        <Field label="Admin full name" value={name} onChangeText={setName} />
        <Field
          label="Admin email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <Field label="Admin phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <ErrorText>{error}</ErrorText>
        <Button title="Save admin" onPress={submit} loading={save.isPending} />
      </View>
    </Modal>
  );
}
