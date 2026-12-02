import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { getGrievanceMeta, getGrievanceRouting, logGrievanceOnBehalf } from '@/api/admin/grievances';
import { GRIEVANCE_CATEGORIES, GRIEVANCE_SEVERITIES } from '@/api/complaints';
import { COMPLAINTS } from '@/features/employees/screens';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { EmployeePicker } from '@/ui/EmployeePicker';
import { Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
const options = (list) => list.map((v) => ({ label: v, value: v }));
/** HR logs a grievance for an employee (web GrievancePieces, onBehalf). */
export default function LogGrievanceScreen() {
  const { canScreen } = useAccess();
  // Web Complaints "Raise": Create on Complaints.
  if (!canScreen(COMPLAINTS, 'Create'))
    return (
      <Page>
        <Header title="Log grievance" />
        <Muted>You do not have permission to log grievances.</Muted>
      </Page>
    );
  return <LogGrievanceForm />;
}

function LogGrievanceForm() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const meta = useQuery({ queryKey: ['admin', 'grievance-meta'], queryFn: getGrievanceMeta });
  const routing = useQuery({ queryKey: ['admin', 'grievance-routing'], queryFn: getGrievanceRouting });
  const [employee, setEmployee] = useState(null);
  const [category, setCategory] = useState('');
  const [severity, setSeverity] = useState('Medium');
  const [against, setAgainst] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [isAnonymous, setAnonymous] = useState(false);
  const [error, setError] = useState('');
  const rule = (routing.data ?? []).find((r) => r.category === category);
  const save = useMutation({
    mutationFn: () =>
      logGrievanceOnBehalf({
        employeeId: employee.id,
        category,
        severity,
        subject: subject.trim(),
        description: description.trim(),
        against: against.trim() || undefined,
        isAnonymous,
        attachments: [],
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'grievances'] });
      router.back();
    },
    onError: (err) => setError(errorMessage(err, 'Could not log the grievance.')),
  });
  const submit = () => {
    if (!employee) return setError('Select the employee.');
    if (!category) return setError('Select a category.');
    if (subject.trim().length < 3) return setError('Subject must have at least 3 characters.');
    if (description.trim().length < 5) return setError('Description must have at least 5 characters.');
    setError('');
    save.mutate();
  };
  return (
    <Page>
      <Header title="Log grievance" />
      <CompanyScopeNotice />
      <Card style={{ gap: 16 }}>
        <EmployeePicker label="Employee *" value={employee} onChange={setEmployee} />
        <Select
          label="Category *"
          value={category}
          onChange={setCategory}
          options={options(meta.data?.categories ?? GRIEVANCE_CATEGORIES)}
        />
        <Select
          label="Severity *"
          value={severity}
          onChange={setSeverity}
          options={options(meta.data?.severities ?? GRIEVANCE_SEVERITIES)}
        />
        {rule ? (
          <Muted>
            Routed to {rule.committee} (owner {rule.owner_name}). Acknowledge within {rule.ack_days} day(s), resolve
            within {rule.resolve_days} day(s).
          </Muted>
        ) : null}
        <Field label="Against (optional)" value={against} onChangeText={setAgainst} maxLength={120} />
        <Field label="Subject *" value={subject} onChangeText={setSubject} maxLength={150} />
        <Field label="Description *" value={description} onChangeText={setDescription} multiline />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: c.text }}>Raise anonymously</Text>
          <Switch value={isAnonymous} onValueChange={setAnonymous} />
        </View>
        <ErrorText>{error}</ErrorText>
        <Button title="Log grievance" onPress={submit} loading={save.isPending} />
      </Card>
    </Page>
  );
}
