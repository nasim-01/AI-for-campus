import React, { useState } from 'react';
import { Image } from 'react-native';
import { useApp } from './context';
import { Action, Message, Stack } from './ui';

export function OwnerReference({ id }: { id: string }) {
  const { api, t, error } = useApp();
  const [photo, setPhoto] = useState(''),
    [loading, setLoading] = useState(false),
    [failed, setFailed] = useState(false);
  async function toggle() {
    if (photo) {
      setPhoto('');
      return;
    }
    setLoading(true);
    setFailed(false);
    try {
      const data = await api<{ imageBase64: string; mediaType: string }>(
        '/lost/' + encodeURIComponent(id) + '/reference',
      );
      setPhoto('data:' + data.mediaType + ';base64,' + data.imageBase64);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }
  return (
    <Stack gap={6}>
      <Action
        small
        tone="light"
        icon="image-outline"
        label={
          photo
            ? t('Fotoğrafı kapat', 'Hide photo')
            : t('Referans fotoğrafımı göster', 'Show my reference photo')
        }
        onPress={toggle}
        busy={loading}
      />
      {!!photo && (
        <Image
          accessibilityLabel={t('Kaybettiğim eşyanın fotoğrafı', 'My lost item reference photo')}
          source={{ uri: photo }}
          resizeMode="contain"
          style={{ height: 190, width: '100%' }}
        />
      )}
      {failed && <Message text={error} />}
    </Stack>
  );
}
