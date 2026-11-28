import React, { useState } from 'react';
import { Platform } from 'react-native';
import { enablePush, pushSupported } from '../src/push';
import { router } from 'expo-router';
import { useApp } from '../src/context';
import { Action, Card, c, Head, Message, Row, Screen, Tag, Txt } from '../src/ui';
import { clock } from '../src/data';
import type { Notification } from '../src/types';
export default function Inbox() {
  const { t, api, notes, refresh, settings } = useApp();
  const [pushMessage, setPushMessage] = useState('');
  async function subscribe() {
    try {
      const enabled = await enablePush(api, settings.lang);
      setPushMessage(enabled ? t('Bu cihaz için bildirimler açık.', 'Alerts are enabled on this device.') :
        t('Bildirim iznini tarayıcı ayarlarından açabilirsin.', 'Allow notifications in your browser settings.'));
    } catch { setPushMessage(t('Cihaz bildirimleri etkinleştirilemedi.', 'Could not enable device alerts.')); }
  }
  async function open(n: Notification) {
    await api('/notifications/' + n.id + '/read', {}).catch(() => {});
    refresh();
    if (n.foundId)
      router.push({
        pathname: '/item',
        params: { id: n.foundId, claim: n.kind === 'match' ? '1' : '0' },
      });
  }
  return (
    <Screen>
      <Head title={t('Bildirimler', 'Notifications')} />
      {pushSupported() ? <Action tone="light" label={t('Bu cihazda eşleşme bildirimi al', 'Enable match alerts on this device')} onPress={subscribe} /> :
        Platform.OS === 'web' && <Txt size={14}>{t('Bu bağlantıda eşleşmeler uygulama içinde bildirilir. Tarayıcı arka plan bildirimleri için desteklenen bir HTTPS veya localhost bağlantısı gerekir.', 'Matches appear here on this connection. Browser background alerts require a supported HTTPS or localhost connection.')}</Txt>}
      {!!pushMessage && <Message text={pushMessage} />}
      {!notes.length && (
        <Message
          text={t(
            'Eşyalarınla ilgili eşleşme ve teslim bildirimleri burada görünür.',
            'Match and pickup updates for your items will appear here.',
          )}
        />
      )}
      {notes.map((n) => (
        <Card key={n.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Tag
              tone={n.read ? 'neutral' : 'pink'}
              label={n.read ? t('Okundu', 'Read') : t('Yeni', 'New')}
            />
            <Txt size={13} color={c.inkMuted}>
              {clock(n.createdAt)}
            </Txt>
          </Row>
          <Txt display size={24}>
            {n.title}
          </Txt>
          <Txt>{n.body}</Txt>
          <Action
            small
            tone="light"
            label={n.foundId ? t('İlanı aç', 'Open post') : t('Okundu işaretle', 'Mark read')}
            onPress={() => open(n)}
          />
        </Card>
      ))}
    </Screen>
  );
}
