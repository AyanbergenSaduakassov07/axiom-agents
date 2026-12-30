import type { ReactNode } from 'react'
import { Pressable, View, Text } from 'react-native'
import { OrcaLogo } from '../components/icons/OrcaLogo'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import { spacing, type, typography } from '../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../theme/themed-styles'
import { SettingsScreen } from './settings-screen-frame'

export default function AboutScreen({
  onBack,
  versionLabel,
  onVersionPress,
  children
}: {
  onBack: () => void
  openExternal: (url: string) => Promise<unknown>
  versionLabel: string
  /** The app's hidden crash test counts taps here. */
  onVersionPress?: () => void
  /** The app's update rows, under the brand. */
  children?: ReactNode
}) {
  const t = useMobileTranslation()
  const styles = useThemedStyles(stylesSheet)

  return (
    <SettingsScreen title={t('settings.aboutScreen.title', 'About')} onBack={onBack}>
      <View style={styles.brand}>
        <OrcaLogo size={28} />
        <Text style={styles.brandName}>Axiom Agents</Text>
        <Text style={styles.brandSub}>
          {t('settings.aboutScreen.tagline', 'Open-source agent IDE for 100x builders')}
        </Text>
      </View>

      {children}

      {/* Not a control to a screen reader: the taps only open the crash test. */}
      <Pressable accessible={false} onPress={onVersionPress}>
        <Text style={styles.versionText}>{versionLabel}</Text>
      </Pressable>
    </SettingsScreen>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  brand: {
    alignItems: 'center',
    paddingVertical: spacing.xl
  },
  brandName: {
    ...type.pageTitle,
    color: colors.textPrimary,
    marginTop: spacing.sm
  },
  brandSub: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: spacing.xs
  },
  versionText: {
    marginTop: spacing.lg,
    textAlign: 'center',
    fontSize: typography.metaSize,
    color: colors.textMuted
  }
}))
