import React, { useEffect, useState } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { useApp } from '../src/context';
import { MapFrame } from '../src/map-frame';
import { Action, Card, Chip, Head, Row, Screen, Section, Tag, Txt, c } from '../src/ui';
import type { Stats } from '../src/types';
export default function CampusMap() {
  const { t, api, place } = useApp(),
    params = useLocalSearchParams<{ layers?: string; focus?: string }>(),
    [layers, mark] = useState<string[]>(['heat', 'found', 'held']),
    [selection, select] = useState(''),
    [stats, setStats] = useState<Stats | null>(null);
  const { height } = useWindowDimensions();
  useEffect(() => {
    if (params.layers) mark(params.layers.split(','));
    if (params.focus) select(params.focus.split(',')[0]);
  }, [params.layers, params.focus]);
  useEffect(() => {
    api<Stats>('/stats?days=30')
      .then(setStats)
      .catch(() => {});
  }, [api]);
  const counts = stats?.byPlace.find((v) => v.placeId === selection);
  return (
    <Screen>
      <Head
        title={t('Kampüs haritası', 'Campus map')}
        sub={t('PAÜ Kınıklı Yerleşkesi, son 30 gün', 'PAÜ Kınıklı Campus, last 30 days')}
      />
      <Row wrap>
        {[
          ['heat', t('Yoğunluk', 'Heat')],
          ['lost', t('Kayıp', 'Lost')],
          ['found', t('Buluntu', 'Found')],
          ['held', t('Teslim noktaları', 'Desks')],
          ['trail', t('Günlük izim', 'My trail')],
          ...(params.layers?.includes('retrace')
            ? [['retrace', t('Olası yerler', 'Likely places')]]
            : []),
        ].map(([id, label]) => (
          <Chip
            key={id}
            label={label}
            active={layers.includes(id)}
            onPress={() =>
              mark((old) => (old.includes(id) ? old.filter((v) => v !== id) : [...old, id]))
            }
          />
        ))}
      </Row>
      <MapFrame
        layers={layers.join(',')}
        focus={params.focus}
        height={Math.max(300, Math.min(height * 0.58, 650))}
        onPlace={select}
      />
      {selection && (
        <Card>
          <Section title={place(selection)} />
          {counts && (
            <Row wrap>
              <Tag tone="orange" label={counts.lost + ' ' + t('kayıp', 'lost')} />
              <Tag tone="green" label={counts.found + ' ' + t('buluntu', 'found')} />
              <Tag label={counts.heldNow + ' ' + t('emanette', 'at desk')} />
            </Row>
          )}
          <Action
            tone="light"
            label={t('Bu yerdeki buluntular', 'Found at this place')}
            onPress={() => router.push({ pathname: '/board', params: { place: selection } })}
          />
        </Card>
      )}
      <Txt size={13} color={c.inkMuted}>
        {t(
          'Noktalar PAÜ tesis ve binalarını gösterir. Aynı binadaki danışma ve salonlar konumu paylaşır.',
          'Pins mark PAÜ buildings and venues. Desks and rooms in the same building share its location.',
        )}
      </Txt>
    </Screen>
  );
}
