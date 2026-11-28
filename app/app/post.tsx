import React, { useEffect, useState } from 'react';
import { Image, Linking, Platform, Switch } from 'react-native';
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
  Row,
  Screen,
  Section,
  Stack,
  Tag,
  TwoCol,
  Txt,
} from '../src/ui';
import BrowserCapture from '../src/browser-capture';
import { PhotoReview } from '../src/photo-review';
import { pickPhoto, type Photo } from '../src/native-capture';
import { PlacePicker } from '../src/place-picker';
import { LastSeenForm, type LastSeen } from '../src/last-seen';
import { AnalysisPanel, Forecast, MetadataPanel } from '../src/item-views';
import type { CaptureMetadata, FoundPost, ItemAnalysis, Prediction, Match } from '../src/types';
import { cats, floorLabel } from '../src/data';
type Meta = CaptureMetadata & { room?: string | null };
type PhotoCandidate = { analysis: ItemAnalysis; prediction: Prediction; secret?: string };
type Result = {
  candidates?: PhotoCandidate[];
  publicPhotoSafe?: boolean;
  analysis: ItemAnalysis;
  metadata: Meta;
  prediction: Prediction;
  provider: string;
  ms: number;
};
function emptyMetadata(): Meta {
  return {
    lat: null,
    lng: null,
    accuracyM: null,
    altitudeM: null,
    altitudeAccuracyM: null,
    headingDeg: null,
    capturedAt: new Date().toISOString(),
    source: 'manual',
    nearestPlaceId: null,
    distanceToPlaceM: null,
    floorEstimate: null,
    room: null,
  };
}
export default function Post() {
  const params = useLocalSearchParams<{ mode?: string }>(),
    owned = params.mode === 'owned',
    lost = params.mode === 'lost',
    finder = !owned && !lost;
  const { t, api, user, day, saveDay, settings, places, place, error, refresh, lostPhotoDraft } = useApp();
  const draft = lostPhotoDraft.current?.userId === user.id ? lostPhotoDraft.current : null;
  const [photo, setPhoto] = useState<Photo | null>(null),
    [hint, setHint] = useState(''),
    [meta, setMeta] = useState<Meta>(emptyMetadata),
    [found, setFound] = useState(''),
    [held, setHeld] = useState('security'),
    [note, setNote] = useState(''),
    [floor, setFloor] = useState(''),
    [room, setRoom] = useState(''),
    [gps, setGps] = useState(true),
    [cameraSettings, setCameraSettings] = useState(false),
    [result, setResult] = useState<Result | null>(null),
    [a, setA] = useState<ItemAnalysis | null>(null),
    [busy, setBusy] = useState(''),
    [fail, setFail] = useState(''),
    [manual, setManual] = useState(false),
    [reviewedPhoto, setReviewedPhoto] = useState(false),
    [review, setReview] = useState(false),
    [vision, setVision] = useState(false),
    [showLocation, setShowLocation] = useState(false),
    [extra, setExtra] = useState(false),
    [secret, setSecret] = useState(''),
    [candidates, setCandidates] = useState<PhotoCandidate[]>([]),
    [candidateIndex, setCandidateIndex] = useState<number | null>(null),
    [submitted, setSubmitted] = useState<number[]>([]),
    [published, setPublished] = useState<FoundPost | null>(null),
    [owners, setOwners] = useState(0),
    [done, setDone] = useState(false);
  useEffect(() => {
    setPhoto(null);
    setHint(lost ? draft?.description || '' : '');
    setA(null);
    setResult(null);
    setCandidates([]);
    setCandidateIndex(null);
    setSubmitted([]);
    setFound('');
    setHeld('security');
    setPublished(null);
    setFail('');
    setFloor('');
    setRoom('');
    setSecret('');
    setNote('');
    setMeta(emptyMetadata());
    setManual(false);
    setReviewedPhoto(false);
    setReview(false);
    setVision(false);
    setShowLocation(false);
  }, [user.id, owned, lost]);
  useEffect(() => {
    if (!published) return;
    let live = true;
    let pollTimer: ReturnType<typeof setTimeout> | undefined;
    setDone(false);
    setOwners(0);
    async function poll() {
      try {
        const matches = await api<Match[]>('/matches?foundId=' + published!.id);
        if (!live) return;
        const notified = matches.filter((m) => m.status === 'notified' || m.status === 'confirmed');
        if (notified.length) {
          setOwners(notified.length);
          setDone(true);
          return;
        }
      } catch {}
      if (live) pollTimer = setTimeout(poll, 2500);
    }
    void poll();
    const timeout = setTimeout(() => {
      if (live) setDone(true);
    }, 11000);
    return () => {
      live = false;
      clearTimeout(pollTimer);
      clearTimeout(timeout);
    };
  }, [published, api]);
  function receive(p: Photo) {
    setPhoto(p);
    setMeta({ ...emptyMetadata(), ...p.metadata });
    setA(null);
    setResult(null);
    setCandidates([]);
    setCandidateIndex(null);
    setSubmitted([]);
    setManual(false);
    setReviewedPhoto(false);
    setReview(false);
    setVision(false);
    setShowLocation(false);
    setFail('');
  }
  async function choose(camera: boolean) {
    if (busy) return;
    setCameraSettings(false);
    setBusy('capture');
    setFail('');
    try {
      const p = await pickPhoto(camera, !lost && gps);
      if (p) receive(p);
    } catch (e) {
      const reason = e instanceof Error ? e.message : '';
      setCameraSettings(reason === 'camera_settings');
      setFail(reason.startsWith('camera')
        ? t('Kamera izni kapalı. Cihaz ayarlarından kameraya izin verebilirsin.', 'Camera access is off. You can allow it in device settings.')
        : t('Fotoğraf açılamadı. Galeriden başka bir fotoğraf seçebilirsin.', 'Could not open the photo. Try another image from your library.'));
    } finally {
      setBusy('');
    }
  }
  function captureMeta(): Meta {
    const changed = !!found && found !== meta.nearestPlaceId;
    return {
      ...meta,
      source: changed ? 'manual' : meta.source,
      nearestPlaceId: found || meta.nearestPlaceId,
      floorEstimate: floor.trim() !== '' ? Number(floor) : meta.floorEstimate,
      room: room.trim() || null,
    };
  }
  function merge(res: Result) {
    setResult(res);
    setA(res.analysis);
    setMeta({ ...meta, ...res.metadata });
    if (!found && res.metadata.nearestPlaceId) setFound(res.metadata.nearestPlaceId);
    if (floor === '' && res.metadata.floorEstimate != null) setFloor(String(res.metadata.floorEstimate));
    if (res.analysis.suggestedDropoffPlaceId) setHeld(res.analysis.suggestedDropoffPlaceId);
  }
  const multiple = candidates.length > 1;
  function openCandidate(index: number) {
    const selected = candidates[index];
    if (!selected || submitted.includes(index)) return;
    setCandidateIndex(index);
    setA(selected.analysis);
    setSecret(selected.secret || '');
    setResult((old) => (old ? { ...old, prediction: selected.prediction } : old));
    setHeld(selected.analysis.suggestedDropoffPlaceId || 'security');
    setReview(true);
    setExtra(false);
    setFail('');
  }
  function chooseAnother() {
    if (candidateIndex !== null && a)
      setCandidates((all) =>
        all.map((item, i) => (i === candidateIndex ? { ...item, analysis: a, secret } : item)),
      );
    setPublished(null);
    setCandidateIndex(null);
    setA(null);
    setSecret('');
    setFail('');
  }
  function clearPhoto() {
    setReview(false);
    setPhoto(null);
    setA(null);
    setResult(null);
    setCandidates([]);
    setCandidateIndex(null);
    setSubmitted([]);
    setMeta(emptyMetadata());
    setFail('');
    setSecret('');
    setManual(false);
    setReviewedPhoto(false);
  }
  async function analyze(useText = false) {
    if (busy) return;
    setBusy('analyze');
    setFail('');
    try {
      const usePhoto = photo && !useText;
      const b = usePhoto
        ? { imageBase64: photo.imageBase64, mediaType: photo.mediaType, hint: hint.trim() || undefined }
        : { text: hint.trim() };
      const res = await api<Result>('/ai/analyze', lost ? b : { ...b, metadata: captureMeta() });
      merge(res);
      const objects =
        usePhoto && res.candidates?.length
          ? res.candidates
          : [{ analysis: res.analysis, prediction: res.prediction }];
      setCandidates(objects);
      setCandidateIndex(objects.length === 1 ? 0 : null);
      setSubmitted([]);
      setSecret('');
      if (objects.length > 1) setA(null);
      setVision(!!usePhoto);
      setReview(!!photo);
      setShowLocation(finder && !found && !res.metadata.nearestPlaceId);
      setReviewedPhoto(
        !!usePhoto &&
          objects.length === 1 &&
          res.publicPhotoSafe === true &&
          !res.analysis.secretDetail &&
          res.analysis.category !== 'id_card',
      );
    } catch (e) {
      if (photo && !useText && String(e).includes('503')) {
        setManual(true);
        setFail(
          t(
            'Görsel analizi şu anda kullanılamıyor. Görünür özellikleri yazıp açıklamayı analiz edebilirsin.',
            'Image analysis is unavailable. Describe visible features and analyze the description.',
          ),
        );
      } else if (String(e).includes('422')) {
        setManual(true);
        setFail(
          t(
            'Bildirilecek eşya seçilemedi. Yakından bir fotoğraf seç veya eşyayı tarif et.',
            'No reportable item was identified. Choose a closer photo or describe the item.',
          ),
        );
      } else setFail(error);
    } finally {
      setBusy('');
    }
  }
  function edit<K extends keyof ItemAnalysis>(key: K, value: ItemAnalysis[K]) {
    setA((old) => (old ? { ...old, [key]: value } : old));
  }
  async function submit(lastSeen?: LastSeen) {
    if (
      !a ||
      !a.title.trim() ||
      busy ||
      (multiple && (candidateIndex === null || submitted.includes(candidateIndex)))
    )
      return;
    setBusy('post');
    setFail('');
    try {
      const analysis = {
        ...a,
        ...(secret.trim()
          ? {
              secretDetail: secret.trim(),
              secretQuestion: t(
                'Eşyanın sahibinin bileceği özel bir ayrıntı nedir?',
                'What private detail identifies this item?',
              ),
            }
          : {}),
      };
      if (lost) {
        const { report } = await api<{ report: { id: string } }>('/lost', {
          analysis,
          itemId: draft?.itemId ?? null,
          lastSeenAt: lastSeen?.at || draft?.at || null,
          lastSeenPlaceId: lastSeen?.placeId || draft?.placeId || null,
          lastSeenFloor: lastSeen?.floor ?? null,
          lastSeenRoom: lastSeen?.room || null,
          likelyPlaceIds: [...new Set([lastSeen?.placeId, ...(draft?.likely || [])].filter(Boolean))],
          ...(photo && { imageBase64: photo.imageBase64, mediaType: photo.mediaType }),
        });
        lostPhotoDraft.current = null;
        refresh();
        if (multiple && candidateIndex !== null && submitted.length + 1 < candidates.length) {
          setSubmitted((prev) => [...prev, candidateIndex]);
          chooseAnother();
        } else router.replace({ pathname: '/reports', params: { id: report.id, posted: '1' } });
      } else if (owned) {
        await saveDay({
          ...day,
          items: [...day.items, { ...analysis, id: 'it_' + Date.now(), photoUrl: null }],
        });
        if (multiple && candidateIndex !== null && submitted.length + 1 < candidates.length) {
          setSubmitted((prev) => [...prev, candidateIndex]);
          chooseAnother();
        } else router.replace('/me');
      } else {
        const data = await api<{ post: FoundPost }>('/found', {
          analysis,
          metadata: captureMeta(),
          foundPlaceId: found,
          heldAtPlaceId: held,
          heldNote: note.trim(),
          foundAt: meta.capturedAt,
          ...(photo && !multiple && reviewedPhoto && !analysis.secretDetail && analysis.category !== 'id_card'
            ? { imageBase64: photo.imageBase64, mediaType: photo.mediaType }
            : {}),
        });
        if (multiple && candidateIndex !== null) setSubmitted((prev) => [...prev, candidateIndex]);
        setPublished(data.post);
        refresh();
      }
    } catch {
      setFail(error);
    } finally {
      setBusy('');
    }
  }
  if (published)
    return (
      <Screen>
        <Head title={t('Buluntu yayınlandı', 'Found item posted')} />
        <Card>
          <Tag
            tone="green"
            icon="checkmark-circle-outline"
            label={t('Panoda yayında', 'Live on the board')}
          />
          <Txt display size={30}>
            {published.analysis.title}
          </Txt>
          <Txt>
            {place(published.foundPlaceId)} → {place(published.heldAtPlaceId)}
          </Txt>
          <Message
            text={
              owners
                ? owners + ' ' + t('olası sahibine bildirim gönderildi.', 'possible owner(s) notified.')
                : done
                  ? t(
                      'Eşleşme çıktığında sahibi bilgilendirilecek.',
                      'The owner will be notified when a match appears.',
                    )
                  : t('Kayıp ilanları arka planda taranıyor…', 'Checking lost reports in the background…')
            }
          />
          {multiple && submitted.length < candidates.length && (
            <Action
              icon="list-outline"
              label={t('Fotoğraftaki başka bir eşyayı incele', 'Review another item in this photo')}
              onPress={chooseAnother}
            />
          )}
          <Action
            label={t('İlanı aç', 'Open post')}
            onPress={() => router.replace({ pathname: '/item', params: { id: published.id } })}
          />
          <Action
            tone="light"
            label={t('Panoya dön', 'Back to board')}
            onPress={() => router.replace('/board')}
          />
        </Card>
      </Screen>
    );
  if (photo && multiple && candidateIndex === null)
    return (
      <Screen key="photo-objects">
        <Head
          title={t('Fotoğraftaki eşyalar', 'Items in this photo')}
          sub={
            finder
              ? t(
                  'Her eşya için ayrı bir buluntu ilanı oluşturabilirsin. Grup fotoğrafı panoda paylaşılmaz.',
                  'Create a separate found report for each item. The group photo stays off the public board.',
                )
              : t(
                  'Kaydetmek istediğin eşyayı seç. Her eşyanın ayırt edici özellikleri ayrı tutulur.',
                  'Select the item you want to report or save. Each item keeps its own identifying details.',
                )
          }
        />
        <TwoCol
          left={
            <Card>
              <Image
                source={{ uri: photo.preview }}
                resizeMode="contain"
                accessibilityLabel={t('İncelenen grup fotoğrafı', 'Group photo under review')}
                style={{ width: '100%', height: 260, borderRadius: 12, backgroundColor: c.paperDeep }}
              />
            </Card>
          }
          right={
            <Stack>
              {candidates.map((candidate, i) => (
                <Card key={i}>
                  <Row wrap>
                    <Tag tone="pink" label={t(...(cats[candidate.analysis.category] || cats.other))} />
                    <Txt bold>{candidate.analysis.title}</Txt>
                  </Row>
                  <Txt size={14} color={c.inkMuted}>
                    {candidate.analysis.publicDescription}
                  </Txt>
                  {submitted.includes(i) ? (
                    <Tag
                      tone="green"
                      icon="checkmark-circle-outline"
                      label={finder ? t('Yayınlandı', 'Published') : t('Kaydedildi', 'Saved')}
                    />
                  ) : (
                    <Action
                      small
                      tone="light"
                      label={t('Bu eşyayı incele', 'Review this item')}
                      onPress={() => openCandidate(i)}
                    />
                  )}
                </Card>
              ))}
              <Action
                small
                tone="flat"
                label={
                  submitted.length
                    ? t('Tamamla', 'Finish')
                    : t('Başka fotoğraf seç', 'Choose a different photo')
                }
                onPress={
                  submitted.length
                    ? () => router.replace(finder ? '/board' : lost ? '/reports' : '/me')
                    : clearPhoto
                }
              />
            </Stack>
          }
        />
      </Screen>
    );
  const locationForm = finder && (
    <Card>
      <Section title={t('Buluntu konumu', 'Found location')} icon="location-outline" />
      <PlacePicker
        label={t('Bulunduğu bina', 'Building where found')}
        value={found}
        onChange={(v) => {
          setFound(v);
          setFloor('');
        }}
      />
      <Stack gap={6}>
        <Txt bold size={14}>
          {t('Kat', 'Floor')}
        </Txt>
        <Row wrap>
          <Chip
            label={t('Bilinmiyor', 'Unknown')}
            active={floor === ''}
            onPress={() => {
              setFloor('');
              setMeta((v) => ({ ...v, floorEstimate: null }));
            }}
          />
          {Array.from({ length: places.find((p) => p.id === found)?.floors || 1 }, (_, i) => (
            <Chip
              key={i}
              label={floorLabel(i, settings.lang)}
              active={floor === String(i)}
              onPress={() => setFloor(String(i))}
            />
          ))}
        </Row>
      </Stack>
      <Field
        label={t('Derslik / oda (isteğe bağlı)', 'Classroom / room (optional)')}
        placeholder={t('Ör. B-204', 'e.g. B-204')}
        value={room}
        onChangeText={setRoom}
      />
      <PlacePicker
        label={t('Emanet noktası', 'Held at')}
        value={held}
        onChange={setHeld}
        options={places
          .filter((p) => p.isDropoff)
          .sort((a, b) => Number(b.isOfficialDesk) - Number(a.isOfficialDesk))}
      />
      <Field
        label={t('Teslim notu', 'Pickup note')}
        value={note}
        onChangeText={setNote}
        placeholder={t('Ör. giriş katı danışması', 'e.g. ground-floor reception')}
      />
    </Card>
  );
  const saveAction =
    a &&
    (lost ? (
      <LastSeenForm unknown={!draft?.placeId} busy={!!busy || !a.title.trim()} onPost={submit} />
    ) : (
      <Card>
        <Action
          icon={owned ? 'bookmark-outline' : 'checkmark-circle-outline'}
          label={
            owned
              ? t('Özel listeme kaydet', 'Save to my private list')
              : t('Buluntu ilanını yayınla', 'Publish found item')
          }
          busy={busy === 'post'}
          disabled={!!busy || !a.title.trim() || (!owned && (!found || !held))}
          onPress={() => submit()}
        />
        {!owned && !found && (
          <Txt size={14} color={c.inkMuted}>
            {t('Yayınlamak için bulunduğu binayı seç.', 'Choose the building where it was found to publish.')}
          </Txt>
        )}
      </Card>
    ));
  if (review && a && photo && result)
    return (
      <Screen key="review">
        <Head
          title={
            vision ? t('Fotoğraf analizi', 'Photo analysis') : t('Açıklama analizi', 'Description analysis')
          }
          sub={t(
            'Yayınlamadan önce eşya ve konum bilgilerini kontrol et.',
            'Review the item and location details before publishing.',
          )}
        />
        <TwoCol
          ratio={1.75}
          left={
            <PhotoReview
              photo={photo.preview}
              a={a}
              meta={captureMeta()}
              vision={vision}
              provider={result.provider}
              ms={result.ms}
              found={found}
              held={finder ? held : ''}
              reference={lost}
              secret={!!a.secretDetail || !!secret.trim()}
              onEdit={() => setReview(false)}
              onRetake={clearPhoto}
            />
          }
          right={
            <Stack>
              {multiple && (
                <Action
                  small
                  tone="light"
                  icon="list-outline"
                  label={t('Eşya seçimine dön', 'Back to item selection')}
                  onPress={chooseAnother}
                />
              )}
              {fail && <Message text={fail} />}
              {finder && (
                <Action
                  small
                  tone="light"
                  icon="locate-outline"
                  style={{ alignSelf: 'flex-start' }}
                  label={
                    showLocation
                      ? t('Konum düzenleyiciyi kapat', 'Hide location editor')
                      : t('Konum ve emanet noktasını düzenle', 'Edit location and pickup desk')
                  }
                  onPress={() => setShowLocation(!showLocation)}
                />
              )}
              {showLocation && locationForm}
              {saveAction}
              {finder && <Forecast p={result.prediction} />}
            </Stack>
          }
        />
      </Screen>
    );
  const isPhoto = !!photo && !manual;
  return (
    <Screen key="editor">
      <Head
        action={
          a && photo ? (
            <Action
              small
              tone="light"
              label={t('Özete dön', 'Back to review')}
              onPress={() => setReview(true)}
            />
          ) : null
        }
        title={
          lost
            ? t('Fotoğrafla kayıp bildir', 'Report a loss with a photo')
            : owned
              ? t('Eşyamı kaydet', 'Add my item')
              : t('Bir eşya buldum', 'I found something')
        }
        sub={
          lost
            ? t(
                'Eşyanın önceki bir fotoğrafını seç. Fotoğraftaki özellikler buluntularla karşılaştırılır.',
                'Choose an earlier photo of your item. Its features will be compared with found items.',
              )
            : owned
              ? t(
                  'Özel eşya listene fotoğraf veya açıklama ekle.',
                  'Add a photo or description to your private item list.',
                )
              : t(
                  'Eşyayı tanımla ve nereden teslim alınacağını belirt.',
                  'Identify the item and choose where it can be collected.',
                )
        }
      />
      <TwoCol
        left={
          <Stack>
            {(!a || !photo) && (
              <Card>
                <Section title={t('Fotoğraf veya açıklama', 'Photo or description')} icon="camera-outline" />
                {photo && (
                  <Image
                    accessibilityLabel={t('Çekilen fotoğraf', 'Captured photo')}
                    source={{ uri: photo.preview }}
                    resizeMode="contain"
                    style={{
                      height: 210,
                      width: '100%',
                      backgroundColor: c.paperDeep,
                      borderRadius: 12,
                    }}
                  />
                )}
                {Platform.OS === 'web' ? (
                  <BrowserCapture lang={settings.lang} onCapture={receive} galleryOnly={lost} />
                ) : (
                  <Stack>
                    <Row wrap>
                        <Action
                          icon="camera-outline"
                          label={t('Fotoğraf çek', 'Take photo')}
                          onPress={() => choose(true)}
                          disabled={!!busy}
                        />
                      <Action
                        tone="light"
                        icon="images-outline"
                        label={t('Galeriden seç', 'Choose photo')}
                        onPress={() => choose(false)}
                        disabled={!!busy}
                      />
                    </Row>
                    {cameraSettings && <Action tone="light" label={t('Cihaz ayarlarını aç', 'Open device settings')} onPress={() => void Linking.openSettings()} />}
                    {!lost && (
                      <Row>
                        <Switch
                          accessibilityLabel={t('Çekim konumu', 'Capture location')}
                          value={gps}
                          onValueChange={setGps}
                        />
                        <Txt size={14}>{t('Çekim konumunu ekle', 'Include capture location')}</Txt>
                      </Row>
                    )}
                  </Stack>
                )}
                <Field
                  label={t('Eşya açıklaması', 'Item description')}
                  multiline
                  placeholder={t(
                    'Örneğin beyaz bir AirPods Pro kutusu, menteşesinde küçük çizik',
                    'For example, a white AirPods Pro case with a scratch near the hinge',
                  )}
                  value={hint}
                  onChangeText={setHint}
                />
                <Action
                  icon="scan-outline"
                  label={
                    busy === 'analyze'
                      ? t('Analiz ediliyor…', 'Analyzing…')
                      : isPhoto
                        ? t('Fotoğrafı analiz et', 'Analyze photo')
                        : t('Açıklamayı analiz et', 'Analyze description')
                  }
                  disabled={!!busy || (!isPhoto && !hint.trim())}
                  busy={busy === 'analyze'}
                  onPress={() => analyze(!isPhoto)}
                />
                {photo && hint.trim() && !manual && (
                  <Action
                    small
                    tone="flat"
                    label={t('Yalnız açıklamayı analiz et', 'Analyze description only')}
                    onPress={() => analyze(true)}
                    disabled={!!busy}
                  />
                )}
                {photo && (
                  <Txt size={12} color={c.inkMuted}>
                    {lost
                      ? t(
                          'Referans fotoğrafın yalnızca senin kayıp ilanında görünür.',
                          'Your reference photo is visible only in your own lost report.',
                        )
                      : t(
                          'Kimlik ve özel doğrulama ayrıntısı içeren fotoğraflar panoda gösterilmez.',
                          'ID photos and images with private verification details are withheld from the board.',
                        )}
                  </Txt>
                )}
              </Card>
            )}
            {a && (
              <Card>
                <Section title={t('Analizi düzenle', 'Edit analysis')} icon="create-outline" />
                <Tag
                  tone={result?.provider === 'fallback' ? 'neutral' : 'pink'}
                  label={
                    result?.provider === 'fallback'
                      ? t('Anahtar kelime analizi', 'Keyword analysis')
                      : result?.provider || 'AI'
                  }
                />
                <Field label={t('Başlık', 'Title')} value={a.title} onChangeText={(v) => edit('title', v)} />
                <Txt bold size={14}>
                  {t('Kategori', 'Category')}
                </Txt>
                <Row wrap>
                  {Object.entries(cats).map(([key, labels]) => (
                    <Chip
                      key={key}
                      active={a.category === key}
                      label={t(...labels)}
                      onPress={() => edit('category', key as ItemAnalysis['category'])}
                    />
                  ))}
                </Row>
                <Field
                  label={t('Renk', 'Colour')}
                  value={a.color || ''}
                  onChangeText={(v) => edit('color', v)}
                />
                <Field
                  label={t('Marka', 'Brand')}
                  value={a.brand || ''}
                  onChangeText={(v) => edit('brand', v || null)}
                />
                <Field
                  label={t('Model', 'Model')}
                  value={a.model || ''}
                  onChangeText={(v) => edit('model', v || null)}
                />
                <Field
                  label={t('Herkese açık açıklama', 'Public description')}
                  value={a.publicDescription}
                  multiline
                  onChangeText={(v) => edit('publicDescription', v)}
                />
                <Field
                  label={t(
                    'Ayırt edici özellikler (virgülle ayır)',
                    'Distinctive features (comma separated)',
                  )}
                  defaultValue={a.features.join(', ')}
                  onEndEditing={(e) =>
                    edit(
                      'features',
                      e.nativeEvent.text
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    )
                  }
                />
                <Action
                  small
                  tone="light"
                  label={
                    extra
                      ? t('Ayrıntıları gizle', 'Hide details')
                      : t('Diğer alanları düzenle', 'Edit more fields')
                  }
                  onPress={() => setExtra(!extra)}
                />
                {extra && (
                  <Stack>
                    {(
                      [
                        ['subcategory', t('Alt tür', 'Subtype')],
                        ['secondaryColor', t('İkinci renk', 'Secondary colour')],
                        ['material', t('Malzeme', 'Material')],
                        ['urgencyReason', t('Öncelik nedeni', 'Urgency reason')],
                      ] as const
                    ).map(([key, label]) => (
                      <Field
                        key={key}
                        label={label}
                        value={a[key] || ''}
                        onChangeText={(v) => edit(key, v)}
                      />
                    ))}
                    {(
                      [
                        [
                          'condition',
                          t('Durum', 'Condition'),
                          [
                            ['new', t('Yeni', 'New')],
                            ['good', t('İyi', 'Good')],
                            ['worn', t('Kullanılmış', 'Worn')],
                            ['damaged', t('Hasarlı', 'Damaged')],
                          ],
                        ],
                        [
                          'estimatedValue',
                          t('Tahmini değer', 'Estimated value'),
                          [
                            ['low', t('Düşük', 'Low')],
                            ['medium', t('Orta', 'Medium')],
                            ['high', t('Yüksek', 'High')],
                          ],
                        ],
                        [
                          'urgency',
                          t('Öncelik', 'Urgency'),
                          [
                            ['normal', 'Normal'],
                            ['high', t('Yüksek', 'High')],
                          ],
                        ],
                      ] as const
                    ).map(([key, label, choices]) => (
                      <Stack key={key} gap={6}>
                        <Txt size={14} bold>
                          {label}
                        </Txt>
                        <Row wrap>
                          {choices.map(([id, title]) => (
                            <Chip
                              key={id}
                              active={a[key] === id}
                              label={title}
                              onPress={() => edit(key, id)}
                            />
                          ))}
                        </Row>
                      </Stack>
                    ))}
                    {(
                      [
                        ['visibleText', t('Görünen yazılar', 'Visible text')],
                        ['keywords', t('Anahtar kelimeler', 'Keywords')],
                      ] as const
                    ).map(([key, label]) => (
                      <Field
                        key={key}
                        label={label}
                        defaultValue={a[key].join(', ')}
                        onEndEditing={(e) =>
                          edit(
                            key,
                            e.nativeEvent.text
                              .split(',')
                              .map((v) => v.trim())
                              .filter(Boolean),
                          )
                        }
                      />
                    ))}
                  </Stack>
                )}
                {a.secretDetail && (
                  <Tag
                    tone="blue"
                    icon="shield-checkmark-outline"
                    label={t('Özel ayrıntı kaydedildi', 'Private detail saved')}
                  />
                )}
                <Field
                  label={
                    a.secretDetail
                      ? t('Özel ayrıntıyı değiştir (isteğe bağlı)', 'Replace private detail (optional)')
                      : t('Sahiplik doğrulaması için özel ayrıntı', 'Private ownership verification detail')
                  }
                  value={secret}
                  onChangeText={setSecret}
                  placeholder={t(
                    'Yalnızca sahibinin bileceği bir işaret',
                    'A mark only the owner would know',
                  )}
                />
              </Card>
            )}
          </Stack>
        }
        right={
          <Stack>
            {locationForm}
            {fail && <Message text={fail} />}
            {saveAction}
            {result && (
              <>
                {!lost && <MetadataPanel data={captureMeta()} />}
                {!lost && <Forecast p={result.prediction} />}
                {a && <AnalysisPanel a={a} hasSecret={!!a.secretDetail || !!secret.trim()} />}
              </>
            )}
          </Stack>
        }
      />
    </Screen>
  );
}
