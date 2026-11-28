import React, { useEffect, useState } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { useApp } from '../src/context';
import {
  Action,
  Card,
  c,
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
import { AnalysisPanel, Breakdown, Forecast, ItemIcon, MetadataPanel, Status } from '../src/item-views';
import { clock } from '../src/data';
import type { Claim, FoundPost, Match } from '../src/types';
export default function Item() {
  const { id, claim: show } = useLocalSearchParams<{ id: string; claim?: string }>();
  const { api, t, place, user, revision, error } = useApp();
  const [post, setPost] = useState<FoundPost | null>(null),
    [claim, setClaim] = useState<Claim | null>(null),
    [match, setMatch] = useState<Match | null>(null),
    [asking, ask] = useState(show === '1'),
    [answer, setAnswer] = useState(''),
    [question, setQuestion] = useState(''),
    [busy, setBusy] = useState(false),
    [fail, setFail] = useState(''),
    [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    setFail('');
    setPost(null);
    setClaim(null);
    setAnswer('');
    ask(show === '1');
    api<FoundPost>('/found/' + encodeURIComponent(id || ''))
      .then((v) => {
        if (live) setPost(v);
      })
      .catch(() => {
        if (live) setFail(error);
      });
    api<Match[]>('/matches?foundId=' + encodeURIComponent(id || ''))
      .then((v) => {
        if (live) setMatch(v[0] || null);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [id, user.id, api, attempt, show]);
  useEffect(() => {
    let live = true;
    async function poll() {
      try {
        const list = await api<Claim[]>('/claims');
        if (live) setClaim(list.find((v) => v.foundId === id && v.claimantId === user.id) || null);
      } catch {}
    }
    void poll();
    const timer = setInterval(poll, 4000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [api, id, revision, attempt]);
  useEffect(() => {
    let live = true;
    setQuestion('');
    if (asking)
      api<{ question: string | null }>('/found/' + encodeURIComponent(id || '') + '/question')
        .then((v) => {
          if (live) setQuestion(v.question || '');
        })
        .catch(() => {});
    return () => {
      live = false;
    };
  }, [api, id, asking]);
  async function submit() {
    if (!answer.trim() || busy) return;
    setBusy(true);
    setFail('');
    try {
      const result = await api<Claim>('/claims', { foundId: id, answer: answer.trim() });
      setClaim(result);
      ask(false);
    } catch {
      setFail(error);
    } finally {
      setBusy(false);
    }
  }
  if (!post)
    return (
      <Screen>
        {fail ? (
          <Message text={fail} retry={() => retry((v) => v + 1)} label={t('Tekrar dene', 'Try again')} />
        ) : (
          <Txt>{t('İlan yükleniyor…', 'Loading post…')}</Txt>
        )}
      </Screen>
    );
  return (
    <Screen>
      <Head
        title={t('Buluntu ayrıntısı', 'Found item')}
        action={
          <Action
            small
            tone="light"
            icon="arrow-back"
            label={t('Panoya dön', 'Back to board')}
            onPress={() => router.navigate('/board')}
          />
        }
      />
      <TwoCol
        left={
          <Stack>
            <Card>
              <Row>
                <ItemIcon post={post} />
                <Stack gap={5} style={{ flex: 1 }}>
                  <Status status={claim?.status === 'approved' ? 'returned' : post.status} />
                  <Txt display size={29}>
                    {post.analysis.title}
                  </Txt>
                </Stack>
              </Row>
              <DataLine
                label={t('Bulunduğu yer', 'Found at')}
                value={place(post.foundPlaceId) + ', ' + clock(post.foundAt)}
              />
              <DataLine label={t('Emanet noktası', 'Held at')} value={place(post.heldAtPlaceId)} />
              <DataLine label={t('Teslim notu', 'Pickup note')} value={post.heldNote} />
              {claim ? (
                <Stack>
                  <Status status={claim.status} />
                  <DataLine
                    label={t('Yapay zekâ önerisi', 'AI recommendation')}
                    value={
                      {
                        approve: t('Onay', 'Approve'),
                        reject: t('Ret', 'Reject'),
                        unsure: t('Belirsiz', 'Unsure'),
                      }[claim.ai.verdict] +
                      ' (' +
                      claim.ai.confidence +
                      '%)'
                    }
                  />
                  <Txt size={14}>{claim.ai.reason}</Txt>
                  {claim.ai.provider === 'fallback' && (
                    <Tag label={t('Çevrimdışı değerlendirme', 'Offline review')} />
                  )}
                  <Txt size={13} color={c.inkMuted}>
                    {t(
                      'Görevli, öneriyi inceleyip son kararı verir.',
                      'Staff review the recommendation and make the final decision.',
                    )}
                  </Txt>
                  {claim.staff?.note && (
                    <DataLine label={t('Görevli notu', 'Staff note')} value={claim.staff.note} />
                  )}
                  {claim.pickupCode && claim.status === 'approved' && (
                    <Card style={{ backgroundColor: c.match.strongSoft }}>
                      <Txt bold>{t('Teslim alma kodun', 'Your pickup code')}</Txt>
                      <Txt display size={49} style={{ letterSpacing: 8 }}>
                        {claim.pickupCode}
                      </Txt>
                      <Txt>{place(post.heldAtPlaceId)}</Txt>
                    </Card>
                  )}
                </Stack>
              ) : post.finderId !== user.id && post.status === 'open' ? (
                asking ? (
                  <Stack>
                    <Field
                      label={
                        question ||
                        t(
                          'Sahibinin bileceği özel ayrıntı nedir?',
                          'Describe a detail only the owner would know.',
                        )
                      }
                      placeholder={t('Özel yanıtın', 'Your private answer')}
                      multiline
                      value={answer}
                      onChangeText={setAnswer}
                    />
                    <Action
                      label={
                        busy
                          ? t('Yanıt inceleniyor…', 'Checking answer…')
                          : t('Sahiplik talebi gönder', 'Submit ownership claim')
                      }
                      busy={busy}
                      disabled={!answer.trim()}
                      onPress={submit}
                    />
                  </Stack>
                ) : (
                  <Action
                    label={t('Bu eşya benim', 'This is mine')}
                    icon="shield-checkmark-outline"
                    onPress={() => ask(true)}
                  />
                )
              ) : null}
              {fail && <Message text={fail} />}
            </Card>
            {match && (
              <Card>
                <Breakdown data={match.breakdown} />
                <Txt size={14}>{match.reason}</Txt>
              </Card>
            )}
            <AnalysisPanel a={post.analysis} hasSecret={post.hasSecret} />
          </Stack>
        }
        right={
          <Stack>
            {post.metadata && <MetadataPanel data={post.metadata} />}{' '}
            {post.prediction && <Forecast p={post.prediction} />}
          </Stack>
        }
      />
    </Screen>
  );
}
