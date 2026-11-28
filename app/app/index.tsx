import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View, useWindowDimensions, Linking, Platform } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../src/context';
import {
  Action,
  Card,
  c,
  Head,
  Icon,
  Message,
  Row,
  Screen,
  Section,
  Stack,
  Tag,
  TwoCol,
  Txt,
} from '../src/ui';
import { Atlas } from '../src/atlas';
import { Contours, Mark } from '../src/mark';
import { clock, floorLabel, kindIcons, translateSeed, catIcons, type Personal } from '../src/data';
export default function Trail() {
  const { t, day: storedDay, loadDay, user, settings, place, error, ready } = useApp(),
    [failure, setFailure] = useState(false),
    [loading, setLoading] = useState(false),
    [replay, setReplay] = useState(false),
    [step, setStep] = useState(0);
  const ref = useRef<Personal | null>(null);
  const visibleTrail = (ref.current?.trail || []).slice(0, step);
  const day =
    replay && ref.current
      ? {
          ...ref.current,
          trail: visibleTrail,
          signals: ref.current.signals.filter((s) =>
            visibleTrail.some((v) => v.placeId === s.placeId && s.at >= v.start && s.at <= v.end),
          ),
        }
      : storedDay;
  useEffect(() => {
    if (
      ready &&
      user.id === 'u_can' &&
      Platform.OS === 'web' &&
      new URLSearchParams(window.location.search).get('role') === 'finder'
    )
      router.replace('/post');
  }, [ready, user.id]);
  const compact = useWindowDimensions().width < 650;
  useEffect(() => {
    setReplay(false);
    setStep(0);
  }, [user.id]);
  useEffect(() => {
    if (!replay || !ref.current) return;
    const all = ref.current;
    const timer = setTimeout(() => {
      const count = step + 1;
      setStep(count);
      if (count >= all.trail.length) setReplay(false);
    }, 900);
    return () => clearTimeout(timer);
  }, [replay, step]);
  async function demo(play: boolean) {
    setFailure(false);
    setLoading(true);
    try {
      const data = play && storedDay.trail.length ? storedDay : await loadDay();
      if (play && data.trail.length) {
        ref.current = data;
        setStep(0);
        setReplay(true);
      }
    } catch {
      setFailure(true);
    } finally {
      setLoading(false);
    }
  }
  const list = day.trail;
  const ids = list.map((v) => v.placeId);
  const latest = day.signals.slice().sort((a, b) => b.at.localeCompare(a.at));
  const perItem = latest.filter((s, i) => latest.findIndex((v) => v.itemId === s.itemId) === i);
  const date = new Intl.DateTimeFormat(settings.lang === 'tr' ? 'tr-TR' : 'en-GB', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'Europe/Istanbul',
  }).format(new Date());
  const goAsk = (q?: string) => router.push({ pathname: '/ask', params: q ? { q } : {} });
  const goMap = (focus?: string) =>
    router.push({ pathname: '/campus-map', params: { layers: 'trail', focus: focus || ids.join(',') } });
  return (
    <Screen>
      <Head
        title={t('Bugünkü izim', 'Today’s trail')}
        sub={date}
        action={
          <Tag
            tone="green"
            icon="lock-closed-outline"
            label={t('Bu cihazda saklanır', 'Stored on this device')}
          />
        }
      />
      <TwoCol
        left={
          <Card style={{ padding: 0, overflow: 'hidden', gap: 0, flex: 1 }}>
            <View style={{ height: compact ? 166 : 183, backgroundColor: c.paperDeep }}>
              <Atlas ids={ids} />
              <View
                style={{
                  position: 'absolute',
                  top: 12,
                  left: 13,
                  backgroundColor: 'rgba(255,255,255,0.94)',
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 6,
                }}
              >
                <Row gap={5}>
                  <Icon name="map-outline" size={13} />
                  <Txt bold size={11}>
                    {t('Kampüs krokisi', 'Campus sketch')}
                  </Txt>
                </Row>
              </View>
            </View>
            <Row style={{ paddingHorizontal: 17, paddingVertical: 12, justifyContent: 'space-between' }}>
              <Stack gap={1}>
                <Txt display size={22}>
                  {t('Kınıklı rotası', 'Kınıklı route')}
                </Txt>
                <Txt size={13} color={c.inkMuted}>
                  {list.length} {t('durak', 'stops')} / {day.signals.length}{' '}
                  {t('eşya sinyali', 'item signals')}
                </Txt>
              </Stack>
              <Action
                small
                tone="light"
                icon="expand-outline"
                label={t('Harita', 'Map')}
                onPress={() => goMap()}
              />
            </Row>
          </Card>
        }
        right={
          <View
            style={{
              flex: 1,
              minHeight: compact ? 163 : 200,
              borderRadius: 18,
              overflow: 'hidden',
              backgroundColor: c.ink,
              padding: 21,
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <Contours />
            <Row gap={6}>
              <Mark size={23} color="#E99CC2" />
              <Txt size={14} bold color="#EDD7E2">
                {t('Refind asistan', 'Refind assistant')}
              </Txt>
            </Row>
            <Stack gap={4}>
              <Txt display color="white" size={compact ? 31 : 37}>
                {t('Bir şey mi kaybettin?', 'Missing something?')}
              </Txt>
              <Txt size={14} color={c.onInkMuted} style={{ maxWidth: 275 }}>
                {t(
                  'Buluntu panosunu ve gün içindeki izlerini birlikte kontrol edelim.',
                  'Check the found board and retrace the places you visited.',
                )}
              </Txt>
            </Stack>
            <Action
              small
              tone="white"
              endIcon="arrow-forward"
              label={t('Eşyamı ara', 'Find my item')}
              onPress={() => goAsk()}
              style={{ alignSelf: 'flex-start' }}
            />
          </View>
        }
      />
      {failure && (
        <Message text={error} retry={() => demo(false)} label={t('Tekrar dene', 'Try again')} />
      )}
      <TwoCol
        left={
          <Card>
            <Section
              title={t('Zaman çizelgesi', 'Visit timeline')}
              extra={
                user.id === 'u_elif' && list.length > 0 ? (
                  <Action
                    small
                    tone="flat"
                    icon="play-outline"
                    label={t('Yeniden oynat', 'Replay day')}
                    onPress={() => demo(true)}
                    disabled={loading || replay}
                  />
                ) : null
              }
            />
            {list.length === 0 && !replay ? (
              <Stack>
                <Txt color={c.inkMuted}>
                  {user.id === 'u_elif'
                    ? t(
                        'Örnek günü yükleyerek ziyaretlerini ve eşya sinyallerini burada görebilirsin.',
                        'Load the demo day to see your visits and item signals here.',
                      )
                    : t('Bu profilde kayıtlı bir rota yok.', 'This profile has no saved trail.')}
                </Txt>
                <Action
                  label={
                    user.id === 'u_elif'
                      ? t('Örnek günü yükle', 'Load demo day')
                      : user.role === 'student'
                        ? t('Buluntu panosunu aç', 'Open found board')
                        : t('Yönetim panelini aç', 'Open dashboard')
                  }
                  busy={loading}
                  onPress={() =>
                    user.id === 'u_elif'
                      ? demo(false)
                      : user.role === 'student'
                        ? router.push('/board')
                        : Linking.openURL(settings.base + '/admin?lang=' + settings.lang)
                  }
                />
              </Stack>
            ) : null}
            {replay && (
              <Tag
                tone="pink"
                icon="play-outline"
                label={t('Simülasyon oynatılıyor', 'Playing simulation')}
              />
            )}
            <View>
              {list.map((visit, i) => {
                const signals = day.signals.filter(
                  (s) => s.placeId === visit.placeId && s.at >= visit.start && s.at <= visit.end,
                );
                return (
                  <Row key={visit.start + i} gap={10} style={{ alignItems: 'stretch' }}>
                    <Txt bold size={13} style={{ width: 42, paddingTop: 4 }}>
                      {clock(visit.start)}
                    </Txt>
                    <View style={{ width: 17, alignItems: 'center', paddingTop: 7 }}>
                      {i < list.length - 1 && (
                        <View
                          style={{
                            position: 'absolute',
                            top: 10,
                            bottom: -8,
                            width: 2,
                            backgroundColor: c.trailLine,
                          }}
                        />
                      )}
                      <View
                        style={{
                          width: i === list.length - 1 ? 15 : 12,
                          height: i === list.length - 1 ? 15 : 12,
                          borderRadius: 9,
                          borderColor: c.accent,
                          borderWidth: 2,
                          backgroundColor: i === list.length - 1 ? c.accentSoft : c.surface,
                        }}
                      />
                    </View>
                    <Stack gap={4} style={{ flex: 1, paddingBottom: i === list.length - 1 ? 2 : 18 }}>
                      <Pressable accessibilityRole="button" onPress={() => goMap(visit.placeId)}>
                        <Txt display size={22}>
                          {place(visit.placeId)}
                        </Txt>
                      </Pressable>
                      <Txt size={13} color={c.inkMuted}>
                        {[
                          visit.floor === undefined ? null : floorLabel(visit.floor, settings.lang),
                          translateSeed(visit.note, settings.lang),
                          clock(visit.start) + '–' + clock(visit.end),
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </Txt>
                      {signals.map((s) => (
                        <Pressable
                          key={s.at + s.itemId}
                          accessibilityRole="button"
                          onPress={() =>
                            goAsk(
                              translateSeed(
                                day.items.find((it) => it.id === s.itemId)?.title,
                                settings.lang,
                              ),
                            )
                          }
                        >
                          <Row
                            gap={6}
                            style={{
                              alignSelf: 'flex-start',
                              backgroundColor: c.accentSoft,
                              paddingHorizontal: 9,
                              paddingVertical: 5,
                              borderRadius: 7,
                            }}
                          >
                            <Icon name={kindIcons[s.kind]} size={14} color={c.accentInk} />
                            <Txt size={12} color={c.accentInk} style={{ flexShrink: 1 }}>
                              {clock(s.at)} {translateSeed(s.text, settings.lang)}
                            </Txt>
                          </Row>
                        </Pressable>
                      ))}
                    </Stack>
                  </Row>
                );
              })}
            </View>
          </Card>
        }
        right={
          <Card>
            <Section title={t('Son eşya sinyalleri', 'Latest item signals')} />
            <Txt size={14} color={c.inkMuted}>
              {t('Eşyalarının son görüldüğü yer ve saat.', 'Where and when your items were last seen.')}
            </Txt>
            {perItem.map((s) => {
              const it = day.items.find((v) => v.id === s.itemId);
              return (
                <Pressable
                  key={s.itemId}
                  accessibilityRole="button"
                  onPress={() => goAsk(translateSeed(it?.title, settings.lang))}
                >
                  <Row style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 12 }}>
                    <View style={{ backgroundColor: c.paperDeep, borderRadius: 10, padding: 9 }}>
                      <Icon size={21} name={catIcons[it?.category || 'other']} />
                    </View>
                    <Stack gap={1} style={{ flex: 1 }}>
                      <Txt bold size={14}>
                        {translateSeed(it?.title, settings.lang)}
                      </Txt>
                      <Txt size={13} color={c.inkMuted}>
                        {place(s.placeId)}, {clock(s.at)}
                      </Txt>
                    </Stack>
                    <Icon name="chevron-forward" size={16} color={c.inkMuted} />
                  </Row>
                </Pressable>
              );
            })}
            {!perItem.length && <Txt size={14}>{t('Henüz sinyal yok.', 'No signals yet.')}</Txt>}
            <Tag icon="phone-portrait-outline" label={t('Örnek sinyaller', 'Simulated signals')} />
          </Card>
        }
      />
    </Screen>
  );
}
