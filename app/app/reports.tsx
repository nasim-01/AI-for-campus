import React, { useCallback, useState } from 'react';
import { Pressable } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useApp } from '../src/context';
import {
  Action,
  Card,
  Chip,
  DataLine,
  Head,
  Icon,
  Message,
  Row,
  Screen,
  Section,
  Stack,
  Tag,
  Txt,
  c,
} from '../src/ui';
import { BoardItem, ItemIcon, Status } from '../src/item-views';
import { OwnerReference } from '../src/owner-reference';
import { clock, floorLabel } from '../src/data';
import type { Claim, FoundPost, LostReport, Match } from '../src/types';
type FoundMatch = Match & { post: FoundPost };
type ReportData = { lost: LostReport[]; found: FoundPost[]; matches: FoundMatch[]; claims: Claim[] };
const empty: ReportData = { lost: [], found: [], matches: [], claims: [] };
export default function Reports() {
  const params = useLocalSearchParams<{ id?: string; posted?: string; kind?: string }>(),
    { api, t, place, user, settings, error, revision } = useApp();
  const [data, setData] = useState<ReportData>(empty),
    [loaded, setLoaded] = useState(false),
    [failed, setFailed] = useState(false),
    [retry, setRetry] = useState(0);
  const [kind, setKind] = useState<'lost' | 'found'>(params.kind === 'found' ? 'found' : 'lost');
  useFocusEffect(
    useCallback(() => {
      let active = true,
        timer: ReturnType<typeof setTimeout>;
      setLoaded(false);
      setFailed(false);
      async function read() {
        try {
          const [lost, found, matches, claims] = await Promise.all([
            api<LostReport[]>('/lost'),
            api<FoundPost[]>('/found?status=all'),
            api<FoundMatch[]>('/matches'),
            api<Claim[]>('/claims'),
          ]);
          if (active) {
            setData({ lost, found: found.filter((p) => p.finderId === user.id), matches, claims });
            setLoaded(true);
            setFailed(false);
          }
        } catch {
          if (active) {
            setFailed(true);
            setLoaded(true);
          }
        } finally {
          if (active) timer = setTimeout(read, 4000);
        }
      }
      void read();
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }, [api, user.id, retry, revision]),
  );
  const current = data.lost.find((r) => r.id === params.id);
  const reportMatches = data.matches.filter((m) => m.lostId === current?.id);
  const created = (date: string) =>
    new Intl.DateTimeFormat(settings.lang === 'tr' ? 'tr-TR' : 'en-GB', {
      month: 'short',
      day: 'numeric',
      timeZone: 'Europe/Istanbul',
    }).format(new Date(date)) +
    ', ' +
    clock(date);
  const goList = () => router.replace('/reports');
  const newReport = (
    <Action
      label={t('Kayıp bildir', 'Report a loss')}
      icon="add-circle-outline"
      onPress={() => router.push('/report-lost')}
    />
  );
  const errorBox = failed ? (
    <Message text={error} label={t('Tekrar dene', 'Try again')} retry={() => setRetry((i) => i + 1)} />
  ) : null;
  if (params.id)
    return (
      <Screen>
        <Head
          title={t('Kayıp ilanım', 'My lost report')}
          action={
            <Action
              small
              tone="light"
              icon="arrow-back"
              label={t('İlanlarıma dön', 'Back to my reports')}
              onPress={goList}
            />
          }
        />
        {params.posted === '1' && current && (
          <Tag
            tone="green"
            icon="checkmark-circle-outline"
            label={t('Kayıp ilanı yayınlandı', 'Lost report published')}
          />
        )}
        {errorBox}
        {!current ? (
          <Message
            text={
              !loaded
                ? t('İlan yükleniyor…', 'Loading report…')
                : t(
                    'Bu profilde böyle bir kayıp ilanı bulunamadı.',
                    'This profile has no report with that ID.',
                  )
            }
          />
        ) : (
          <Stack style={{ maxWidth: 860 }}>
            <Card>
              <Row wrap>
                <Status status={current.status} />
                <Txt size={13} color={c.inkMuted}>
                  {created(current.createdAt)}
                </Txt>
              </Row>
              <Txt display size={30}>
                {current.analysis.title}
              </Txt>
              {!!current.analysis.publicDescription &&
                current.analysis.publicDescription !== current.analysis.title && (
                  <Txt>{current.analysis.publicDescription}</Txt>
                )}
              {current.lastSeenPlaceId && (
                <DataLine
                  label={t('Son görülen yer', 'Last seen at')}
                  value={[
                    place(current.lastSeenPlaceId),
                    current.lastSeenFloor == null
                      ? null
                      : floorLabel(current.lastSeenFloor, settings.lang),
                    current.lastSeenRoom,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                />
              )}
              {current.lastSeenAt && (
                <DataLine
                  label={t('Son görülme zamanı', 'Last seen time')}
                  value={created(current.lastSeenAt)}
                />
              )}
              {current.hasReferencePhoto && <OwnerReference id={current.id} />}
            </Card>
            <Card>
              <Section title={t('Eşleşmeler', 'Matches')} />
              {!reportMatches.length && (
                <Txt color={c.inkMuted}>
                  {t(
                    'Henüz eşleşme yok. Yeni buluntu ilanları otomatik olarak kontrol edilir.',
                    'No matches yet. New found posts are checked automatically.',
                  )}
                </Txt>
              )}
              {reportMatches.map((m) => {
                const claim = data.claims.find(
                  (v) => v.foundId === m.foundId && v.claimantId === user.id,
                );
                return (
                  <Stack key={m.id} style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 12 }}>
                    <Row>
                      <ItemIcon small post={m.post} />
                      <Stack gap={3} style={{ flex: 1 }}>
                        <Tag
                          tone={m.probability >= 80 ? 'green' : 'orange'}
                          label={t('Eşleşme puanı ', 'Match score ') + m.probability}
                        />
                        <Txt bold>{m.post.analysis.title}</Txt>
                      </Stack>
                    </Row>
                    <DataLine
                      label={t('Emanet noktası', 'Held at')}
                      value={place(m.post.heldAtPlaceId)}
                    />
                    {claim && <Status status={claim.status} />}
                    {claim?.pickupCode && claim.status === 'approved' && (
                      <DataLine label={t('Teslim alma kodu', 'Pickup code')} value={claim.pickupCode} />
                    )}
                    <Action
                      small
                      tone="light"
                      label={
                        claim ? t('Talebimi aç', 'Open my claim') : t('Eşleşmeyi incele', 'Review match')
                      }
                      onPress={() =>
                        router.push({
                          pathname: '/item',
                          params: { id: m.foundId, claim: claim ? '0' : '1' },
                        })
                      }
                    />
                  </Stack>
                );
              })}
            </Card>
          </Stack>
        )}
      </Screen>
    );
  return (
    <Screen>
      <Head
        title={t('İlanlarım', 'My reports')}
        sub={t(
          'Kayıp ve buluntu ilanlarını, eşleşmeleri ve teslim durumunu takip et.',
          'Track your lost and found posts, matches and pickup status.',
        )}
        action={newReport}
      />
      <Row wrap>
        <Chip
          active={kind === 'lost'}
          label={t('Kayıp ilanlarım', 'My lost reports')}
          onPress={() => setKind('lost')}
        />
        <Chip
          active={kind === 'found'}
          label={t('Buluntu ilanlarım', 'My found posts')}
          onPress={() => setKind('found')}
        />
      </Row>
      {errorBox}
      {!loaded && !failed && <Message text={t('İlanlar yükleniyor…', 'Loading reports…')} />}
      <Stack style={{ maxWidth: 860 }}>
        {kind === 'lost'
          ? data.lost.map((r) => {
              const count = data.matches.filter((m) => m.lostId === r.id).length;
              return (
                <Pressable
                  key={r.id}
                  accessibilityRole="button"
                  accessibilityLabel={[
                    r.analysis.title,
                    r.analysis.publicDescription !== r.analysis.title
                      ? r.analysis.publicDescription
                      : null,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  onPress={() => router.push({ pathname: '/reports', params: { id: r.id } })}
                >
                  <Card>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Status status={r.status} />
                      <Txt size={13} color={c.inkMuted}>
                        {created(r.createdAt)}
                      </Txt>
                    </Row>
                    <Row>
                      <Txt display size={26} style={{ flex: 1 }}>
                        {r.analysis.title}
                      </Txt>
                      <Icon name="chevron-forward" size={18} />
                    </Row>
                    {!!r.analysis.publicDescription &&
                      r.analysis.publicDescription !== r.analysis.title && (
                        <Txt size={14} color={c.inkMuted} lines={2}>
                          {r.analysis.publicDescription}
                        </Txt>
                      )}
                    <Row wrap>
                      {r.lastSeenPlaceId && (
                        <Tag icon="location-outline" label={place(r.lastSeenPlaceId)} />
                      )}
                      <Tag
                        tone={count ? 'green' : 'neutral'}
                        label={count + ' ' + t('eşleşme', count === 1 ? 'match' : 'matches')}
                      />
                    </Row>
                  </Card>
                </Pressable>
              );
            })
          : data.found.map((p) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={p.analysis.title}
                onPress={() => router.push({ pathname: '/item', params: { id: p.id } })}
              >
                <BoardItem post={p} />
              </Pressable>
            ))}
        {loaded && !failed && !(kind === 'lost' ? data.lost : data.found).length && (
          <Card>
            <Txt display size={25}>
              {kind === 'lost'
                ? t('Henüz kayıp ilanın yok', 'No lost reports yet')
                : t('Henüz buluntu ilanın yok', 'No found posts yet')}
            </Txt>
            <Txt color={c.inkMuted}>
              {kind === 'lost'
                ? t(
                    'Kaybettiğin eşyayı birkaç kelimeyle tarif ederek ilan açabilirsin.',
                    'Describe what went missing in a few words to create a report.',
                  )
                : t(
                    'Bulduğun eşyayı kaydederek sahibine ulaşmasına yardımcı ol.',
                    'Post an item you found to help its owner find it.',
                  )}
            </Txt>
            {kind === 'found' && (
              <Action
                small
                tone="light"
                label={t('Bir eşya buldum', 'I found something')}
                onPress={() => router.push('/post')}
              />
            )}
          </Card>
        )}
      </Stack>
    </Screen>
  );
}
