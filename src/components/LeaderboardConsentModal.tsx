import React, { useEffect, useState } from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity, StyleSheet, Pressable,
} from 'react-native';
import { COLORS, FONTS, RADIUS, SPACING } from '../constants/theme';
import { useI18n } from '../i18n';

interface Props {
  visible: boolean;
  /** Name to prefill the field with (the user's profile name or a saved nickname). */
  initialName: string;
  /** True when the user is already opted in (show the "Leave" option instead of "Not now"). */
  isOnBoard: boolean;
  /** Opt in / save the chosen display name. */
  onConfirm: (name: string) => void;
  /** Opt out ("Not now" when first asked, "Leave leaderboard" when already on it). */
  onDecline: () => void;
  /** Dismiss without changing the current choice (backdrop / manage cancel). */
  onCancel: () => void;
}

/**
 * GDPR consent gate for the public leaderboard. The app must not submit an
 * identifiable name + sign + stats to the shared board until the user has
 * explicitly opted in here. The name field lets them use a nickname instead.
 */
export default function LeaderboardConsentModal({
  visible, initialName, isOnBoard, onConfirm, onDecline, onCancel,
}: Props) {
  const { t } = useI18n();
  const [name, setName] = useState(initialName);

  // Re-seed the field whenever the modal is (re)opened.
  useEffect(() => { if (visible) setName(initialName); }, [visible, initialName]);

  const trimmed = name.trim();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        {/* Stop taps inside the card from closing the modal. */}
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={styles.title}>{t('leaderboard.consentTitle')}</Text>
          <Text style={styles.msg}>{t('leaderboard.consentMsg')}</Text>

          <Text style={styles.label}>{t('leaderboard.nickname')}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t('leaderboard.nickname')}
            placeholderTextColor={COLORS.textDim}
            style={styles.input}
            maxLength={24}
            autoCorrect={false}
            returnKeyType="done"
          />

          <TouchableOpacity
            style={[styles.primaryBtn, !trimmed && styles.primaryBtnDisabled]}
            onPress={() => trimmed && onConfirm(trimmed)}
            disabled={!trimmed}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryBtnText}>{t('leaderboard.consentJoin')}</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onDecline} style={styles.secondaryBtn} activeOpacity={0.7}>
            <Text style={[styles.secondaryBtnText, isOnBoard && styles.leaveText]}>
              {isOnBoard ? t('leaderboard.leave') : t('leaderboard.consentNotNow')}
            </Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center', justifyContent: 'center', padding: SPACING.lg,
  },
  card: {
    width: '100%', maxWidth: 420,
    backgroundColor: '#1b1733',
    borderRadius: RADIUS.lg, padding: SPACING.lg,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  title: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.text, marginBottom: SPACING.sm },
  msg: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.textMuted, lineHeight: 20, marginBottom: SPACING.lg },
  label: {
    fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.primaryLight,
    letterSpacing: 1, marginBottom: SPACING.xs, textTransform: 'uppercase',
  },
  input: {
    fontFamily: FONTS.medium, fontSize: 16, color: COLORS.text,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: RADIUS.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.full,
    paddingVertical: 14, alignItems: 'center',
  },
  primaryBtnDisabled: { opacity: 0.4 },
  primaryBtnText: { fontFamily: FONTS.bold, fontSize: 15, color: '#1b1026' },
  secondaryBtn: { paddingVertical: 14, alignItems: 'center' },
  secondaryBtnText: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.textMuted },
  leaveText: { color: '#f87171' },
});
