/** Web OrgSettingsWorkspace → "Notifications": the channels switched on for a company. */
import { Panel, SwitchRow } from './parts';
import { createPersistentStore } from '@/web/lib/persist';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

const DEFAULT_TOGGLES = {
  mfa: true,
  sessionTimeout: '30 minutes',
  ipAllowList: false,
  email: true,
  whatsapp: true,
  sms: false,
  inApp: true,
};
// Same stored key and shape as the web (the store lives inside the web component).
const togglesStore = createPersistentStore('seereon.org.settings.toggles.v1', {});

const CHANNELS = [
  ['email', 'Email notifications', 'Send transactional emails via SMTP.'],
  ['whatsapp', 'WhatsApp Business', 'Payslips, OTPs and announcements.'],
  ['sms', 'SMS gateway', 'Fallback OTPs and reminders.'],
  ['inApp', 'In-app inbox', 'Bell notifications for every user.'],
];

export function NotificationsTab({ orgId }) {
  const me = useCurrentUser();
  const canEdit = me.role === 'SuperAdmin' || me.role === 'Admin';
  const toggles = { ...DEFAULT_TOGGLES, ...(togglesStore.use()[orgId] ?? {}) };
  const setToggle = (patch) => togglesStore.set((p) => ({ ...p, [orgId]: { ...(p[orgId] ?? {}), ...patch } }));
  return (
    <Panel title="Notification Channels">
      {CHANNELS.map(([key, label, hint]) => (
        <SwitchRow
          key={key}
          label={label}
          hint={hint}
          value={toggles[key]}
          disabled={!canEdit}
          onChange={(v) => setToggle({ [key]: v })}
        />
      ))}
    </Panel>
  );
}
