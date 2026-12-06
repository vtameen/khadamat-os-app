import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiError, OfflineError, SITE } from '../api';
import { useSession } from '../session';
import { canFn, DIVISIONS, Fn, Mod, modsFor, Native } from '../modules';
import { arraysOf, fieldsOf, loadRows, matches, Rec, rightOf, Source, subOf, titleOf } from '../records';
import { Glimpse, loadSummary } from '../exec';
import { BackLink, Caption, Empty, Group, LargeTitle, Loading, Notice, PrimaryButton, Row, Section } from '../ui';
import { Icon } from '../icons';
import { useLayout } from '../layout';
import { C, NUM, R, S, T, Tone } from '../theme';

// The Modules tab (5 Dec 2026): every module the person can open on the web, grouped by
// division, then each module's own home (figure, main action, functions, recent records),
// then live record lists and a record view. Lists read the same routes as the website.

const errText = (e: unknown) => (e instanceof OfflineError ? 'No signal. Pull down to try again.' : e instanceof ApiError ? (e.status === 403 ? 'Your access does not include this list.' : e.message) : 'Could not load this list');
const toTone = (t?: string): Tone => (t === 'bad' || t === 'warn' || t === 'ok' ? t : '');
const openWeb = (path: string) => { void Linking.openURL(SITE + path); };

type Nav = { mod?: string; fn?: string; rec?: Rec | null };

export function Modules({ onNative, nav, setNav }: { onNative: (n: Native) => void; nav: Nav; setNav: (n: Nav) => void }) {
  const { user } = useSession();
  const mods = useMemo(() => (user ? modsFor(user) : []), [user]);
  const [sum, setSum] = useState<Record<string, Glimpse>>({});
  useEffect(() => { void loadSummary().then(setSum).catch(() => undefined); }, []);
  const mod = mods.find((m) => m.key === nav.mod);
  const fn = mod?.fns.find((f) => f.key === nav.fn);

  if (mod && fn && fn.source && nav.rec) return <RecordView mod={mod} fn={fn} rec={nav.rec} onBack={() => setNav({ mod: mod.key, fn: fn.key })} />;
  if (mod && fn && fn.source) return <RecordList mod={mod} fn={fn} src={fn.source} onBack={() => setNav({ mod: mod.key })} onOpen={(r) => setNav({ mod: mod.key, fn: fn.key, rec: r })} />;
  if (mod) return <ModuleHome mod={mod} g={mod.glimpse ? sum[mod.glimpse] : null} onBack={() => setNav({})}
    onFn={(f) => { if (f.native) onNative(f.native); else if (f.web) openWeb(f.web); else setNav({ mod: mod.key, fn: f.key }); }} />;
  return <Launcher mods={mods} sum={sum} onOpen={(m) => setNav({ mod: m.key })} />;
}

