import React from 'react';
import { Image, View, useWindowDimensions } from 'react-native';
import { useApp } from './context';
import { clock, cats, floorLabel } from './data';
import { Action, Card, c, Icon, Row, Section, Stack, Tag, Txt } from './ui';
import type { CaptureMetadata, ItemAnalysis } from './types';
export function PhotoReview({
  photo,
  a,
  meta,
  vision,
  provider,
  ms,
  found,
  held,
  secret,
  reference = false,
  onEdit,
  onRetake,
}: {
  photo: string;
  a: ItemAnalysis;
  meta: CaptureMetadata & { room?: string | null };
  vision: boolean;
  provider: string;
  ms: number;
  found: string;
  held: string;
  secret: boolean;
  reference?: boolean;
  onEdit: () => void;
  onRetake: () => void;
}) {
  const { t, place, settings } = useApp();
  const compact = useWindowDimensions().width < 700;
  const source =
    meta.source === 'device_gps'
      ? t('Cihaz GPS', 'Device GPS')
      : meta.source === 'exif'
        ? 'EXIF'
        : t('Elle girildi', 'Manual entry');
  const attrs = [a.color, a.material, a.brand, a.model].filter((v, i, all) => v && all.indexOf(v) === i);
  return (
    <Card style={{ gap: 19 }}>
      <View
        style={{
          flexDirection: compact ? 'column' : 'row',
          gap: compact ? 14 : 22,
          alignItems: compact ? 'stretch' : 'center',
        }}
      >
        <Image
          source={{ uri: photo }}
          accessibilityLabel={t('İncelenen eşyanın fotoğrafı', 'Analyzed item photo')}
          resizeMode="contain"
          style={{
            width: compact ? '100%' : 175,
            height: compact ? 160 : 170,
            borderRadius: 12,
            backgroundColor: c.paperDeep,
          }}
        />
        <Stack style={{ flex: 1 }} gap={6}>
          <Row wrap>
            <Tag tone="pink" icon="scan-outline" label={t(...(cats[a.category] || cats.other))} />
            <Tag
              tone="green"
              label={a.confidence + '% ' + t('tanımlama güveni', 'identification confidence')}
            />
          </Row>
          <Txt display size={compact ? 29 : 36}>
            {a.title}
          </Txt>
          {attrs.length > 0 && (
            <Txt bold size={16}>
              {attrs.join(', ')}
            </Txt>
          )}
          {!!a.publicDescription &&
            a.publicDescription.toLocaleLowerCase() !== a.title.toLocaleLowerCase() && (
              <Txt size={15} color={c.inkMuted} lines={3}>
                {a.publicDescription}
              </Txt>
            )}
          <Row wrap gap={7}>
            <Icon
              name={vision ? 'aperture-outline' : 'document-text-outline'}
              size={16}
              color={c.inkMuted}
            />
            <Txt size={13} color={c.inkMuted}>
              {provider === 'fallback' ? t('Anahtar kelime analizi', 'Keyword analysis') : provider} /{' '}
              {(ms / 1000).toLocaleString(settings.lang, { maximumFractionDigits: 1 })} {t('sn', 's')}
            </Txt>
          </Row>
        </Stack>
      </View>
      {!!a.features.length && (
        <Row wrap gap={7}>
          {a.features.slice(0, 3).map((feature) => (
            <Tag key={feature} label={feature} />
          ))}
        </Row>
      )}
      <View style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 13, gap: 8 }}>
        {reference ? (
          <Txt size={14} color={c.inkMuted}>
            {t(
              'Bu eski fotoğraf yalnızca eşyanı tanımlamak için kullanılır. Son gördüğün yeri ve saati ayrıca seçebilirsin.',
              'This reference photo identifies your item. Enter where and when you last saw it separately.',
            )}
          </Txt>
        ) : (
          <Row wrap>
            <Icon name="location-outline" size={18} color={c.accent} />
            <Txt bold size={15}>
              {[
                found ? place(found) : null,
                meta.floorEstimate != null ? floorLabel(meta.floorEstimate, settings.lang) : null,
                meta.room,
              ]
                .filter(Boolean)
                .join(', ') || t('Bina henüz seçilmedi', 'Building not selected')}
            </Txt>
            <Tag label={source + ' / ' + clock(meta.capturedAt)} />
          </Row>
        )}
        {held && (
          <Row>
            <Icon name="archive-outline" size={17} color={c.inkMuted} />
            <Txt size={14}>
              {t('Emanet', 'Held at')} — {place(held)}
            </Txt>
          </Row>
        )}
        {secret && (
          <Tag
            tone="blue"
            icon="shield-checkmark-outline"
            label={t('Özel doğrulama ayrıntısı saklandı', 'Private verification detail saved')}
          />
        )}
      </View>
      <Row wrap>
        <Action
          small
          tone="light"
          icon="create-outline"
          label={t('Alanları düzenle', 'Edit fields')}
          onPress={onEdit}
        />
        <Action
          small
          tone="flat"
          icon="camera-reverse-outline"
          label={
            reference
              ? t('Başka fotoğraf seç', 'Choose another photo')
              : t('Yeniden çek / seç', 'Retake or choose photo')
          }
          onPress={onRetake}
        />
      </Row>
    </Card>
  );
}
