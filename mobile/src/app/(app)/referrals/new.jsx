import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { getOpenPosts, REFERRAL_RELATIONS, submitReferral } from '@/api/referrals';
import { errorMessage } from '@/lib/api';
import { profileOf, useSession } from '@/store/session';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const CV_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];
export default function NewReferralScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const me = profileOf(useSession((s) => s.me));
  const jobs = useQuery({ queryKey: ['referrals', 'open-posts'], queryFn: getOpenPosts });
  const [candidateName, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [relationship, setRelationship] = useState(REFERRAL_RELATIONS[0]);
  const c = useColors();
  const params = useLocalSearchParams();
  const [jobId, setJobId] = useState(params.jobId ? String(params.jobId) : '');
  const [cvName, setCvName] = useState('');
  const [skills, setSkills] = useState('');
  const [experienceYears, setExperience] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  // Web job dropdown: "<title> · <location or HQ> (<id>)".
  const jobOptions = (jobs.data ?? []).map((j) => ({
    value: String(j.id),
    label: `${j.title || j.jobTitle || j.job_title || 'Open role'} · ${j.location || j.location_name || 'HQ'} (${j.id})`,
  }));
  const submit = useMutation({
    mutationFn: () => {
      const job = (jobs.data ?? []).find((j) => String(j.id) === jobId);
      return submitReferral({
        candidateName: candidateName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || undefined,
        relationship,
        jobId,
        jobTitle: job?.title || job?.jobTitle || job?.job_title || 'Open Role',
        skills: skills.trim() || undefined,
        experienceYears: Number(experienceYears) || 0,
        note: note.trim() || undefined,
        // Only the file name: the API takes a link, not the file itself.
        cvFileName: cvName || undefined,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['referrals'] });
      Alert.alert(
        'Referral',
        `Referral submitted! ${candidateName.trim()} has been enrolled in the Recruitment ATS pipeline.`,
      );
      router.back();
    },
    onError: (e) => setError(errorMessage(e, 'Could not submit the referral.')),
  });
  const isSelf = Boolean(me.email) && String(me.email).toLowerCase() === email.trim().toLowerCase();
  const pickCv = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: CV_TYPES });
    if (res.canceled) return;
    const a = res.assets[0];
    if (a.size && a.size > 10 * 1024 * 1024) return setError('The resume must be 10 MB or smaller.');
    setError('');
    setCvName(a.name);
  };
  const onSubmit = () => {
    if (!candidateName.trim() || !email.trim() || !jobId)
      return setError('Candidate name, valid email, and job post are required.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.');
    if (isSelf) return setError('You cannot refer yourself for open job posts.');
    const years = Number(experienceYears || 0);
    if (!(years >= 0 && years <= 40)) return setError('Experience must be between 0 and 40 years.');
    setError('');
    submit.mutate();
  };
  return (
    <Page>
      <Header title="Refer a Candidate" />
      <Muted>
        Referring as {me.full_name || me.email}
        {me.employee_code ? ` (${me.employee_code})` : ''}. The candidate will be automatically entered into Step 2
        (Candidates Applied) of the Recruitment ATS pipeline.
      </Muted>
      <Card style={{ gap: 16 }}>
        <Field label="Candidate Full Name *" value={candidateName} onChangeText={setName} placeholder="e.g. Arun Kumar" />
        <Field
          label="Email Address *"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="candidate@example.com"
          error={isSelf ? 'Anti-self-referral policy: You cannot refer your own email address.' : undefined}
        />
        <Field
          label="Phone Number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="+91-9876543210"
        />
        <Select
          label="Professional Relationship *"
          value={relationship}
          options={REFERRAL_RELATIONS.map((r) => ({ label: r, value: r }))}
          onChange={setRelationship}
        />
        <Select
          label="Select Open Job Position *"
          value={jobId}
          options={jobOptions}
          onChange={setJobId}
          placeholder={jobs.isLoading ? 'Loading open posts…' : 'Choose an open position'}
        />
        {jobs.error ? <ErrorText>{errorMessage(jobs.error, 'Could not load open job posts.')}</ErrorText> : null}
        {!jobs.isLoading && !jobs.error && jobOptions.length === 0 ? (
          <Muted>There are no open job posts right now.</Muted>
        ) : null}
        <Field
          label="Key Skills (Comma Separated)"
          value={skills}
          onChangeText={setSkills}
          placeholder="Python, React, Docker, Postgres"
        />
        <Field
          label="Experience (Years)"
          value={experienceYears}
          onChangeText={setExperience}
          keyboardType="decimal-pad"
          placeholder="e.g. 4.5"
        />
        <Button
          title={cvName ? `Resume: ${cvName}` : 'Resume / CV Document · Choose File'}
          variant="outline"
          onPress={pickCv}
        />
        {cvName ? (
          <Button title="Remove file" variant="outline" onPress={() => setCvName('')} />
        ) : (
          <Muted style={{ fontSize: 12 }}>PDF, DOC, DOCX up to 10MB</Muted>
        )}
        <Field
          label="Why do you recommend this candidate?"
          value={note}
          onChangeText={setNote}
          multiline
          placeholder="Highlight their strengths, project accomplishments, and cultural fit…"
        />
        <View style={{ backgroundColor: c.primarySoft, borderRadius: 10, padding: 12, gap: 4 }}>
          <Text style={{ color: c.text, fontWeight: '700' }}>Referral Bonus Eligibility · Policy Active</Text>
          <Muted style={{ fontSize: 12.5 }}>
            ₹25,000 standard reward payable after the candidate completes 90 days retention.
          </Muted>
        </View>
        <ErrorText>{error}</ErrorText>
        <Button title="Submit Referral" onPress={onSubmit} loading={submit.isPending} disabled={isSelf} />
        <Button title="Cancel" variant="outline" onPress={() => router.back()} />
      </Card>
    </Page>
  );
}
