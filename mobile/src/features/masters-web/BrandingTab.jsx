/** Web OrgSettingsWorkspace → "Branding & colours": organisation colours, logo, tagline, footer and preview. */
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { errorMessage } from '@/lib/api';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import {
  DEFAULT_ORG_THEME,
  fileToDataUrl,
  isValidHex,
  resetOrgTheme,
  setOrgTheme,
  THEME_PRESETS,
  useOrgTheme,
} from '@/web/features/administration/data/appearance';
import { setBrand, setOrgBrand, useResolvedBrand } from '@/web/features/administration/data/brand-config';
import { masterScreen, useScreenGate } from './access';
import { ColorField } from './ColorField';
import { Body, Panel, SwitchRow, Title } from './parts';

const RADII = [
  { value: 'compact', label: 'Compact' },
  { value: 'regular', label: 'Regular' },
  { value: 'rounded', label: 'Rounded' },
];

/** The default company writes the group-level brand, every other company its own override (as in the web). */
const saveBrand = (orgId, patch) => (orgId === 'ORG-SEEREON' ? setBrand(patch) : setOrgBrand(orgId, patch));

const commit = (r) => {
  if (r.text === r.saved) return;
  r.saved = r.text;
  r.onSave(r.text);
};

/** Saved when the field loses focus (web onBlur) and when the screen closes with unsaved text. */
function SavedField({ initial, onSave, ...props }) {
  const [text, setText] = useState(initial);
  const ref = useRef({ text: initial, saved: initial, onSave });
  useEffect(() => {
    ref.current.onSave = onSave;
  });
  useEffect(() => {
    const r = ref.current;
    return () => commit(r);
  }, []);
  return (
    <Field
      {...props}
      multiline
      value={text}
      onChangeText={(t) => {
        ref.current.text = t;
        setText(t);
      }}
      onBlur={() => commit(ref.current)}
    />
  );
}

function Dots({ preset }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row' }}>
      {[preset.primary, preset.primaryDark, preset.gold].map((colour, i) => (
        <View
          key={i}
          style={{
            width: 18,
            height: 18,
            borderRadius: 9,
            borderWidth: 2,
            borderColor: c.card,
            backgroundColor: colour,
            marginLeft: i ? -5 : 0,
          }}
        />
      ))}
    </View>
  );
}

const safe = (hex, fallback) => (isValidHex(String(hex)) ? hex : fallback);

