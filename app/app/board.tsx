import React, { useEffect, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useApp } from '../src/context';
import { Action, Chip, Field, Head, Message, Row, Screen, Txt } from '../src/ui';
import { BoardItem } from '../src/item-views';
import type { FoundPost } from '../src/types';
export default function Board() {
  const { api, t, error, place, revision } = useApp(),
    [posts, setPosts] = useState<FoundPost[]>([]),
    [query, setQuery] = useState(''),
    [status, filter] = useState('open'),
    [fail, setFail] = useState(false),
    [busy, loading] = useState(true);
  const params = useLocalSearchParams<{ place?: string }>(),
    [building, setBuilding] = useState('');
  const wide = useWindowDimensions().width >= 1080;
  useEffect(() => {
    setBuilding(params.place || '');
  }, [params.place]);
  const refresh = React.useCallback(() => {
    let live = true;
    setFail(false);
    loading(true);
    api<FoundPost[]>('/found?status=' + status)
      .then((v) => {
        if (live) setPosts(v);
      })
      .catch(() => {
        if (live) setFail(true);
      })
      .finally(() => {
        if (live) loading(false);
      });
    return () => {
      live = false;
    };
  }, [api, status, revision]);
  useFocusEffect(refresh);
  const visible = posts.filter(
    (p) =>
      (!building || p.foundPlaceId === building) &&
      (!query ||
        [
          p.analysis.title,
          p.analysis.brand,
          p.analysis.color,
          place(p.foundPlaceId),
          place(p.heldAtPlaceId),
        ]
          .join(' ')
          .toLocaleLowerCase()
          .includes(query.toLocaleLowerCase())),
  );
  return (
    <Screen>
      <Head
        title={t('Buluntu panosu', 'Found board')}
        sub={t(
          'Kampüste bulunan eşyalar ve emanet noktaları.',
          'Items found on campus and where to collect them.',
        )}
        action={
          <Action
            label={t('Bir eşya buldum', 'I found something')}
            onPress={() => router.push('/post')}
            icon="camera-outline"
          />
        }
      />
      <Field
        label={t('Panoda ara', 'Search the board')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('Eşya, marka veya konum', 'Item, brand or location')}
      />
      <Row wrap>
        <Chip
          label={t('Açık ilanlar', 'Open posts')}
          active={status === 'open'}
          onPress={() => filter('open')}
        />
        <Chip
          label={t('Tüm ilanlar', 'All posts')}
          active={status === 'all'}
          onPress={() => filter('all')}
        />
        {building && <Chip label={place(building) + ' ×'} active onPress={() => setBuilding('')} />}
      </Row>
      {fail ? (
        <Message text={error} retry={refresh} label={t('Tekrar dene', 'Try again')} />
      ) : busy ? (
        <Txt>{t('Pano yükleniyor…', 'Loading board…')}</Txt>
      ) : !visible.length ? (
        <Message text={t('Bu aramada eşya bulunamadı.', 'No items found for this search.')} />
      ) : null}
      <View style={{ flexDirection: wide ? 'row' : 'column', flexWrap: 'wrap', gap: 14 }}>
        {visible.map((post) => (
          <Pressable
            key={post.id}
            accessibilityRole="button"
            accessibilityLabel={post.analysis.title}
            onPress={() => router.push({ pathname: '/item', params: { id: post.id } })}
            style={{ width: wide ? '48.8%' : '100%' }}
          >
            <BoardItem post={post} />
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}
