package com.neutrondict.app.media

import androidx.activity.ComponentActivity
import androidx.lifecycle.lifecycleScope
import com.getcapacitor.JSObject
import com.getcapacitor.PluginCall
import com.kienhoang.dualsubreplay.assistant.*
import kotlinx.coroutines.*
import java.security.MessageDigest

/** Short, text-only conversations. No assistant tools, memory, files or saved chats. */
object ShiroChat {
    private val http by lazy { AiHttpTransport() }

    @JvmStatic fun handle(activity: ComponentActivity, call: PluginCall) {
        activity.lifecycleScope.launch { call.resolve(respond(activity, call.data)) }
    }

    // Same checked destination and text-only limits for the reader, video, and dictionary.
    internal suspend fun respond(activity: ComponentActivity, data: org.json.JSONObject): JSObject =
        withContext(Dispatchers.IO) {
            try {
                val prefs = activity.getSharedPreferences(AI_SETTINGS_PREFERENCES, 0)
                val current = readAiAssistantSettings(prefs)
                val provider = current.provider
                val storage = SharedPreferencesSecretStorage(activity.getSharedPreferences(AI_KEYS_PREFERENCES, 0))
                val keys = AiKeyStore(storage, KeystoreSecretCipher())
                val saved = keys.keys(provider)
                val checked = saved.firstNotNullOfOrNull { it.checkedSetup }
                val settings = if (checked == null) current else aiModelsKeptFromChecks(current, mapOf(provider to checked))
                val setup = aiCheckedSetup(settings, provider)
                val selected = saved.firstOrNull { it.checkedSetup == setup }
                if (!settings.enabled || selected == null || chatCompletionsUrl(settings.baseUrlFor(provider)) == null) {
                    return@withContext JSObject().put("error", "setup")
                }
                // Refuse a stale dialog if the destination changed in the full assistant.
                val fingerprint = MessageDigest.getInstance("SHA-256")
                    .digest((provider.key + "\n" + setup + "\n" + selected.id).toByteArray())
                    .joinToString("") { "%02x".format(it) }
                if (data.optBoolean("status", false) == true) {
                    val result = JSObject()
                    result.put("provider", activity.getString(provider.labelRes))
                    result.put("model", settings.modelFor(provider))
                    result.put("destination", fingerprint)
                    return@withContext result
                }
                if (data.optString("destination") != fingerprint) {
                    return@withContext JSObject().put("error", "setup")
                }
                val incoming = requireNotNull(data.optJSONArray("messages"))
                require(incoming.length() in 2..10 && incoming.length() % 2 == 0)
                val turns = (0 until incoming.length()).map { i ->
                    val role = when {
                        i == 0 -> AiRole.SYSTEM
                        i % 2 == 1 -> AiRole.USER
                        else -> AiRole.ASSISTANT
                    }
                    val text = incoming.getJSONObject(i).getString("content")
                    require(text.isNotBlank() && text.length <= 5000)
                    AiWireMessage(role, text)
                }
                val secret = keys.load(provider, selected.id) as? StoredAiKey.Found
                if (secret == null) {
                    return@withContext JSObject().put("error", "setup")
                }
                val reply = http.complete(AiChatRequest(
                    baseUrl = settings.baseUrlFor(provider), model = settings.modelFor(provider),
                    apiKey = secret.key, messages = turns, format = provider.format, timeoutMs = 60000L,
                ))
                val text = reply.text.replace(secret.key, "…").take(12000)
                JSObject().put("text", text)
            } catch (e: AiChatException) {
                val code = when (e.kind) {
                    AiErrorKind.NO_KEY, AiErrorKind.INVALID_KEY, AiErrorKind.KEY_UNREADABLE -> "setup"
                    AiErrorKind.RATE_LIMITED, AiErrorKind.NO_CREDIT -> "quota"
                    else -> "failed"
                }
                JSObject().put("error", code)
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                JSObject().put("error", "failed")
            }
        }
}
