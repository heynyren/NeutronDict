package com.kienhoang.dualsubreplay.ui

import android.content.Context
import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kienhoang.dualsubreplay.R
import com.kienhoang.dualsubreplay.playback.WebVideoBridge
import com.kienhoang.dualsubreplay.playback.WebVideoCommand
import kotlinx.coroutines.launch

internal const val BIDIO = "Rakulang Bidio"

// Read the course only as the fallback for Auto. A user's video language overrides always win.
internal fun bidioCourse(context: Context): String? =
    context.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE)
        .getString("ngu", null)?.trim('"')?.takeIf { it in listOf("ja", "en", "zh") }

@Composable
internal fun BidioHeader(
    title: String, menu: @Composable () -> Unit, issues: @Composable () -> Unit = {},
) {
    val context = LocalContext.current
    val colors = MaterialTheme.colorScheme
    Surface(color = colors.surface) {
        Column(Modifier.statusBarsPadding()) {
            Row(Modifier.fillMaxWidth().heightIn(min = 60.dp).padding(horizontal = 4.dp),
                verticalAlignment = Alignment.CenterVertically) {
                IconButton(modifier = Modifier.testTag("open_neutrondict"), onClick = {
                    WebVideoBridge.send(WebVideoCommand.Pause)
                    context.startActivity(Intent(context, com.neutrondict.app.MainActivity::class.java)
                        .addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
                }) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, stringResource(R.string.rakulang_return)) }
                Column(Modifier.weight(1f).padding(vertical = 6.dp)) {
                    Text(BIDIO, Modifier.testTag("bidio_heading"), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold,
                        fontSize = 18.sp, letterSpacing = (-0.5).sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(title.ifBlank { "YouTube" }, style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                issues()
                menu()
            }
            HorizontalDivider(color = colors.outlineVariant)
        }
    }
}

/** The video drawer owns playback tools and tabs. Study and progress live in the host. */
@Suppress("UNUSED_PARAMETER") // Retain upstream call signatures for the pinned test sources.
@Composable
internal fun AppNavigation(
    onPractice: () -> Unit = {},
    onSettings: () -> Unit,
    onProgress: () -> Unit = {},
    onVisibilityChange: (Boolean) -> Unit = {},
    tabs: BrowserTabs? = null,
    differentTabAccounts: Boolean = false,
    tabActions: BrowserTabActions = BrowserTabActions(),
    content: @Composable (menuButton: @Composable () -> Unit) -> Unit,
) {
    val drawer = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val colors = MaterialTheme.colorScheme
    val assistant = LocalAiAssistant.current
    fun dismiss(then: () -> Unit = {}) { scope.launch { drawer.close(); then() } }
    LaunchedEffect(drawer.currentValue, drawer.targetValue) {
        onVisibilityChange(drawer.isOpen || drawer.targetValue == DrawerValue.Open)
    }
    DisposableEffect(Unit) { onDispose { onVisibilityChange(false) } }
    BackHandler(drawer.isOpen) { dismiss() }
    ModalNavigationDrawer(drawerState = drawer, gesturesEnabled = drawer.isOpen, drawerContent = {
        ModalDrawerSheet(drawerContainerColor = colors.surface, drawerTonalElevation = 0.dp,
            drawerShape = RoundedCornerShape(topEnd = 24.dp, bottomEnd = 24.dp)) {
            Column(Modifier.fillMaxHeight().padding(horizontal = 14.dp)) {
                Row(Modifier.fillMaxWidth().padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(42.dp).background(colors.primaryContainer, RoundedCornerShape(15.dp)),
                        contentAlignment = Alignment.Center) {
                        Icon(Icons.Default.PlayArrow, null, tint = colors.onPrimaryContainer, modifier = Modifier.size(26.dp))
                    }
                    Spacer(Modifier.width(12.dp))
                    Text(BIDIO, Modifier.weight(1f).testTag("bidio_drawer_heading"), style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold, fontSize = 19.sp, letterSpacing = (-0.5).sp)
                    IconButton({ dismiss() }, Modifier.testTag("close_navigation_menu")) {
                        Icon(Icons.Outlined.Close, stringResource(R.string.navigation_close_menu))
                    }
                }
                Column(Modifier.weight(1f).verticalScroll(rememberScrollState())) {
                    ListItemButton(Icons.Outlined.Tune, stringResource(R.string.bidio_settings), "bidio_settings") {
                        dismiss(onSettings)
                    }
                    if (assistant != null) {
                        ListItemButton(Icons.Outlined.AutoAwesome, stringResource(R.string.ai_button), "bidio_assistant") {
                            dismiss { assistant.controller.openPanel() }
                        }
                    }
                    if (tabs != null) {
                        HorizontalDivider(Modifier.padding(vertical = 12.dp), color = colors.outlineVariant)
                        DrawerTabsSection(tabs, differentTabAccounts, tabActions) { dismiss() }
                    }
                }
                HorizontalDivider(color = colors.outlineVariant)
                DrawerFooter(beforeOpen = { drawer.close() })
            }
        }
    }) {
        content {
            IconButton({ scope.launch { drawer.open() } }, Modifier.testTag("navigation_menu_button")) {
                Icon(Icons.Outlined.Menu, stringResource(R.string.navigation_open_menu))
            }
        }
    }
}

@Composable
private fun ListItemButton(icon: androidx.compose.ui.graphics.vector.ImageVector, label: String, tag: String, click: () -> Unit) {
    NavigationDrawerItem(icon = { Icon(icon, null) }, label = { Text(label, fontWeight = FontWeight.SemiBold) },
        selected = false, modifier = Modifier.testTag(tag), onClick = click)
}
