import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Card, Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { Heading } from './parts';

/** A full-page message (web "Access restricted" screens). */
export function Notice({ title, heading, text }) {
  return (
    <Page>
      <Header title={title} />
      <Card style={{ gap: 6 }}>
        {heading ? <Heading>{heading}</Heading> : null}
        <Muted>{text}</Muted>
      </Card>
    </Page>
  );
}

/** Renders the screen only for people the web lets onto the page (see useOrgPage). */
export function Gate({ page, title, allow = true, children }) {
  if (page.needsCompany)
    return (
      <Page>
        <Header title={title} />
        <CompanyScopeNotice />
      </Page>
    );
  if (!page.moduleOn)
    return <Notice title={title} heading="Module not available" text="This module is not available for your company." />;
  if (!page.allowed || !allow)
    return (
      <Notice
        title={title}
        heading="Access restricted"
        text={`Your ${page.user.role} role does not include this screen.`}
      />
    );
  return children;
}
