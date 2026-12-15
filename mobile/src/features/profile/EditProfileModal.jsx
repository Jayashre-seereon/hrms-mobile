import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { getMe } from '@/api/auth';
import { resolveApiUrl } from '@/api/documents';
import { money } from '@/api/payslips';
import { getEmployeeById, getEmployeeDocuments, parseApiError, putEmployeeForm } from '@/api/profile';
import { day, Fields } from '@/features/profile/parts';
import { errorMessage } from '@/lib/api';
import { appendFile } from '@/lib/files';
import { useSession } from '@/store/session';
import { Button, Field, Loading, Muted } from '@/ui/components';
import { DateField, Select } from '@/ui/kit';
import { isNoEmployeeProfile } from '@/ui/NoEmployeeProfile';
import { useColors } from '@/ui/theme';
import {
  cleanInput,
  FIRST_JOB_DATE,
  formatAmount,
  inputProblem,
  lastJobDate,
} from '@/web/features/employees/data/onboardingInputRules';
import {
  acceptOf,
  EDIT_DOCS,
  EDIT_TABS,
  editChanges,
  editProblems,
  editValues,
  educationRows,
  existingDoc,
  fieldMessage,
  fileProblem,
  jobRows,
  maskedHint,
  newPrevBlock,
  PREV_DOCS,
  PREV_FIELDS,
  prevBlocksOf,
  prevChanged,
  prevEntries,
  prevProblems,
  problemSummary,
  recordFromEmployee,
  tabOf,
  uploadHint,
} from '@/web/features/employees/data/profile-fields';

const KEYBOARD = { email: 'email-address', phone: 'phone-pad', url: 'url', year: 'number-pad', amount: 'decimal-pad' };
const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const PLACEHOLDER = { date: 'YYYY-MM-DD' };
/** "YYYY-MM-DD" → a local Date, for the picker's limits. */
const asDate = (iso) => new Date(`${iso}T00:00:00`);
/** The web modal's icons (lucide) → Ionicons. */
const ICONS = {
  user: 'person-outline',
  phone: 'call-outline',
  home: 'home-outline',
  link: 'link-outline',
  briefcase: 'briefcase-outline',
  education: 'school-outline',
  file: 'document-text-outline',
  id: 'card-outline',
  shield: 'shield-checkmark-outline',
  bank: 'library-outline',
  building: 'business-outline',
};

async function openDoc(doc) {
  const url = resolveApiUrl(doc?.view_url);
  if (url) await WebBrowser.openBrowserAsync(url);
}

