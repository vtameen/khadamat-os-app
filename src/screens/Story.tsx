// Chairman mode (Ameen, 5 Dec 2026): the "story" look he picked. Full-screen colour cards you swipe up
// through, one per module. Swipe left on a card (or tap any tile on it) for that module's detail pages.
// Figures count up, bars grow and pictures fill in as each page comes into view.
// View only: nothing on these screens changes data.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, AppState, Easing, NativeScrollEvent, NativeSyntheticEvent, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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
const native = Platform.OS !== 'web';

// ——— Motion ———
/** Fades and lifts its children in when `on` turns true. */
function Rise({ on, delay = 0, children, style }: { on: boolean; delay?: number; children: React.ReactNode; style?: any }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (on) Animated.timing(v, { toValue: 1, duration: 520, delay, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start(); else v.setValue(0); }, [on]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>{children}</Animated.View>;
}
/** Counts a number up from 0 when `on` turns true. Keeps any prefix or suffix ("98.9", "%", "K"). */
function Count({ on, value, style, decimals }: { on: boolean; value: number; style?: any; decimals?: number }) {
  const [n, setN] = useState(on ? value : 0);
  useEffect(() => {
    if (!on) { setN(0); return; }
    let raf = 0; const t0 = Date.now(), dur = 900;
    const tick = () => { const p = Math.min(1, (Date.now() - t0) / dur), e = 1 - Math.pow(1 - p, 3); setN(value * e); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [on, value]);
  return <Text style={style}>{decimals ? n.toFixed(decimals) : fmt(n)}</Text>;
}
/** A bar that grows to its width when `on` turns true. */
function Grow({ on, p, delay = 0, h = 12 }: { on: boolean; p: number; delay?: number; h?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (on) Animated.timing(v, { toValue: Math.max(0, Math.min(100, p)), duration: 800, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); else v.setValue(0); }, [on, p]);
  return <View style={[st.track, { height: h, borderRadius: h / 2 }]}><Animated.View style={{ height: h, borderRadius: h / 2, backgroundColor: W, width: v.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }} /></View>;
}

export function Story({ onExit, onOpenMe }: { onExit?: () => void; onOpenMe?: () => void }) {
  const { user } = useSession();
  const inset = useSafeAreaInsets();
  const win = useWindowDimensions();
  const [d, setD] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [v, setV] = useState(0);
  const vRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const h = win.height, w = Math.min(win.width, 600);
  const load = useCallback(async () => { if (!user && process.env.EXPO_PUBLIC_DEMO !== '1') return; setBusy(true); try { setD(await loadStory(user!)); } finally { setBusy(false); } }, [user]);
  useEffect(() => { void load(); const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void load(); }); return () => sub.remove(); }, [load]);

  if (!d) return <View style={[st.fill, { backgroundColor: BG.cover, alignItems: 'center', justifyContent: 'center' }]}><StatusBar style="light" /><ActivityIndicator color={W} /><Text style={[st.small, { marginTop: 13 }]}>Reading today's figures…</Text></View>;

  const keys = (['attendance', 'property', 'masaar', 'rfid', 'recruitment'] as Key[]).filter((k) => !!pick(d, k));
  const hour = d.at.getHours();
  const pad = { paddingTop: inset.top + 18, paddingBottom: Math.max(inset.bottom, 13) + 13 };
  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => setV(Math.round(e.nativeEvent.contentOffset.y / h));
  const toModule = (i: number) => { vRef.current?.scrollTo({ y: (i + 1) * h, animated: true }); setV(i + 1); };
  return (
    <View style={[st.fill, { backgroundColor: BG.cover, alignItems: 'center' }]}>
      <StatusBar style="light" />
      <ScrollView ref={vRef} style={{ width: w }} pagingEnabled showsVerticalScrollIndicator={false} decelerationRate="fast"
        onMomentumScrollEnd={onEnd} onScroll={onEnd} scrollEventThrottle={32}
        refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor={W} />}>
        <View style={[st.card, pad, { height: h, backgroundColor: BG.cover }]}>
          <View style={st.ey}><Text style={st.eyT}>Khadamat OS</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {onExit ? <Pressable accessibilityRole="button" onPress={onExit} style={st.pill}><Text style={st.pillT}>Close</Text></Pressable> : null}
              {onOpenMe ? <Pressable accessibilityRole="button" accessibilityLabel="Me" onPress={onOpenMe} style={st.pill}><Icon name="me" size={18} color={W} /></Pressable> : null}
            </View></View>
          <Rise on={v === 0}><Text style={st.h2}>{hour < 12 ? 'Good morning.' : hour < 17 ? 'Good afternoon.' : 'Good evening.'}{'\n'}Here is today at Khadamat.</Text></Rise>
          <Text style={st.small}>{longDate(d.at)} · {clock(d.at)}</Text>
          <View style={{ gap: 10, marginTop: 8 }}>
            {keys.map((k, i) => { const c = cover(d, k); return (
              <Rise key={k} on={v === 0} delay={120 + i * 90}>
                <Pressable accessibilityRole="button" accessibilityLabel={NAME[k]} onPress={() => toModule(i)} style={({ pressed }) => [st.idx, pressed ? { backgroundColor: 'rgba(255,255,255,0.2)' } : null]}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', minWidth: 92 }}><Count on={v === 0} value={c.n} decimals={c.dec} style={st.idxV} /><Text style={st.idxU}>{c.u}</Text></View>
                  <Text style={st.idxT}>{c.t}</Text><Icon name="chevron" size={16} color={W85} />
                </Pressable>
              </Rise>); })}
          </View>
          <View style={{ flex: 1 }} />
          {keys.length ? <Text style={[st.small, { textAlign: 'center' }]}>Swipe up for each business · tap a line to jump</Text> : <Text style={st.small}>No modules are switched on for this account yet.</Text>}
        </View>
        {keys.map((k, i) => <Module key={k} k={k} d={d} w={w} h={h} pad={pad} on={v === i + 1} />)}
      </ScrollView>
    </View>
  );
}

