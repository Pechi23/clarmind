import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Dimensions, Linking,
} from 'react-native';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, FONTS, GRADIENTS, RADIUS, SPACING } from '../constants/theme';
import { ZODIAC_SIGNS, ZodiacInfo } from '../constants/zodiac';
import { saveUserProfile, setLegalAccepted } from '../services/storage';
import { PRIVACY_URL, TERMS_URL } from '../constants/legal';
import { capture } from '../services/analytics';
import { UserProfile, UserGoal } from '../types';
import { useI18n, LANGUAGES } from '../i18n';
import { signName } from '../constants/localize';

const { width } = Dimensions.get('window');

interface Props {
  onComplete: () => void;
}

const GOAL_META: { id: UserGoal; emoji: string }[] = [
  { id: 'sleep', emoji: '😴' },
  { id: 'stress', emoji: '🌊' },
  { id: 'focus', emoji: '🎯' },
  { id: 'curiosity', emoji: '✨' },
];

export default function OnboardingScreen({ onComplete }: Props) {
  const { t, language, setLanguage } = useI18n();
  const kb = useKeyboardHeight();
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [name, setName] = useState('');
  const [selectedZodiac, setSelectedZodiac] = useState<ZodiacInfo | null>(null);
  const [selectedGoal, setSelectedGoal] = useState<UserGoal | null>(null);
  const [accepted, setAccepted] = useState(false);

  const handleNameNext = () => {
    if (name.trim().length >= 2) setStep(2);
  };

  const handleFinish = async () => {
    if (!selectedZodiac || !selectedGoal || !accepted) return;
    const profile: UserProfile = {
      name: name.trim(),
      zodiacSign: selectedZodiac.name,
      goal: selectedGoal,
      onboardingComplete: true,
    };
    await saveUserProfile(profile);
    await setLegalAccepted(); // record age + Terms/Privacy acceptance (proof of consent)
    capture('onboarding_complete', { goal: selectedGoal, zodiac: selectedZodiac.name });
    onComplete();
  };

  return (
    <LinearGradient colors={GRADIENTS.background} style={styles.container}>
      <View style={[styles.flex, { paddingBottom: kb }]}>
        {step === 0 ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.stepScroll}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.logo}>✦ Stillnova</Text>
            <Text style={styles.headline}>{t('onboarding.langTitle')}</Text>
            <Text style={styles.subtext}>{t('onboarding.langSubtitle')}</Text>
            <View style={styles.langCards}>
              {LANGUAGES.map((l) => (
                <TouchableOpacity
                  key={l.code}
                  style={[styles.langCard, language === l.code && styles.langCardSelected]}
                  onPress={() => { setLanguage(l.code); setStep(1); }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.langFlag}>{l.flag}</Text>
                  <Text style={[styles.langLabel, language === l.code && { color: '#c4b5fd' }]}>{l.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        ) : step === 3 ? (
          <View style={styles.flex}>
            <View style={styles.stepHeader}>
              <TouchableOpacity onPress={() => setStep(2)}>
                <Text style={styles.back}>{t('common.back')}</Text>
              </TouchableOpacity>
              <Text style={styles.logo}>✦ Stillnova</Text>
              <View style={{ width: 50 }} />
            </View>
            <Text style={styles.headline2}>{t('onboarding.goalTitle')}</Text>
            <Text style={styles.subtext2}>{t('onboarding.goalSubtitle')}</Text>
            <View style={styles.goalList}>
              {GOAL_META.map((g) => {
                const isSelected = selectedGoal === g.id;
                return (
                  <TouchableOpacity
                    key={g.id}
                    style={[styles.goalCard, isSelected && styles.goalCardSelected]}
                    onPress={() => setSelectedGoal(g.id)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.goalEmoji}>{g.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.goalTitle, isSelected && { color: '#c4b5fd' }]}>
                        {t(`goals.${g.id}.title`)}
                      </Text>
                      <Text style={styles.goalSubtitle}>{t(`goals.${g.id}.subtitle`)}</Text>
                    </View>
                    {isSelected && <Text style={styles.goalCheck}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.bottomBar}>
              <TouchableOpacity
                style={styles.consentRow}
                onPress={() => setAccepted((a) => !a)}
                activeOpacity={0.7}
              >
                <View style={[styles.checkbox, accepted && styles.checkboxOn]}>
                  {accepted && <Text style={styles.checkboxTick}>✓</Text>}
                </View>
                <Text style={styles.consentText}>{t('onboarding.consentLabel')}</Text>
              </TouchableOpacity>
              <View style={styles.legalLinks}>
                <TouchableOpacity onPress={() => Linking.openURL(TERMS_URL)} hitSlop={8}>
                  <Text style={styles.legalLink}>{t('legal.terms')}</Text>
                </TouchableOpacity>
                <Text style={styles.legalDot}> · </Text>
                <TouchableOpacity onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8}>
                  <Text style={styles.legalLink}>{t('legal.privacy')}</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={[styles.button, (!selectedGoal || !accepted) && styles.buttonDisabled]}
                onPress={handleFinish}
                disabled={!selectedGoal || !accepted}
                activeOpacity={0.8}
              >
                <LinearGradient colors={GRADIENTS.button} style={styles.buttonGradient}>
                  <Text style={styles.buttonText}>{t('onboarding.start')}</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        ) : step === 1 ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.stepScroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.topRow}>
              <Text style={styles.logo}>✦ Stillnova</Text>
            </View>
            <Text style={styles.headline}>{t('onboarding.headline')}</Text>
            <Text style={styles.subtext}>{t('onboarding.subtext')}</Text>
            {/* Input sits directly under the header so the keyboard never covers it. */}
            <View style={styles.inputWrapper}>
              <Text style={styles.label}>{t('onboarding.namePrompt')}</Text>
              <TextInput
                style={styles.input}
                placeholder={t('onboarding.namePlaceholder')}
                placeholderTextColor={COLORS.textDim}
                value={name}
                onChangeText={setName}
                autoFocus
                returnKeyType="next"
                onSubmitEditing={handleNameNext}
              />
            </View>
            <TouchableOpacity
              style={[styles.button, name.trim().length < 2 && styles.buttonDisabled]}
              onPress={handleNameNext}
              disabled={name.trim().length < 2}
              activeOpacity={0.8}
            >
              <LinearGradient colors={GRADIENTS.button} style={styles.buttonGradient}>
                <Text style={styles.buttonText}>{t('common.continue')}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </ScrollView>
        ) : (
          <View style={styles.flex}>
            <View style={styles.stepHeader}>
              <TouchableOpacity onPress={() => setStep(1)}>
                <Text style={styles.back}>{t('common.back')}</Text>
              </TouchableOpacity>
              <Text style={styles.logo}>✦ Stillnova</Text>
              <View style={{ width: 50 }} />
            </View>
            <Text style={styles.headline2}>{t('onboarding.zodiacTitle')}</Text>
            <Text style={styles.subtext2}>{t('onboarding.zodiacSubtitle', { name })}</Text>
            <ScrollView
              contentContainerStyle={styles.zodiacGrid}
              showsVerticalScrollIndicator={false}
            >
              {ZODIAC_SIGNS.map((sign) => {
                const isSelected = selectedZodiac?.name === sign.name;
                return (
                  <TouchableOpacity
                    key={sign.name}
                    style={[
                      styles.zodiacCard,
                      isSelected && { borderColor: sign.color, backgroundColor: `${sign.color}22` },
                    ]}
                    onPress={() => setSelectedZodiac(sign)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.zodiacEmoji}>{sign.emoji}</Text>
                    <Text style={[styles.zodiacName, isSelected && { color: sign.color }]}>
                      {signName(sign, language)}
                    </Text>
                    <Text style={styles.zodiacDate}>{sign.dateRange}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <View style={styles.bottomBar}>
              <TouchableOpacity
                style={[styles.button, !selectedZodiac && styles.buttonDisabled]}
                onPress={() => selectedZodiac && setStep(3)}
                disabled={!selectedZodiac}
                activeOpacity={0.8}
              >
                <LinearGradient colors={GRADIENTS.button} style={styles.buttonGradient}>
                  <Text style={styles.buttonText}>{t('common.continue')}</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </LinearGradient>
  );
}

const CARD_WIDTH = (width - SPACING.lg * 2 - SPACING.sm * 2) / 3;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1 },
  stepContainer: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: 80,
    paddingBottom: SPACING.xl,
  },
  stepScroll: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: 80,
    paddingBottom: SPACING.xxl,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xxl,
  },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: RADIUS.full,
    padding: 3,
    gap: 2,
  },
  langChip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: RADIUS.full },
  langChipActive: { backgroundColor: 'rgba(167,139,250,0.25)' },
  langChipText: { fontFamily: FONTS.semiBold, fontSize: 12, color: COLORS.textMuted },
  langChipTextActive: { color: COLORS.primaryLight },
  logo: {
    fontFamily: FONTS.semiBold,
    fontSize: 16,
    color: COLORS.primary,
    letterSpacing: 2,
    marginBottom: SPACING.xxl,
  },
  headline: {
    fontFamily: FONTS.bold,
    fontSize: 36,
    color: COLORS.text,
    lineHeight: 44,
    marginBottom: SPACING.md,
  },
  subtext: {
    fontFamily: FONTS.regular,
    fontSize: 16,
    color: COLORS.textMuted,
    lineHeight: 24,
    marginBottom: SPACING.xxl,
  },
  label: {
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: COLORS.textMuted,
    marginBottom: SPACING.sm,
  },
  inputWrapper: { marginBottom: SPACING.xl },
  input: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    fontFamily: FONTS.medium,
    fontSize: 18,
    color: COLORS.text,
  },
  button: { width: '100%' },
  buttonDisabled: { opacity: 0.4 },
  buttonGradient: {
    paddingVertical: 16,
    borderRadius: RADIUS.full,
    alignItems: 'center',
  },
  buttonText: {
    fontFamily: FONTS.semiBold,
    fontSize: 16,
    color: COLORS.white,
    letterSpacing: 0.5,
  },
  stepHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: 56,
    paddingBottom: SPACING.md,
  },
  back: {
    fontFamily: FONTS.medium,
    fontSize: 15,
    color: COLORS.primary,
    width: 50,
  },
  headline2: {
    fontFamily: FONTS.bold,
    fontSize: 30,
    color: COLORS.text,
    lineHeight: 38,
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  subtext2: {
    fontFamily: FONTS.regular,
    fontSize: 15,
    color: COLORS.textMuted,
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.md,
  },
  zodiacGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
    paddingBottom: 100,
  },
  zodiacCard: {
    width: CARD_WIDTH,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    padding: SPACING.sm,
    alignItems: 'center',
    gap: 4,
  },
  zodiacEmoji: { fontSize: 26 },
  zodiacName: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.text,
  },
  zodiacDate: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.textDim,
    textAlign: 'center',
  },
  langCards: { gap: SPACING.sm, marginTop: SPACING.sm },
  langCard: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.md,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: RADIUS.md, borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingVertical: SPACING.md, paddingHorizontal: SPACING.lg,
  },
  langCardSelected: { borderColor: '#a78bfa', backgroundColor: 'rgba(167,139,250,0.15)' },
  langFlag: { fontSize: 28 },
  langLabel: { fontFamily: FONTS.semiBold, fontSize: 18, color: COLORS.text },
  goalList: { paddingHorizontal: SPACING.lg, gap: SPACING.sm, marginTop: SPACING.md },
  goalCard: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.md,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: RADIUS.md, borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    padding: SPACING.md,
  },
  goalCardSelected: {
    borderColor: '#a78bfa',
    backgroundColor: 'rgba(167,139,250,0.15)',
  },
  goalEmoji: { fontSize: 28 },
  goalTitle: { fontFamily: FONTS.semiBold, fontSize: 16, color: COLORS.text },
  goalSubtitle: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  goalCheck: { fontFamily: FONTS.bold, fontSize: 18, color: '#a78bfa' },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SPACING.lg,
    paddingBottom: 34,
    paddingTop: SPACING.md,
    backgroundColor: COLORS.background,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  checkbox: {
    width: 22, height: 22, borderRadius: 6,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center', justifyContent: 'center', marginTop: 1,
  },
  checkboxOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  checkboxTick: { color: '#1b1026', fontFamily: FONTS.bold, fontSize: 14 },
  consentText: {
    flex: 1, fontFamily: FONTS.regular, fontSize: 13,
    color: COLORS.textMuted, lineHeight: 18,
  },
  legalLinks: {
    flexDirection: 'row', alignItems: 'center',
    marginLeft: 30, marginBottom: SPACING.md,
  },
  legalLink: {
    fontFamily: FONTS.semiBold, fontSize: 13,
    color: COLORS.primaryLight, textDecorationLine: 'underline',
  },
  legalDot: { color: COLORS.textDim, fontSize: 13 },
});
