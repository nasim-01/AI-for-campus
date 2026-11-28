import React from 'react';
import { View, Pressable, Platform, useWindowDimensions } from 'react-native';
import { Slot, usePathname, router } from 'expo-router';
import { useFonts } from 'expo-font';
import {
  BarlowCondensed_700Bold,
  BarlowCondensed_600SemiBold,
} from '@expo-google-fonts/barlow-condensed';
import {
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_700Bold,
} from '@expo-google-fonts/atkinson-hyperlegible';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Provider, useApp } from '../src/context';
import { Mark } from '../src/mark';
import { Txt, Row, Stack, Icon, c, type IconName } from '../src/ui';
const links: [string, string, string, IconName][] = [
  ['/', 'Günlük izim', 'My trail', 'footsteps-outline'],
  ['/ask', 'Refind’e sor', 'Ask Refind', 'sparkles-outline'],
  ['/campus-map', 'Kampüs haritası', 'Campus map', 'map-outline'],
  ['/board', 'Buluntu panosu', 'Found board', 'file-tray-full-outline'],
  ['/reports', 'İlanlarım', 'My reports', 'documents-outline'],
  ['/me', 'Profilim', 'My profile', 'person-circle-outline'],
];
export default function Layout() {
  useFonts({
    BarlowCondensed_700Bold,
    BarlowCondensed_600SemiBold,
    AtkinsonHyperlegible_400Regular,
    AtkinsonHyperlegible_700Bold,
    ...Ionicons.font,
  });
  return (
    <SafeAreaProvider>
      <Provider>
        <Shell />
      </Provider>
    </SafeAreaProvider>
  );
}
function Shell() {
  const { settings, saveSettings, t, user, notes, api, refresh } = useApp(),
    path = usePathname(),
    wide = useWindowDimensions().width >= 900;
  const selected =
      path === '/report-lost'
        ? '/reports'
        : path === '/post' || path.startsWith('/item')
          ? '/board'
          : path,
    unread = notes.filter((n) => !n.read);
  const go = (p: string) => router.navigate(p as any);
  React.useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.title =
        'Refind | ' +
        (links.find((a) => a[0] === selected)?.[settings.lang === 'tr' ? 1 : 2] ||
          t('Kampüs kayıp eşya', 'Campus lost and found'));
      document.documentElement.lang = settings.lang;
    }
  }, [selected, settings.lang]);
  const openNote = async () => {
    const n = unread[0];
    if (!n) {
      go('/notifications');
      return;
    }
    try {
      await api('/notifications/' + n.id + '/read', {});
      refresh();
    } catch {}
    if (n.foundId)
      router.push({
        pathname: '/item',
        params: { id: n.foundId, claim: n.kind === 'match' ? '1' : '0' },
      });
    else go('/notifications');
  };
  const brand = (
    <Row gap={7}>
      <Mark size={37} />
      <Txt display size={39} style={{ letterSpacing: -0.9 }}>
        Refind
      </Txt>
    </Row>
  );
  function nav(mobile: boolean) {
    return (
      <View
        style={
          mobile
            ? {
                flexDirection: 'row',
                borderTopWidth: 1,
                borderColor: c.line,
                backgroundColor: c.surface,
                paddingTop: 4,
                paddingBottom: 3,
              }
            : { gap: 5 }
        }
      >
        {links
          .filter(([p]) => !mobile || p !== '/me')
          .map(([p, tr, en, icon], i) => {
            const active = p === selected;
            const label = mobile
              ? [
                  t('İzim', 'Trail'),
                  t('Asistan', 'Ask'),
                  t('Harita', 'Map'),
                  t('Pano', 'Board'),
                  t('İlanlarım', 'Reports'),
                ][i]
              : t(tr, en);
            return (
              <Pressable
                key={p}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: active }}
                onPress={() => go(p)}
                style={({ pressed }) =>
                  mobile
                    ? {
                        flex: 1,
                        gap: 2,
                        minHeight: 50,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: pressed ? 0.7 : 1,
                      }
                    : {
                        flexDirection: 'row',
                        minHeight: 46,
                        paddingHorizontal: 12,
                        borderRadius: 10,
                        alignItems: 'center',
                        gap: 12,
                        backgroundColor: active ? c.accentSoft : pressed ? c.paperDeep : 'transparent',
                      }
                }
              >
                <Icon name={icon} size={mobile ? 20 : 19} color={active ? c.accent : c.inkMuted} />
                <Txt
                  bold={active || !mobile}
                  size={mobile ? 11 : 15}
                  color={active ? c.accentInk : c.inkMuted}
                >
                  {label}
                </Txt>
              </Pressable>
            );
          })}
      </View>
    );
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.paper }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1, flexDirection: 'row' }}>
        {wide && (
          <View
            style={{
              width: 212,
              borderRightWidth: 1,
              borderColor: c.line,
              backgroundColor: c.surface,
              padding: 17,
              paddingTop: 25,
              justifyContent: 'space-between',
            }}
          >
            <Stack gap={36}>
              <View style={{ paddingLeft: 6 }}>{brand}</View>
              {nav(false)}
            </Stack>
            <Pressable accessibilityRole="button" onPress={() => go('/me')}>
              <Row style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 18 }}>
                <Avatar name={user.name} />
                <Stack gap={0} style={{ flex: 1 }}>
                  <Txt size={15} bold>
                    {user.name}
                  </Txt>
                  <Txt size={12} color={c.inkMuted}>
                    {user.role === 'student'
                      ? t('Öğrenci', 'Student')
                      : t('Kampüs ekibi', 'Campus staff')}
                  </Txt>
                </Stack>
                <Icon name="chevron-forward" size={16} color={c.inkMuted} />
              </Row>
            </Pressable>
          </View>
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Row
            style={{
              height: wide ? 72 : 61,
              borderBottomWidth: 1,
              borderColor: c.line,
              paddingHorizontal: wide ? 36 : 16,
              backgroundColor: c.surface,
              justifyContent: 'space-between',
            }}
          >
            {wide ? (
              <Row gap={9}>
                <Icon name="location-outline" size={17} color={c.inkMuted} />
                <Txt size={14} bold>
                  PAÜ
                </Txt>
                <Txt size={14} color={c.inkMuted}>
                  /
                </Txt>
                <Txt size={14} color={c.inkMuted}>
                  {t('Kınıklı Yerleşkesi', 'Kınıklı Campus')}
                </Txt>
              </Row>
            ) : (
              brand
            )}
            <Row gap={10}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Switch to English', 'Türkçeye geç')}
                onPress={() => saveSettings({ lang: settings.lang === 'tr' ? 'en' : 'tr' })}
                style={{ minHeight: 44, justifyContent: 'center' }}
              >
                <Row gap={5}>
                  <Icon name="globe-outline" size={16} />
                  <Txt bold size={13}>
                    {settings.lang === 'tr' ? 'TR / EN' : 'EN / TR'}
                  </Txt>
                </Row>
              </Pressable>
              {!wide && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('Profilim', 'My profile')}
                  onPress={() => go('/me')}
                  style={{ minHeight: 44, minWidth: 38, justifyContent: 'center', alignItems: 'center' }}
                >
                  <Avatar name={user.name} />
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Bildirimler', 'Notifications')}
                onPress={() => go('/notifications')}
                style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="notifications-outline" />
                {!!unread.length && (
                  <View
                    style={{
                      position: 'absolute',
                      top: 8,
                      right: 9,
                      width: 8,
                      height: 8,
                      borderRadius: 5,
                      backgroundColor: c.accent,
                    }}
                  />
                )}
              </Pressable>
            </Row>
          </Row>
          {unread.length > 0 && path !== '/notifications' && (
            <Pressable
              accessibilityRole="button"
              accessibilityLiveRegion="polite"
              onPress={openNote}
              style={{ paddingHorizontal: 18, paddingVertical: 11, backgroundColor: c.ink }}
            >
              <Row>
                <Icon name="notifications-outline" color="white" />
                <Txt size={14} bold color="white" style={{ flex: 1 }}>
                  {unread[0].title}
                </Txt>
                <Icon name="chevron-forward" color="white" size={16} />
              </Row>
            </Pressable>
          )}
          <View style={{ flex: 1, minHeight: 0 }}>
            <Slot key={settings.user} />
          </View>
          {!wide && nav(true)}
        </View>
      </View>
    </SafeAreaView>
  );
}
function Avatar({ name }: { name: string }) {
  return (
    <View
      style={{
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: c.paperDeep,
      }}
    >
      <Txt display size={20}>
        {name[0]}
      </Txt>
    </View>
  );
}
