/**
 * Port of web Step 1 · Job posts (PostingsWorkspace): search, status filter with counts, every opening with its
 * applicants ("N new" = still Applied), inline status change, "View applicants" (the job's own applicants page) and
 * the row menu (career link, application form, JD). The round + button creates a job.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Platform, Share, Text, View } from 'react-native';
import { pickAttachments } from '@/features/ops/files';
import { Heading, Wrap } from '@/features/ops/parts';
import { errorMessage } from '@/lib/api';
import { saveText } from '@/lib/files';
import { Button, Card, Muted } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Badge, Fab, MenuRow, Page } from '@/ui/kit';
import { ListToolbar } from '@/ui/ListToolbar';
import { IconAction } from '@/ui/RowActions';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { updateJobPost, useApplicants, useScopedJobPosts } from '@/web/features/recruitment/data/recruitment-engine';
import { CreateJobSheet } from './CreateJobSheet';
import { inr, MONO, PillPicker, POST_STATUSES, postStatus, priorityTone, range, statusTone } from './shared';

const JD_FILE = /\.(pdf|docx?)$/i;

/** Escapes HR-typed text before it is written into the downloadable HTML form (a title like "<script>" ran as code). */
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
/** The web's downloadable application form for one job post. */
function applicationFormHtml(raw) {
  const p = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === 'string' ? esc(v) : v]));
  return `<!doctype html><html><head><meta charset="utf-8"><title>${p.title} — Application Form</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 20px;color:#14261f}
h1{margin-bottom:4px}label{display:block;margin:14px 0 4px;font-size:13px;font-weight:600}
input,textarea{width:100%;padding:8px;border:1px solid #ccd;border-radius:8px}
.meta{color:#5a6b64;font-size:13px}</style></head><body>
<h1>${p.title}</h1>
<p class="meta">${p.jobType} · ${p.location}${p.branch ? ' · ' + p.branch : ''} · ${p.positions} position(s) · Priority: ${p.priority}</p>
<p class="meta">Experience ${p.minExp}-${p.maxExp} yrs · Salary ${p.minSalary}-${p.maxSalary} · Apply before ${p.deadline}</p>
<p>${p.description}</p>
<p class="meta"><strong>Required skills:</strong> ${p.skills}</p>
<hr/>
<form><label>Full Name</label><input/><label>Email</label><input type="email"/><label>Phone</label><input/>
<label>Current Company</label><input/><label>Total Experience</label><input/>
<label>Current CTC</label><input/><label>Expected CTC</label><input/>
<label>Skills</label><textarea rows="3"></textarea><label>Cover Note</label><textarea rows="4"></textarea>
<p><button type="submit">Submit Application</button></p></form></body></html>`;
}

async function copyLink(p) {
  try {
    if (Platform.OS === 'web') {
      await navigator.clipboard.writeText(p.portalUrl);
      Alert.alert('Career link', 'Career portal link copied');
    } else {
      // No clipboard module in this build: the share sheet has "Copy".
      await Share.share({ message: p.portalUrl, url: p.portalUrl });
    }
  } catch {
    Alert.alert('Career link', 'Could not copy the link');
  }
}

async function downloadForm(p) {
  try {
    await saveText(applicationFormHtml(p), `${p.id}-application-form.html`, 'text/html');
    if (Platform.OS === 'web') Alert.alert('Application form', 'Application form downloaded');
  } catch (e) {
    Alert.alert('Application form', errorMessage(e, 'The form could not be saved.'));
  }
}

async function uploadJd(p) {
  const name = (await pickAttachments())[0];
  if (!name) return;
  if (!JD_FILE.test(name)) {
    Alert.alert('Job description', 'Attach the JD as a PDF or DOCX file.');
    return;
  }
  updateJobPost(p.id, { jdFile: name });
  Alert.alert('Job description', `JD ${name} attached to ${p.id}`);
}