function Launcher({ mods, sum, onOpen }: { mods: Mod[]; sum: Record<string, Glimpse>; onOpen: (m: Mod) => void }) {
  const [q, setQ] = useState('');
  const { content } = useLayout();
  const cols = content >= 700 ? 5 : 3;
  const tileW = Math.floor((Math.min(content, 900) - 40 - (cols - 1) * S.s) / cols);
  const hit = (m: Mod) => !q || (m.label + ' ' + m.division + ' ' + m.fns.map((f) => f.label).join(' ')).toLowerCase().includes(q.trim().toLowerCase());
  const groups = DIVISIONS.map((d) => ({ d, ms: mods.filter((m) => m.division === d && hit(m)) })).filter((g) => g.ms.length);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.ground }} contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
      <LargeTitle title="Modules" sub={mods.length + ' modules · shown by your access'} />
      <View style={s.search}>
        <Icon name="search" size={18} color={C.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search modules or functions" placeholderTextColor={C.muted} style={s.searchInput}
          accessibilityLabel="Search modules or functions" autoCorrect={false} clearButtonMode="while-editing" />
      </View>
      {groups.map(({ d, ms }) => (
        <View key={d} style={{ gap: S.s }}>
          <Text style={T.kicker} accessibilityRole="header">{d}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.s }}>
            {ms.map((m) => {
              const g = m.glimpse ? sum[m.glimpse] : null;
              return (
                <Pressable key={m.key} accessibilityRole="button" accessibilityLabel={m.label + (g?.l ? ', ' + g.l : '')} onPress={() => onOpen(m)}
                  style={({ pressed }) => [s.tile, { width: tileW, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
                  <View style={[s.tag, { backgroundColor: m.color }]}><Text style={s.tagText}>{m.tag}</Text></View>
                  <Text style={s.tileText} numberOfLines={2}>{m.label}</Text>
                  {g?.v ? <Text style={[T.caption, NUM, toTone(g.tone) === 'bad' ? { color: C.red } : null]} numberOfLines={1}>{g.v}{g.u ? ' ' + g.u : ''}</Text> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      {!groups.length ? <Empty title="Nothing matches" body="Try another word." icon="search" /> : null}
      <Caption style={{ textAlign: 'center' }}>Settings and user access stay on the web.</Caption>
    </ScrollView>
  );
}

function ModuleHome({ mod, g, onBack, onFn }: { mod: Mod; g: Glimpse | null | undefined; onBack: () => void; onFn: (f: Fn) => void }) {
  const { user } = useSession();
  const fns = mod.fns.filter((f) => user && canFn(user, f));
  const main = mod.main ? fns.find((f) => f.key === mod.main?.fn) : undefined;
  const first = fns.find((f) => f.source);
  const [recent, setRecent] = useState<Rec[] | null>(null);
  useEffect(() => {
    if (!first?.source) { setRecent([]); return; }
    void loadRows(first.source, user?.id ?? '').then((r) => setRecent(r.slice(0, 4))).catch(() => setRecent([]));
  }, [first?.key, user?.id]);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.ground }} contentContainerStyle={s.wrap}>
      <BackLink label="Modules" onPress={onBack} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.m }}>
        <View style={[s.tag, { width: 48, height: 48, borderRadius: 13, backgroundColor: mod.color }]}><Text style={s.tagText}>{mod.tag}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={T.caption}>{mod.division}</Text>
          <Text style={T.title2} accessibilityRole="header" numberOfLines={2}>{mod.label}</Text>
        </View>
      </View>
      {g?.v ? (
        <View style={s.figure}>
          <Text style={[T.title, NUM, toTone(g.tone) === 'bad' ? { color: C.red } : toTone(g.tone) === 'warn' ? { color: C.amber } : null]}>{g.v}<Text style={T.section}>{g.u ? ' ' + g.u : ''}</Text></Text>
          {g.l ? <Text style={T.sub}>{g.l}</Text> : null}
        </View>
      ) : null}
      {mod.note ? <Notice tone="info" text={mod.note} /> : null}
      {main ? <PrimaryButton label={mod.main!.label} onPress={() => onFn(main)} /> : null}
      {fns.length ? (
        <Section title="Functions">
          <Group>
            {fns.map((f) => <Row key={f.key} title={f.label} sub={f.web ? (f.sub ? f.sub + ' · ' : '') + 'Opens on the web' : f.sub} chevron onPress={() => onFn(f)} minHeight={52}
              right={f.web ? <Icon name="more" size={18} color={C.faint} /> : undefined} />)}
          </Group>
        </Section>
      ) : null}
      {first && recent && recent.length ? (
        <Section title="Recent">
          <Group>{recent.map((r, i) => { const rt = rightOf(r, first.source); return <Row key={i} title={titleOf(r, first.source)} sub={subOf(r, first.source) || undefined}
            right={rt ? <Text style={[T.caption, NUM]}>{rt.u ? rt.u + ' ' : ''}{rt.v}</Text> : undefined} />; })}</Group>
        </Section>
      ) : null}
    </ScrollView>
  );
}

function RecordList({ mod, fn, src, onBack, onOpen }: { mod: Mod; fn: Fn; src: Source; onBack: () => void; onOpen: (r: Rec) => void }) {
  const { user } = useSession();
  const [rows, setRows] = useState<Rec[] | null>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    try { setRows(await loadRows(src, user?.id ?? '')); setError(''); } catch (e) { setError(errText(e)); setRows((p) => p ?? []); }
  }, [src, user?.id]);
  useEffect(() => { void load(); }, [load]);
  const shown = (rows ?? []).filter((r) => matches(r, q));
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.ground }} contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.teal} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      <BackLink label={mod.label} onPress={onBack} />
      <LargeTitle title={fn.label} sub={rows ? (q ? shown.length + ' of ' : '') + rows.length + (rows.length === 1 ? ' record' : ' records') : undefined} />
      <View style={s.search}>
        <Icon name="search" size={18} color={C.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor={C.muted} style={s.searchInput} accessibilityLabel={'Search ' + fn.label} autoCorrect={false} clearButtonMode="while-editing" />
      </View>
      {error ? <Notice tone="bad" text={error} /> : null}
      {rows === null ? <View style={{ height: 200 }}><Loading /></View> : shown.length ? (
        <Group>
          {shown.slice(0, 200).map((r, i) => {
            const rt = rightOf(r, src);
            return <Row key={String(r.id ?? i)} title={titleOf(r, src)} sub={subOf(r, src) || undefined} chevron onPress={() => onOpen(r)} minHeight={55}
              right={rt ? <View style={{ alignItems: 'flex-end' }}><Text style={[T.bodyStrong, NUM]}>{rt.v}</Text>{rt.u ? <Text style={T.caption}>{rt.u}</Text> : null}</View> : undefined} />;
          })}
        </Group>
      ) : !error ? <Empty title={q ? 'Nothing matches' : 'Nothing here yet'} icon="list" /> : null}
      {shown.length > 200 ? <Caption style={{ textAlign: 'center' }}>Showing the first 200. Search to find others.</Caption> : null}
    </ScrollView>
  );
}

