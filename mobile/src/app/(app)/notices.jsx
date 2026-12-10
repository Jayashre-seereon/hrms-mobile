import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { downloadPolicyCircular, getPoliciesCirculars } from '@/api/notices';
import { errorMessage } from '@/lib/api';
import { ChipRow } from '@/ui/ChipRow';
import { Button, ErrorText, Loading, Muted } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';

/** Notices & Circulars: the policies and circulars HR publishes (GET /documents/policies-circulars). */
export default function NoticesScreen() {
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(null);
  const query = useQuery({ queryKey: ['policies-circulars'], queryFn: () => getPoliciesCirculars() });
  const all = query.data ?? [];
  const categories = [...new Set(all.map((d) => d.category).filter(Boolean))];
  const rows = all.filter((d) => filter === 'all' || d.category === filter);

  const download = async (d) => {
    setBusy(d.id);
    try {
      await downloadPolicyCircular(d);
    } catch (e) {
      Alert.alert('Download', errorMessage(e, 'Could not download this file.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Page onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
      <Header title="Notices & Circulars" />
      <Muted>Policies and circulars published by HR for your organization.</Muted>
      {categories.length > 1 ? (
        <ChipRow
          value={filter}
          onChange={setFilter}
          options={[{ value: 'all', label: 'All' }, ...categories.map((c) => ({ value: c, label: c }))]}
        />
      ) : null}
      {query.isLoading ? (
        <Loading />
      ) : query.error ? (
        <ErrorText>{errorMessage(query.error, 'Could not load notices.')}</ErrorText>
      ) : (
        <>
          {rows.map((d) => (
            <ItemCard
              key={d.id}
              title={d.document_name}
              badge={<Badge label={d.category} tone="muted" />}
              lines={[
                d.description,
                [d.code, d.effective_date ? `Effective ${fmtDate(d.effective_date)}` : null].filter(Boolean).join(' · '),
              ]}>
              {d.file_name ? (
                <View style={{ marginTop: 8 }}>
                  <Button
                    title={`Download ${d.file_name}`}
                    variant="outline"
                    loading={busy === d.id}
                    disabled={Boolean(busy)}
                    onPress={() => download(d)}
                  />
                </View>
              ) : null}
            </ItemCard>
          ))}
          {rows.length ? null : <Muted>Nothing has been published yet.</Muted>}
        </>
      )}
    </Page>
  );
}
