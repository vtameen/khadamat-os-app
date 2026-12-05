// Chairman mode (Ameen, 5 Dec 2026): the "story" look he picked. Full-screen colour cards you swipe up
// through, one per module, each with one big picture, and a details page behind each card.
// View only: nothing on these screens changes data.
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, LayoutChangeEvent, Pressable, useWindowDimensions, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useSession } from '../session';
import { clock, fmt, loadStory, longDate, pct, Story as Data } from '../chairman';
import { Icon } from '../icons';

type Key = 'attendance' | 'property' | 'masaar' | 'rfid' | 'recruitment';
const BG: Record<Key | 'cover', string> = { cover: '#0B4F2A', attendance: '#0E6130', property: '#1D5A9E', masaar: '#0F6F78', rfid: '#B4500F', recruitment: '#5B3E9E' };
const NAME: Record<Key, string> = { attendance: 'Attendance', property: 'Property', masaar: 'Masaar Auto City', rfid: 'RFID bins', recruitment: 'Recruitment' };
const W = '#FFFFFF', W85 = 'rgba(255,255,255,0.85)', W22 = 'rgba(255,255,255,0.22)';

export function Story({ onExit, onOpenMe }: { onExit?: () => void; onOpenMe?: () => void }) {
  const { user } = useSession();
  const inset = useSafeAreaInsets();
  const [d, setD] = useState<Data | null>(null);
  const win = useWindowDimensions();
  const [lh, setH] = useState(0);
  const h = lh || win.height;
  const [open, setOpen] = useState<Key | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { if (!user) return; setBusy(true); try { setD(await loadStory(user)); } finally { setBusy(false); } }, [user]);
  useEffect(() => { void load(); const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void load(); }); return () => sub.remove(); }, [load]);
  const onLayout = (e: LayoutChangeEvent) => setH(e.nativeEvent.layout.height);

  if (!d) return <View style={[st.fill, { backgroundColor: BG.cover, alignItems: 'center', justifyContent: 'center' }]}><ActivityIndicator color={W} /><Text style={[st.small, { marginTop: 13 }]}>Reading today's figures…</Text></View>;
  if (open) return <><StatusBar style="light" /><Details k={open} d={d} onBack={() => setOpen(null)} top={inset.top} bottom={inset.bottom} /></>;

  const keys = (['attendance', 'property', 'masaar', 'rfid', 'recruitment'] as Key[]).filter((k) => !!pick(d, k));
  const hour = d.at.getHours();
  const pad = { paddingTop: inset.top + 18, paddingBottom: Math.max(inset.bottom, 13) + 13 };
  return (
    <View style={st.fill} onLayout={onLayout}>
      <StatusBar style="light" />
      {h > 0 ? (
        <ScrollView pagingEnabled showsVerticalScrollIndicator={false} decelerationRate="fast"
          refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor={W} />}>
          <View style={[st.card, pad, { height: h, backgroundColor: BG.cover }]}>
            <View style={st.ey}><Text style={st.eyT}>Khadamat OS</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {onExit ? <Pressable accessibilityRole="button" onPress={onExit} style={st.pill}><Text style={st.pillT}>Close</Text></Pressable> : null}
                {onOpenMe ? <Pressable accessibilityRole="button" accessibilityLabel="Me" onPress={onOpenMe} style={st.pill}><Icon name="me" size={18} color={W} /></Pressable> : null}
              </View></View>
            <Text style={st.h2}>{hour < 12 ? 'Good morning.' : hour < 17 ? 'Good afternoon.' : 'Good evening.'}{'\n'}Here is today at Khadamat.</Text>
            <Text style={st.small}>{longDate(d.at)} · {clock(d.at)}</Text>
            <View style={{ gap: 10, marginTop: 8 }}>
              {keys.map((k) => { const [v, t] = cover(d, k); return (
                <View key={k} style={st.idx}><Text style={st.idxV}>{v}</Text><Text style={st.idxT}>{t}</Text></View>); })}
            </View>
            <View style={{ flex: 1 }} />
            {keys.length ? <Text style={[st.small, { textAlign: 'center' }]}>Swipe up</Text> : <Text style={st.small}>No modules are switched on for this account yet.</Text>}
          </View>
          {keys.map((k) => (
            <View key={k} style={[st.card, pad, { height: h, backgroundColor: BG[k] }]}>
              <Card k={k} d={d} />
              <Pressable accessibilityRole="button" onPress={() => setOpen(k)} style={({ pressed }) => [st.more, pressed ? { opacity: 0.7 } : null]}>
                <Text style={st.moreT}>See details</Text><Icon name="chevron" size={18} color={W} />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

function pick(d: Data, k: Key) { return k === 'attendance' ? d.att : k === 'property' ? d.prop : k === 'masaar' ? d.mac : k === 'rfid' ? d.rfid : d.rec; }
function cover(d: Data, k: Key): [string, string] {
  if (k === 'attendance' && d.att) return [fmt(d.att.p), 'staff present of ' + fmt(d.att.duty)];
  if (k === 'property' && d.prop) return [pct(d.prop.occ, d.prop.rooms) + '%', 'rooms let in camps and buildings'];
  if (k === 'masaar' && d.mac) return [String(d.mac.zones - d.mac.let), 'Masaar zones free to lease'];
  if (k === 'rfid' && d.rfid) return [Math.round(pct(d.rfid.tagged, d.rfid.bought)) + '%', 'of waste bins RFID tagged'];
  if (k === 'recruitment' && d.rec) return [String(d.rec.inProcess), 'candidates in process'];
  return ['', ''];
}

function Head({ k, right, big, unit, line }: { k: Key; right: string; big: string; unit: string; line: string }) {
  return (<>
    <View style={st.ey}><Text style={st.eyT}>{NAME[k]}</Text><Text style={st.eyT}>{right}</Text></View>
    <Text style={st.hn} adjustsFontSizeToFit numberOfLines={1}>{big}<Text style={st.unit}>{unit}</Text></Text>
    <Text style={st.h2}>{line}</Text>
  </>);
}
const Three = ({ a }: { a: Array<[string, string]> }) => (
  <View style={st.three}>{a.map(([v, l]) => <View key={l} style={{ flex: 1 }}><Text style={st.threeV} numberOfLines={1} adjustsFontSizeToFit>{v}</Text><Text style={st.threeL}>{l}</Text></View>)}</View>
);
const Legend = ({ items }: { items: Array<[string, string?]> }) => (
  <View style={st.lgd}>{items.map(([t, c]) => <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{c ? <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: c }} /> : null}<Text style={st.lgdT}>{t}</Text></View>)}</View>
);

function People({ p, a }: { p: number; a: number }) {
  const cols = 10, w = 22, hh = 30, gx = 5, gy = 4;
  const figs = [];
  for (let i = 0; i < 100; i++) {
    const x = (i % cols) * (w + gx), y = Math.floor(i / cols) * (hh + gy), o = i < p ? 1 : i < p + a ? 0.55 : 0.18;
    figs.push(<React.Fragment key={i}><Circle cx={x + w / 2} cy={y + 6} r={5.5} fill={W} opacity={o} /><Path d={`M${x + 1} ${y + hh}v-9a${w / 2 - 1} ${w / 2 - 1} 0 0 1 ${w - 2} 0v9z`} fill={W} opacity={o} /></React.Fragment>);
  }
  return <Svg width={cols * (w + gx) - gx} height={10 * (hh + gy) - gy} accessibilityLabel={`${p} in 100 present`}>{figs}</Svg>;
}
function Towers({ per }: { per: Array<[string, number, number]> }) {
  const list = per.slice(0, 5);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 6 }}>
      {list.map(([n, o, t]) => {
        const win = Math.max(2, Math.round(t / 4)), free = Math.round((t - o) / 4), cols = t > 150 ? 5 : t > 60 ? 4 : 3, rows = Math.ceil(win / cols);
        const cells = []; for (let i = 0; i < win; i++) cells.push(<Rect key={i} x={7 + (i % cols) * 10} y={7 + Math.floor(i / cols) * 12} width={7} height={9} rx={2} fill={i >= win - free ? W22 : '#FFE9A8'} />);
        return (<View key={n} style={{ alignItems: 'center' }}>
          <Svg width={14 + cols * 10 - 3} height={14 + rows * 12 - 3}><Rect x={0} y={0} width={14 + cols * 10 - 3} height={14 + rows * 12 - 3} rx={6} fill="rgba(0,0,0,0.18)" />{cells}</Svg>
          <Text style={[st.lgdT, { marginTop: 6, fontSize: 11 }]} numberOfLines={1}>{n.replace('Beach Side Property', 'Beach Side')}</Text>
        </View>);
      })}
    </View>
  );
}
const SHADE = ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0.34)', 'rgba(255,255,255,0.48)', 'rgba(255,255,255,0.62)', 'rgba(255,255,255,0.78)', 'rgba(255,255,255,0.9)'];
function Plan({ types, width }: { types: Array<[string, number, number, number]>; width: number }) {
  const cols = 16, gap = 3, c = (width - gap * (cols - 1)) / cols;
  let y = 0; const cells: React.ReactNode[] = [];
  types.forEach(([t, n, , l], ti) => {
    for (let j = 0; j < n; j++) { const x = (j % cols) * (c + gap), yy = y + Math.floor(j / cols) * (c + gap); cells.push(<Rect key={t + j} x={x} y={yy} width={c} height={c} rx={2} fill={j < l ? W : SHADE[ti % SHADE.length]} />); }
    y += Math.ceil(n / cols) * (c + gap) + 6;
  });
  return <Svg width={width} height={y} accessibilityLabel="Site plan">{cells}</Svg>;
}
const Bar = ({ l, v, p }: { l: string; v: string; p: number }) => (
  <View style={{ gap: 6 }}><View style={st.barH}><Text style={st.barL} numberOfLines={1}>{l}</Text><Text style={st.barV}>{v}</Text></View>
    <View style={st.track}><View style={[st.fillBar, { width: `${Math.max(0, Math.min(100, p))}%` }]} /></View></View>
);

