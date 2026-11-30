import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { GRIEVANCE_CATEGORIES, GRIEVANCE_SEVERITIES, submitGrievance } from '@/api/complaints';
import { ROUTING } from '@/features/self/grievance';
import { LinkText } from '@/features/self/parts';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const toOptions = (list) => list.map((v) => ({ label: v, value: v }));
const EVIDENCE_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export default function NewComplaintScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const [category, setCategory] = useState('Payroll / salary dispute');
  const [severity, setSeverity] = useState('Medium');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [against, setAgainst] = useState('');
  const [isAnonymous, setAnonymous] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [error, setError] = useState('');
  const routing = ROUTING[category] ?? { committee: 'HR Operations', ackDays: 2, resolveDays: 10 };
  const submit = useMutation({
    mutationFn: () =>
      submitGrievance({
        category,
        severity,
        subject: subject.trim(),
        description: description.trim(),
        against: against.trim() || undefined,
        isAnonymous,
        // The API takes file names, as the web sends them.
        attachments,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['complaints'] });
      Alert.alert('Grievance', 'Grievance submitted successfully. SLA routing assigned.');
      router.back();
    },
    onError: (e) => setError(errorMessage(e, 'Could not submit the grievance.')),
  });
  const attach = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: EVIDENCE_TYPES, multiple: true });
    if (!res.canceled) setAttachments((list) => [...list, ...res.assets.map((a) => a.name)]);
  };
  const onSubmit = () => {
    if (!subject.trim() || !description.trim()) return setError('Please enter both subject and description.');
    if (subject.trim().length > 150) return setError('Subject must be under 150 characters.');
    setError('');
    submit.mutate();
  };
  const bold = { color: c.text, fontWeight: '700' };
  return (
    <Page>
      <Header title="Raise a Workplace Grievance" />
      <Muted>
        Submit your concern confidentially. It will be routed according to company policy with an acknowledgment SLA.
      </Muted>
      <Card style={{ gap: 16 }}>
        <Select label="Category *" value={category} options={toOptions(GRIEVANCE_CATEGORIES)} onChange={setCategory} />
        <Select label="Severity *" value={severity} options={toOptions(GRIEVANCE_SEVERITIES)} onChange={setSeverity} />
        <Field
          label="Against (Person, Manager, or Team)"
          value={against}
          onChangeText={setAgainst}
          maxLength={120}
          placeholder="Optional (e.g. Reporting Manager, Facilities vendor)"
        />
        <View style={{ backgroundColor: c.primarySoft, borderRadius: 10, padding: 12, gap: 4 }}>
          <Text style={bold}>Routing & SLA Matrix</Text>
          <Muted style={{ fontSize: 12.5 }}>
            Assigned to <Text style={bold}>{routing.committee}</Text> · Acknowledgment within{' '}
            <Text style={bold}>{routing.ackDays} working day(s)</Text> · Resolution within{' '}
            <Text style={bold}>{routing.resolveDays} days</Text>.
          </Muted>
          {category === 'Harassment (POSH)' ? (
            <Text style={{ color: c.warning, fontSize: 12.5, fontWeight: '600' }}>
              🛡️ POSH cases strictly route to the Internal Committee (POSH) and are never disclosed to your reporting
              manager or department head.
            </Text>
          ) : null}
        </View>
        <Field
          label="Subject *"
          value={subject}
          onChangeText={setSubject}
          maxLength={150}
          placeholder="Brief summary of the issue (max 150 characters)"
        />
        <Field
          label="Detailed Description *"
          value={description}
          onChangeText={setDescription}
          multiline
          placeholder="Describe what occurred, dates, people present, impact, and desired outcome."
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Switch value={isAnonymous} onValueChange={setAnonymous} />
          <View style={{ flex: 1 }}>
            <Text style={bold}>Keep my name confidential</Text>
            <Muted style={{ fontSize: 12 }}>Your name will be masked as &quot;Anonymous&quot; from handlers.</Muted>
          </View>
        </View>
        <Button title="Attach Evidence" variant="outline" onPress={attach} />
        {attachments.map((name, i) => (
          <View key={`${name}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Muted style={{ flex: 1 }}>📎 {name}</Muted>
            <LinkText label="Remove" danger onPress={() => setAttachments(attachments.filter((_, j) => j !== i))} />
          </View>
        ))}
        <ErrorText>{error}</ErrorText>
        <Button title="Submit Grievance" onPress={onSubmit} loading={submit.isPending} />
        <Button title="Cancel" variant="outline" onPress={() => router.back()} />
      </Card>
    </Page>
  );
}
