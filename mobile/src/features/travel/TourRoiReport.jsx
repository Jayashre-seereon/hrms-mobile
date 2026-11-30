import { useState } from 'react';
import { Text, View } from 'react-native';
import { Box, Chips, Heading, RecordSheet, Small, Strong, TileGrid } from '@/features/travel/shared';
import { BarList } from '@/ui/charts';
import { Card, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { tourRoi, useTours } from '@/web/features/travel/data/tour-data';
import { inr } from '@/web/lib/store';

function Line({ label, value, color, bold }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
      <Small>{label}</Small>
      <Text
        style={{ color: color ?? c.text, fontSize: 13, fontWeight: bold ? '700' : '500', flexShrink: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}

function RoiDetail({ tour, onClose }) {
  const r = tourRoi(tour);
  const o = tour.outcomes;
  return (
    <RecordSheet
      onClose={onClose}
      title={`${tour.id} · ${tour.employeeName}`}
      subtitle={`${tour.destination} · ${tour.startDate} → ${tour.endDate} · ${tour.purpose}`}
      badges={
        <>
          <Badge label={tour.status} tone="muted" />
          <Badge label={`ROI ${r.roi} %`} tone={r.roi >= 0 ? 'success' : 'danger'} />
        </>
      }
      record={{
        tour: tour.id,
        employee: tour.employeeName,
        destination: tour.destination,
        dates: `${tour.startDate} → ${tour.endDate}`,
        purpose: tour.purpose,
        costCentre: tour.costCentre,
        status: tour.status,
        cost: r.cost,
        gain: r.gain,
        roi: `${r.roi} %`,
        targetRevenue: o.targetRevenue,
        revenueGenerated: o.revenueGenerated,
        revenueVariance: o.revenueGenerated - o.targetRevenue,
        targetSavings: o.targetSavings,
        revenueSaved: o.revenueSaved,
        savingsVariance: o.revenueSaved - o.targetSavings,
        dealsClosed: o.dealsClosed,
        leads: o.leads,
        notes: o.notes,
        pettyCash: tour.encashment
          ? `${inr(tour.encashment.amount)} · ${tour.encashment.claimId} · ${tour.encashment.on}`
          : '—',
      }}
      labels={{
        costCentre: 'Cost centre',
        cost: 'Tour cost (approved)',
        gain: 'Total gain',
        roi: 'ROI',
        revenueVariance: 'Revenue variance',
        savingsVariance: 'Savings variance',
        pettyCash: 'Petty cash encashment',
      }}
      sections={[
        {
          title: 'Tour',
          keys: ['tour', 'employee', 'destination', 'dates', 'purpose', 'costCentre', 'status'],
        },
        { title: 'Return on investment', keys: ['cost', 'gain', 'roi', 'pettyCash'] },
        { title: 'Revenue generated', keys: ['targetRevenue', 'revenueGenerated', 'revenueVariance'] },
        {
          title: 'Revenue / cost saved',
          keys: ['targetSavings', 'revenueSaved', 'savingsVariance', 'dealsClosed', 'leads', 'notes'],
        },
      ]}
    />
  );
}

/** Org-level Tour ROI report: revenue generated / saved against cost, per tour. */
export function TourRoiReport() {
  const c = useColors();
  const inScope = useScopeMatch();
  // Tenant-scoped like the tour list above it.
  const tours = useTours().filter((t) => t.outcomes && inScope(t.orgId, t.employeeId));
  const [detail, setDetail] = useState(null);
  const data = tours.flatMap((t) => {
    const name = `${t.id} · ${t.employeeName.split(' ')[0]}`;
    return [
      { name: `${name} · Cost`, value: tourRoi(t).cost },
      { name: `${name} · Revenue generated`, value: t.outcomes.revenueGenerated },
      { name: `${name} · Revenue saved`, value: t.outcomes.revenueSaved },
    ];
  });
  const tot = tours.reduce(
    (a, t) => {
      const r = tourRoi(t);
      a.cost += r.cost;
      a.gain += r.gain;
      return a;
    },
    { cost: 0, gain: 0 },
  );
  const versus = (actual, target) => (actual >= target ? c.primary : c.danger);
  return (
    <>
      <TileGrid
        tiles={[
          { icon: 'airplane-outline', label: 'Tours with outcomes', value: tours.length },
          { icon: 'wallet-outline', label: 'Total cost', value: inr(tot.cost), tone: 'gold' },
          { icon: 'trending-up-outline', label: 'Revenue generated + saved', value: inr(tot.gain), tone: 'info' },
          {
            icon: 'stats-chart-outline',
            label: 'Portfolio ROI',
            value: tot.cost ? `${Math.round(((tot.gain - tot.cost) / tot.cost) * 100)} %` : '—',
            tone: 'violet',
          },
        ]}
      />
      <Card style={{ gap: 10 }}>
        <View>
          <Heading>Tour outcomes — cost vs revenue generated / saved</Heading>
          <Small>Comparison per tour</Small>
        </View>
        <BarList data={data} format={inr} />
      </Card>
      <Card style={{ gap: 10 }}>
        {tours.length ? null : <Muted>No tour outcomes recorded yet.</Muted>}
        {tours.map((t) => {
          const r = tourRoi(t);
          const o = t.outcomes;
          return (
            <Box key={t.id} onPress={() => setDetail(t)}>
              <Chips style={{ justifyContent: 'space-between' }}>
                <Strong>
                  {t.id} · {t.employeeName}
                </Strong>
                <Strong>ROI {r.roi} %</Strong>
              </Chips>
              <Line label="Destination" value={t.destination} />
              <Line label="Cost" value={inr(r.cost)} />
              <Line label="Target revenue" value={inr(o.targetRevenue)} />
              <Line
                label="Revenue generated"
                value={inr(o.revenueGenerated)}
                color={versus(o.revenueGenerated, o.targetRevenue)}
                bold
              />
              <Line label="Target savings" value={inr(o.targetSavings)} />
              <Line
                label="Revenue saved"
                value={inr(o.revenueSaved)}
                color={versus(o.revenueSaved, o.targetSavings)}
                bold
              />
              <Line
                label="Petty cash"
                value={t.encashment ? `${inr(t.encashment.amount)} · ${t.encashment.claimId}` : '—'}
              />
            </Box>
          );
        })}
      </Card>
      {detail ? <RoiDetail tour={detail} onClose={() => setDetail(null)} /> : null}
    </>
  );
}