function pick(d: Data, k: Key) { return k === 'attendance' ? d.att : k === 'property' ? d.prop : k === 'masaar' ? d.mac : k === 'rfid' ? d.rfid : d.rec; }
function cover(d: Data, k: Key): { n: number; u: string; t: string; dec?: number } {
  if (k === 'attendance' && d.att) return { n: d.att.p, u: '', t: 'staff present of ' + fmt(d.att.duty) };
  if (k === 'property' && d.prop) return { n: pct(d.prop.occ, d.prop.rooms), u: '%', t: 'rooms let in camps and buildings', dec: 1 };
  if (k === 'masaar' && d.mac) return { n: d.mac.zones - d.mac.let, u: '', t: 'Masaar zones free to lease' };
  if (k === 'rfid' && d.rfid) return { n: Math.round(pct(d.rfid.tagged, d.rfid.bought)), u: '%', t: 'of waste bins RFID tagged' };
  return { n: d.rec?.inProcess ?? 0, u: '', t: 'candidates in process' };
}

// ——— One module: the story card, then its detail pages to the right ———
type Slide = { title: string; body: (on: boolean, go: (j: number) => void) => React.ReactNode };
function Module({ k, d, w, h, pad, on }: { k: Key; d: Data; w: number; h: number; pad: any; on: boolean }) {
  const [j, setJ] = useState(0);
  const hRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const slides = details(k, d);
  const go = (n: number) => { hRef.current?.scrollTo({ x: n * w, animated: true }); setJ(n); };
  useEffect(() => { if (!on && j) { hRef.current?.scrollTo({ x: 0, animated: false }); setJ(0); } }, [on]);
  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => setJ(Math.round(e.nativeEvent.contentOffset.x / w));
  const dots = (
    <View style={st.dots}>{[0, ...slides.map((_, i) => i + 1)].map((n) => (
      <Pressable key={n} accessibilityRole="button" accessibilityLabel={n ? slides[n - 1].title : 'Summary'} onPress={() => go(n)} hitSlop={8} style={{ padding: 4 }}>
        <View style={[st.dot, n === j ? st.dotOn : null]} /></Pressable>))}</View>
  );
  return (
    <View style={{ height: h, width: w, backgroundColor: BG[k] }}>
      <ScrollView ref={hRef} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onEnd} onScroll={onEnd} scrollEventThrottle={32}>
        <View style={[st.card, pad, { width: w, height: h }]}>
          <Card k={k} d={d} on={on && j === 0} go={go} />
          {dots}
        </View>
        {slides.map((s, n) => (
          <View key={s.title} style={[st.card, pad, { width: w, height: h }]}>
            <View style={st.ey}><Pressable accessibilityRole="button" onPress={() => go(0)} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><Icon name="back" size={18} color={W85} /><Text style={st.eyT}>{NAME[k]}</Text></Pressable><Text style={st.eyT}>{n + 1} of {slides.length}</Text></View>
            <Rise on={on && j === n + 1}><Text style={st.h1}>{s.title}</Text></Rise>
            <View style={{ flex: 1 }}>{s.body(on && j === n + 1, go)}</View>
            {dots}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

// ——— Story card parts ———
function Head({ k, right, n, dec, unit, line, on }: { k: Key; right: string; n: number; dec?: number; unit: string; line: string; on: boolean }) {
  return (<>
    <View style={st.ey}><Text style={st.eyT}>{NAME[k]}</Text><Text style={st.eyT}>{right}</Text></View>
    <View style={{ flexDirection: 'row', alignItems: 'baseline' }}><Count on={on} value={n} decimals={dec} style={st.hn} /><Text style={st.unit}>{unit}</Text></View>
    <Rise on={on} delay={150}><Text style={st.h2}>{line}</Text></Rise>
  </>);
}
const Three = ({ a, on }: { a: Array<[number, string, string, () => void]>; on: boolean }) => (
  <View style={st.three}>{a.map(([v, u, l, f], i) => (
    <Pressable key={l} accessibilityRole="button" accessibilityLabel={l} onPress={f} style={({ pressed }) => [st.tile, pressed ? { backgroundColor: 'rgba(255,255,255,0.18)' } : null]}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}><Count on={on} value={v} style={st.threeV} /><Text style={st.threeU}>{u}</Text></View>
      <Text style={st.threeL}>{l}</Text>
    </Pressable>))}</View>
);
const Legend = ({ items }: { items: Array<[string, string?]> }) => (
  <View style={st.lgd}>{items.map(([t, c]) => <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{c ? <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: c }} /> : null}<Text style={st.lgdT}>{t}</Text></View>)}</View>
);
/** 100 figures that light up one by one. */
function People({ p, a, on }: { p: number; a: number; on: boolean }) {
  const [lit, setLit] = useState(on ? 100 : 0);
  useEffect(() => { if (!on) { setLit(0); return; } let i = 0; const t = setInterval(() => { i += 4; setLit(Math.min(100, i)); if (i >= 100) clearInterval(t); }, 28); return () => clearInterval(t); }, [on]);
  const cols = 10, fw = 22, fh = 30, gx = 5, gy = 4, figs = [];
  for (let i = 0; i < 100; i++) {
    const x = (i % cols) * (fw + gx), y = Math.floor(i / cols) * (fh + gy), o = i >= lit ? 0.1 : i < p ? 1 : i < p + a ? 0.55 : 0.18;
    figs.push(<React.Fragment key={i}><Circle cx={x + fw / 2} cy={y + 6} r={5.5} fill={W} opacity={o} /><Path d={`M${x + 1} ${y + fh}v-9a${fw / 2 - 1} ${fw / 2 - 1} 0 0 1 ${fw - 2} 0v9z`} fill={W} opacity={o} /></React.Fragment>);
  }
  return <Svg width={cols * (fw + gx) - gx} height={10 * (fh + gy) - gy} accessibilityLabel={`${p} in 100 present`}>{figs}</Svg>;
}
const CREAM = '#FFE9A8', PRING = ['#FFFFFF', '#BCD4EE', '#8FB6E2', '#DCE9F7', '#6FA0D6'];
/** Camps first in number order, then the buildings by name. */
const tidy = (per: Array<[string, number, number]>) => [...per].sort((x, y) => (/^camp/i.test(x[0]) ? 0 : 1) - (/^camp/i.test(y[0]) ? 0 : 1) || (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
/** All rooms as a ring split by property, with every property listed under it. Tap a property and the
 *  ring becomes that property alone: rooms let against rooms free. Tap it again for all properties. */
function PropRing({ per, rooms, free, on, small, onOpen }: { per: Array<[string, number, number]>; rooms: number; free: number; on: boolean; small: boolean; onOpen: () => void }) {
  const [sel, setSel] = useState<number | null>(null);
  const v = useRef(new Animated.Value(0)).current;
  const [p, setP] = useState(0);
  useEffect(() => { if (!on) setSel(null); }, [on]);
  useEffect(() => { const id = v.addListener(({ value }) => setP(value)); v.setValue(0); if (on) Animated.timing(v, { toValue: 1, duration: sel === null ? 900 : 550, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); return () => v.removeListener(id); }, [on, sel]);
  const short = (n: string) => n.replace(/Beach Side Property/i, 'Beach Side');
  const one = sel === null ? null : per[sel];
  const parts: Array<[number, string]> = one ? [[one[1], W], [one[2] - one[1], CREAM]] : per.map(([, , t], i) => [t, PRING[i % PRING.length]] as [number, string]);
  const total = one ? one[2] : rooms, fr = one ? one[2] - one[1] : free;
  const size = small ? 144 : 184, sw = small ? 18 : 22, r = (size - sw) / 2, c = 2 * Math.PI * r, gap = 2.5;
  let acc = 0;
  return (
    <View style={[st.pic, { width: '100%', gap: small ? 10 : 18 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={one ? 'All properties' : 'Rooms by property'} onPress={() => (one ? setSel(null) : onOpen())} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={W22} strokeWidth={sw} fill="none" />
          {parts.map(([n, col], i) => { const full = (n / (total || 1)) * c, len = n ? Math.max(1.5, full * p - gap) : 0, off = acc * p; acc += full;
            return len ? <Circle key={i} cx={size / 2} cy={size / 2} r={r} stroke={col} strokeWidth={sw} fill="none" strokeDasharray={`${len} ${c}`} strokeDashoffset={-off} transform={`rotate(-90 ${size / 2} ${size / 2})`} /> : null; })}
        </Svg>
        {one ? <Text style={[st.lgdT, { fontWeight: '600', color: W, opacity: 1 }]} numberOfLines={1}>{short(one[0])}</Text> : null}
        <Count on={on} value={one ? one[1] : rooms} style={{ color: W, fontSize: small ? 30 : 40, fontWeight: '800' }} />
        <Text style={st.lgdT}>{one ? `of ${fmt(one[2])} let` : 'rooms'}</Text>
        <Text style={[st.lgdT, { marginTop: one ? 0 : 4, fontWeight: '600', opacity: 1, color: fr ? CREAM : W }]}>{fr ? `${fr} free` : 'full'}</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: '100%', columnGap: 10 }}>
        {per.map(([n, o, t], i) => (
          <Pressable key={n} accessibilityRole="button" accessibilityState={{ selected: sel === i }} accessibilityLabel={`${n}, ${o} of ${t} rooms let`} onPress={() => setSel(sel === i ? null : i)}
            style={({ pressed }) => [{ width: '48.5%', minHeight: small ? 30 : 34, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 6, borderRadius: 8 }, sel === i || pressed ? { backgroundColor: 'rgba(255,255,255,0.16)' } : null]}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: PRING[i % PRING.length] }} />
            <Text style={[st.lgdT, { flex: 1 }]} numberOfLines={1}>{short(n)}</Text>
            <Text style={[st.lgdT, { fontWeight: '700', opacity: 1, color: t - o ? CREAM : W }]}>{t - o ? `${t - o} free` : fmt(t)}</Text>
          </Pressable>))}
      </View>
    </View>
  );
}
const RING = ['#FFFFFF', '#BFE9EC', '#7FD3DA', '#4FB7C0', '#2E8F98', '#1F6E75'];
/** Zones as a ring split by type, with the totals in the middle. */
function Ring({ types, total, let: lt, on }: { types: Array<[string, number, number, number]>; total: number; let: number; on: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  const [p, setP] = useState(0);
  useEffect(() => { const id = v.addListener(({ value }) => setP(value)); if (on) Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); else v.setValue(0); return () => v.removeListener(id); }, [on]);
  const size = 200, sw = 22, r = (size - sw) / 2, c = 2 * Math.PI * r, gap = types.length > 1 ? 4 : 0;
  let acc = 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={W22} strokeWidth={sw} fill="none" />
        {types.map(([t, n], i) => { const len = Math.max(0, (n / (total || 1)) * c * p - gap), off = acc * p; acc += (n / (total || 1)) * c;
          return <Circle key={t} cx={size / 2} cy={size / 2} r={r} stroke={RING[i % RING.length]} strokeWidth={sw} fill="none" strokeDasharray={`${len} ${c}`} strokeDashoffset={-off} transform={`rotate(-90 ${size / 2} ${size / 2})`} />; })}
      </Svg>
      <Count on={on} value={total} style={{ color: W, fontSize: 40, fontWeight: '800' }} />
      <Text style={st.lgdT}>zones</Text>
      <Text style={[st.lgdT, { marginTop: 4, color: W, fontWeight: '600' }]}>{lt} let</Text>
    </View>
  );
}
const SHADE = ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0.34)', 'rgba(255,255,255,0.48)', 'rgba(255,255,255,0.62)', 'rgba(255,255,255,0.78)', 'rgba(255,255,255,0.9)'];
function Plan({ types, width }: { types: Array<[string, number, number, number]>; width: number }) {
  const cols = 16, gap = 3, c = (width - gap * (cols - 1)) / cols;
  let y = 0; const cells: React.ReactNode[] = [];
  types.forEach(([t, n, , l], ti) => {
    for (let q = 0; q < n; q++) { const x = (q % cols) * (c + gap), yy = y + Math.floor(q / cols) * (c + gap); cells.push(<Rect key={t + q} x={x} y={yy} width={c} height={c} rx={2} fill={q < l ? W : SHADE[ti % SHADE.length]} />); }
    y += Math.ceil(n / cols) * (c + gap) + 6;
  });
  return <Svg width={width} height={y} accessibilityLabel="Site plan">{cells}</Svg>;
}
/** A labelled bar; tap it to show its share. */
function Bar({ l, v, p, on, delay = 0, more, onPress }: { l: string; v: string; p: number; on: boolean; delay?: number; more?: string; onPress?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={l + ', ' + v} onPress={onPress ?? (() => setOpen((o) => !o))} style={({ pressed }) => [{ gap: 6, paddingVertical: 4 }, pressed ? { opacity: 0.75 } : null]}>
      <View style={st.barH}><Text style={st.barL} numberOfLines={1}>{l}</Text><Text style={st.barV}>{v}</Text></View>
      <Grow on={on} p={p} delay={delay} />
      {open && more ? <Text style={st.barMore}>{more}</Text> : null}
    </Pressable>
  );
}

function Card({ k, d, on, go }: { k: Key; d: Data; on: boolean; go: (j: number) => void }) {
  const [w, setW] = useState(0);
  const small = useWindowDimensions().height < 740;
  const pic = (node: React.ReactNode, to: number, label: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => go(to)} style={st.pic} onLayout={(e) => setW(e.nativeEvent.layout.width)}>{node}</Pressable>
  );
  if (k === 'attendance' && d.att) { const A = d.att, nm = Math.max(0, A.duty - A.p - A.a - A.l), p = Math.round((A.p / (A.duty || 1)) * 100), a = Math.round((A.a / (A.duty || 1)) * 100);
    return (<><Head k={k} right="Today" n={A.p} unit=" present" line={`out of ${fmt(A.duty)} staff on duty across ${A.nsites} sites`} on={on} />
      {pic(<People p={p} a={a} on={on} />, 2, 'Sites')}
      <Legend items={[['Each figure is 1% of staff.'], ['present', W], ['absent', 'rgba(255,255,255,0.55)'], ['not marked', W22]]} />
      <Three on={on} a={[[A.a, '', 'Absent', () => go(2)], [A.l, '', 'On leave', () => go(3)], [nm, '', 'Not marked yet', () => go(2)]]} /></>); }
  if (k === 'property' && d.prop) { const P = d.prop;
    return (<><Head k={k} right="Camps and buildings" n={pct(P.occ, P.rooms)} dec={1} unit="%" line={`${fmt(P.occ)} of ${fmt(P.rooms)} rooms are let, ${P.free} are free`} on={on} />
      <PropRing per={tidy(P.per)} rooms={P.rooms} free={P.free} on={on} small={small} onOpen={() => go(1)} />
      <Three on={on} a={[[Math.round(P.monthly / 1000), 'K', 'AED rent a month', () => go(3)], [P.active, '', 'Active leases', () => go(3)], [P.ending60, '', 'End in 60 days', () => go(2)]]} /></>); }
  if (k === 'masaar' && d.mac) { const M = d.mac;
    return (<><Head k={k} right="Leasing" n={M.zones - M.let} unit=" zones free" line={`${M.let} of ${M.zones} zones let, ${(M.area / 1e6).toFixed(2)}M sq ft in all`} on={on} />
      {pic(<Ring types={M.types} total={M.zones} let={M.let} on={on} />, 1, 'Zones by type')}
      <View style={{ gap: 6 }}>{M.types.map(([t, n, , l], i) => (
        <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: RING[i % RING.length] }} />
          <Text style={[st.lgdT, { flex: 1 }]} numberOfLines={1}>{t}</Text>
          <Text style={[st.lgdT, { fontWeight: '700', color: W }]}>{n}</Text>
          <Text style={[st.lgdT, { width: 62, textAlign: 'right' }]}>{l ? `${l} let` : 'all free'}</Text>
        </View>))}</View>
      <Three on={on} a={[[M.zones, '', 'Zones', () => go(1)], [Math.round(M.area / 1000), 'K', 'Square feet', () => go(2)], [M.let, '', 'Let so far', () => go(3)]]} /></>); }
  if (k === 'rfid' && d.rfid) { const R = d.rfid;
    return (<><Head k={k} right="Tagging" n={Math.round(pct(R.tagged, R.bought))} unit="% tagged" line={`${fmt(R.tagged)} of ${fmt(R.bought)} bins bought now carry an RFID tag`} on={on} />
      <View style={[st.pic, { width: '100%', gap: 13 }]}>{R.sizes.map(([l, t, b], i) => <Bar key={l} l={l} v={`${fmt(t)} of ${fmt(b)}`} p={(t / (b || 1)) * 100} on={on} delay={i * 120} onPress={() => go(2)} />)}</View>
      <Three on={on} a={[[R.today, '', 'Tagged today', () => go(1)], [R.muni, '', 'Municipality bins', () => go(4)], [R.onOrder, '', 'On order', () => go(4)]]} /></>); }
  if (k === 'recruitment' && d.rec) { const C = d.rec, g = (s: string) => C.stages.find((x) => x[0] === s)?.[1] ?? 0;
    const steps: Array<[string, number]> = [['Vacancies', C.vacancies], ['In process', C.inProcess], ['Offer issued', g('Offer issued')], ['Processing', g('Processing')], ['Visa issued', g('Visa issued')], ['Documents', g('Documents pending') + g('Documents submitted')]];
    return (<><Head k={k} right="Overseas hiring" n={C.inProcess} unit=" in process" line={`for ${C.vacancies} vacancies, with ${g('Visa issued')} visas already issued`} on={on} />
      <View style={[st.pic, { width: '100%', gap: 5 }]}>{steps.map(([l, v], i) => (
        <Rise key={l} on={on} delay={i * 90} style={{ width: `${100 - i * 11}%`, alignSelf: 'center' }}>
          <Pressable accessibilityRole="button" onPress={() => go(i === 0 ? 2 : 1)} style={({ pressed }) => [st.fun, pressed ? { opacity: 0.8 } : null]}><Text style={st.funT}>{l}</Text><Text style={st.funV}>{v}</Text></Pressable>
        </Rise>))}</View>
      <Three on={on} a={[[C.new7, '', 'New this week', () => go(1)], [C.signed, '', 'Offers signed', () => go(1)], [C.openings.length, '', 'Open roles', () => go(2)]]} /></>); }
  return null;
}

