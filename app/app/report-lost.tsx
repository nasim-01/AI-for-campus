import React, { useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../src/context';
import { Action, Card, Field, Head, Message, Screen, Stack } from '../src/ui';
import { LastSeenForm, type LastSeen } from '../src/last-seen';
import type { LostReport } from '../src/types';

export default function ReportLost() {
  const { api, t, user, refresh, error, lostPhotoDraft } = useApp();
  const { text: initial } = useLocalSearchParams<{ text?: string }>();
  const [text, setText] = useState(initial || ''),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false);
  const submitting = useRef(false);
  async function publish(e?: LastSeen) {
    if (!text.trim() || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const { report } = await api<{ report: LostReport }>('/lost', {
        text: text.trim(),
        lastSeenPlaceId: e?.placeId || null,
        lastSeenAt: e?.at || null,
        lastSeenRoom: e?.room || null,
        lastSeenFloor: e?.floor ?? null,
        likelyPlaceIds: e?.placeId ? [e.placeId] : [],
      });
      refresh();
      router.replace({ pathname: '/reports', params: { id: report.id, posted: '1' } });
    } catch {
      setFailed(true);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <Screen>
      <Head
        title={t('Kayıp bildir', 'Report a loss')}
        sub={t(
          'Eşyanı tarif et. Buluntu panosunda eşleşme olduğunda sana bildireceğiz.',
          'Describe your item. We’ll notify you when a matching find appears.',
        )}
        action={
          <Action
            small
            tone="light"
            icon="list-outline"
            label={t('İlanlarım', 'My reports')}
            onPress={() => router.navigate('/reports')}
          />
        }
      />
      <Stack style={{ width: '100%', maxWidth: 760 }}>
        <Card>
          <Field
            label={t('Ne kaybettin?', 'What did you lose?')}
            multiline
            maxLength={2000}
            value={text}
            onChangeText={setText}
            placeholder={t(
              'Ör. siyah termos, kapağında küçük bir çizik var.',
              'For example, a black flask with a small scratch on the lid.',
            )}
            style={{ minHeight: 95 }}
          />
          <Action
            small
            tone="light"
            icon="image-outline"
            style={{ alignSelf: 'flex-start' }}
            label={t('Fotoğraf ekleyerek bildir', 'Report with a photo')}
            onPress={() => {
              lostPhotoDraft.current = { userId: user.id, description: text.trim() };
              router.push({ pathname: '/post', params: { mode: 'lost' } });
            }}
          />
        </Card>
        <LastSeenForm addLocation unknown={false} disabled={!text.trim()} busy={busy} onPost={publish} />
        {failed && <Message text={error} />}
      </Stack>
    </Screen>
  );
}
