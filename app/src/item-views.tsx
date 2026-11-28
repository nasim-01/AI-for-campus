import React from 'react';
import { Image, View } from 'react-native';
import { useApp } from './context';
import { clock, catIcons, cats, floorLabel, statusNames } from './data';
import { Card, c, DataLine, Icon, Progress, Row, Section, Stack, Tag, Txt } from './ui';
import {
  type FoundPost,
  type ItemAnalysis,
  type MatchBreakdown,
  type CaptureMetadata,
  type Prediction,
} from './types';
export type Analysis = Omit<ItemAnalysis, 'secretDetail' | 'secretQuestion'>;
export function ItemIcon({
  post,
  small = false,
}: {
  post: Pick<FoundPost, 'analysis' | 'photoUrl' | 'hasSecret'>;
  small?: boolean;
}) {
  const { settings } = useApp();
  const size = small ? 51 : 68;
  const safe = post.photoUrl && !post.hasSecret && post.analysis.category !== 'id_card';
  return safe ? (
    <Image
      accessibilityLabel={post.analysis.title}
      source={{ uri: new URL(post.photoUrl!, settings.base).toString() }}
      style={{ height: size, width: size, borderRadius: 12 }}
    />
  ) : (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 13,
        backgroundColor:
          post.analysis.category === 'id_card'
            ? c.secretSoft
            : post.analysis.category === 'electronics'
              ? c.accentSoft
              : c.paperDeep,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon
        name={catIcons[post.analysis.category] || 'cube-outline'}
        size={small ? 24 : 32}
        color={
          post.analysis.category === 'electronics'
            ? c.accentInk
            : post.analysis.category === 'id_card'
              ? c.secretInk
              : c.ink
        }
      />
    </View>
  );
}
export function Status({ status }: { status: string }) {
  const { t } = useApp();
  const name = statusNames[status] || [status, status];
  return (
    <Tag
      tone={
        status === 'open' || status === 'approved'
          ? 'green'
          : status.includes('pending')
            ? 'blue'
            : 'neutral'
      }
      label={t(name[0], name[1])}
    />
  );
}
export function BoardItem({ post }: { post: FoundPost }) {
  const { t, place } = useApp();
  return (
    <Card>
      <Row style={{ alignItems: 'flex-start' }}>
        <ItemIcon post={post} />
        <Stack style={{ flex: 1 }} gap={5}>
          <Row wrap gap={6}>
            <Status status={post.status} />
            {(post.hasSecret || post.analysis.category === 'id_card') && (
              <Tag
                icon="lock-closed-outline"
                tone="blue"
                label={t('Fotoğraf gizli: sahiplik doğrulaması için', 'Photo hidden to protect the ownership check')}
              />
            )}
            {post.analysis.urgency === 'high' && <Tag label={t('Acil', 'Urgent')} tone="orange" />}
          </Row>
          <Txt display size={25}>
            {post.analysis.title}
          </Txt>
        </Stack>
        <Icon name="chevron-forward" size={16} color={c.inkMuted} />
      </Row>
      <Row>
        <Icon name="location-outline" size={16} color={c.inkMuted} />
        <Txt size={14} style={{ flex: 1 }}>
          {place(post.foundPlaceId)}, {clock(post.foundAt)}
        </Txt>
      </Row>
      <Row>
        <Icon name="archive-outline" size={16} color={c.inkMuted} />
        <Txt size={14} color={c.inkMuted} style={{ flex: 1 }}>
          {t('Emanet', 'Held at')} — {place(post.heldAtPlaceId)}
        </Txt>
      </Row>
    </Card>
  );
}
export function Breakdown({ data }: { data: MatchBreakdown }) {
  const { t } = useApp();
  return (
    <Stack>
      <Txt bold>{t('Eşleşme nasıl hesaplandı?', 'Why we think it’s yours')}</Txt>
      {(
        [
          ['visual', t('Görünüm', 'Visual')],
          ['location', t('Konum', 'Location')],
          ['time', t('Zaman', 'Time')],
          ['attributes', t('Özellikler', 'Attributes')],
        ] as const
      ).map(([k, label]) => (
        <Stack key={k} gap={3}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt size={13}>{label}</Txt>
            <Txt size={13} bold>
              {data[k]}%
            </Txt>
          </Row>
          <Progress value={data[k]} color={c.match.strong} />
        </Stack>
      ))}
    </Stack>
  );
}
export function AnalysisPanel({ a, hasSecret }: { a: Analysis; hasSecret?: boolean }) {
  const { t, place } = useApp();
  const cat = cats[a.category] || cats.other;
  const labels: Record<string, string> = {
    good: 'İyi',
    worn: 'Kullanılmış',
    new: 'Yeni',
    damaged: 'Hasarlı',
    low: 'Düşük',
    medium: 'Orta',
    high: 'Yüksek',
    normal: 'Normal',
    black: 'Siyah',
    white: 'Beyaz',
    blue: 'Mavi',
    green: 'Yeşil',
    red: 'Kırmızı',
    plastic: 'Plastik',
    steel: 'Çelik',
  };
  const tr = (v?: string | null) => (v ? t(labels[v] || v, v) : null);
  return (
    <Card>
      <Section title={t('Eşya analizi', 'Item analysis')} icon="scan-outline" />
      <DataLine label={t('Kategori', 'Category')} value={t(...cat)} />
      <DataLine label={t('Tür', 'Type')} value={a.subcategory} />
      <DataLine
        label={t('Renk', 'Colour')}
        value={[tr(a.color), tr(a.secondaryColor)].filter(Boolean).join(', ')}
      />
      <DataLine
        label={t('Marka / model', 'Brand / model')}
        value={[a.brand, a.model].filter(Boolean).join(', ')}
      />
      <DataLine label={t('Malzeme', 'Material')} value={tr(a.material)} />
      <DataLine
        label={t('Durum / değer', 'Condition / value')}
        value={[tr(a.condition), tr(a.estimatedValue)].filter(Boolean).join(', ')}
      />
      <DataLine label={t('Görsel özellikler', 'Visible features')} value={a.features?.join(', ')} />
      <DataLine label={t('Okunan yazı', 'Visible text')} value={a.visibleText?.join(', ')} />
      <DataLine label={t('Anahtar kelimeler', 'Keywords')} value={a.keywords?.join(', ')} />
      <DataLine
        label={t('Öncelik', 'Urgency')}
        value={[tr(a.urgency), a.urgencyReason].filter(Boolean).join(', ')}
      />
      <DataLine
        label={t('Önerilen emanet', 'Suggested desk')}
        value={a.suggestedDropoffPlaceId ? place(a.suggestedDropoffPlaceId) : null}
      />
      <DataLine label={t('Tanımlama güveni', 'Identification confidence')} value={a.confidence + '%'} />
      {a.publicDescription && <Txt size={15}>{a.publicDescription}</Txt>}
      {hasSecret && (
        <Tag
          icon="shield-checkmark-outline"
          tone="blue"
          label={t('Özel doğrulama ayrıntısı saklandı', 'Private verification detail saved')}
        />
      )}
    </Card>
  );
}
export function MetadataPanel({ data }: { data: CaptureMetadata & { room?: string | null } }) {
  const { t, place, settings } = useApp();
  return (
    <Card>
      <Section title={t('Çekim bilgileri', 'Capture details')} icon="locate-outline" />
      <DataLine
        label={t('Kaynak', 'Source')}
        value={
          data.source === 'manual'
            ? t('Elle girildi', 'Manual')
            : data.source === 'exif'
              ? 'EXIF'
              : t('Cihaz GPS', 'Device GPS')
        }
      />
      <DataLine label={t('Çekim zamanı', 'Captured at')} value={clock(data.capturedAt)} />
      <DataLine
        label={t('Koordinatlar', 'Coordinates')}
        value={
          data.lat != null && data.lng != null ? data.lat.toFixed(5) + ', ' + data.lng.toFixed(5) : null
        }
      />
      <DataLine
        label={t('Konum doğruluğu', 'Accuracy')}
        value={data.accuracyM == null ? null : '± ' + Math.round(data.accuracyM) + ' m'}
      />
      <DataLine
        label={t('Rakım', 'Altitude')}
        value={
          data.altitudeM == null
            ? null
            : Math.round(data.altitudeM) +
              ' m' +
              (data.altitudeAccuracyM == null ? '' : ' ± ' + Math.round(data.altitudeAccuracyM) + ' m')
        }
      />
      <DataLine
        label={t('Yön', 'Heading')}
        value={data.headingDeg == null ? null : Math.round(data.headingDeg) + '°'}
      />
      <DataLine
        label={t('Bina', 'Building')}
        value={data.nearestPlaceId ? place(data.nearestPlaceId) : null}
      />
      <DataLine
        label={t('Uzaklık', 'Distance')}
        value={data.distanceToPlaceM == null ? null : Math.round(data.distanceToPlaceM) + ' m'}
      />
      <DataLine
        label={t('Kat', 'Floor')}
        value={data.floorEstimate == null ? null : floorLabel(data.floorEstimate, settings.lang)}
      />
      <DataLine label={t('Derslik / oda', 'Classroom / room')} value={data.room} />
    </Card>
  );
}
export function Forecast({ p }: { p: Prediction }) {
  const { t } = useApp();
  return (
    <Card>
      <Section title={t('Teslim tahmini', 'Recovery forecast')} icon="time-outline" />
      <DataLine
        label={t('Sahibine ulaşma olasılığı', 'Historical recovery rate')}
        value={p.claimLikelihood + '%'}
      />
      {p.expectedHoursToClaim != null && (
        <DataLine
          label={t('Tipik süre', 'Typical time')}
          value={p.expectedHoursToClaim + ' ' + t('saat', 'hours')}
        />
      )}
      <Txt size={13} color={c.inkMuted}>
        {p.basis}
      </Txt>
    </Card>
  );
}
