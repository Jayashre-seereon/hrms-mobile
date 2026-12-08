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
