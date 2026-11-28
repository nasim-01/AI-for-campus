import React, { useEffect, useRef, useState } from 'react';
import { View, ScrollView } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../src/context';
import {
  Action,
  Card,
  Chip,
  c,
  Field,
  Head,
  Message,
  Progress,
  Row,
  Screen,
  Section,
  Stack,
  Tag,
  Txt,
} from '../src/ui';
import {
  type AssistResponse,
  type AssistFocus,
  type Match,
  type FoundPost,
  type LostReport,
} from '../src/types';
import { Breakdown, ItemIcon } from '../src/item-views';
import { MapFrame } from '../src/map-frame';
import { clock, floorLabel, trailDay, statusNames } from '../src/data';
import { Mark } from '../src/mark';
import { LastSeenForm, type LastSeen } from '../src/last-seen';
type RequestChoice = { action?: 'saved' | 'reports' | 'claims'; selection?: AssistFocus };
type Turn = {
  id: number;
  text: string;
  request?: RequestChoice;
  response?: AssistResponse;
  failed?: boolean;
  posted?: string;
  postedId?: string;
};
export default function Ask() {
  const { api, t, day, place, user, settings, error, refresh, lostPhotoDraft } = useApp();
  function attachPhoto(description: string, response?: AssistResponse) {
    const signal = day.signals
      .filter((s) => s.itemId === response?.itemId)
      .sort((a, b) => b.at.localeCompare(a.at))[0];
    lostPhotoDraft.current = {
      userId: user.id,
      description,
      itemId: response?.itemId,
      placeId: signal?.placeId,
      at: signal?.at,
      likely: response?.retrace.map((g) => g.placeId),
    };
    router.push({ pathname: '/post', params: { mode: 'lost' } });
  }
  const params = useLocalSearchParams<{ q?: string }>(),
    [input, setInput] = useState(''),
    [turns, setTurns] = useState<Turn[]>([]),
    [busy, setBusy] = useState(false),
    [posting, setPosting] = useState<number | null>(null),
    [fail, setFail] = useState(''),
    [slow, setSlow] = useState(false);
  const run = useRef(0);
  const scroll = useRef<ScrollView>(null);
  const nextScroll = useRef<number | null>(null);
  useEffect(() => {
    setInput(params.q || '');
  }, [params.q]);
  useEffect(() => {
    run.current++;
    setBusy(false);
    setTurns([]);
    setFail('');
    return () => {
      run.current++;
    };
  }, [settings.user, settings.lang]);
  useEffect(() => {
    if (!busy) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(timer);
  }, [busy]);
  function update(id: number, patch: Partial<Turn>) {
    setTurns((old) => old.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  }
  async function send(inputText: string, request?: RequestChoice) {
    const message = inputText.trim();
    if (!message || busy) return;
    const token = ++run.current,
      id = Date.now();
    nextScroll.current = id;
    setTurns((old) => [...old, { id, text: message, request }]);
    setInput('');
    setBusy(true);
    setFail('');
    try {
      const history = turns
        .filter((v) => v.response?.provider !== 'account')
        .flatMap((v) => [
          { role: 'user', content: v.text },
          ...(v.response ? [{ role: 'assistant', content: v.response.reply }] : []),
        ])
        .slice(-6);
      const previous = turns.at(-1);
      const context = previous?.postedId
        ? { kind: 'report', id: previous.postedId }
        : previous?.response?.focus;
      const choices = previous?.response?.options?.slice(0, 100).map(({ kind, id }) => ({ kind, id }));
      const response = await api<AssistResponse>('/assist', {
        message,
        ...day,
        history,
        context,
        choices,
        ...request,
      });
      if (token === run.current) update(id, { response });
    } catch {
      if (token === run.current) update(id, { failed: true });
    } finally {
      if (token === run.current) setBusy(false);
    }
  }
  async function post(turn: Turn, override?: LastSeen) {
    const r = turn.response;
    if (!r?.lostDraft || posting != null) return;
    setPosting(turn.id);
    setFail('');
    try {
      const signal = day.signals
        .filter((s) => s.itemId === r.itemId)
        .sort((a, b) => b.at.localeCompare(a.at))[0];
      const { report } = await api<{ report: LostReport }>('/lost', {
        itemId: r.itemId,
        analysis: r.lostDraft,
        lastSeenAt: override?.at || signal?.at || null,
        lastSeenPlaceId: override?.placeId || signal?.placeId || null,
        lastSeenFloor: override?.floor ?? null,
        lastSeenRoom: override?.room || null,
        likelyPlaceIds: Array.from(
          new Set([...(override?.placeId ? [override.placeId] : []), ...r.retrace.map((g) => g.placeId)]),
        ),
      });
      update(turn.id, { posted: report.createdAt, postedId: report.id });
      refresh();
    } catch {
      setFail(error);
    } finally {
      setPosting(null);
    }
  }
  function clear() {
    run.current++;
    setBusy(false);
    setTurns([]);
    setInput('');
    setFail('');
  }
  return (
    <Screen scrollRef={scroll}>
      <Head
        title={t('Refind’e sor', 'Ask Refind')}
        sub={
          t(
            'Önce buluntu panosuna, sonra kampüsteki izlerine bakar.',
            'Check the found board, then retrace your campus day.',
          ) +
          (day.trail.length ? ' ' + t('Rota günü: ', 'Trail date: ') + trailDay(day, settings.lang).date : '')
        }
        action={
          turns.length ? (
            <Action
              small
              tone="light"
              icon="trash-outline"
              label={t('Sohbeti temizle', 'Clear chat')}
              onPress={clear}
            />
          ) : null
        }
      />
      {!turns.length && (
        <Card>
          <Row>
            <Mark size={30} />
            <Txt display size={27}>
              {t('Merhaba, ', 'Hi, ') + user.name + '.'}
            </Txt>
          </Row>
          <Txt>
            {day.trail.length
              ? t(
                  'Ne kaybettin? Panoyu kontrol edip kaydedilen günde uğradığın yerlere bakabilirim.',
                  'What went missing? I can check the board and the places you visited that day.',
                )
              : t(
                  'Ne kaybettin? Panoyu tarayabilirim. Rotanı da incelemem için Günlük izim ekranından örnek günü yükle.',
                  'What went missing? I can check the board. Load your demo day in My trail to retrace your steps, too.',
                )}
          </Txt>
        </Card>
      )}
      {turns.map((turn) => (
        <View
          key={turn.id}
          style={{ gap: 13 }}
          onLayout={(event) => {
            if (nextScroll.current === turn.id) {
              nextScroll.current = null;
              scroll.current?.scrollTo({
                y: Math.max(0, event.nativeEvent.layout.y - 12),
                animated: false,
              });
            }
          }}
        >
          <View
            style={{
              alignSelf: 'flex-end',
              borderRadius: 16,
              paddingHorizontal: 18,
              paddingVertical: 11,
              maxWidth: '90%',
              backgroundColor: c.ink,
            }}
          >
            <Txt color="white">{turn.text}</Txt>
          </View>
          {turn.failed && (
            <Message
              text={error}
              retry={() => send(turn.text, turn.request)}
              label={t('Tekrar dene', 'Try again')}
            />
          )}
          {turn.response && (
            <Stack>
              <Card>
                <Row>
                  <Mark size={23} />
                  <Txt bold>Refind</Txt>
                </Row>
                <View accessibilityLiveRegion="polite">
                  <Txt>{turn.response.reply}</Txt>
                </View>
                {turn.response.provider !== 'account' && (
                  <Tag
                    tone={turn.response.provider === 'fallback' ? 'neutral' : 'pink'}
                    label={
                      turn.response.provider === 'fallback'
                        ? t('Çevrimdışı eşleştirme', 'Offline matching')
                        : t('Yapay zekâ', 'AI') + ' · ' + turn.response.provider.split(' · ')[0]
                    }
                  />
                )}
              </Card>
              {!!turn.response.options?.length && (
                <Stack gap={6}>
                  {turn.response.options.map((option) => (
                    <Action
                      key={option.kind + option.id}
                      tone="light"
                      icon={option.kind === 'saved' ? 'bookmark-outline' : 'document-text-outline'}
                      label={
                        option.title +
                        (option.status
                          ? ' · ' +
                            (statusNames[option.status]?.[settings.lang === 'tr' ? 0 : 1] ?? option.status)
                          : '') +
                        (option.createdAt
                          ? ' · ' +
                            new Date(option.createdAt).toLocaleDateString(
                              settings.lang === 'tr' ? 'tr-TR' : 'en-GB',
                              { timeZone: 'Europe/Istanbul' },
                            )
                          : '')
                      }
                      disabled={busy}
                      onPress={() => send(option.title, { selection: { kind: option.kind, id: option.id } })}
                    />
                  ))}
                </Stack>
              )}
              {turn.response.report && (
                <Card>
                  <Section title={turn.response.report.title} />
                  <Txt>
                    {t('Bildirildi', 'Reported')} ·{' '}
                    {new Date(turn.response.report.createdAt).toLocaleString(
                      settings.lang === 'tr' ? 'tr-TR' : 'en-GB',
                      { timeZone: 'Europe/Istanbul' },
                    )}
                  </Txt>
                  {turn.response.report.lastSeenPlaceId && (
                    <Txt>
                      {t('Son görüldüğü yer', 'Last seen')} · {place(turn.response.report.lastSeenPlaceId)}
                      {turn.response.report.lastSeenFloor != null
                        ? ' · ' + floorLabel(turn.response.report.lastSeenFloor, settings.lang)
                        : ''}
                      {turn.response.report.lastSeenRoom ? ' · ' + turn.response.report.lastSeenRoom : ''}
                    </Txt>
                  )}
                  {turn.response.report.resolvedAt && (
                    <Txt>
                      {t('Teslim edildi', 'Returned')} ·{' '}
                      {new Date(turn.response.report.resolvedAt).toLocaleString(
                        settings.lang === 'tr' ? 'tr-TR' : 'en-GB',
                        { timeZone: 'Europe/Istanbul' },
                      )}
                    </Txt>
                  )}
                  <Action
                    small
                    tone="light"
                    label={t('Durumu yenile', 'Refresh status')}
                    disabled={busy}
                    onPress={() =>
                      send(t('Son durumu nedir?', 'What is the latest status?'), {
                        selection: { kind: 'report', id: turn.response!.report!.id },
                      })
                    }
                  />
                </Card>
              )}
              {turn.response.claims?.map((claim) => (
                <Card key={claim.id}>
                  <Section title={claim.title} />
                  <Tag
                    tone={claim.status === 'approved' ? 'green' : 'neutral'}
                    label={statusNames[claim.status]?.[settings.lang === 'tr' ? 0 : 1] ?? claim.status}
                  />
                  <Txt>{place(claim.heldAtPlaceId)}</Txt>
                  {claim.pickupCode && (
                    <Txt display size={24}>
                      {t('Teslim kodun', 'Your pickup code')} · {claim.pickupCode}
                    </Txt>
                  )}
                </Card>
              ))}
              {turn.response.matches.slice(0, 3).map((m) => (
                <MatchCard key={m.foundId} m={m} />
              ))}
              {!!turn.response.retrace.length && (
                <Card>
                  <Section title={t('Olası kayıp yerleri', 'Where you may have left it')} />
                  <MapFrame
                    layers="retrace,trail"
                    compact
                    height={180}
                    focus={turn.response.retrace.map((g) => g.placeId).join(',')}
                  />
                  {turn.response.retrace.map((g, i) => (
                    <Stack key={g.placeId} gap={5}>
                      <Row>
                        <View
                          style={{
                            width: 27,
                            height: 27,
                            borderRadius: 14,
                            backgroundColor: i === 0 ? c.accent : c.accentSoft,
                            justifyContent: 'center',
                            alignItems: 'center',
                          }}
                        >
                          <Txt bold size={14} color={i === 0 ? 'white' : c.accentInk}>
                            {i + 1}
                          </Txt>
                        </View>
                        <Txt bold style={{ flex: 1 }}>
                          {place(g.placeId)}
                          {g.floor != null ? ', ' + floorLabel(g.floor, settings.lang) : ''}
                        </Txt>
                        <Txt bold>{g.probability}%</Txt>
                      </Row>
                      <Progress value={g.probability} />
                      <Txt size={14} color={c.inkMuted}>
                        {g.reason}
                      </Txt>
                    </Stack>
                  ))}
                </Card>
              )}
              {turn.response.suggestLostReport &&
                turn.response.lostDraft &&
                (turn.posted ? (
                  <Message
                    text={
                      t(
                        'Kayıp ilanı yayınlandı. Bir eşleşme olduğunda bildirim alacaksın.',
                        'Lost report posted. You’ll be notified when a match appears.',
                      ) +
                      ' ' +
                      clock(turn.posted)
                    }
                  />
                ) : (
                  <Stack>
                    <Action
                      small
                      tone="light"
                      icon="image-outline"
                      label={t('İlana fotoğraf ekle', 'Add a photo to this report')}
                      onPress={() => attachPhoto(turn.text, turn.response)}
                    />
                    <LastSeenForm
                      unknown={!turn.response.itemId}
                      busy={posting === turn.id}
                      onPost={(override) => post(turn, override)}
                    />
                  </Stack>
                ))}
            </Stack>
          )}
        </View>
      ))}
      {busy && (
        <Message
          text={
            slow
              ? t('Kontrol sürüyor…', 'Still checking…')
              : t(
                  'Pano ve ziyaret ettiğin yerler kontrol ediliyor…',
                  'Checking the board and the places you visited…',
                )
          }
        />
      )}
      {fail && <Message text={fail} />}
      <Card>
        <Row wrap>
          <Chip
            label={t('Kayıtlı eşyalarım', 'My saved items')}
            icon="bookmark-outline"
            onPress={() => send(t('Kayıtlı eşyalarımı göster', 'Show my saved items'), { action: 'saved' })}
          />
          <Chip
            label={t('Kayıp ilanlarım', 'My lost reports')}
            icon="document-text-outline"
            onPress={() =>
              send(t('Kayıp ilanlarımın durumu nedir?', 'Show my lost reports'), { action: 'reports' })
            }
          />
          <Chip
            label={t('Teslim taleplerim', 'My pickup requests')}
            icon="receipt-outline"
            onPress={() =>
              send(t('Teslim taleplerimi göster', 'Show my pickup requests'), { action: 'claims' })
            }
          />
        </Row>
        <Action
          tone="light"
          icon="image-outline"
          label={t('Fotoğrafla kayıp bildir', 'Report a loss with a photo')}
          onPress={() => attachPhoto(input)}
        />
        {!turns.length && (
          <Row wrap>
            {[
              [t('Öğrenci kartımı kaybettim', 'Lost my student ID'), 'card-outline'],
              [t('AirPods’umu kaybettim', 'Lost my AirPods'), 'headset-outline'],
              [t('Mataram nerede?', 'Where’s my bottle?'), 'water-outline'],
            ].map(([s, icon]) => (
              <Chip key={s} label={s} icon={icon as any} onPress={() => send(s)} />
            ))}
          </Row>
        )}
        <Field
          label={t('Mesajın', 'Your message')}
          placeholder={t('Bir eşya veya ilan hakkında sor…', 'Ask about an item or a report…')}
          value={input}
          onChangeText={setInput}
          returnKeyType="send"
          onSubmitEditing={() => send(input)}
        />
        <Action
          label={t('Gönder', 'Send')}
          endIcon="arrow-up"
          onPress={() => send(input)}
          disabled={!input.trim() || busy}
          style={{ alignSelf: 'flex-end' }}
        />
        <Txt size={12} color={c.inkMuted}>
          {t(
            'Bu sorgu için özel rotan ve eşya sinyallerin asistanla paylaşılır.',
            'Your private trail and item signals are shared with the assistant for this request.',
          )}
        </Txt>
      </Card>
    </Screen>
  );
}
function MatchCard({ m }: { m: Match & { post: FoundPost } }) {
  const { place, t } = useApp(),
    [open, setOpen] = useState(false);
  return (
    <Card style={{ borderColor: c.trailLine }}>
      <Row>
        <ItemIcon post={m.post} small />
        <Stack style={{ flex: 1 }} gap={4}>
          <Tag
            tone={m.probability >= 80 ? 'green' : 'orange'}
            label={
              m.probability >= 80 ? t('Güçlü eşleşme', 'Strong match') : t('Olası eşleşme', 'Possible match')
            }
          />
          <Txt display size={26}>
            {m.post.analysis.title}
          </Txt>
        </Stack>
        <Stack gap={2} style={{ alignItems: 'center' }}>
          <View
            style={{
              minWidth: 57,
              height: 57,
              borderRadius: 30,
              borderWidth: 3,
              borderColor: m.probability >= 80 ? c.match.strong : c.match.possible,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Txt display size={23}>
              {m.probability}%
            </Txt>
          </View>
          <Txt size={11} color={c.inkMuted}>{t('eşleşme puanı', 'match score')}</Txt>
        </Stack>
      </Row>
      <Txt size={14}>
        {place(m.post.foundPlaceId)}, {clock(m.post.foundAt)}. {t('Emanet', 'Held at')} —{' '}
        {place(m.post.heldAtPlaceId)}
      </Txt>
      <Txt size={15} color={c.inkMuted}>
        {m.reason}
      </Txt>
      <Row wrap>
        <Action
          small
          tone="light"
          label={t('Bu puan neden?', 'Why this score?')}
          onPress={() => setOpen(!open)}
        />
        <Action
          small
          label={
            m.post.status === 'open'
              ? t('Bu eşya benim', 'This is mine')
              : t('İlanı görüntüle', 'View listing')
          }
          onPress={() =>
            router.push({
              pathname: '/item',
              params: { id: m.foundId, ...(m.post.status === 'open' && { claim: '1' }) },
            })
          }
        />
      </Row>
      {open && <Breakdown data={m.breakdown} />}
    </Card>
  );
}
