import { useState } from 'react';
import { MastersGate } from '@/features/masters-web/access';
import { BrandingTab } from '@/features/masters-web/BrandingTab';
import { NotificationsTab } from '@/features/masters-web/NotificationsTab';
import { Muted } from '@/ui/components';
import { Header, Page, Segments } from '@/ui/kit';
import { useActiveOrgId, useOrgs } from '@/web/features/organization/data/group-data';

/** Master Data → Colours & branding, security, notifications (web "Workspace Settings"). */
export default function BrandingScreen() {
  const [tab, setTab] = useState('brand');
  const orgId = useActiveOrgId();
  const org = useOrgs().find((o) => o.id === orgId);
  return (
    <MastersGate section="branding" title="Workspace Settings">
      <Page>
        <Header title="Workspace Settings" />
        <Muted>
          Branding & colours (applied system-wide) and notification channels{org ? ` — ${org.name}` : ''}.
        </Muted>
        <Segments
          value={tab}
          onChange={setTab}
          options={[
            { value: 'brand', label: 'Branding & colours' },
            { value: 'notify', label: 'Notifications' },
          ]}
        />
        {/* Keyed by company so one company's colour draft never reaches another. */}
        {tab === 'brand' ? <BrandingTab key={orgId} orgId={orgId} /> : <NotificationsTab orgId={orgId} />}
      </Page>
    </MastersGate>
  );
}
