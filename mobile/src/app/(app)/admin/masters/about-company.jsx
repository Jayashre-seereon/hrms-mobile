import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert } from 'react-native';
import { getAboutCompany, saveAboutCompany } from '@/api/admin/masters-more';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Button, Card, ErrorText, Field, Loading } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
const KEY = ['admin', 'masters', 'about-company'];
/** About company (web RecruitmentMastersWorkspace AboutCompany). */
export default function AboutCompanyScreen() {
  const qc = useQueryClient();
  const { can, isOrgMode } = useAccess();
  const canEdit = can('recruitment.edit');
  const q = useQuery({ queryKey: KEY, queryFn: getAboutCompany, enabled: !isOrgMode });
  const [edits, setEdits] = useState({});
  const v = {
    mission: q.data?.mission ?? '',
    size: q.data?.company_size ?? '',
    industry: q.data?.industry ?? '',
    ...edits,
  };
  const set = (k) => (x) => setEdits((e) => ({ ...e, [k]: x }));
  const save = useMutation({
    mutationFn: () => saveAboutCompany(v),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: KEY });
      setEdits({});
      Alert.alert('About company', 'Company profile saved.');
    },
    onError: (err) => Alert.alert('About company', errorMessage(err, 'Unable to save.')),
  });
  return (
    <Page onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <Header title="About company" />
      <CompanyScopeNotice />
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorText>{errorMessage(q.error, 'Unable to load About Company.')}</ErrorText> : null}
      {q.isSuccess ? (
        <Card style={{ gap: 16 }}>
          <Field
            label="Mission"
            value={v.mission}
            onChangeText={set('mission')}
            multiline
            maxLength={2000}
            editable={canEdit}
          />
          <Field label="Company size" value={v.size} onChangeText={set('size')} editable={canEdit} />
          <Field label="Industry" value={v.industry} onChangeText={set('industry')} editable={canEdit} />
          {canEdit ? <Button title="Save" onPress={() => save.mutate()} loading={save.isPending} /> : null}
        </Card>
      ) : null}
    </Page>
  );
}
