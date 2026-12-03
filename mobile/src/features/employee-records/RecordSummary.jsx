/**
 * Top of the employee record (web EmployeeDetail header + stat cards): a brand-gradient card with the photo or
 * initials, name, designation, the Emp ID / status / grade chips and the contact lines; a row of quick actions; and
 * the stat cards the server has data for (Annual CTC, Tenure).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import { resolveApiUrl } from '@/api/documents';
import { Card } from '@/ui/components';
import { toneColors } from '@/ui/dashboard';
import { fmtDate, initials } from '@/ui/format';
import { useColors } from '@/ui/theme';

/** "Joined today", "12 days", "1 yr 4 mo", "Joins in 5 days". */
export function tenureText(doj, today = new Date()) {
  const start = new Date(`${String(doj ?? '').slice(0, 10)}T00:00:00`);
  if (Number.isNaN(start.getTime())) return null;
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((now - start) / 86_400_000);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (days < 0) return `Joins in ${plural(-days, 'day')}`;
  if (days === 0) return 'Joined today';
  let months = (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth();
  if (now.getDate() < start.getDate()) months -= 1;
  if (months < 1) return plural(days, 'day');
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y ? plural(y, 'yr') : '', m ? `${m} mo` : ''].filter(Boolean).join(' ');
}

const statusDot = (status) => {
  const s = String(status).toUpperCase();
  if (s === 'ACTIVE') return '#4ADE80';
  if (/INACTIVE|TERMINAT|RESIGN|EXIT|RELIEV|SUSPEND/.test(s)) return '#F87171';
  return '#FBBF24';
};
const titleCase = (s) =>
  String(s)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

function HeroChip({ label, icon, dot, border = '#FFFFFF4D' }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: border,
        backgroundColor: '#FFFFFF1F',
      }}>
      {dot ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: dot }} /> : null}
      {icon ? <Ionicons name={icon} size={12} color="#FFFFFF" /> : null}
      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

function ContactLine({ icon, text }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ionicons name={icon} size={14} color="#FFFFFFB3" />
      <Text style={{ color: '#FFFFFFE6', fontSize: 13, flex: 1 }} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

function Avatar({ name, photoUrl, ring }) {
  const [broken, setBroken] = useState(false);
  const uri = resolveApiUrl(photoUrl);
  const box = {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    borderColor: ring,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF26',
  };
  if (uri && !broken) {
    return (
      <View style={box}>
        <Image source={{ uri }} style={{ width: '100%', height: '100%' }} onError={() => setBroken(true)} />
      </View>
    );
  }
  return (
    <View style={box}>
      <Text style={{ color: '#FFFFFF', fontSize: 24, fontWeight: '800' }}>{initials(name)}</Text>
    </View>
  );
}

/** One round quick action under the header. */
function Action({ icon, label, onPress, busy, disabled, tone }) {
  const c = useColors();
  const [fg, bg] = toneColors(c, tone);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        flex: 1,
        alignItems: 'center',
        gap: 6,
        paddingVertical: 4,
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
      })}>
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        {busy ? <ActivityIndicator size="small" color={fg} /> : <Ionicons name={icon} size={20} color={fg} />}
      </View>
      <Text numberOfLines={2} style={{ color: c.text, fontSize: 11.5, fontWeight: '600', textAlign: 'center' }}>
        {label}
      </Text>
    </Pressable>
  );
}

function Stat({ icon, label, value, hint, tone }) {
  const c = useColors();
  const [fg, bg] = toneColors(c, tone);
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 28, height: 28, borderRadius: 9, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon} size={15} color={fg} />
        </View>
        <Text style={{ color: c.muted, fontSize: 12.5, fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={{ color: c.text, fontSize: 19, fontWeight: '800' }} numberOfLines={1} adjustsFontSizeToFit>
        {value ?? '—'}
      </Text>
      {hint ? (
        <Text style={{ color: c.muted, fontSize: 12 }} numberOfLines={2}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * `actions`: [{ icon, label, onPress, busy?, disabled?, tone? }] shown as round buttons under the header.
 */
export default function RecordSummary({ record, name, photoUrl, actions = [] }) {
  const c = useColors();
  const { merged, workEmail, phone, branchName, companyName, dept, role, status, grade, wageType, doj } = record;
  const fullName = name || record.fullName;
  const title = [role, dept].filter((x) => x && x !== '—').join(' · ');
  const tenure = doj ? tenureText(doj) : null;
  return (
    <>
      <LinearGradient
        colors={c.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 20, padding: 18, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar name={fullName} photoUrl={photoUrl} ring={c.gold} />
          <View style={{ flex: 1, gap: 3 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 20, fontWeight: '800', flexShrink: 1 }} numberOfLines={2}>
                {fullName}
              </Text>
              <Ionicons name="checkmark-circle" size={16} color={c.gold} />
            </View>
            {title ? <Text style={{ color: '#FFFFFFD9', fontSize: 13.5, fontWeight: '600' }}>{title}</Text> : null}
            {companyName ? (
              <Text style={{ color: '#FFFFFFA6', fontSize: 12.5 }} numberOfLines={2}>
                {companyName}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <HeroChip icon="id-card-outline" label={`Emp ID: ${merged.employee_code || '—'}`} border={c.gold} />
          <HeroChip dot={statusDot(status)} label={titleCase(status)} />
          {grade ? <HeroChip label={[`Grade ${grade}`, wageType].filter(Boolean).join(' · ')} /> : null}
        </View>

        <View style={{ height: 1, backgroundColor: '#FFFFFF2E' }} />

        <View style={{ gap: 8 }}>
          <ContactLine icon="mail-outline" text={workEmail || '—'} />
          <ContactLine icon="call-outline" text={phone || '—'} />
          <ContactLine icon="location-outline" text={branchName || '—'} />
        </View>
      </LinearGradient>

      {actions.length ? (
        <Card style={{ flexDirection: 'row', paddingVertical: 12, paddingHorizontal: 8, gap: 4 }}>
          {actions.map((a) => (
            <Action key={a.label} {...a} />
          ))}
        </Card>
      ) : null}

      <Card style={{ flexDirection: 'row', gap: 14 }}>
        <Stat
          icon="wallet-outline"
          label="Annual CTC"
          value={record.ctcDisplay}
          hint={`${record.monthlyGrossDisplay} monthly gross`}
          tone="primary"
        />
        <View style={{ width: 1, backgroundColor: c.border }} />
        <Stat
          icon="briefcase-outline"
          label="Tenure"
          value={tenure ?? '—'}
          hint={[doj ? `Since ${fmtDate(doj)}` : '', merged.employment_type].filter(Boolean).join('\n') || undefined}
          tone="info"
        />
      </Card>
    </>
  );
}