function Card({ k, d }: { k: Key; d: Data }) {
  const [w, setW] = useState(0);
  const pic = (node: React.ReactNode) => <View style={st.pic} onLayout={(e) => setW(e.nativeEvent.layout.width)}>{node}</View>;
  if (k === 'attendance' && d.att) { const A = d.att, nm = A.duty - A.p - A.a - A.l, p = Math.round((A.p / (A.duty || 1)) * 100), a = Math.round((A.a / (A.duty || 1)) * 100);
    return (<><Head k={k} right="Today" big={fmt(A.p)} unit=" present" line={`out of ${fmt(A.duty)} staff on duty across ${A.nsites} sites`} />
      {pic(<People p={p} a={a} />)}
      <Legend items={[['Each figure is 1% of staff.'], ['present', W], ['absent', 'rgba(255,255,255,0.55)'], ['not marked', W22]]} />
      <Three a={[[fmt(A.a), 'Absent'], [fmt(A.l), 'On leave'], [fmt(Math.max(0, nm)), 'Not marked yet']]} /></>); }
  if (k === 'property' && d.prop) { const P = d.prop;
    return (<><Head k={k} right="Camps and buildings" big={String(pct(P.occ, P.rooms))} unit="%" line={`${fmt(P.occ)} of ${fmt(P.rooms)} rooms are let, ${P.free} are free`} />
      {pic(<Towers per={P.per} />)}
      <Legend items={[['Each window is about 4 rooms. Dark windows are free.']]} />
      <Three a={[[Math.round(P.monthly / 1000) + 'K', 'AED rent a month'], [fmt(P.active), 'Active leases'], [String(P.ending60), 'End in 60 days']]} /></>); }
  if (k === 'masaar' && d.mac) { const M = d.mac;
    return (<><Head k={k} right="Leasing" big={String(M.zones - M.let)} unit=" zones free" line={`${M.let} of ${M.zones} zones let, ${(M.area / 1e6).toFixed(2)}M sq ft in all`} />
      {pic(w ? <Plan types={M.types} width={w} /> : null)}
      <Legend items={[...M.types.map(([t, n], i) => [`${t} ${n}`, SHADE[i % SHADE.length]] as [string, string]), ['let', W]]} /></>); }
  if (k === 'rfid' && d.rfid) { const R = d.rfid;
    return (<><Head k={k} right="Tagging" big={String(Math.round(pct(R.tagged, R.bought)))} unit="% tagged" line={`${fmt(R.tagged)} of ${fmt(R.bought)} bins bought now carry an RFID tag`} />
      {pic(<View style={{ width: '100%', gap: 13 }}>{R.sizes.map(([l, t, b]) => <Bar key={l} l={l} v={`${fmt(t)} of ${fmt(b)}`} p={(t / (b || 1)) * 100} />)}</View>)}
      <Three a={[[fmt(R.today), 'Tagged today'], [fmt(R.muni), 'Municipality bins'], [fmt(R.onOrder), 'On order']]} /></>); }
  if (k === 'recruitment' && d.rec) { const C = d.rec, g = (s: string) => C.stages.find((x) => x[0] === s)?.[1] ?? 0;
    const steps: Array<[string, number]> = [['Vacancies', C.vacancies], ['In process', C.inProcess], ['Offer issued', g('Offer issued')], ['Processing', g('Processing')], ['Visa issued', g('Visa issued')], ['Documents', g('Documents pending') + g('Documents submitted')]];
    return (<><Head k={k} right="Overseas hiring" big={String(C.inProcess)} unit=" in process" line={`for ${C.vacancies} vacancies, with ${g('Visa issued')} visas already issued`} />
      {pic(<View style={{ width: '100%', alignItems: 'center', gap: 5 }}>{steps.map(([l, v], i) => <View key={l} style={[st.fun, { width: `${100 - i * 11}%` }]}><Text style={st.funT}>{l}</Text><Text style={st.funV}>{v}</Text></View>)}</View>)}
      <Three a={[[String(C.new7), 'New this week'], [String(C.signed), 'Offers signed'], [String(C.openings.length), 'Open roles']]} /></>); }
  return null;
}

