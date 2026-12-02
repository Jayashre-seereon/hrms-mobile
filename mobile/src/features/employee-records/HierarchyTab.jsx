/**
 * Web HierarchyTab: the reporting lines card (server), then either "My reporting line" or, for HR / admin / CXO roles
 * looking at somebody else, the full organisation chart (drawn as an indented, collapsible tree).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { getReportingLines } from '@/api/admin/roles';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { Button, Card, ErrorText, Loading, Muted, Row } from '@/ui/components';
import { initials } from '@/ui/format';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { allUsers, useCurrentUser, userById } from '@/web/features/auth/data/auth-session';
import { findEmployee, useDirectory } from '@/web/features/employees/data/employee-directory';
import { hodOfDepartment, useDepartments } from '@/web/features/organization/data/dept-data';
import { useHrPartnerMap } from '@/web/features/organization/data/hr-partner';
import { useManagerMap } from '@/web/features/organization/data/manager-data';
import { buildOrgTree, pathToNode, visibleContactIds } from '@/web/features/organization/data/org-hierarchy';
import { Heading } from './parts';

const FULL_CHART_ROLES = ['SuperAdmin', 'Admin', 'CEO', 'COO', 'CFO', 'CTO', 'CHRO', 'HR'];

function ReportingLinesCard({ employee }) {
  const router = useRouter();
  const { isAdmin, can } = useAccess();
  const canEdit = isAdmin || can('role.manage');
  const q = useQuery({
    queryKey: ['admin', 'reporting-lines', employee.id],
    queryFn: () => getReportingLines(String(employee.id)),
  });
  const d = q.data;
  const nameOf = (p, id, none) => p?.name ?? (id ? 'Assigned' : none);
  return (
    <>
      <Heading right={<Badge label={employee.designation || employee.role || 'Employee'} tone="muted" />}>
        Reporting Hierarchy Engine
      </Heading>
      <Card style={{ gap: 6 }}>
        <Muted style={{ fontSize: 12 }}>
          Configure direct reporting lines and functional leadership for approval routing and reviews.
        </Muted>
        {q.isLoading ? <Loading /> : null}
        {q.error ? <ErrorText>{errorMessage(q.error, 'Could not load the reporting lines.')}</ErrorText> : null}
        {d ? (
          <>
            <Row
              label="Direct Reporting Manager"
              value={nameOf(d.direct_manager, d.direct_manager_id, 'No manager assigned')}
            />
            <Muted style={{ fontSize: 12 }}>
              First level of approval for leave, attendance regularization, and appraisals.
            </Muted>
            <Row
              label="Functional / Secondary Manager"
              value={nameOf(d.functional_manager, d.functional_manager_id, 'No functional manager assigned')}
            />
            <Muted style={{ fontSize: 12 }}>
              Secondary supervisor for matrix reporting, project feedback, or department oversight.
            </Muted>
          </>
        ) : null}
        <Button
          title={canEdit ? 'Edit reporting lines' : 'View reporting lines'}
          variant="outline"
          onPress={() =>
            router.push({
              pathname: '/admin/employees/reporting',
              params: { id: String(employee.id), name: employee.name },
            })
          }
        />
      </Card>
    </>
  );
}

function Avatar({ name, size = 34 }) {
  const c = useColors();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: c.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ color: c.primaryText, fontSize: 11, fontWeight: '700' }}>{initials(name ?? '')}</Text>
    </View>
  );
}

const resolvePerson = (id) => (id ? (userById(id) ?? findEmployee(id) ?? null) : null);

/** The people above, following the manager of each, stopping at a repeat. */
function walkUp(from, managerOf) {
  const out = [];
  let cur = managerOf(from);
  const seen = new Set([from]);
  while (cur && !seen.has(cur)) {
    const p = resolvePerson(cur);
    if (!p) break;
    out.push(p);
    seen.add(cur);
    cur = managerOf(cur);
  }
  return out;
}

function PersonCard({ person: p, label }) {
  const c = useColors();
  return (
    <Card style={{ gap: 8 }}>
      <Muted style={{ fontSize: 11, fontWeight: '700', textTransform: 'uppercase' }}>{label}</Muted>
      {p ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Avatar name={p.name} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: '700' }}>{p.name}</Text>
            <Muted style={{ fontSize: 12 }}>
              {p.designation || p.role} · {p.dept}
            </Muted>
            {p.email ? <Muted style={{ fontSize: 12 }}>{p.email}</Muted> : null}
            {p.phone ? <Muted style={{ fontSize: 12 }}>{p.phone}</Muted> : null}
          </View>
        </View>
      ) : (
        <Muted style={{ fontSize: 12 }}>Not assigned</Muted>
      )}
    </Card>
  );
}