// ——— Detail pages ———
const Rw = ({ l, s, v, on, delay = 0 }: { l: string; s?: string; v: string; on: boolean; delay?: number }) => {
  const [open, setOpen] = useState(false);
  return (<Rise on={on} delay={delay}><Pressable accessibilityRole="button" onPress={() => setOpen((o) => !o)} style={({ pressed }) => [st.rw, pressed ? { opacity: 0.75 } : null]}>
    <View style={{ flex: 1 }}><Text style={st.rwL} numberOfLines={open ? undefined : 1}>{l}</Text>{s && (open || s.length < 44) ? <Text style={st.rwS}>{s}</Text> : s ? <Text style={st.rwS} numberOfLines={1}>{s}</Text> : null}</View>
    <Text style={st.rwV}>{v}</Text></Pressable></Rise>);
};
function Cols({ data, on }: { data: Array<[string, number]>; on: boolean }) {
  const mx = Math.max(1, ...data.map((x) => x[1]));
  const [sel, setSel] = useState<number | null>(null);
  return (<View style={{ gap: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 190 }}>{data.map(([l, v], i) => (
      <Pressable key={l + i} accessibilityRole="button" accessibilityLabel={l + ', ' + v} onPress={() => setSel(i)} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4, height: '100%' }}>
        <Text style={[st.colT, sel === i ? { color: W, fontWeight: '700' } : null]} numberOfLines={1}>{v ? fmt(v) : ''}</Text>
        <ColBar on={on} hgt={Math.max(2, (v / mx) * 140)} delay={i * 45} strong={sel === null ? i === data.length - 1 : sel === i} />
        <Text style={st.colT} numberOfLines={1}>{l.split(' ').pop()}</Text>
      </Pressable>))}</View>
    <Text style={st.lgdT}>{sel === null ? 'Tap a day to pick it out.' : `${data[sel][0]}: ${fmt(data[sel][1])}`}</Text>
  </View>);
}
function ColBar({ on, hgt, delay, strong }: { on: boolean; hgt: number; delay: number; strong: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (on) Animated.timing(v, { toValue: hgt, duration: 650, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); else v.setValue(0); }, [on, hgt]);
  return <Animated.View style={{ width: '100%', height: v, backgroundColor: W, opacity: strong ? 1 : 0.6, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }} />;
}
const share = (v: number, t: number) => (t ? Math.round((v / t) * 1000) / 10 + '%' : '');

