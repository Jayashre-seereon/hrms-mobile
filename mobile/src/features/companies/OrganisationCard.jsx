import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { resolveApiUrl } from '@/api/documents';
import { getOrganisation } from '@/api/admin/organisation';
import { Button, Card, Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** The root organisation above the company list (web TenantStructure "root organisation profile" card). */
export function OrganisationCard({ companies, branches, employees }) {
  const c = useColors();
  const router = useRouter();
  const org = useQuery({ queryKey: ['admin', 'organisation'], queryFn: getOrganisation });
  const [failed, setFailed] = useState(false);
  const o = org.data ?? {};
  const logo = resolveApiUrl(o.logo_url);
  const gstin = o.gstin || o.gst_no;
  const openSite = () => {
    const url = /^https?:\/\//i.test(o.website) ? o.website : `https://${o.website}`;
    WebBrowser.openBrowserAsync(url).catch(() => {});
  };
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 12,
            backgroundColor: c.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}>
          {logo && !failed ? (
            <Image
              source={{ uri: logo }}
              onError={() => setFailed(true)}
              resizeMode="contain"
              style={{ width: 44, height: 44 }}
            />
          ) : (
            <Ionicons name="git-network-outline" size={24} color={c.primary} />
          )}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.text, fontWeight: '800', fontSize: 17 }}>{o.name || 'Organisation'}</Text>
          {o.legal_name ? <Muted style={{ fontSize: 12 }}>{o.legal_name}</Muted> : null}
        </View>
      </View>
      <Muted style={{ fontSize: 12.5 }}>
        {[
          plural(companies, 'Company', 'Companies'),
          plural(branches, 'Branch', 'Branches'),
          plural(employees, 'Employee', 'Employees'),
          gstin ? `GSTIN: ${gstin}` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </Muted>
      {o.website ? (
        <Pressable onPress={openSite} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="globe-outline" size={15} color={c.primary} />
          <Text style={{ color: c.primary, fontWeight: '600', fontSize: 13 }}>Website</Text>
        </Pressable>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Button
          size="sm"
          icon="create-outline"
          title="Edit Organisation"
          variant="outline"
          onPress={() => router.push('/admin/organisation')}
        />
        <Button size="sm" icon="add" title="Add Company" onPress={() => router.push('/admin/companies/form')} />
      </View>
    </Card>
  );
}