function MyReportingLine({ employee }) {
  const c = useColors();
  const map = useManagerMap();
  const partners = useHrPartnerMap();
  const managerOf = (id) => map[id] ?? userById(id)?.managerId ?? null;
  // Tap upward: the focused person's card shows whom they report to, all the way to the top.
  const [focusId, setFocusId] = useState(employee.id);
  const chainUp = walkUp(focusId, managerOf);
  const trail = [];
  {
    let cur = employee.id;
    const seen = new Set();
    while (cur && cur !== focusId && !seen.has(cur)) {
      const p = resolvePerson(cur);
      if (!p) break;
      trail.push(p);
      seen.add(cur);
      cur = managerOf(cur);
    }
  }
  const focus = focusId === employee.id ? employee : resolvePerson(focusId);
  const manager = resolvePerson(managerOf(employee.id));
  useDepartments();
  // The department master is the HOD source every approval uses.
  const masterHod = hodOfDepartment(employee.dept, employee.orgId);
  const hod =
    (masterHod && masterHod.id !== employee.id ? masterHod : null) ??
    allUsers().find(
      (u) => u.role === 'HOD' && u.dept === employee.dept && u.orgId === employee.orgId && u.id !== employee.id,
    ) ??
    null;
  const partnerId = partners[employee.id] ?? userById(employee.id)?.hrPartnerId ?? null;
  const partner = partnerId ? userById(partnerId) : null;
  const reports = Object.entries(map)
    .filter(([, m]) => m === employee.id)
    .map(([id]) => findEmployee(id) ?? userById(id))
    .filter(Boolean);
  const link = <Muted style={{ textAlign: 'center' }}>│</Muted>;

  return (
    <>
      <Heading>My reporting line</Heading>
      <Muted style={{ fontSize: 12 }}>
        The people responsible for your approvals and support. The wider organisation chart is available to HR.
      </Muted>
      {trail.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <Pressable onPress={() => setFocusId(employee.id)} hitSlop={6}>
            <Text style={{ color: c.primary, fontWeight: '700' }}>Back to {employee.name}</Text>
          </Pressable>
          {trail.map((t) => (
            <Pressable key={t.id} onPress={() => setFocusId(t.id)} hitSlop={6}>
              <Muted style={{ fontSize: 12 }}>{t.name} ›</Muted>
            </Pressable>
          ))}
          <Text style={{ color: c.text, fontSize: 12, fontWeight: '700' }}>{focus?.name}</Text>
        </View>
      ) : null}

      <View style={{ gap: 4 }}>
        {/* Upward chain: top of the organisation first, each card tappable to re-focus */}
        {[...chainUp].reverse().map((p, i, arr) => (
          <View key={p.id} style={{ gap: 4 }}>
            <Pressable onPress={() => setFocusId(p.id)} accessibilityHint="Shows whom this person reports to">
              <Card style={{ gap: 6 }}>
                <Muted style={{ fontSize: 11, fontWeight: '700', textTransform: 'uppercase' }}>
                  {i === 0 ? 'Top of organisation' : `Level ${arr.length - i} up`} ↑
                </Muted>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Avatar name={p.name} size={32} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.text, fontWeight: '700' }}>{p.name}</Text>
                    <Muted style={{ fontSize: 12 }}>
                      {p.designation || p.role} · {p.dept}
                    </Muted>
                  </View>
                </View>
              </Card>
            </Pressable>
            {link}
          </View>
        ))}
        {chainUp.length === 0 && focusId !== employee.id ? (
          <Muted style={{ textAlign: 'center', fontSize: 12 }}>
            {focus?.name} is at the top of the organisation.
          </Muted>
        ) : null}
        <View style={{ backgroundColor: c.primary, borderColor: c.gold, borderWidth: 2, borderRadius: 14, padding: 12 }}>
          <Text style={{ color: c.primaryText, fontWeight: '700', textAlign: 'center' }}>{focus?.name}</Text>
          <Text style={{ color: c.primaryText, fontSize: 12, textAlign: 'center' }}>
            {(focus?.designation || focus?.role) ?? ''} · {focus?.dept}
          </Text>
          {focusId === employee.id && manager ? (
            <Text style={{ color: c.primaryText, fontSize: 11, textAlign: 'center', marginTop: 4 }}>
              Tap any card above to walk up the reporting line
            </Text>
          ) : null}
        </View>
        {reports.length > 0 ? (
          <>
            {link}
            {reports.map((r) => (
              <Card key={r.id} style={{ gap: 2, padding: 12 }}>
                <Text style={{ color: c.text, fontWeight: '700', fontSize: 13 }}>{r.name}</Text>
                <Muted style={{ fontSize: 12 }}>{r.designation || r.role}</Muted>
              </Card>
            ))}
          </>
        ) : null}
      </View>

      <PersonCard person={hod} label="Head of department" />
      <PersonCard person={partner} label="HR business partner" />
    </>
  );
}