/** The admin form's green icon tile. */
function IconTile({ icon, size = 36 }) {
  const c = useColors();
  return (
    <LinearGradient
      colors={[c.primary, c.primaryDark]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size / 4, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={ICONS[icon] ?? icon} size={size * 0.45} color="#FFFFFF" />
    </LinearGradient>
  );
}

/** Web SectionTitle: green tile, title and a short description, with an optional action on the right. */
function SectionTitle({ icon, title, desc, right }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <IconTile icon={icon} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{title}</Text>
        {desc ? <Text style={{ color: c.muted, fontSize: 12 }}>{desc}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** One document: the file on record (open it), a newly picked one, or "Upload". */
function DocRow({ label, hint, picked, existing, readOnly, error, onPick, onClear }) {
  const c = useColors();
  const sub = picked ? 'Selected · saved with your changes' : readOnly ? 'Issued by HR' : existing ? 'Uploaded' : hint;
  const name = picked?.name ?? existing?.file_name;
  return (
    <View style={{ gap: 4 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          borderWidth: 1,
          borderStyle: 'dashed',
          borderColor: error ? c.danger : c.border,
          borderRadius: 12,
          padding: 10,
          backgroundColor: c.card,
        }}>
        <Ionicons name={readOnly ? 'lock-closed-outline' : 'document-outline'} size={18} color={c.muted} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }} numberOfLines={1}>
            {label}
          </Text>
          <Text style={{ color: c.muted, fontSize: 12 }} numberOfLines={1}>
            {name ? `${name} · ${sub}` : sub}
          </Text>
        </View>
        {existing && !picked ? (
          <Pressable onPress={() => openDoc(existing)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`View ${label}`}>
            <Ionicons name="eye-outline" size={20} color={c.text} />
          </Pressable>
        ) : null}
        {picked ? (
          <Pressable onPress={onClear} hitSlop={8} accessibilityRole="button" accessibilityLabel="Remove the selected file">
            <Ionicons name="close" size={20} color={c.text} />
          </Pressable>
        ) : null}
        {!readOnly ? (
          <Pressable onPress={onPick} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Upload ${label}`}>
            <Ionicons name="cloud-upload-outline" size={20} color={c.text} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={{ color: c.danger, fontSize: 13 }}>{error}</Text> : null}
    </View>
  );
}

/** A white card around one section, so each group of fields reads as one block. */
function Block({ children, style }) {
  const c = useColors();
  return (
    <View
      style={[{ gap: 14, borderWidth: 1, borderColor: c.border, borderRadius: 14, padding: 14, backgroundColor: c.card }, style]}>
      {children}
    </View>
  );
}

/**
 * The web modal's tab strip: icon + label, the active tab underlined in green, a lock on Job & Role, a red dot on a
 * tab with errors. The active tab is scrolled into view, also when a failed save jumps to another tab.
 */
function Tabs({ value, onChange, bad }) {
  const c = useColors();
  const scroller = useRef(null);
  const spots = useRef({});
  useEffect(() => {
    const x = spots.current[value];
    if (x !== undefined) scroller.current?.scrollTo({ x: Math.max(0, x - 40), animated: true });
  }, [value]);
  return (
    <View style={{ backgroundColor: c.mutedBg, borderBottomWidth: 1, borderColor: c.border }}>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 4, paddingHorizontal: 12, paddingTop: 10 }}>
        {EDIT_TABS.map((t) => {
          const active = t.id === value;
          return (
            <Pressable
              key={t.id}
              onLayout={(e) => {
                spots.current[t.id] = e.nativeEvent.layout.x;
              }}
              onPress={() => onChange(t.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 9,
                borderTopLeftRadius: 8,
                borderTopRightRadius: 8,
                borderBottomWidth: 2,
                borderBottomColor: active ? c.primary : 'transparent',
                backgroundColor: active ? c.card : 'transparent',
              }}>
              <Ionicons name={ICONS[t.icon] ?? 'document-text-outline'} size={16} color={active ? c.text : c.muted} />
              <Text style={{ color: active ? c.text : c.muted, fontSize: 13.5, fontWeight: active ? '700' : '500' }}>
                {t.label}
              </Text>
              {t.readOnly ? <Ionicons name="lock-closed-outline" size={12} color={c.muted} /> : null}
              {bad.has(t.id) ? (
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.danger }} accessibilityLabel="has errors" />
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/**
 * `wide` (tablet): short boxes sit two to a row. `dirtyRef` tells the popup there are unsaved changes, so closing it
 * asks first; `onCancel` is that guarded close, `onClose` closes at once (after a save).
 */
function EditForm({ employeeId, record, startTab, wide, dirtyRef, onCancel, onClose }) {
  const c = useColors();
  const qc = useQueryClient();
  const refreshMe = useSession((s) => s.refreshMe);
  const [before] = useState(() => editValues(record));
  const [form, setForm] = useState(before);
  const [prevBefore] = useState(() => prevBlocksOf(record));
  const [prev, setPrev] = useState(() => prevBefore.map((b) => ({ ...b, ctc: formatAmount(b.ctc) })));
  const [files, setFiles] = useState({}); // document key, or "<block uid>:<type>" → picked asset
  const [errors, setErrors] = useState({});
  const [general, setGeneral] = useState('');
  const [tab, setTab] = useState(EDIT_TABS.some((t) => t.id === startTab) ? startTab : 'personal');

  const clearError = (key) => setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
  const set = (field, raw) => {
    setForm((v) => ({ ...v, [field.key]: field.rule ? cleanInput(field.rule, raw) : raw }));
    clearError(field.key);
  };
  const setBlock = (uid, i, key, raw) => {
    const value = cleanInput(`prev1_${key}`, raw);
    setPrev((list) => list.map((b) => (b.uid === uid ? { ...b, [key]: value } : b)));
    clearError(`prev${i + 1}_${key}`);
  };
  const removeBlock = (uid) => {
    setPrev((list) => list.filter((b) => b.uid !== uid));
    setFiles((all) => Object.fromEntries(Object.entries(all).filter(([k]) => !k.startsWith(`${uid}:`))));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith('prev'))));
  };
  const pick = async (fileKey, docKey, errorKey) => {
    const res = await DocumentPicker.getDocumentAsync({
      type: acceptOf(docKey).map((x) => MIME[x]),
      copyToCacheDirectory: true,
    });
    const a = res.canceled ? null : res.assets?.[0];
    if (!a) return;
    const problem = fileProblem(docKey, a.name, a.size ?? 0);
    if (problem) {
      setErrors((e) => ({ ...e, [errorKey]: problem }));
      return;
    }
    setFiles((all) => ({ ...all, [fileKey]: { uri: a.uri, name: a.name, mimeType: a.mimeType, file: a.file } }));
    clearError(errorKey);
  };
  const unpick = (fileKey) => setFiles((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== fileKey)));

  const changes = editChanges(before, form);
  const prevFiles = Object.keys(files).filter((k) => k.includes(':'));
  const prevDirty = prevChanged(prevBefore, prev, prevFiles.length > 0);
  const dirty = Object.keys(changes).length > 0 || Object.keys(files).length > 0 || prevDirty;
  // Changed boxes, picked files, and the previous-employment list as one change when its text changed.
  const changeCount =
    Object.keys(changes).length + Object.keys(files).length + (prevChanged(prevBefore, prev) ? 1 : 0);
  useEffect(() => {
    dirtyRef.current = dirty;
    return () => {
      dirtyRef.current = false;
    };
  }, [dirty, dirtyRef]);
  const badTabs = new Set(
    Object.entries(errors)
      .filter(([, m]) => m)
      .map(([k]) => tabOf(k)),
  );

  const showErrors = (found, message) => {
    setErrors(found);
    setGeneral(message);
    const first = Object.keys(found).find((k) => found[k]);
    if (first && tabOf(first)) setTab(tabOf(first));
  };

  const save = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      Object.entries(changes).forEach(([k, v]) => fd.append(k, v));
      Object.entries(files).forEach(([k, a]) => !k.includes(':') && appendFile(fd, k, a));
      if (prevDirty) {
        prevEntries(prev).forEach(([k, v]) => fd.append(k, v));
        prev.forEach((b, i) =>
          PREV_DOCS.forEach(([type]) => {
            const a = files[`${b.uid}:${type}`];
            if (a) appendFile(fd, `prev${i + 1}_${type}`, a);
          }),
        );
      }
      return putEmployeeForm(employeeId, fd);
    },
    onMutate: () => setGeneral(''),
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: ['me'] }), refreshMe().catch(() => {})]);
      Alert.alert('Edit Profile', 'Profile updated');
      onClose();
    },
    onError: (err) => {
      const { fields, general: message } = parseApiError(err);
      const shown = {};
      const other = [message];
      Object.entries(fields).forEach(([k, m]) => {
        if (tabOf(k)) shown[k] = fieldMessage(k, m);
        else other.push(m);
      });
      const n = Object.keys(shown).length;
      const text = other.filter(Boolean).join(' ');
      showErrors(
        shown,
        text || (n ? `Check the highlighted field${n > 1 ? 's' : ''}.` : errorMessage(err, 'Could not save your changes.')),
      );
    },
  });
  // The HR Add / Edit Employee form's checks on save: required boxes, ID / bank formats, date of birth, typing rules.
  const onSave = () => {
    const found = { ...editProblems(before, form, inputProblem, record), ...prevProblems(prev) };
    if (Object.keys(found).length) showErrors(found, problemSummary(found));
    else save.mutate();
  };

  // On a tablet the short boxes go two to a row; addresses, notes and `wide` boxes keep the full row.
  const half = (field) => wide && !field.wide && field.kind !== 'address' && field.kind !== 'note';
  const cell = (field, child) => (
    <View key={field.key} style={half(field) ? { width: '48%' } : { width: '100%' }}>
      {child}
    </View>
  );

  const control = (field) => cell(field, box(field));
  const box = (field) => {
    const value = form[field.key];
    const label = field.label + (field.required ? ' *' : '');
    if (field.readOnly) return <Field label={field.label} value={value} editable={false} />;
    if (field.kind === 'choice')
      return (
        <Select
          label={label}
          value={value}
          options={[{ value: '', label: field.required ? 'Select' : 'Not set' }, ...field.options]}
          onChange={(v) => set(field, v)}
          error={errors[field.key]}
          editIcon
        />
      );
    // Dates use the phone's date picker instead of typing YYYY-MM-DD.
    if (field.kind === 'date')
      return (
        <DateField label={label} value={value} onChange={(v) => set(field, v)} error={errors[field.key]} editIcon />
      );
    const plain = ['email', 'url'].includes(field.kind) || field.numeric || field.upper;
    const masked = field.sensitive ? maskedHint(record, field.key) : '';
    return (
      <View style={{ gap: 6 }}>
        <Field
          label={field.label + (field.required ? ' *' : '')}
          value={value}
          onChangeText={(v) => set(field, v)}
          error={errors[field.key]}
          placeholder={masked ? `${masked} · type a new one to change it` : PLACEHOLDER[field.kind]}
          keyboardType={field.numeric ? 'number-pad' : (KEYBOARD[field.kind] ?? 'default')}
          autoCapitalize={field.upper ? 'characters' : plain ? 'none' : 'sentences'}
          autoCorrect={false}
          maxLength={field.max}
          multiline={field.kind === 'address' || field.kind === 'note'}
          editIcon
        />
        {field.sameAs ? (
          <Pressable onPress={() => set(field, form[field.sameAs.key])} hitSlop={6} style={{ alignSelf: 'flex-start' }}>
            <Text style={{ color: c.muted, fontSize: 13, textDecorationLine: 'underline' }}>{field.sameAs.label}</Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  const rows = { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 };

  const sectionView = (section) => (
    <Block key={section.title}>
      <SectionTitle icon={section.icon} title={section.title} desc={section.desc} />
      <View style={rows}>
        {section.fields.filter((x) => !x.readOnly || String(form[x.key] ?? '').trim()).map(control)}
      </View>
    </Block>
  );

  const docsView = (key, keys, title, desc) => {
    const shown = keys.filter((k) => !EDIT_DOCS[k].readOnly || existingDoc(record, k));
    if (!shown.length) return null;
    return (
      <Block key={key} style={{ gap: 10 }}>
        <SectionTitle icon="file" title={title} desc={desc} />
        {shown.map((k) => (
          <DocRow
            key={k}
            label={EDIT_DOCS[k].label}
            hint={uploadHint(k)}
            picked={files[k]}
            existing={existingDoc(record, k)}
            readOnly={EDIT_DOCS[k].readOnly}
            error={errors[k]}
            onPick={() => pick(k, k, k)}
            onClear={() => unpick(k)}
          />
        ))}
      </Block>
    );
  };

  const previousView = () => (
    <Block key="previous">
      <SectionTitle
        icon="briefcase"
        title="Previous Employment"
        desc="History, tenure and supporting documents"
        right={
          <Button
            title="Add Employer"
            icon="add"
            size="sm"
            variant="outline"
            onPress={() => setPrev((list) => [...list, newPrevBlock()])}
          />
        }
      />
      {!prev.length ? <Muted>No previous employment added.</Muted> : null}
      {prev.map((b, i) => (
        <View
          key={b.uid}
          style={{
            gap: 14,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: 12,
            padding: 12,
            backgroundColor: c.background,
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{`Employer #${i + 1}`}</Text>
            <Button title="Remove" icon="trash-outline" size="sm" variant="outline" onPress={() => removeBlock(b.uid)} />
          </View>
          <View style={rows}>
            {PREV_FIELDS.map((x) => (
              // From and To share a row; on a tablet everything but the reason does.
              <View key={x.key} style={{ width: x.kind === 'date' || (wide && x.key !== 'reason') ? '48%' : '100%' }}>
                {x.kind === 'date' ? (
                  // Full days from 1950 up to yesterday, as in the HR form; an older month-only value shows as a day.
                  <DateField
                    label={x.label + (x.required ? ' *' : '')}
                    value={b[x.key]}
                    onChange={(v) => setBlock(b.uid, i, x.key, v)}
                    error={errors[`prev${i + 1}_${x.key}`]}
                    minimumDate={asDate(FIRST_JOB_DATE)}
                    maximumDate={asDate(lastJobDate())}
                    clearable={!x.required}
                    editIcon
                  />
                ) : (
                  <Field
                    label={x.label + (x.required ? ' *' : '')}
                    value={b[x.key]}
                    onChangeText={(v) => setBlock(b.uid, i, x.key, v)}
                    error={errors[`prev${i + 1}_${x.key}`]}
                    placeholder={PLACEHOLDER[x.kind]}
                    keyboardType={KEYBOARD[x.kind] ?? 'default'}
                    editIcon
                  />
                )}
              </View>
            ))}
          </View>
          <Muted style={{ fontSize: 12, fontWeight: '600' }}>DOCUMENTS</Muted>
          {PREV_DOCS.map(([type, label]) => (
            <DocRow
              key={type}
              label={label}
              hint={uploadHint(type)}
              picked={files[`${b.uid}:${type}`]}
              existing={b.docs[type]}
              error={errors[`prev${i + 1}_${type}`]}
              onPick={() => pick(`${b.uid}:${type}`, type, `prev${i + 1}_${type}`)}
              onClear={() => unpick(`${b.uid}:${type}`)}
            />
          ))}
        </View>
      ))}
    </Block>
  );

  // Education is kept by HR (several rows, as on the HR form); shown here locked, like Job & Role.
  const educationView = () => {
    const rows = educationRows(record);
    return (
      <Block key="education">
        <SectionTitle
          icon="education"
          title="Education"
          desc="Kept by HR. If something is wrong, raise a Helpdesk ticket."
        />
        {!rows.length ? <Muted>No education on record.</Muted> : null}
        {rows.map((items, i) => (
          <View
            key={i}
            style={{ gap: 10, borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 12, backgroundColor: c.background }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{`Education #${i + 1}`}</Text>
              <Ionicons name="lock-closed-outline" size={13} color={c.muted} />
            </View>
            <Fields items={items} />
          </View>
        ))}
      </Block>
    );
  };

  const current = EDIT_TABS.find((t) => t.id === tab);
  const blocks = [
    current.readOnly ? (
      <Block key="job" style={{ gap: 10 }}>
        <SectionTitle
          icon="building"
          title="Placement & Role"
          desc="Kept by HR. If something is wrong, raise a Helpdesk ticket."
        />
        <Fields items={jobRows(record, { day, money })} />
      </Block>
    ) : null,
    current.previous ? previousView() : null,
    current.education ? educationView() : null,
    ...(current.sections ?? []).map(sectionView),
    current.id === 'legal'
      ? docsView('docs', current.docs, 'Document Uploads', 'PDF, JPG or PNG up to 5 MB; photo and signature up to 2 MB')
      : null,
    current.id === 'bank' ? docsView('docs', current.docs, 'Verification', 'Proof of the salary account') : null,
  ].filter(Boolean);

  return (
    <>
      <Tabs value={tab} onChange={setTab} bad={badTabs} />
      <ScrollView
        key={tab}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled">
        {blocks}
      </ScrollView>
      <View style={{ backgroundColor: c.mutedBg, borderTopWidth: 1, borderColor: c.border, padding: 12, gap: 10 }}>
        <Text style={{ color: general ? c.danger : c.muted, fontSize: 13 }}>
          {general ||
            (changeCount
              ? `${changeCount} unsaved change${changeCount > 1 ? 's' : ''} · saved to your record when you tap Save`
              : 'No changes yet. Everything except Job & Role can be edited.')}
        </Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button title="Cancel" variant="outline" disabled={save.isPending} onPress={onCancel} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Save Changes" onPress={onSave} loading={save.isPending} disabled={!dirty} />
          </View>
        </View>
      </View>
    </>
  );
}

/**
 * My Profile → Edit Profile (web EditProfileDialog): the admin "Add / Edit Employee" form as a popup on the
 * employee's own record — same tabs, sections and fields. Like the HR edit it loads the record by id (GET
 * /employees/{id} + /documents: every field prefilled, ID numbers included) and saves what changed at once with PUT
 * /employees/{id}/form. Everything but Job & Role can be changed. `tab` picks the tab it opens on.
 */
export function EditProfileModal({ open, tab, onClose }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const wide = width >= 768;
  const knownId = useSession((s) => s.me?.employee_id);
  const q = useQuery({
    queryKey: ['me', 'record', 'edit'],
    queryFn: async () => {
      const id = knownId || (await getMe())?.employee_id;
      if (!id) throw Object.assign(new Error('No employee record'), { response: { status: 404 } });
      const [detail, docs] = await Promise.all([getEmployeeById(id), getEmployeeDocuments(id)]);
      return { id, record: recordFromEmployee(detail, docs) };
    },
    enabled: open,
    gcTime: 0,
    staleTime: 0,
  });
  // Set by the form while it has unsaved changes: closing then asks before throwing them away.
  const dirtyRef = useRef(false);
  const requestClose = () => {
    if (!dirtyRef.current) return onClose();
    Alert.alert('Discard changes?', 'Your changes have not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onClose },
    ]);
  };
  return (
    <Modal visible={open} transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={requestClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: '#0009',
          justifyContent: wide ? 'center' : 'flex-end',
          alignItems: 'center',
          padding: wide ? 24 : 0,
        }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ width: '100%', maxWidth: 1024, height: wide ? '92%' : '95%' }}>
          <View
            style={{
              flex: 1,
              backgroundColor: c.background,
              overflow: 'hidden',
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              borderBottomLeftRadius: wide ? 20 : 0,
              borderBottomRightRadius: wide ? 20 : 0,
            }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 16,
                borderBottomWidth: 1,
                borderColor: c.border,
                backgroundColor: c.card,
              }}>
              <IconTile icon="create-outline" size={44} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontSize: 19, fontWeight: '800' }}>Edit Profile</Text>
                <Text style={{ color: c.muted, fontSize: 12.5 }}>Personal, ID and bank details and documents</Text>
              </View>
              <Pressable onPress={requestClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
                <Ionicons name="close" size={22} color={c.muted} />
              </Pressable>
            </View>
            {!open ? null : q.isLoading ? (
              <Loading />
            ) : q.error?.response?.status === 404 || isNoEmployeeProfile(q.error) ? (
              <View style={{ padding: 16 }}>
                <Muted>
                  Your account is not linked to an employee record yet, so there is nothing to edit. Please contact HR.
                </Muted>
              </View>
            ) : !q.data ? (
              <View style={{ padding: 16, gap: 12 }}>
                <Muted>{errorMessage(q.error, 'Could not load your details.')}</Muted>
                <Button title="Try again" variant="outline" onPress={() => q.refetch()} />
              </View>
            ) : (
              <EditForm
                key={q.dataUpdatedAt}
                employeeId={q.data.id}
                record={q.data.record}
                startTab={tab}
                wide={wide}
                dirtyRef={dirtyRef}
                onCancel={requestClose}
                onClose={onClose}
              />
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