function PostCard({ p, list, onMenu, onApplicants }) {
  const c = useColors();
  const fresh = list.filter((a) => a.stage === 'Applied').length;
  const st = postStatus(p);
  const exp = range(p.minExp, p.maxExp);
  return (
    <Card style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700', fontFamily: MONO, flex: 1 }}>
          {p.id}
        </Text>
        {p.priority ? <Badge label={p.priority} tone={priorityTone(p.priority)} /> : null}
      </View>
      <Heading style={{ fontSize: 16 }}>{p.title}</Heading>
      <Muted style={{ fontSize: 12.5 }}>
        {[p.department, p.grade && `Grade ${p.grade}`].filter(Boolean).join(' · ') || '—'}
      </Muted>
      <Muted style={{ fontSize: 12.5 }}>{[p.jobType, p.location, p.branch].filter(Boolean).join(' · ')}</Muted>
      <Muted style={{ fontSize: 12.5 }}>
        Positions: {p.positions || '—'} · Experience: {exp}
        {exp !== '—' ? ' yrs' : ''}
      </Muted>
      <Muted style={{ fontSize: 12.5 }}>
        Salary: {range(p.minSalary, p.maxSalary, inr)} · Deadline: {p.deadline || '—'}
      </Muted>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name="people-outline" size={15} color={c.muted} />
        <Text style={{ color: c.text, fontWeight: '700' }}>{list.length}</Text>
        <Muted style={{ fontSize: 12.5 }}>applicant{list.length === 1 ? '' : 's'}</Muted>
        {fresh > 0 ? <Badge label={`${fresh} new`} tone="primary" /> : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4, marginRight: -9 }}>
        <View style={{ flex: 1, alignItems: 'flex-start' }}>
          <PillPicker
            label={`Status of ${p.id}: ${st}`}
            title={`Status · ${p.title}`}
            value={st}
            tone={statusTone(st)}
            options={POST_STATUSES}
            onChange={(v) => {
              updateJobPost(p.id, { status: v });
              Alert.alert('Job posts', `${p.title} is now ${v.toLowerCase()}`);
            }}
          />
        </View>
        <Button size="sm" icon="people-outline" title="View applicants" onPress={onApplicants} />
        <IconAction icon="ellipsis-horizontal" label={`More actions for ${p.id}`} onPress={onMenu} />
      </View>
    </Card>
  );
}

/** `intro`: drawn above the list (the screen's banner / description). */
export function Postings({ intro }) {
  const c = useColors();
  const router = useRouter();
  const me = useCurrentUser();
  const rows = useScopedJobPosts();
  const applicants = useApplicants();
  const [creating, setCreating] = useState(false);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [menu, setMenu] = useState(null);

  const filtered = useMemo(
    () =>
      rows.filter(
        (p) =>
          (status === 'all' || postStatus(p) === status) &&
          (!q ||
            [p.id, p.title, p.department, p.location, p.jobType].join(' ').toLowerCase().includes(q.toLowerCase())),
      ),
    [rows, q, status],
  );
  const countOf = (st) => (st === 'all' ? rows.length : rows.filter((p) => postStatus(p) === st).length);
  const applicantsOf = (id) => applicants.filter((a) => a.jobId === id && a.stage !== 'Rejected');
  const openApplicants = (p) => router.push(`/admin/recruitment/candidates/${encodeURIComponent(p.id)}`);
  const pick = (fn) => () => {
    const p = menu;
    setMenu(null);
    fn(p);
  };

  return (
    <View style={{ flex: 1 }}>
      <Page fab>
        {intro}
        <ListToolbar
          icon="briefcase-outline"
          label="Step 1 · Job posts"
          note="Create an opening, then open its applicants from the row."
          total={rows.length}
          shown={filtered.length}
          search={q}
          onSearch={setQ}
          placeholder="Search job ID, title, department, location…"
        />
        <ChipRow
          value={status}
          onChange={setStatus}
          options={['all', ...POST_STATUSES].map((st) => ({
            value: st,
            label: `${st === 'all' ? 'All' : st} (${countOf(st)})`,
          }))}
        />
        {filtered.length === 0 ? (
          <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
            {rows.length === 0 ? (
              <>
                <Ionicons name="briefcase-outline" size={30} color={c.muted} />
                <Muted>No job posts yet — create the first opening.</Muted>
                <Wrap>
                  <Button size="sm" icon="add" title="Create job" onPress={() => setCreating(true)} />
                </Wrap>
              </>
            ) : (
              <Muted>No job posts match this filter.</Muted>
            )}
          </Card>
        ) : null}
        {filtered.map((p) => (
          <PostCard
            key={p.id}
            p={p}
            list={applicantsOf(p.id)}
            onMenu={() => setMenu(p)}
            onApplicants={() => openApplicants(p)}
          />
        ))}
      </Page>
      <Fab label="Create job" onPress={() => setCreating(true)} />

      <Sheet
        visible={menu !== null}
        title={menu ? `${menu.id} · ${menu.title}` : ''}
        closeLabel="Close"
        onClose={() => setMenu(null)}>
        {menu ? (
          <View>
            <MenuRow icon="link-outline" label="Copy career link" hint={menu.portalUrl} onPress={pick(copyLink)} />
            <MenuRow icon="download-outline" label="Download application form" onPress={pick(downloadForm)} />
            <MenuRow
              icon="cloud-upload-outline"
              label={menu.jdFile ? `Replace JD (${menu.jdFile})` : 'Upload JD'}
              hint="PDF / DOCX"
              onPress={pick(uploadJd)}
            />
          </View>
        ) : null}
      </Sheet>
      <CreateJobSheet visible={creating} onClose={() => setCreating(false)} rows={rows} me={me} />
    </View>
  );
}
