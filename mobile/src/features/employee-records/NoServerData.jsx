import { Card, Muted } from '@/ui/components';

/** Shown where the web displays generated figures: the server holds no such records for the employee yet. */
export default function NoServerData({ what }) {
  return (
    <Card>
      <Muted>
        The server has no {what} for this employee yet. The web shows sample figures here; they are not this
        employee&apos;s records, so they are left out.
      </Muted>
    </Card>
  );
}