function RecordView({ mod, fn, rec, onBack }: { mod: Mod; fn: Fn; rec: Rec; onBack: () => void }) {
  const fields = fieldsOf(rec);
  const lists = arraysOf(rec);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.ground }} contentContainerStyle={s.wrap}>
      <BackLink label={fn.label} onPress={onBack} />
      <View>
        <Text style={T.caption}>{mod.label}</Text>
        <Text style={T.title2} accessibilityRole="header">{titleOf(rec, fn.source)}</Text>
        {subOf(rec, fn.source) ? <Text style={T.sub}>{subOf(rec, fn.source)}</Text> : null}
      </View>
      <Group>{fields.map((f) => <Row key={f.k} title={f.v} sub={f.k} />)}</Group>
      {lists.map((l) => (
        <Section key={l.k} title={l.k}>
          <Group>{l.rows.slice(0, 50).map((r, i) => <Row key={i} title={titleOf(r)} sub={subOf(r) || undefined}
            right={(() => { const rt = rightOf(r); return rt ? <Text style={[T.caption, NUM]}>{rt.u ? rt.u + ' ' : ''}{rt.v}</Text> : undefined; })()} />)}</Group>
        </Section>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 20, paddingBottom: 120, gap: S.l, maxWidth: 900, width: '100%', alignSelf: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: S.s, backgroundColor: C.fill, borderRadius: 10, paddingHorizontal: 10, minHeight: 40 },
  searchInput: { flex: 1, fontSize: 17, color: C.ink, paddingVertical: 8 },
  tile: { backgroundColor: C.card, borderRadius: R.inner + 3, minHeight: 96, padding: S.s, alignItems: 'center', justifyContent: 'center', gap: 5 },
  tag: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tagText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  tileText: { fontSize: 13, lineHeight: 16, fontWeight: '600', color: C.ink, textAlign: 'center' },
  figure: { backgroundColor: C.card, borderRadius: R.card, padding: 16, gap: 2 },
});
