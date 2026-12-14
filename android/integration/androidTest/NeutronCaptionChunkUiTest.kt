package com.kienhoang.dualsubreplay.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.background
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.toArgb
import com.neutrondict.app.media.NeutronPastelTheme
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.test.platform.app.InstrumentationRegistry
import com.kienhoang.dualsubreplay.data.*
import com.kienhoang.dualsubreplay.ui.theme.DualSubTheme
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test

class NeutronCaptionChunkUiTest {
    @get:Rule val compose=createComposeRule()
    @Test fun bidioUsesHostPaletteAndOnlyVideoNavigation() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val old = NeutronPastelTheme.read(context)
        NeutronPastelTheme.write(context, "mint")
        var settings = 0
        val tabs = BrowserTabs(listOf(
            BrowserTab(1, "https://m.youtube.com/", "YouTube"),
            BrowserTab(2, "https://m.youtube.com/results?search_query=kyoto", "京都の春 • Kyoto in spring"),
        ), 2)
        val rows = listOf(
            SubtitleSegment(1,0,2200,"今朝は少し早く起きました。","Sáng nay tôi dậy sớm một chút."),
            SubtitleSegment(2,2200,4500,"桜の木の下で会いましょう。","Hẹn gặp nhau dưới gốc anh đào nhé."),
            SubtitleSegment(3,4500,8000,"一緒に川沿いを歩きませんか。","Mình cùng đi dạo ven sông nhé?"),
        )
        try {
            compose.setContent { DualSubTheme(video = true) {
                val colors = MaterialTheme.colorScheme
                check(colors.primaryContainer.toArgb() == 0xFFB4E2CE.toInt() ||
                    colors.primaryContainer.toArgb() == appThemeAccentColor("pastel_$old").toArgb())
                AppNavigation(onSettings = { settings++ }, tabs = tabs) { menu ->
                    Column(Modifier.fillMaxSize().background(colors.surface)) {
                        BidioHeader(tabs.active!!.title, menu)
                        Column(Modifier.padding(10.dp)) {
                            rows.forEach { row ->
                                CompactSubtitleCard(row, row.id == 2L, 1f, {}, originalColor = colors.onSurface,
                                    translatedColor = colors.onSurfaceVariant, tapToLearnEnabled = false)
                            }
                        }
                    }
                }
            } }
            compose.onNodeWithTag("bidio_heading").assertTextEquals("Rakulang Bidio").assertIsDisplayed()
            compose.onNodeWithTag("open_neutrondict").assertIsDisplayed()
            compose.onNodeWithText(rows[1].originalText).assertIsDisplayed()
            saveUiEvidence("bidio-captions")
            compose.onNodeWithTag("navigation_menu_button").performClick()
            compose.onNodeWithTag("bidio_drawer_heading").assertTextEquals("Rakulang Bidio").assertIsDisplayed()
            compose.onNodeWithTag("bidio_settings").assertIsDisplayed()
            compose.onNodeWithTag("open_tabs").assertIsDisplayed()
            compose.onNodeWithTag("open_progress").assertDoesNotExist()
            compose.onNodeWithTag("open_saved_words").assertDoesNotExist()
            compose.onNodeWithTag("open_source_licenses").assertIsDisplayed()
            saveUiEvidence("bidio-menu")
            compose.onNodeWithTag("bidio_settings").performClick()
            compose.waitForIdle()
            compose.runOnIdle { assertEquals(1, settings) }
        } finally { NeutronPastelTheme.write(context,old) }
    }

    private fun grouped(light:Boolean) {
        val app=InstrumentationRegistry.getInstrumentation().targetContext
        assertEquals("neutron_launcher",app.resources.getResourceEntryName(app.applicationInfo.icon))
        assertEquals("RaKuLanG",app.applicationInfo.loadLabel(app.packageManager).toString())
        NeutronPastelTheme.write(app,"blue")
        assertEquals("blue",NeutronPastelTheme.read(app))
        studyPreferences(InstrumentationRegistry.getInstrumentation().targetContext).edit()
            .putString(APP_COLOR_THEME_PREFERENCE,if(light)"light" else "deep_teal").commit()
        val cue=CaptionDocumentParser.parse(
            """{"events":[{"tStartMs":1000,"dDurationMs":4000,"segs":[{"utf8":"we really learn ","tOffsetMs":0},{"utf8":"every day","tOffsetMs":2000}]}]}"""
        ).single()
        val row=SubtitleSegment(0,1000,5000,cue.text,"Chúng tôi thực sự học mỗi ngày.",cue.words)
        var active by mutableStateOf(0)
        compose.setContent { DualSubTheme {
            val colors=MaterialTheme.colorScheme
            assertEquals(0xFF8BD4E6.toInt(),appThemeAccentColor("pastel_blue").toArgb())
            if (light) {
                val contrast=(colors.surfaceContainerHigh.luminance()+0.05f)/(colors.primary.luminance()+0.05f)
                assertTrue("Caption accent must be readable on the light card",contrast>=4.5f)
            } else assertEquals(0xFF8BD4E6.toInt(),colors.primary.toArgb())
            Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).padding(20.dp)) {
                MediaTitle(BIDIO, "YouTube", Modifier.fillMaxWidth())
                Spacer(Modifier.height(16.dp))
                CompactSubtitleCard(row,true,1f,{},activeWordIndex=active,
                    originalColor=MaterialTheme.colorScheme.onSurface,
                    highlightColor=MaterialTheme.colorScheme.primary,
                    tapToLearnEnabled=false)
            }
        } }
        compose.onNodeWithText(cue.text).assertIsDisplayed()
        fun range() = compose.onNodeWithText(cue.text).fetchSemanticsNode()
            .config[androidx.compose.ui.semantics.SemanticsProperties.Text]
            .single { it.text == cue.text }.spanStyles
            .single { it.item.textDecoration==TextDecoration.Underline }
        val first=range()
        assertEquals(0,first.start);assertEquals("we really learn".length,first.end)
        compose.runOnIdle { active=2 }
        assertEquals(first.start,range().start);assertEquals(first.end,range().end)
        saveUiEvidence("caption-chunk-"+if(light)"light" else "dark")
        compose.runOnIdle { active=3 }
        val next=range()
        assertEquals("we really learn ".length,next.start);assertEquals(cue.text.length,next.end)
        compose.onNodeWithText(row.translatedText!!).assertIsDisplayed()
    }
    @Test fun darkChunkKeepsTheWholeSourcePhrase()=grouped(false)
    @Test fun lightChunkKeepsTheWholeSourcePhrase()=grouped(true)

    private fun article(light:Boolean) {
        val app = InstrumentationRegistry.getInstrumentation().targetContext
        studyPreferences(app).edit().putString(APP_COLOR_THEME_PREFERENCE,if(light)"light" else "deep_teal").commit()
        val title = "春の京都、桜の季節を歩く"
        val html = articleHtml(app, "https://example.org/news", title, "ja",
            "京都では、川沿いの桜が見頃を迎えています。早朝から多くの人が散歩を楽しんでいます。\n朝の光が川面に映り、淡いピンクの花びらが風に舞います。\n写真を撮ったり、静かに景色を眺めたり、それぞれの春の過ごし方があります。", light)
        assertTrue(html.contains("<h1>$title</h1>"))
        assertFalse(articleHtml(app,"https://example.org","<script>","zh","<script>",light).contains("<script>"))
        val loaded = java.util.concurrent.atomic.AtomicBoolean(false)
        var zoom by mutableIntStateOf(100)
        compose.setContent { DualSubTheme {
            androidx.compose.material3.Surface(Modifier.fillMaxSize()) {
                Column(Modifier.safeDrawingPadding()) {
                    ArticleHeader(title, "example.org", {}, {}, {})
                    androidx.compose.ui.viewinterop.AndroidView(
                        modifier=Modifier.weight(1f).fillMaxWidth(),
                        factory={ context -> android.webkit.WebView(context).apply {
                            webViewClient = object : android.webkit.WebViewClient() {
                                override fun onPageFinished(view: android.webkit.WebView, url: String) {
                                    loaded.set(true)
                                }
                            }
                            loadDataWithBaseURL("https://example.org/news",html,"text/html","UTF-8",null)
                        } },
                        update={ it.settings.textZoom=zoom })
                    ArticleActions(true,zoom,{ zoom=it },{},{},{})
                }
            }
        } }
        compose.waitUntil(timeoutMillis=15000) { loaded.get() }
        compose.onNodeWithText("A+").performClick()
        compose.runOnIdle { assertEquals(110,zoom) }
        compose.onNodeWithText("A−").performClick()
        compose.runOnIdle { assertEquals(100,zoom) }
        saveUiEvidence("article-"+if(light)"light" else "dark")
    }
    @Test fun lightArticle()=article(true)
    @Test fun darkArticle()=article(false)
}
