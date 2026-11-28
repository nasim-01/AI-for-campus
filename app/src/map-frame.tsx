import React from 'react';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useApp } from './context';
import { c } from './ui';
import type { TrailVisit } from './types';
export function MapFrame({
  layers,
  focus = '',
  height = 380,
  compact = false,
  onPlace,
  visits,
}: {
  layers: string;
  focus?: string;
  height?: number;
  compact?: boolean;
  onPlace?: (id: string) => void;
  visits?: TrailVisit[];
}) {
  const { settings, day, t } = useApp();
  const frame = React.useRef<HTMLIFrameElement | null>(null);
  const url = new URL(settings.base + '/map');
  url.searchParams.set('embed', '1');
  url.searchParams.set('layers', layers);
  url.searchParams.set('lang', settings.lang);
  url.searchParams.set('user', settings.user);
  if (compact) url.searchParams.set('compact', '1');
  const hash = new URLSearchParams();
  if (focus) hash.set('focus', focus);
  if (layers.split(',').includes('trail'))
    hash.set(
      'trail',
      JSON.stringify((visits ?? day.trail).map(({ placeId, start }) => ({ placeId, start }))),
    );
  url.hash = hash.toString();
  function read(msg: any) {
    try {
      const data = typeof msg === 'string' ? JSON.parse(msg) : msg;
      if (data?.type === 'place' && typeof data.placeId === 'string') onPlace?.(data.placeId);
    } catch {}
  }
  React.useEffect(() => {
    if (Platform.OS !== 'web') return;
    function handle(e: MessageEvent) {
      if (e.origin === url.origin && e.source === frame.current?.contentWindow) read(e.data);
    }
    window.addEventListener('message', handle);
    return () => window.removeEventListener('message', handle);
  }, [url.origin, onPlace]);
  return (
    <View style={{ height, borderRadius: 14, overflow: 'hidden', backgroundColor: c.paperDeep }}>
      {Platform.OS === 'web' ? (
        React.createElement('iframe', {
          ref: frame,
          title: t('Kampüs haritası', 'Campus map'),
          src: url.toString(),
          style: { border: 0, width: '100%', height: '100%' },
        })
      ) : (
        <WebView
          source={{ uri: url.toString() }}
          onMessage={(e) => read(e.nativeEvent.data)}
          scrollEnabled={!compact}
        />
      )}
    </View>
  );
}