function Preview({ draft, saved }) {
  const c = useColors();
  const primary = safe(draft.primary, DEFAULT_ORG_THEME.primary);
  const dark = safe(draft.primaryDark, DEFAULT_ORG_THEME.primaryDark);
  const gold = safe(draft.gold, DEFAULT_ORG_THEME.gold);
  return (
    <Panel title="Preview">
      <View
        style={{ flexDirection: 'row', borderWidth: 1, borderColor: c.border, borderRadius: 12, overflow: 'hidden' }}>
        <View style={{ width: 60, backgroundColor: dark, padding: 8, gap: 8 }}>
          {[1, 2, 3, 4].map((i) => (
            <View
              key={i}
              style={{ height: 8, borderRadius: 4, backgroundColor: i === 2 ? gold : 'rgba(255,255,255,0.25)' }}
            />
          ))}
        </View>
        <View style={{ flex: 1, padding: 12, gap: 8, backgroundColor: c.card }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <LinearGradient colors={[primary, dark]} style={{ borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 11 }}>Primary button</Text>
            </LinearGradient>
            <View style={{ borderWidth: 1, borderColor: gold, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
              <Text style={{ color: gold, fontSize: 11 }}>Accent badge</Text>
            </View>
          </View>
          <View style={{ height: 8, width: '75%', borderRadius: 4, backgroundColor: c.border }} />
          <View style={{ height: 8, width: '50%', borderRadius: 4, backgroundColor: c.border }} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 40 }}>
            {[40, 70, 55, 90, 65].map((h, i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: `${h}%`,
                  borderTopLeftRadius: 3,
                  borderTopRightRadius: 3,
                  backgroundColor: i % 2 ? gold : primary,
                }}
              />
            ))}
          </View>
        </View>
      </View>
      {/* The saved (system) colours: with live preview on they follow the colours picked above. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {[
          ['Live: primary', saved.primary],
          ['Live: accent', saved.gold],
        ].map(([label, colour]) => (
          <View
            key={label}
            style={{ borderWidth: 1, borderColor: colour, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Text style={{ color: colour, fontSize: 12, fontWeight: '600' }}>{label}</Text>
          </View>
        ))}
        <LinearGradient
          colors={[saved.primary, saved.primaryDark]}
          style={{ borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 }}>
          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>Live button</Text>
        </LinearGradient>
      </View>
      <Muted style={{ fontSize: 12 }}>
        The badges and button above use the saved company colours — with live preview on they change as you pick colours.
      </Muted>
    </Panel>
  );
}

/** Workspace Settings (colours, logo, notification channels) need Edit on its Master Data screen. */
export const useWorkspaceEdit = () => useScreenGate(masterScreen('workspace-settings')).can('Edit');

export function BrandingTab({ orgId }) {
  const c = useColors();
  const theme = useOrgTheme(orgId);
  const brand = useResolvedBrand(orgId);
  const [draft, setDraft] = useState(theme);
  // Follow the saved palette when it changes.
  const themeKey = `${theme.primary}|${theme.primaryDark}|${theme.gold}|${theme.radius}`;
  const [seenTheme, setSeenTheme] = useState(themeKey);
  if (seenTheme !== themeKey) {
    setSeenTheme(themeKey);
    setDraft(theme);
  }
  const [live, setLive] = useState(true);
  // Web OrgSettings in Master Data: Edit on Workspace Settings (it used to be the Super Admin / Admin role).
  const canEdit = useWorkspaceEdit();

  const update = (patch) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (live && canEdit && [next.primary, next.primaryDark, next.gold].every(isValidHex)) setOrgTheme(orgId, next);
  };
  const save = () => {
    if (![draft.primary, draft.primaryDark, draft.gold].every(isValidHex))
      return Alert.alert('Branding', 'Use 6-digit hex colours, e.g. #0F6B50');
    setOrgTheme(orgId, draft);
    setOrgBrand(orgId, { accent: draft.primary });
    Alert.alert('Branding', 'Brand colours applied to the whole system for this company');
  };
  const reset = () => {
    resetOrgTheme(orgId);
    setDraft(DEFAULT_ORG_THEME);
    setOrgBrand(orgId, { accent: DEFAULT_ORG_THEME.primary });
    Alert.alert('Branding', 'Back to Seereon default colours');
  };
  const upload = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.3, base64: true });
      const a = res.canceled ? null : res.assets?.[0];
      if (!a) return;
      if (a.mimeType && !a.mimeType.startsWith('image/'))
        return Alert.alert('Company logo', 'Choose an image file (PNG, SVG or JPG)');
      // In a browser the picture is shrunk exactly as on the web; the phone picker already hands back a JPEG.
      if (a.file) {
        saveBrand(orgId, { logo: await fileToDataUrl(a.file, 512, 0.9) });
      } else {
        if (!a.base64) return Alert.alert('Company logo', 'Could not read that image');
        const mime = a.base64.startsWith('/9j/') ? 'image/jpeg' : (a.mimeType ?? 'image/jpeg');
        saveBrand(orgId, { logo: `data:${mime};base64,${a.base64}` });
      }
      Alert.alert('Company logo', 'Logo updated everywhere');
    } catch (e) {
      Alert.alert('Company logo', errorMessage(e, 'Could not read that image'));
    }
  };
  const swatch = (label, key, hint) => (
    <ColorField
      label={label}
      hint={hint}
      value={draft[key]}
      disabled={!canEdit}
      darkLevel={key === 'primaryDark' ? 0.3 : key === 'gold' ? 0.78 : 0.7}
      onChange={(v) => update({ [key]: v })}
    />
  );

  return (
    <>
      <Panel
        title="Organisation colours"
        subtitle="Set by the Super Admin / Admin and applied to everyone in this company — buttons, sidebar, highlights, badges, charts and printed reports. Users can personalise fonts and backgrounds, not colours.">
        <SwitchRow label="Live preview" value={live} onChange={setLive} disabled={!canEdit} />
        {swatch('Primary', 'primary', 'Buttons, links, active states')}
        {swatch('Primary (dark)', 'primaryDark', 'Sidebar, gradient end')}
        {swatch('Accent', 'gold', 'Badges, highlights, callouts')}
        <Muted style={{ fontSize: 12, fontWeight: '700' }}>PRESETS</Muted>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {THEME_PRESETS.map((p) => {
            const active =
              draft.primary.toLowerCase() === p.primary.toLowerCase() &&
              draft.gold.toLowerCase() === p.gold.toLowerCase();
            return (
              <Pressable
                key={p.name}
                disabled={!canEdit}
                onPress={() => update({ primary: p.primary, primaryDark: p.primaryDark, gold: p.gold })}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  borderWidth: 1,
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  borderColor: active ? c.primary : c.border,
                  opacity: canEdit ? 1 : 0.5,
                }}>
                <Dots preset={p} />
                <Body>{p.name}</Body>
                {active ? <Body style={{ color: c.primary }}>✓</Body> : null}
              </Pressable>
            );
          })}
        </View>
        <Select
          label="Corner radius"
          value={draft.radius}
          options={RADII}
          onChange={(radius) => (canEdit ? update({ radius }) : null)}
        />
        {/* Web: hidden without Edit. */}
        {canEdit ? <Button title="Apply to the whole system" onPress={save} /> : null}
        {canEdit ? <Button title="Reset to Seereon default" variant="outline" onPress={reset} /> : null}
        {canEdit ? null : (
          <Muted style={{ fontSize: 12 }}>
            Only the Super Admin / Admin can change colours. You can personalise your own font and background from My
            Profile.
          </Muted>
        )}
      </Panel>

      <Card style={{ gap: 12 }}>
        <View style={{ gap: 2 }}>
          <Title>Company logo</Title>
          <Muted style={{ fontSize: 12 }}>
            Shown in the sidebar, letters, payslips and reports. PNG / SVG / JPG, square works best.
          </Muted>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Image
            source={{ uri: brand.logo }}
            accessibilityLabel="logo"
            resizeMode="contain"
            style={{ width: 52, height: 52, borderRadius: 12, backgroundColor: '#FFFFFF' }}
          />
          <View style={{ flex: 1 }}>
            {canEdit ? <Button title="Upload" variant="outline" onPress={upload} /> : null}
          </View>
        </View>
        <SavedField
          key={`tag-${orgId}-${brand.tagline}`}
          label="Tagline"
          initial={brand.tagline ?? ''}
          editable={canEdit}
          onSave={(tagline) => saveBrand(orgId, { tagline })}
        />
        <Muted style={{ fontSize: 12 }}>Printed under the company name on documents.</Muted>
        <SavedField
          key={`foot-${orgId}-${brand.footer}`}
          label="Document footer"
          initial={brand.footer ?? ''}
          editable={canEdit}
          onSave={(footer) => saveBrand(orgId, { footer })}
        />
        <Muted style={{ fontSize: 12 }}>Legal line at the bottom of every generated PDF.</Muted>
      </Card>

      <Preview draft={draft} saved={theme} />
    </>
  );
}
