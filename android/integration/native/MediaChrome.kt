package com.kienhoang.dualsubreplay.ui

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kienhoang.dualsubreplay.R

/** One compact, ellipsized heading for both media surfaces. */
@Composable internal fun MediaTitle(title: String, subtitle: String, modifier: Modifier = Modifier) {
    Column(modifier.padding(vertical = 5.dp)) {
        Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.Bold,
            style = MaterialTheme.typography.titleMedium, letterSpacing = (-0.3).sp)
        if (subtitle.isNotBlank()) Text(subtitle, maxLines = 1, overflow = TextOverflow.Ellipsis,
            style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable internal fun ArticleHeader(
    title: String, host: String, back: () -> Unit, share: () -> Unit, ai: () -> Unit,
) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = back) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, stringResource(R.string.rakulang_return)) }
        MediaTitle(host.removePrefix("www."), title, Modifier.weight(1f))
        IconButton(onClick = share) { Icon(Icons.Outlined.Share, stringResource(R.string.rakulang_article_share)) }
        FilledTonalButton(onClick = ai, contentPadding = PaddingValues(horizontal = 12.dp)) { Text("✦ AI") }
        Spacer(Modifier.width(5.dp))
    }
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
}

@Composable internal fun ArticleActions(
    reading: Boolean, zoom: Int, resize: (Int) -> Unit, reload: () -> Unit, toggle: () -> Unit, save: () -> Unit,
) {
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 3.dp),
        horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = reload) { Icon(Icons.Outlined.Refresh, stringResource(R.string.rakulang_reload)) }
        IconButton(onClick = { resize(zoom - 10) }, enabled = zoom > 80) { Text("A−", fontSize = 15.sp) }
        IconButton(onClick = { resize(zoom + 10) }, enabled = zoom < 170) { Text("A+", fontSize = 19.sp) }
        Button(onClick = toggle, modifier = Modifier.weight(1f, fill = false),
            contentPadding = PaddingValues(horizontal = 14.dp),
            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.onSurface,
                contentColor = MaterialTheme.colorScheme.surface)) {
            Text(stringResource(if (reading) R.string.rakulang_original else R.string.rakulang_readable),
                maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        IconButton(onClick = save) { Icon(Icons.Outlined.BookmarkBorder, stringResource(R.string.rakulang_save_article)) }
    }
}