const Blk = ({ t, children }: { t: string; children: React.ReactNode }) => <View style={st.blk}><Text style={st.blkT}>{t}</Text>{children}</View>;
const Rw = ({ l, s, v }: { l: string; s?: string; v: string }) => (
  <View style={st.rw}><View style={{ flex: 1 }}><Text style={st.rwL}>{l}</Text>{s ? <Text style={st.rwS}>{s}</Text> : null}</View><Text style={st.rwV}>{v}</Text></View>
);
function Cols({ data }: { data: Array<[string, number]> }) {
  const mx = Math.max(1, ...data.map((x) => x[1]));
  return (<View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 130 }}>{data.map(([l, v], i) => (
    <View key={l + i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4, height: '100%' }}>
      <Text style={st.colT} numberOfLines={1}>{v ? fmt(v) : ''}</Text>
      <View style={{ width: '100%', height: Math.max(2, (v / mx) * 90), backgroundColor: W, opacity: i === data.length - 1 ? 1 : 0.75, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }} />
      <Text style={st.colT} numberOfLines={1}>{l.split(' ').pop()}</Text>
    </View>))}</View>);
}

function Details({ k, d, onBack, top, bottom }: { k: Key; d: Data; onBack: () => void; top: number; bottom: number }) {
  let body: React.ReactNode = null;
  if (k === 'attendance' && d.att) { const A = d.att; body = (<>
    <Blk t="Present per day, last 7 days"><Cols data={A.week} /></Blk>
    <Blk t="Biggest sites today">{A.sites.map(([s, t, p, a, m]) => <Bar key={s} l={s} v={m ? `${fmt(p)} of ${fmt(t)}${a ? ' · ' + a + ' absent' : ''}` : `${fmt(t)} staff, not marked`} p={t ? (p / t) * 100 : 0} />)}</Blk>
    <Blk t="Whole workforce by status">{A.status.map(([l, v]) => <Rw key={l} l={l} v={fmt(v)} />)}</Blk></>); }
  if (k === 'property' && d.prop) { const P = d.prop; body = (<>
    <Blk t="Rooms let by property">{P.per.map(([n, o, t]) => <Bar key={n} l={n} v={`${o} of ${t}`} p={(o / (t || 1)) * 100} />)}</Blk>
    {P.ending.length ? <Blk t="Leases ending soon">{P.ending.map(([p, c, dt, m, r], i) => <Rw key={c + i} l={c} s={`${p} · ${r} room${r === 1 ? '' : 's'} · AED ${fmt(m)} a month`} v={dt} />)}</Blk> : null}
    <Blk t="Tenants"><Rw l="Leases ending in 60 days" v={fmt(P.ending60)} /><Rw l="Active leases" v={fmt(P.active)} /><Rw l="Tenant companies" v={fmt(P.clients)} /><Rw l="Rooms free to let" v={fmt(P.free)} /></Blk></>); }
  if (k === 'masaar' && d.mac) { const M = d.mac, big = Math.max(1, ...M.types.map((t) => t[2])); body = (<>
    <Blk t="Zones by type">{M.types.map(([t, n, , l]) => <Bar key={t} l={t} v={`${n - l} of ${n} free`} p={((n - l) / (n || 1)) * 100} />)}</Blk>
    <Blk t="Area by type">{M.types.map(([t, , a]) => <Bar key={t} l={t} v={Math.round(a / 1000) + 'K sq ft'} p={(a / big) * 100} />)}</Blk>
    {M.leases.length ? <Blk t="Leases">{M.leases.map(([z, t, dt]) => <Rw key={z} l={z + ' · ' + t} s={dt} v="" />)}</Blk> : null}</>); }
  if (k === 'rfid' && d.rfid) { const R = d.rfid; body = (<>
    <Blk t="Bins tagged per day, last 14 days"><Cols data={R.days} /></Blk>
    <Blk t="By waste stream">{R.streams.map(([l, v]) => <Bar key={l} l={l} v={fmt(v)} p={(v / (R.tagged || 1)) * 100} />)}</Blk>
    <Blk t="By month">{R.months.map(([l, v]) => <Rw key={l} l={l} v={fmt(v)} />)}</Blk>
    <Blk t="Found on site"><Rw l="Municipality bins" s="Tagged as found" v={fmt(R.muni)} /><Rw l="Client-owned bins" v={fmt(R.client)} /><Rw l="Bins on order" s="Not yet received" v={fmt(R.onOrder)} /></Blk></>); }
  if (k === 'recruitment' && d.rec) { const C = d.rec, mx = Math.max(1, ...C.stages.map((s) => s[1])); body = (<>
    <Blk t="By stage">{C.stages.map(([l, v]) => <Bar key={l} l={l} v={String(v)} p={(v / mx) * 100} />)}</Blk>
    <Blk t="Openings">{C.openings.map(([t, v, p, vi]) => <Rw key={t} l={t} s={`${p} in process · ${vi} visa${vi === 1 ? '' : 's'}`} v={`${v} places`} />)}</Blk>
    <Blk t="Top agencies">{C.agencies.map(([a, n]) => <Rw key={a} l={a} s="Candidates in process" v={String(n)} />)}</Blk></>); }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: BG[k] }} contentContainerStyle={{ paddingTop: top + 8, paddingBottom: bottom + 34, paddingHorizontal: 20, gap: 16 }}>
      <Pressable accessibilityRole="button" onPress={onBack} style={st.back}><Icon name="back" size={20} color={W} /><Text style={st.backT}>Back</Text></Pressable>
      <Text style={st.h1}>{NAME[k]}</Text>
      {body}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1 },
  card: { paddingLeft: 22, paddingRight: 22, gap: 16, overflow: 'hidden' },
  ey: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 },
  eyT: { color: W85, fontSize: 14, fontWeight: '600' },
  pill: { minHeight: 36, minWidth: 44, paddingHorizontal: 12, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  pillT: { color: W, fontSize: 14, fontWeight: '600' },
  h1: { color: W, fontSize: 34, lineHeight: 38, fontWeight: '700', letterSpacing: -0.6 },
  h2: { color: W, fontSize: 21, lineHeight: 26, fontWeight: '600', opacity: 0.94 },
  hn: { color: W, fontSize: 96, lineHeight: 100, fontWeight: '800', letterSpacing: -4 },
  unit: { fontSize: 20, fontWeight: '600', letterSpacing: 0, color: W85 },
  small: { color: W85, fontSize: 13 },
  idx: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 58, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.1)' },
  idxV: { color: W, fontSize: 24, fontWeight: '700', minWidth: 86, fontVariant: ['tabular-nums'] },
  idxT: { color: W, opacity: 0.9, fontSize: 14, flex: 1 },
  pic: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 140 },
  lgd: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 },
  lgdT: { color: W, opacity: 0.9, fontSize: 13 },
  three: { flexDirection: 'row', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.35)', paddingTop: 13 },
  threeV: { color: W, fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  threeL: { color: W85, fontSize: 12, lineHeight: 15 },
  more: { minHeight: 50, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  moreT: { color: W, fontSize: 16, fontWeight: '600' },
  barH: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  barL: { color: W, fontSize: 14, fontWeight: '600', flex: 1 },
  barV: { color: W85, fontSize: 14, fontVariant: ['tabular-nums'] },
  track: { height: 12, borderRadius: 6, backgroundColor: W22, overflow: 'hidden' },
  fillBar: { height: 12, borderRadius: 6, backgroundColor: W },
  fun: { minHeight: 34, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.92)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, minWidth: 150 },
  funT: { color: '#3B2475', fontSize: 13, fontWeight: '600' },
  funV: { color: '#3B2475', fontSize: 16, fontWeight: '700' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, alignSelf: 'flex-start' },
  backT: { color: W, fontSize: 16, fontWeight: '600' },
  blk: { backgroundColor: 'rgba(0,0,0,0.16)', borderRadius: 20, padding: 16, gap: 13 },
  blkT: { color: W, fontSize: 17, fontWeight: '700' },
  rw: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.22)' },
  rwL: { color: W, fontSize: 15 },
  rwS: { color: W85, fontSize: 13 },
  rwV: { color: W, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  colT: { color: W85, fontSize: 11 },
});