function findLabel(node, id) {
  if (node.id === id) return node.name;
  for (const c of node.children) {
    const l = findLabel(c, id);
    if (l) return l;
  }
  return '';
}

/** One person in the chart, with the people under them indented. */
function Node({ node, depth, targetId, path, contactIds, closed, onToggle }) {
  const c = useColors();
  const highlight = node.id === targetId;
  const onPath = path.includes(node.id);
  const open = !closed.has(node.id);
  const fg = highlight ? c.primaryText : c.text;
  const sub = highlight ? c.primaryText : c.muted;
  const contact = contactIds.has(node.id) && (node.email || node.phone);
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        disabled={!node.children.length}
        onPress={() => onToggle(node.id)}
        accessibilityState={{ expanded: open }}
        style={{
          // Deep levels stay readable on a narrow screen.
          marginLeft: Math.min(depth, 6) * 14,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          borderWidth: 1,
          borderRadius: 12,
          padding: 10,
          borderColor: highlight ? c.gold : onPath ? c.primary : c.border,
          backgroundColor: highlight ? c.primary : c.card,
        }}>
        {node.isEmployee ? (
          <Avatar name={node.name} size={28} />
        ) : (
          <Ionicons name="business-outline" size={22} color={sub} />
        )}
        <View style={{ flex: 1 }}>
          <Text style={{ color: fg, fontWeight: '700', fontSize: 13 }}>{node.name}</Text>
          <Text style={{ color: sub, fontSize: 11.5 }}>{node.title}</Text>
          {node.dept || node.branch ? (
            <Text style={{ color: sub, fontSize: 11 }}>{[node.dept, node.branch].filter(Boolean).join(' · ')}</Text>
          ) : null}
          {contact ? (
            <Text style={{ color: sub, fontSize: 11 }}>{[node.email, node.phone].filter(Boolean).join('\n')}</Text>
          ) : null}
          {highlight ? (
            <Text style={{ color: c.gold, fontSize: 11, fontWeight: '800' }}>You are here</Text>
          ) : null}
        </View>
        {node.children.length ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ color: sub, fontSize: 12 }}>{node.children.length}</Text>
            <Ionicons name={open ? 'chevron-down' : 'chevron-forward'} size={16} color={sub} />
          </View>
        ) : null}
      </Pressable>
      {open
        ? node.children.map((child) => (
            <Node
              key={child.id}
              node={child}
              depth={depth + 1}
              targetId={targetId}
              path={path}
              contactIds={contactIds}
              closed={closed}
              onToggle={onToggle}
            />
          ))
        : null}
    </View>
  );
}

function FullOrgChart({ employee }) {
  const map = useManagerMap();
  const tree = buildOrgTree(map);
  const path = pathToNode(tree, employee.id);
  const contactIds = visibleContactIds(tree, employee.id);
  const [closed, setClosed] = useState(() => new Set());
  const toggle = (id) =>
    setClosed((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  return (
    <>
      <Heading>Organization hierarchy</Heading>
      <Muted style={{ fontSize: 12 }}>
        Reporting line from the Board of Directors down to every team. Contact details are visible for {employee.name}{' '}
        and everyone in their reporting line.
        {path.length > 1 ? ` ${employee.name} sits at level ${path.length} of the structure.` : ''}
      </Muted>
      {path.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          {path.map((id, i) => (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Badge label={findLabel(tree, id)} tone={i === path.length - 1 ? 'warning' : 'primary'} />
              {i < path.length - 1 ? <Muted>›</Muted> : null}
            </View>
          ))}
        </View>
      ) : null}
      <Node
        node={tree}
        depth={0}
        targetId={employee.id}
        path={path}
        contactIds={contactIds}
        closed={closed}
        onToggle={toggle}
      />
    </>
  );
}

export default function HierarchyTab({ employee }) {
  const me = useCurrentUser();
  useDirectory();
  const fullChart = FULL_CHART_ROLES.includes(me.role) && me.id !== employee.id;
  return (
    <>
      <ReportingLinesCard employee={employee} />
      {fullChart ? <FullOrgChart employee={employee} /> : <MyReportingLine employee={employee} />}
    </>
  );
}