function details(k: Key, d: Data): Slide[] {
  if (k === 'attendance' && d.att) { const A = d.att, all = A.status.reduce((s, x) => s + x[1], 0); return [
    { title: 'Last 7 days', body: (on) => <Cols data={A.week} on={on} /> },
    { title: 'Biggest sites today', body: (on) => <View style={{ gap: 6 }}>{A.sites.slice(0, 9).map(([s, t, p, a, m], i) => <Bar key={s} l={s} v={m ? `${fmt(p)} of ${fmt(t)}` : 'not marked'} p={t ? (p / t) * 100 : 0} on={on} delay={i * 60} more={m ? `${a} absent · ${t - m} not marked · ${share(p, t)} present` : `${fmt(t)} staff, attendance not marked yet`} />)}</View> },
    { title: 'Workforce by status', body: (on) => <View>{A.status.map(([l, v], i) => <Rw key={l} l={l} s={share(v, all) + ' of everyone on the register'} v={fmt(v)} on={on} delay={i * 60} />)}</View> }]; }
  if (k === 'property' && d.prop) { const P = d.prop; return [
    { title: 'Rooms by property', body: (on) => <View style={{ gap: 6 }}>{tidy(P.per).slice(0, 10).map(([n, o, t], i) => <Bar key={n} l={n} v={`${o} of ${t}`} p={(o / (t || 1)) * 100} on={on} delay={i * 50} more={`${t - o} free · ${share(o, t)} let`} />)}</View> },
    { title: 'Leases ending soon', body: (on) => <View>{P.ending.length ? P.ending.map(([p, c, dt, m, r], i) => <Rw key={c + i} l={c} s={`${p} · ${r} room${r === 1 ? '' : 's'} · AED ${fmt(m)} a month`} v={dt} on={on} delay={i * 60} />) : <Text style={st.lgdT}>No leases end in the next 60 days.</Text>}</View> },
    { title: 'Tenants', body: (on) => <View>{([['Active leases', P.active], ['Tenant companies', P.clients], ['Rent a month, AED', P.monthly], ['Leases ending in 60 days', P.ending60], ['Rooms free to let', P.free]] as Array<[string, number]>).map(([l, v], i) => <Rw key={l} l={l} v={fmt(v)} on={on} delay={i * 60} />)}</View> }]; }
  if (k === 'masaar' && d.mac) { const M = d.mac, big = Math.max(1, ...M.types.map((t) => t[2])); return [
    { title: 'Zones by type', body: (on) => <View style={{ gap: 8 }}>{M.types.map(([t, n, , l], i) => <Bar key={t} l={t} v={`${n - l} of ${n} free`} p={((n - l) / (n || 1)) * 100} on={on} delay={i * 70} more={`${l} let · ${share(n, M.zones)} of all zones`} />)}</View> },
    { title: 'Area by type', body: (on) => <View style={{ gap: 8 }}>{M.types.map(([t, n, a], i) => <Bar key={t} l={t} v={Math.round(a / 1000) + 'K sq ft'} p={(a / big) * 100} on={on} delay={i * 70} more={`${share(a, M.area)} of the site · about ${fmt(a / (n || 1))} sq ft a zone`} />)}</View> },
    { title: 'Leases', body: (on) => <View>{M.leases.length ? M.leases.map(([z, t, dt], i) => <Rw key={z} l={z + ' · ' + t} s={dt} v="" on={on} delay={i * 60} />) : <Text style={st.lgdT}>No zones let yet.</Text>}</View> }]; }
  if (k === 'rfid' && d.rfid) { const R = d.rfid; return [
    { title: 'Last 14 days', body: (on) => <Cols data={R.days} on={on} /> },
    { title: 'By bin size', body: (on) => <View style={{ gap: 8 }}>{R.sizes.map(([l, t, b], i) => <Bar key={l} l={l} v={`${fmt(t)} of ${fmt(b)}`} p={(t / (b || 1)) * 100} on={on} delay={i * 80} more={t > b ? `${t - b} more than bought: municipality and client bins found on site are tagged too` : `${b - t} still to tag · ${share(t, b)} done`} />)}</View> },
    { title: 'By waste stream', body: (on) => <View style={{ gap: 8 }}>{R.streams.map(([l, v], i) => <Bar key={l} l={l} v={fmt(v)} p={(v / (R.tagged || 1)) * 100} on={on} delay={i * 80} more={share(v, R.tagged) + ' of all tags'} />)}<View style={{ height: 13 }} />{R.months.map(([l, v], i) => <Rw key={l} l={l} s="Bins tagged" v={fmt(v)} on={on} delay={300 + i * 60} />)}</View> },
    { title: 'Found on site', body: (on) => <View>{([['Municipality bins', 'Tagged as found', R.muni], ['Client-owned bins', '', R.client], ['Bins on order', 'Not yet received', R.onOrder], ['Bins bought', '', R.bought]] as Array<[string, string, number]>).map(([l, s, v], i) => <Rw key={l} l={l} s={s} v={fmt(v)} on={on} delay={i * 60} />)}</View> }]; }
  if (k === 'recruitment' && d.rec) { const C = d.rec, mx = Math.max(1, ...C.stages.map((s) => s[1])); return [
    { title: 'By stage', body: (on) => <View style={{ gap: 6 }}>{C.stages.map(([l, v], i) => <Bar key={l} l={l} v={String(v)} p={(v / mx) * 100} on={on} delay={i * 60} more={share(v, C.inProcess) + ' of candidates in process'} />)}</View> },
    { title: 'Openings', body: (on) => <View style={{ gap: 8 }}>{C.openings.map(([t, v, p, vi], i) => <Bar key={t} l={t} v={`${p} for ${v}`} p={(Math.min(p, v) / (v || 1)) * 100} on={on} delay={i * 70} more={`${vi} visa${vi === 1 ? '' : 's'} issued · ${Math.max(0, v - p)} places not yet covered`} />)}</View> },
    { title: 'Top agencies', body: (on) => <View>{C.agencies.map(([a, n], i) => <Rw key={a} l={a} s={share(n, C.inProcess) + ' of candidates in process'} v={String(n)} on={on} delay={i * 60} />)}</View> }]; }
  return [];
}

