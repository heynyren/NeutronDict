package com.kienhoang.dualsubreplay.ui.theme

import androidx.compose.material3.ColorScheme
import androidx.compose.ui.graphics.Color
import com.kienhoang.dualsubreplay.ui.appThemeAccentColor

/** Match the sRGB tints and ink pairs used by www/pastel.js, including custom subtitle contrast. */
internal fun bidioPalette(base: ColorScheme, key: String, dark: Boolean): ColorScheme {
    val accent = appThemeAccentColor(key)
    val ink = Color(0xFF17313B)
    val text = if (dark) Color(0xFFEDF5F7) else ink
    val paper = if (dark) Color(0xFF0C171E) else Color.White
    fun tint(light: Float, night: Float): Color {
        val t = if (dark) night else light
        return Color(paper.red + t * (accent.red - paper.red), paper.green + t * (accent.green - paper.green),
            paper.blue + t * (accent.blue - paper.blue))
    }
    val primary = if (dark) accent else Color(when (key) {
        "pastel_mint" -> 0xFF275C48
        "pastel_rose" -> 0xFF794256
        "pastel_peach" -> 0xFF794A2D
        "pastel_lavender" -> 0xFF584979
        "pastel_butter" -> 0xFF65551D
        else -> 0xFF285C6C
    })
    val surface = tint(0f, .055f)
    val soft = tint(.16f,.1f)
    return base.copy(background = tint(.07f,.035f), onBackground = text, surface = surface,
        onSurface = text, onSurfaceVariant = text.copy(alpha = if (dark) .78f else .76f),
        primary = primary, onPrimary = if (dark) ink else Color.White, primaryContainer = accent,
        onPrimaryContainer = ink, secondary = primary, onSecondary = if (dark) ink else Color.White,
        secondaryContainer = tint(.20f,.16f), onSecondaryContainer = text, surfaceTint = Color.Transparent,
        surfaceContainerLowest = surface, surfaceContainerLow = surface, surfaceContainer = soft,
        surfaceContainerHigh = tint(.20f,.16f), surfaceContainerHighest = tint(.30f,.18f),
        surfaceVariant = soft, outlineVariant = tint(.25f,.16f), outline = text.copy(alpha = .55f))
}
