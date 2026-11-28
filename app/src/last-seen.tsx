import React, { useState } from 'react';
import { useApp } from './context';
import { Action, Card, Chip, Field, Message, Row, Stack, Txt } from './ui';
import { PlacePicker } from './place-picker';
import { floorLabel, clock } from './data';
export type LastSeen = { placeId: string; floor: number | null; room: string; at: string | null };
export function LastSeenForm({
  onPost,
  busy,
  unknown,
  disabled = false,
  addLocation = false,
}: {
  onPost: (e?: LastSeen) => void;
  busy: boolean;
  unknown: boolean;
  disabled?: boolean;
  addLocation?: boolean;
}) {
  const { t, settings, places } = useApp(),
    [edit, setEdit] = useState(unknown),
    [placeId, setPlace] = useState(''),
    [floor, setFloor] = useState<number | null>(null),
    [room, setRoom] = useState(''),
    [time, setTime] = useState(''),
    [day, setDay] = useState(0),
    [invalid, setInvalid] = useState(false);
  function relative(minutes: number) {
    const localNow = new Date(Date.now() + 3 * 3600000);
    const timestamp = new Date(Date.now() - minutes * 60000);
    const localDay = new Date(timestamp.getTime() + 3 * 3600000);
    setDay(localNow.toISOString().slice(0, 10) === localDay.toISOString().slice(0, 10) ? 0 : 1);
    setTime(clock(timestamp.toISOString(), settings.lang));
    setInvalid(false);
  }
  function publish() {
    if (!edit) {
      onPost();
      return;
    }
    if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time.trim())) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    const date = new Date(Date.now() - day * 86400000 + 3 * 3600000).toISOString().slice(0, 10);
    onPost({
      placeId,
      floor,
      room: room.trim(),
      at: time ? new Date(date + 'T' + time.trim() + ':00+03:00').toISOString() : null,
    });
  }
  return (
    <Card>
      <Action
        tone="light"
        small
        icon="location-outline"
        label={
          edit
            ? t('Son görülme bilgilerini kapat', 'Hide last-seen details')
            : addLocation
              ? t(
                  'Son görülen yer ve zamanı ekle (isteğe bağlı)',
                  'Add last-seen place and time (optional)',
                )
              : t('Son görülen yeri düzenle', 'Edit last-seen location')
        }
        onPress={() => setEdit(!edit)}
      />
      {edit && (
        <Stack>
          <PlacePicker
            label={t('Son gördüğün bina (isteğe bağlı)', 'Last-seen building (optional)')}
            value={placeId}
            onChange={(p) => {
              setPlace(p);
              setFloor(null);
            }}
            optional
          />
          {!!placeId && (
            <Stack gap={6}>
              <Txt bold size={14}>
                {t('Kat', 'Floor')}
              </Txt>
              <Row wrap>
                <Chip
                  active={floor == null}
                  label={t('Bilinmiyor', 'Unknown')}
                  onPress={() => setFloor(null)}
                />
                {Array.from({ length: places.find((p) => p.id === placeId)?.floors || 1 }, (_, i) => (
                  <Chip
                    key={i}
                    active={floor === i}
                    label={floorLabel(i, settings.lang)}
                    onPress={() => setFloor(i)}
                  />
                ))}
              </Row>
              <Field
                label={t('Derslik / oda', 'Classroom / room')}
                value={room}
                onChangeText={setRoom}
              />
            </Stack>
          )}
          <Row wrap>
            <Chip label={t('Bugün', 'Today')} active={!day} onPress={() => setDay(0)} />
            <Chip label={t('Dün', 'Yesterday')} active={!!day} onPress={() => setDay(1)} />
          </Row>
          <Field
            label={t('Son gördüğün saat (isteğe bağlı)', 'Last-seen time (optional)')}
            placeholder="HH:MM"
            value={time}
            onChangeText={setTime}
          />
          <Row wrap>
            <Chip label={t('Az önce', 'Just now')} onPress={() => relative(0)} />
            <Chip label={t('15 dakika önce', '15 minutes ago')} onPress={() => relative(15)} />
            <Chip label={t('1 saat önce', '1 hour ago')} onPress={() => relative(60)} />
          </Row>
          {invalid && (
            <Message
              text={t('Saati 24 saat biçiminde gir, ör. 11:30.', 'Enter a 24-hour time, e.g. 11:30.')}
            />
          )}
        </Stack>
      )}
      <Action
        label={t('Kayıp ilanı yayınla', 'Post lost report')}
        icon="megaphone-outline"
        onPress={publish}
        disabled={disabled}
        busy={busy}
      />
    </Card>
  );
}
