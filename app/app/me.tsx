import React, { useEffect, useState } from 'react';
import { Alert, Linking, Platform, Switch } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useApp } from '../src/context';
import { OwnerReference } from '../src/owner-reference';
import {
  Action,
  Card,
  c,
  Chip,
  DataLine,
  Field,
  Head,
  Message,
  Row,
  Screen,
  Section,
  Stack,
  Tag,
  TwoCol,
  Txt,
} from '../src/ui';
import { catIcons, clock, floorLabel, emptyDay, request, translateSeed } from '../src/data';
import { Icon } from '../src/ui';
import { Status } from '../src/item-views';
import { locate } from '../src/native-capture';
import type { Claim, LostReport, Match, FoundPost, CaptureMetadata } from '../src/types';
export default function Me() {
  const {
    t,
    api,
    user,
    users,
    settings,
    saveSettings,
    day,
    saveDay,
    place,
    revision,
    refresh,
    error,
    trackingProblem,
    lostPhotoDraft,
  } = useApp();
  const [address, setAddress] = useState(settings.base),
    [msg, setMsg] = useState(''),
    [busy, setBusy] = useState(''),
    [reports, setReports] = useState<LostReport[]>([]),
    [claims, setClaims] = useState<(Claim & { post?: FoundPost })[]>([]),
    [matches, setMatches] = useState<(Match & { post: FoundPost })[]>([]),
    [coords, setCoords] = useState<Partial<CaptureMetadata> | null>(null),
    [localErr, setLocalErr] = useState(false);
  useEffect(() => {
    setAddress(settings.base);
    setMsg('');
    setCoords(null);
  }, [settings.base, settings.user, settings.lang]);
  const load = React.useCallback(() => {
    let live = true;
    setLocalErr(false);
    Promise.all([
      api<LostReport[]>('/lost'),
      api<(Claim & { post?: FoundPost })[]>('/claims'),
      api<(Match & { post: FoundPost })[]>('/matches'),
    ])
      .then(([r, c, m]) => {
        if (live) {
          setReports(r);
          setClaims(c);
          setMatches(m);
        }
      })
      .catch(() => {
        if (live) setLocalErr(true);
      });
    return () => {
      live = false;
    };
  }, [api, revision]);
  useFocusEffect(load);
  async function test() {
    setBusy('test');
    setMsg('');
    try {
      const url = new URL(address.trim());
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw Error();
      const base = url.origin;
      await request(base, settings.user, settings.lang, '/health');
      saveSettings({ base });
      setMsg(t('Sunucuya bağlanıldı ve adres kaydedildi.', 'Connected. Server address saved.'));
    } catch {
      setMsg(
        t(
          'Bağlantı kurulamadı. Adresi ve Wi-Fi bağlantısını kontrol et.',
          'Connection failed. Check the address and Wi-Fi connection.',
        ),
      );
    } finally {
      setBusy('');
    }
  }
  async function debug() {
    setBusy('gps');
    setMsg('');
    try {
      setCoords(await locate());
    } catch {
      setMsg(
        t(
          'Konum alınamadı. Konum iznini ve cihaz ayarlarını kontrol et.',
          'Could not get your location. Check location permissions and device settings.',
        ),
      );
    } finally {
      setBusy('');
    }
  }
  async function reset() {
    setBusy('reset');
    setMsg('');
    try {
      await api('/dev/reset', {});
      const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('refind/day/'));
      await AsyncStorage.multiRemove(keys);
      await saveDay(emptyDay);
      refresh();
      setMsg(t('Örnek veriler sıfırlandı.', 'Demo data reset.'));
    } catch {
      setMsg(error);
    } finally {
      setBusy('');
    }
  }
  function confirm() {
    const question = t(
      'Tüm örnek ilanlar, talepler ve bu cihazdaki günlükler başlangıç durumuna döndürülsün mü?',
      'Reset all demo posts, claims and the day logs on this device?',
    );
    if (Platform.OS === 'web') {
      if (window.confirm(question)) void reset();
    } else
      Alert.alert(t('Örnek verileri sıfırla', 'Reset demo'), question, [
        { text: t('Vazgeç', 'Cancel'), style: 'cancel' },
        { text: t('Sıfırla', 'Reset'), style: 'destructive', onPress: reset },
      ]);
  }
  return (
    <Screen>
      <Head
        title={t('Profilim', 'My profile')}
        sub={
          user.name +
          ' / ' +
          (user.role === 'student'
            ? t('Öğrenci', 'Student')
            : user.role === 'staff'
              ? t('Görevli', 'Staff')
              : t('Yönetici', 'Administrator'))
        }
        action={
          <Tag
            label={user.karma + ' ' + t('yardım puanı', 'karma points')}
            tone="green"
            icon="heart-outline"
          />
        }
      />
      <TwoCol
        left={
          <Stack>
            <Card>
              <Section
                title={t('Eşyalarım', 'My items')}
                extra={
                  <Action
                    small
                    tone="light"
                    icon="add"
                    label={t('Eşya ekle', 'Add item')}
                    onPress={() => router.push({ pathname: '/post', params: { mode: 'owned' } })}
                  />
                }
              />
              {day.items.map((item) => (
                <Row key={item.id} style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 12 }}>
                  <Icon name={catIcons[item.category] || 'cube-outline'} color={c.accent} />
                  <Stack style={{ flex: 1 }} gap={2}>
                    <Txt bold size={15}>
                      {translateSeed(item.title, settings.lang)}
                    </Txt>
                    <Txt color={c.inkMuted} size={13}>
                      {[item.brand, item.model].filter(Boolean).join(', ')}
                    </Txt>
                  </Stack>
                </Row>
              ))}
              {!day.items.length && (
                <Txt color={c.inkMuted}>{t('Henüz kayıtlı eşyan yok.', 'No items saved yet.')}</Txt>
              )}
              <Tag icon="lock-closed-outline" label={t('Yalnızca bu cihazda', 'Only on this device')} />
            </Card>
            <Card>
              <Section title={t('Kayıp ilanlarım', 'My lost reports')} />
              {localErr && <Message text={error} retry={load} label={t('Tekrar dene', 'Try again')} />}
              {reports.map((r) => {
                const m = matches.find((m) => m.lostId === r.id);
                return (
                  <Stack key={r.id} style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 12 }}>
                    <Row wrap>
                      <Status status={r.status} />
                      <Txt size={13}>{clock(r.createdAt)}</Txt>
                    </Row>
                    <Txt bold>{r.analysis.title}</Txt>
                    {r.hasReferencePhoto && <OwnerReference id={r.id} />}
                    {r.lastSeenPlaceId && (
                      <Txt size={14} color={c.inkMuted}>
                        {[
                          place(r.lastSeenPlaceId),
                          r.lastSeenFloor == null ? null : floorLabel(r.lastSeenFloor, settings.lang),
                          r.lastSeenRoom,
                          r.lastSeenAt ? clock(r.lastSeenAt) : null,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </Txt>
                    )}
                    {m && (
                      <Action
                        small
                        tone="light"
                        label={m.probability + '% — ' + m.post.analysis.title}
                        onPress={() => router.push({ pathname: '/item', params: { id: m.foundId } })}
                      />
                    )}
                  </Stack>
                );
              })}
              {!localErr && !reports.length && (
                <Txt color={c.inkMuted}>{t('Açık kayıp ilanın yok.', 'No lost reports yet.')}</Txt>
              )}
              <Action
                small
                tone="light"
                icon="image-outline"
                label={t('Fotoğrafla kayıp bildir', 'Report a loss with a photo')}
                onPress={() => {
                  lostPhotoDraft.current = null;
                  router.push({ pathname: '/post', params: { mode: 'lost' } });
                }}
              />
              <Action
                small
                tone="light"
                label={t('Kayıp eşyamı ara', 'Find my lost item')}
                onPress={() => router.push('/ask')}
              />
            </Card>
            <Card>
              <Section title={t('Sahiplik taleplerim', 'My claims')} />
              {claims.map((v) => (
                <Stack key={v.id}>
                  <Status status={v.status} />
                  <Action
                    tone="light"
                    label={v.post?.analysis.title || t('Talebi aç', 'Open claim')}
                    onPress={() => router.push({ pathname: '/item', params: { id: v.foundId } })}
                  />
                </Stack>
              ))}
              {!claims.length && (
                <Txt color={c.inkMuted}>{t('Henüz sahiplik talebin yok.', 'No claims yet.')}</Txt>
              )}
            </Card>
          </Stack>
        }
        right={
          <Stack>
            <Card>
              <Section title={t('Ayarlar', 'Settings')} icon="options-outline" />
              <Txt bold size={14}>
                {t('Örnek profil', 'Demo profile')}
              </Txt>
              <Row wrap>
                {users
                  .filter((u) => ['u_elif', 'u_can', 'u_ayse', 'u_murat'].includes(u.id))
                  .map((u) => (
                    <Chip
                      key={u.id}
                      label={u.name}
                      active={user.id === u.id}
                      onPress={() => saveSettings({ user: u.id })}
                    />
                  ))}
              </Row>
              <Txt bold size={14}>
                {t('Dil', 'Language')}
              </Txt>
              <Row wrap>
                <Chip
                  label="Türkçe"
                  active={settings.lang === 'tr'}
                  onPress={() => saveSettings({ lang: 'tr' })}
                />
                <Chip
                  label="English"
                  active={settings.lang === 'en'}
                  onPress={() => saveSettings({ lang: 'en' })}
                />
              </Row>
              <Field
                label={t('Sunucu adresi', 'Server address')}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                value={address}
                onChangeText={setAddress}
              />
              <Action
                small
                tone="light"
                label={t('Bağlantıyı test et ve kaydet', 'Test connection and save')}
                onPress={test}
                busy={busy === 'test'}
              />
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt bold size={14} style={{ flex: 1 }}>
                  {t('Konumumu açıkken kaydet', 'Record location while app is open')}
                </Txt>
                <Switch
                  accessibilityLabel={t('Konum takibi', 'Track location')}
                  value={settings.tracking}
                  onValueChange={(v) => saveSettings({ tracking: v })}
                />
              </Row>
              {trackingProblem && (
                <Txt size={13} color={c.lostInk}>
                  {t('Konum izni gerekiyor.', 'Location permission is required.')}
                </Txt>
              )}
              <Action
                small
                tone="light"
                label={t('Cihaz konumunu ölç', 'Check device location')}
                onPress={debug}
                busy={busy === 'gps'}
              />
              {coords && (
                <Stack>
                  <DataLine
                    label={t('Koordinatlar', 'Coordinates')}
                    value={coords.lat?.toFixed(5) + ', ' + coords.lng?.toFixed(5)}
                  />
                  <DataLine
                    label={t('Doğruluk', 'Accuracy')}
                    value={coords.accuracyM == null ? '—' : '± ' + Math.round(coords.accuracyM) + ' m'}
                  />
                  <DataLine
                    label={t('Rakım', 'Altitude')}
                    value={coords.altitudeM == null ? '—' : Math.round(coords.altitudeM) + ' m'}
                  />
                </Stack>
              )}
              {msg && <Message text={msg} />}
            </Card>
            <Card>
              <Section title={t('Kampüs yönetimi', 'Campus administration')} />
              <Action
                small
                tone="light"
                icon="open-outline"
                label={t('Yönetim panelini aç', 'Open admin dashboard')}
                onPress={() =>
                  Linking.openURL(
                    settings.base +
                      '/admin?lang=' +
                      settings.lang +
                      (user.role !== 'student' ? '&user=' + user.id : ''),
                  )
                }
              />
              {user.role !== 'student' && (
                <Action
                  small
                  tone="flat"
                  label={t('Örnek verileri sıfırla', 'Reset demo data')}
                  onPress={confirm}
                  busy={busy === 'reset'}
                />
              )}
            </Card>
          </Stack>
        }
      />
    </Screen>
  );
}
