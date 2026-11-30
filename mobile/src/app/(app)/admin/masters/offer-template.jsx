import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text } from 'react-native';
import { MastersGate } from '@/features/masters-web/access';
import { useCareerSettings, saveCareerSettings } from '@/features/masters-web/career-settings';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useActiveOrgId } from '@/web/features/organization/data/group-data';

function OfferTemplate({ orgId }) {
  const c = useColors();
  const router = useRouter();
  const saved = useCareerSettings(orgId);
  const [tpl, setTpl] = useState(saved.offerTemplate);
  const [seen, setSeen] = useState(saved.offerTemplate);
  if (seen !== saved.offerTemplate) {
    setSeen(saved.offerTemplate);
    setTpl(saved.offerTemplate);
  }
  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ color: c.text, fontWeight: '800', fontSize: 15 }}>
        Offer Letter Template (careers portal preview)
      </Text>
      <Muted style={{ fontSize: 12 }}>
        Placeholders:{' '}
        {
          '{{candidate_name}} {{position}} {{department}} {{salary}} {{bonus}} {{start_date}} {{expiry_date}} {{benefits}}'
        }
      </Muted>
      <Muted style={{ fontSize: 12 }}>
        Offers issued from Step 3 / Step 4 render the Doc Master → Offer Letter templates with the salary annexure; this
        text is the plain preview shown on the careers portal.
      </Muted>
      <Pressable onPress={() => router.push('/admin/masters/doc-master')} accessibilityRole="link">
        <Text style={{ color: c.primary, fontWeight: '700', textDecorationLine: 'underline' }}>
          Doc Master → Offer Letter
        </Text>
      </Pressable>
      <Field
        label="Template"
        value={tpl}
        onChangeText={setTpl}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Button
        title="Save template"
        disabled={!tpl.trim()}
        onPress={() => {
          saveCareerSettings(orgId, { offerTemplate: tpl });
          Alert.alert('Offer letter template', 'Offer letter template saved');
        }}
      />
    </Card>
  );
}

/** Master Data → Recruitment masters → "Offer Letter Template" tab. */
export default function OfferTemplateScreen() {
  const orgId = useActiveOrgId();
  return (
    <MastersGate section="recmasters" title="Offer Letter Template">
      <Page>
        <Header title="Offer Letter Template" />
        <Muted>Configuration that powers job postings, interviews and offers.</Muted>
        <OfferTemplate key={orgId} orgId={orgId} />
      </Page>
    </MastersGate>
  );
}
