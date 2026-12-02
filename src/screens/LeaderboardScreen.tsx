import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, FONTS, GRADIENTS, RADIUS, SPACING } from '../constants/theme';
import { ZODIAC_SIGNS } from '../constants/zodiac';
import { UserProfile } from '../types';
import { buildLeaderboard, LeaderboardUser } from '../services/leaderboard';
import { remoteLeaderboardEnabled, submitScore, fetchTop, removeScore } from '../services/leaderboardRemote';
import {
  getStreak, getTotalMeditationMinutes,
  getLeaderboardConsent, setLeaderboardConsent, getLeaderboardName, setLeaderboardName,
  LeaderboardConsent,
} from '../services/storage';
import { getXp } from '../services/gamification';
import { useI18n } from '../i18n';
import { signName } from '../constants/localize';
import { useContentBottomPadding } from '../constants/layout';
import LeaderboardConsentModal from '../components/LeaderboardConsentModal';

interface Props {
  profile: UserProfile;
}

type Tab = 'xp' | 'streak' | 'totalMinutes';

export default function LeaderboardScreen({ profile }: Props) {
  const { t, language } = useI18n();
  const bottomPad = useContentBottomPadding();
  const [tab, setTab] = useState<Tab>('xp');
  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [isSample, setIsSample] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [consent, setConsent] = useState<LeaderboardConsent>(null);
  const [displayName, setDisplayName] = useState(profile.name);
  const [showConsent, setShowConsent] = useState(false);

  const load = useCallback(async () => {
    const [streak, totalMinutes, xp, storedConsent, savedName] = await Promise.all([
      getStreak(),
      getTotalMeditationMinutes(),
      getXp(),
      getLeaderboardConsent(),
      getLeaderboardName(),
    ]);
    setConsent(storedConsent);
    const name = savedName || profile.name;
    setDisplayName(name);

    const me: LeaderboardUser = {
      id: 'me',
      name,
      zodiac: profile.zodiacSign,
      streak,
      totalMinutes,
      xp,
      isCurrentUser: true,
    };

    // Real leaderboard (Cloudflare Worker) when configured. Never mix in the
    // sample users there, so a shipped build shows only real people (even while
    // the board is still filling up, or if the fetch fails, we show just you).
    if (remoteLeaderboardEnabled()) {
      // GDPR: only publish an identifiable name + sign + stats once the user
      // has explicitly opted in. Reading the public board needs no consent.
      if (storedConsent === 'granted') {
        await submitScore(me);
      } else if (storedConsent === null) {
        setShowConsent(true); // first visit: ask before anything leaves the device
      }
      const remote = await fetchTop(tab);
      const others = remote.filter((u) => !u.isCurrentUser);
      // Show the board plus your own row. When opted in you appear in `remote`
      // already; otherwise your row is local-only and nothing was submitted.
      const rows = storedConsent === 'granted'
        ? (remote.some((u) => u.isCurrentUser) ? remote : [...remote, me])
        : [...others, me];
      setUsers(rows.sort((a, b) => b[tab] - a[tab]));
      setIsSample(false);
      return;
    }
    // No backend configured (dev/demo): clearly-labeled sample players.
    setUsers(buildLeaderboard(me, tab));
    setIsSample(true);
  }, [profile, tab]);

  useEffect(() => { load(); }, [load]);

  const onJoin = async (name: string) => {
    await setLeaderboardName(name);
    await setLeaderboardConsent('granted');
    setShowConsent(false);
    await load();
  };

  const onDecline = async () => {
    const wasOnBoard = consent === 'granted';
    await setLeaderboardConsent('declined');
    setConsent('declined');
    setShowConsent(false);
    if (wasOnBoard) { await removeScore(); } // best-effort row removal
    await load();
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const top3Icons = ['👑', '🥈', '🥉'];

  return (
    <LinearGradient colors={GRADIENTS.background} style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
      >
        <Text style={styles.kicker}>{t('leaderboard.kicker')}</Text>
        <Text style={styles.title}>{t('leaderboard.title')}</Text>

        <View style={styles.tabs}>
          <TouchableOpacity
            onPress={() => setTab('xp')}
            style={[styles.tab, tab === 'xp' && styles.tabActive]}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, tab === 'xp' && styles.tabTextActive]}>{t('leaderboard.xp')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab('streak')}
            style={[styles.tab, tab === 'streak' && styles.tabActive]}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, tab === 'streak' && styles.tabTextActive]}>{t('leaderboard.streak')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab('totalMinutes')}
            style={[styles.tab, tab === 'totalMinutes' && styles.tabActive]}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, tab === 'totalMinutes' && styles.tabTextActive]}>
              {t('leaderboard.totalTime')}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.list}>
          {users.map((u, idx) => {
            const zodiacInfo = ZODIAC_SIGNS.find((z) => z.name === u.zodiac)!;
            const value = tab === 'streak' ? `${u.streak}` : tab === 'xp' ? `${u.xp}` : `${u.totalMinutes}`;
            const unit = tab === 'streak'
              ? (u.streak !== 1 ? t('common.days') : t('common.day'))
              : tab === 'xp' ? 'XP' : t('common.min');
            const rankIcon = idx < 3 ? top3Icons[idx] : null;

            return (
              <View
                key={u.id}
                style={[
                  styles.row,
                  u.isCurrentUser && styles.rowMine,
                ]}
              >
                <View style={styles.rankWrap}>
                  {rankIcon ? (
                    <Text style={styles.rankIcon}>{rankIcon}</Text>
                  ) : (
                    <Text style={styles.rankText}>{idx + 1}</Text>
                  )}
                </View>

                <View style={[styles.avatar, { backgroundColor: zodiacInfo.color + '33', borderColor: zodiacInfo.color }]}>
                  <Text style={styles.avatarEmoji}>{zodiacInfo.emoji}</Text>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, u.isCurrentUser && { color: '#fcd34d' }]}>
                    {u.name} {u.isCurrentUser ? `· ${t('leaderboard.you')}` : ''}
                  </Text>
                  <Text style={styles.zodiacText}>{signName(zodiacInfo, language)}</Text>
                </View>

                <View style={styles.valueWrap}>
                  <Text style={styles.value}>{value}</Text>
                  <Text style={styles.unit}>{unit}</Text>
                </View>
              </View>
            );
          })}
        </View>

        {isSample && <Text style={styles.footnote}>{t('leaderboard.sampleNote')}</Text>}

        {remoteLeaderboardEnabled() && consent === 'declined' && (
          <TouchableOpacity onPress={() => setShowConsent(true)} activeOpacity={0.7}>
            <Text style={[styles.footnote, styles.footnoteLink]}>{t('leaderboard.notListed')}</Text>
          </TouchableOpacity>
        )}
        {remoteLeaderboardEnabled() && consent === 'granted' && (
          <TouchableOpacity onPress={() => setShowConsent(true)} activeOpacity={0.7}>
            <Text style={[styles.footnote, styles.footnoteLink]}>{t('leaderboard.manageVisibility')}</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.footnote}>{t('leaderboard.footnote')}</Text>
      </ScrollView>

      <LeaderboardConsentModal
        visible={showConsent}
        initialName={displayName}
        isOnBoard={consent === 'granted'}
        onConfirm={onJoin}
        onDecline={onDecline}
        onCancel={() => setShowConsent(false)}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: SPACING.lg, paddingTop: 70, paddingBottom: 100 },
  kicker: {
    fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.primary,
    letterSpacing: 3, marginBottom: SPACING.sm,
  },
  title: { fontFamily: FONTS.bold, fontSize: 38, color: COLORS.text, marginBottom: SPACING.lg },
  tabs: {
    flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: RADIUS.full, padding: 4, marginBottom: SPACING.lg,
  },
  tab: {
    flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: RADIUS.full,
  },
  tabActive: { backgroundColor: 'rgba(167,139,250,0.25)' },
  tabText: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.textMuted },
  tabTextActive: { color: COLORS.primaryLight, fontFamily: FONTS.semiBold },
  list: { gap: SPACING.sm },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.md,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: RADIUS.md, padding: SPACING.md,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },
  rowMine: {
    borderColor: '#fcd34d',
    backgroundColor: 'rgba(252,211,77,0.08)',
  },
  rankWrap: { width: 32, alignItems: 'center' },
  rankIcon: { fontSize: 22 },
  rankText: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.textMuted },
  avatar: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5,
  },
  avatarEmoji: { fontSize: 20 },
  name: { fontFamily: FONTS.semiBold, fontSize: 15, color: COLORS.text },
  zodiacText: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textDim },
  valueWrap: { alignItems: 'flex-end' },
  value: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.text },
  unit: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textDim },
  footnote: {
    fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textDim,
    textAlign: 'center', marginTop: SPACING.lg,
  },
  footnoteLink: { color: COLORS.primaryLight, textDecorationLine: 'underline' },
});
