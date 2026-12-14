"""Integrate only the video workflow of the pinned player. Do not migrate or clear existing stores."""

def integrate(dual, patch):
    ui = dual / "ui"
    app = ui / "DualSubApp.kt"
    vm = ui / "AppViewModel.kt"
    settings = ui / "SubtitleSettingsDialog.kt"
    appearance = ui / "AppearanceCustomizationSettings.kt"
    theme = ui / "theme/Theme.kt"

    def between(file, first, end, replacement=""):
        text = file.read_text()
        start = text.index(first)
        stop = text.index(end, start + len(first))
        patch(file, text[start:stop], replacement)

    # The host has already collected the language pair. Never rewrite the user's video choices.
    between(vm, '                onboardingCompleted = preferences.getBoolean("onboarding_completed", false),\n                guideCompleted =',
            '                dailyGoalMinutes = storedDailyGoalMinutes',
            '''                onboardingCompleted = true,
                guideCompleted = true,
                dailyGoalPromptCompleted = true,
''')
    patch(vm, '.getString("target_language", "vi")', '.getString("target_language", NeutronInterface.mother(application))')
    patch(vm, 'preferences.getString(LEARNING_LANGUAGE_PREFERENCE, null),',
          'preferences.getString(LEARNING_LANGUAGE_PREFERENCE, bidioCourse(getApplication<Application>())),')
    between(app, '    var showVocabulary by remember', '            DualSubExperience(',
            '    DualSubTheme(video = true) {\n')
    between(app, '                onVocabulary = {', '                onAutoPronounceChange =')
    patch(app, '        }\n        state.selectedLearningWord?.let', '        state.selectedLearningWord?.let')
    between(app, '        if (showVocabulary) SavedWordsScreen(', '\n    }\n}\n\n@Composable')
    patch(app, '    onVocabulary: () -> Unit,\n    onProgress: () -> Unit,\n', '')
    patch(app, '        onPractice = onVocabulary,\n        onProgress = onProgress,\n', '')
    # Replace the original navigation with BidioChrome, preserving the upstream tab implementation.
    (ui / "AppNavigation.kt").unlink()
    between(app, '            Surface {\n                Row(Modifier.fillMaxWidth().statusBarsPadding()', '        }) { innerPadding ->',
            '''            BidioHeader(state.browserTabs.active?.let { browserTabName(it) } ?: "YouTube", menuButton) {
                val tryGoogleAgain = LocalTranslationEngineActions.current?.tryGoogleAgain ?: {}
                val problems = appProblems(state, tryGoogleAgain, onRetry)
                if (problems.isNotEmpty() || state.translationIssue() != null) {
                    TopBarAssistantOrIssueButton(state, problems, tryGoogleAgain, onRetry)
                }
            }
''')
    patch(ui / "YouTubeTabsUi.kt", 'preferences.getBoolean(DRAWER_TABS_OPEN_PREFERENCE, false)',
          'preferences.getBoolean(DRAWER_TABS_OPEN_PREFERENCE, true)')
    for name in ('Tab', 'Add', 'Close', 'ExpandMore', 'ExpandLess'):
        tabs = ui / "YouTubeTabsUi.kt"
        patch(tabs, 'import androidx.compose.material.icons.filled.' + name + '\n',
              'import androidx.compose.material.icons.outlined.' + name + '\n')
        tabs.write_text(tabs.read_text().replace('Icons.Default.' + name, 'Icons.Outlined.' + name))

    # Subtitle-specific colors and translation tools stay. App-wide preferences belong to the host.
    between(appearance, '    var themeKey by remember', '    DisposableEffect(preferences)')
    between(appearance, '                APP_COLOR_THEME_PREFERENCE ->', '\n            }\n        }')
    between(appearance, '    Spacer(Modifier.height(14.dp))\n    HorizontalDivider()', '\n}\n\n/** A titled row')
    patch(settings, 'R.string.settings_section_colors_title, R.string.settings_section_colors_summary',
          'R.string.bidio_colors, R.string.bidio_colors_hint')
    patch(settings, '            stringResource(R.string.settings_dual_subtitle_settings),\n            modifier = Modifier.weight',
          '            stringResource(R.string.bidio_settings),\n            modifier = Modifier.weight')
    patch(settings, '    var showResetConfirmation by remember { mutableStateOf(false) }\n', '')
    between(settings, '                    Section(MoreSettingsSection.UPDATES,', '                    if (aiAssistant != null)')
    between(settings, '                    OutlinedButton(\n                        onClick = { showResetConfirmation', '                    Spacer(Modifier.height(8.dp))')
    between(settings, '        if (showResetConfirmation) {', '\n    }\n}\n\n@Composable\nprivate fun SettingsTopBar')
    patch(settings, 'shape = RoundedCornerShape(16.dp)', 'shape = RoundedCornerShape(20.dp)', count=2)
    patch(settings, 'MaterialTheme.colorScheme.surfaceContainerHigh,', 'MaterialTheme.colorScheme.surface,', count=2)
    activity = dual / "MainActivity.kt"
    patch(activity, '        AppUpdater.onAppStarted(this)\n', '')
    patch(activity, '        if (!isChangingConfigurations) AppUpdater.onAppStopped(this)\n', '')

    patch(theme, 'fun DualSubTheme(content: @Composable () -> Unit) {',
          'fun DualSubTheme(video: Boolean = false, content: @Composable () -> Unit) {')
    patch(theme, '''    val colors = remember(accentKey, themeKey) { dualSubColorScheme(accentKey, themeKey) }
    val light = storedAppColorTheme(themeKey).isLight''',
          '''    val isPlayer = video || context.findActivity() is com.kienhoang.dualsubreplay.MainActivity
    val light = if (isPlayer) !androidx.compose.foundation.isSystemInDarkTheme() else storedAppColorTheme(themeKey).isLight
    val colors = remember(accentKey, themeKey, isPlayer, light) {
        if (!isPlayer) dualSubColorScheme(accentKey, themeKey)
        else {
            val preset = "pastel_" + com.neutrondict.app.media.NeutronPastelTheme.read(context)
            val mode = if (light) "light" else "deep_teal"
            bidioPalette(dualSubColorScheme(preset, mode), preset, !light)
        }
    }''')

    # Keep the built-in help consistent with the actual video settings and navigation.
    patch(settings, '    UPDATES("updates", R.string.settings_section_updates_title, R.string.settings_section_updates_summary),\n', '')
    guide = next(parent for parent in dual.parents if parent.name == "main") / "assets/ai/assistant-guide.md"
    patch(guide, "inside DualSub Replay", "inside Rakulang Bidio in RaKuLanG")
    between(guide, "- Saved words are practised", ": tap it to unfold the list",
            "- Return to RaKuLanG using the back arrow to review saved vocabulary in Notebook and see progress.\n- Tabs (top right menu)")
    patch(guide, "menu at the top left, then Settings", "menu at the top right, then Video settings")
    between(guide, "- More settings, Colors & theme:", "- More settings, Word learning:",
            "- More settings, Caption colors: original, translation, active word and overlay background.\n")
    between(guide, "- More settings, App updates:", "- More settings, AI assistant:")
    between(guide, '- "Reset all settings to defaults"', "- The app's interface language")
    patch(guide, "The app's interface language is at the bottom of the menu at the top left.",
          "Interface language and accent color are in the main RaKuLanG settings.")
