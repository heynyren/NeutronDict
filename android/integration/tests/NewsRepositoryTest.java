package com.neutrondict.app.media;
import org.junit.Test;
import org.json.JSONObject;
import static org.junit.Assert.*;
public class NewsRepositoryTest {
    private JSONObject feed() throws Exception { return new JSONObject().put("url","https://example.org/feed").put("title","News").put("language","ja"); }
    @Test public void readsRssAndAtomAndRejectsUnsafeLinks() throws Exception {
        var rss=NewsRepository.parse("<rss><channel><item><title>日本語 &amp; English</title><link>https://example.org/a</link></item><item><title>bad</title><link>javascript:alert(1)</link></item></channel></rss>",feed());
        assertEquals(1,rss.size());assertEquals("日本語 & English",rss.get(0).getString("title"));
        var atom=NewsRepository.parse("<feed xmlns='http://www.w3.org/2005/Atom'><entry><title>Actualités</title><link rel='self' href='https://example.org/wrong'/><link rel='alternate' href='/article'/></entry></feed>",feed());
        assertEquals("https://example.org/article",atom.get(0).getString("url"));
    }
    @Test public void extractsPublisherAndArtwork() throws Exception {
        String xml = "<rss xmlns:media='http://search.yahoo.com/mrss/'><channel><item><title>News</title><link>/page</link>"
            + "<source>日本新聞</source><media:group><media:thumbnail url='/photo.jpg'/></media:group></item>"
            + "<item><title>World</title><link>/world</link><description><![CDATA[<img src='https://photos.example.com/a.png'/>]]></description></item>"
            + "<item><title>Test</title><link>/2</link><enclosure type='image/jpeg' url='file:///private'/></item></channel></rss>";
        var articles = NewsRepository.parse(xml,feed());
        assertEquals("日本新聞", articles.get(0).getString("source"));
        assertEquals("https://example.org/photo.jpg",articles.get(0).getString("image"));
        assertEquals("https://photos.example.com/a.png",articles.get(1).getString("image"));
        assertFalse(articles.get(2).has("image"));
        var atom=NewsRepository.parse("<feed><entry><title>中文</title><link href='/post'/><link rel='enclosure' type='image/png' href='/cover.png'/></entry></feed>",feed());
        assertEquals("https://example.org/cover.png",atom.get(0).getString("image"));
        assertEquals("https://example.org/post",atom.get(0).getString("url"));
    }
    @Test public void rejectsDtdAndLocalSchemes() throws Exception {
        assertFalse(NewsRepository.validUrl("javascript:alert(1)"));
        assertFalse(NewsRepository.validUrl("file:///etc/passwd"));
        assertFalse(NewsRepository.validUrl("https://user:password@example.org/a"));
        assertFalse(NewsRepository.validUrl("https://localhost/feed"));
        try { NewsRepository.parse("<!DOCTYPE rss [<!ENTITY e SYSTEM 'file:///etc/passwd'>]><rss/>",feed());fail("DTD accepted"); }
        catch(java.io.IOException expected) {}
    }
}
