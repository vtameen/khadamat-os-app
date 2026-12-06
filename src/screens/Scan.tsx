import React, { useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { api } from '../api';
import { fieldsOf, Rec } from '../records';
import { Btn, Group, LargeTitle, Notice, PrimaryButton, Row, Section, tick } from '../ui';
import { C, R, S, T } from '../theme';

// One scanner (5 Dec 2026). The code decides what opens: a staff ID shows the person,
// a Khadamat OS link names its module, anything else is shown as text.
type Found = { kind: 'staff'; emp: Rec } | { kind: 'link'; url: string; module: string } | { kind: 'text'; text: string };

const MODULE_BY_PATH: Record<string, string> = {
  campops: 'Camp Ops', camp: 'Camp Ops', rfid: 'RFID', waste: 'Site Visits', handover: 'Handover', property: 'Property', masaar: 'Masaar',
  sijil: 'Sijil', receipts: 'Receipts', lpo: 'LPO', payreq: 'Payment Requests', recruit: 'Recruitment', attendance: 'Attendance',
};

export function Scan() {
  const [perm, ask] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<Found | null>(null);
  const [typed, setTyped] = useState('');
  const [err, setErr] = useState('');

  const read = async (raw: string) => {
    const code = raw.trim(); if (!code || busy) return;
    setBusy(true); setErr(''); tick('success');
    try {
      const id = /\b(KHD|ALM)?\s?-?(\d{3,6})\b/i.exec(code);
      if (/^https?:\/\//i.test(code)) {
        const path = code.replace(/^https?:\/\/[^/]+\//i, '').split(/[/?#]/)[0].toLowerCase();
        setFound({ kind: 'link', url: code, module: MODULE_BY_PATH[path] ?? 'Khadamat OS' });
      } else if (id) {
        const want = code.toUpperCase().replace(/\s|-/g, '');
        const r = await api<{ data?: Rec[] }>('/employees').catch(() => ({ data: [] as Rec[] }));
        const emp = (r.data ?? []).find((e) => String(e.empId ?? e.id ?? '').toUpperCase().replace(/\s|-/g, '') === want);
        setFound(emp ? { kind: 'staff', emp } : { kind: 'text', text: code });
      } else setFound({ kind: 'text', text: code });
    } finally { setBusy(false); }
  };

  if (found) return (
    <ScrollView style={{ flex: 1, backgroundColor: C.ground }} contentContainerStyle={s.wrap}>
      <LargeTitle title={found.kind === 'staff' ? String(found.emp.name ?? 'Staff') : found.kind === 'link' ? found.module : 'Code read'}
        sub={found.kind === 'staff' ? [found.emp.empId, found.emp.site, found.emp.status].filter(Boolean).join(' · ') : undefined} />
      {found.kind === 'staff' ? <Group>{fieldsOf(found.emp).slice(0, 14).map((f) => <Row key={f.k} title={f.v} sub={f.k} />)}</Group> : null}
      {found.kind === 'link' ? <>
        <Notice tone="info" text={'This sticker belongs to ' + found.module + '.'} />
        <Btn kind="plain" label="Open on the web" onPress={() => void Linking.openURL(found.url)} />
      </> : null}
      {found.kind === 'text' ? <Group><Row title={found.text} sub="Not a staff ID or a Khadamat OS sticker" /></Group> : null}
      <PrimaryButton label="Scan another" icon="scan" onPress={() => setFound(null)} />
    </ScrollView>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.ground }} contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
      <LargeTitle title="Scan" sub="Staff ID, gate or checkpoint sticker, bin tag, room door" />
      {Platform.OS !== 'web' && perm?.granted ? (
        <View style={s.camera}><CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr', 'code128', 'code39', 'ean13'] }}
          onBarcodeScanned={busy ? undefined : (r) => void read(r.data)} /></View>
      ) : Platform.OS !== 'web' ? (
        <PrimaryButton label="Allow the camera" icon="camera" onPress={() => void ask()} />
      ) : <Notice tone="info" text="The camera scanner runs in the phone app." />}
      <Section title="Or type the code">
        <View style={s.field}>
          <TextInput value={typed} onChangeText={setTyped} placeholder="e.g. KHD1234" placeholderTextColor={C.muted} autoCapitalize="characters" autoCorrect={false}
            style={{ flex: 1, fontSize: 17, color: C.ink }} onSubmitEditing={() => void read(typed)} returnKeyType="go" accessibilityLabel="Code" />
          <Btn kind="text" label="Open" onPress={() => void read(typed)} />
        </View>
      </Section>
      {err ? <Notice tone="bad" text={err} /> : null}
      <Text style={[T.caption, { textAlign: 'center' }]}>Camp staff rounds keep their own scanner in Camp Ops.</Text>
    </ScrollView>
  );
}
const s = StyleSheet.create({
  wrap: { padding: 20, paddingBottom: 120, gap: S.l, maxWidth: 700, width: '100%', alignSelf: 'center' },
  camera: { height: 380, borderRadius: R.card, overflow: 'hidden', backgroundColor: '#000' },
  field: { flexDirection: 'row', alignItems: 'center', gap: S.s, backgroundColor: C.card, borderRadius: R.inner, paddingLeft: 16, minHeight: 50 },
});
