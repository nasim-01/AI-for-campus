import React from 'react';
import { router } from 'expo-router';
import { useApp } from '../src/context';
import { Action, Card, c, Head, Message, Row, Screen, Tag, Txt } from '../src/ui';
import { clock } from '../src/data';
import type { Notification } from '../src/types';
export default function Inbox() {
  const { t, api, notes, refresh } = useApp();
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
      {!notes.length && (
        <Message
          text={t(
            'Eşyalarınla ilgili eşleşme ve teslim bildirimleri burada görünür.',
            'Match and pickup updates for your items will appear here.',
          )}
        />
      )}{' '}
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