const st = StyleSheet.create({
  fill: { flex: 1 },
  card: { paddingLeft: 22, paddingRight: 22, gap: 14, overflow: 'hidden' },
  ey: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 },
  eyT: { color: W85, fontSize: 14, fontWeight: '600' },
  pill: { minHeight: 36, minWidth: 44, paddingHorizontal: 12, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  pillT: { color: W, fontSize: 14, fontWeight: '600' },
  h1: { color: W, fontSize: 30, lineHeight: 34, fontWeight: '700', letterSpacing: -0.5 },
  h2: { color: W, fontSize: 21, lineHeight: 26, fontWeight: '600', opacity: 0.94 },
  hn: { color: W, fontSize: 92, lineHeight: 96, fontWeight: '800', letterSpacing: -4, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 20, fontWeight: '600', color: W85 },
  small: { color: W85, fontSize: 13 },
  idx: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 58, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.1)' },
  idxV: { color: W, fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  idxU: { color: W, fontSize: 16, fontWeight: '700' },
  idxT: { color: W, opacity: 0.9, fontSize: 14, flex: 1 },
  pic: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 130 },
  lgd: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 },
  lgdT: { color: W, opacity: 0.9, fontSize: 13 },
  three: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.1)', paddingVertical: 10, paddingHorizontal: 10, minHeight: 64 },
  threeV: { color: W, fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  threeU: { color: W, fontSize: 15, fontWeight: '700' },
  threeL: { color: W85, fontSize: 12, lineHeight: 15 },
  more: { minHeight: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  moreT: { color: W, fontSize: 15, fontWeight: '600' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 2 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.4)' },
  dotOn: { width: 20, backgroundColor: W },
  barH: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  barL: { color: W, fontSize: 14, fontWeight: '600', flex: 1 },
  barV: { color: W85, fontSize: 14, fontVariant: ['tabular-nums'] },
  barMore: { color: W, fontSize: 13, opacity: 0.9 },
  track: { backgroundColor: W22, overflow: 'hidden' },
  fun: { minHeight: 34, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.92)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, minWidth: 150 },
  funT: { color: '#3B2475', fontSize: 13, fontWeight: '600' },
  funV: { color: '#3B2475', fontSize: 16, fontWeight: '700' },
  rw: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.22)' },
  rwL: { color: W, fontSize: 15 },
  rwS: { color: W85, fontSize: 13 },
  rwV: { color: W, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  colT: { color: W85, fontSize: 11 },
});
