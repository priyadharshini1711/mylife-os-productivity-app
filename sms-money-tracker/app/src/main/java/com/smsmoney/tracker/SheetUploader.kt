package com.smsmoney.tracker

import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/** Posts JSON to the Google Apps Script web app. */
object SheetUploader {

    /** Sends the body and returns the script's JSON reply; throws on any failure. */
    fun post(webAppUrl: String, body: String): JSONObject {
        var conn = (URL(webAppUrl).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            doOutput = true
            instanceFollowRedirects = false
            connectTimeout = 20_000
            readTimeout = 60_000
            setRequestProperty("Content-Type", "application/json; charset=utf-8")
        }
        conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }

        // Apps Script runs doPost, then answers with a 302 to where the result can be fetched (via GET).
        var code = conn.responseCode
        var hops = 0
        while (code in 300..399 && hops++ < 5) {
            val location = conn.getHeaderField("Location") ?: break
            val next = URL(conn.url, location)
            conn.disconnect()
            conn = (next.openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = 20_000
                readTimeout = 60_000
            }
            code = conn.responseCode
        }

        if (code !in 200..299) {
            conn.disconnect()
            throw IOException("Google Sheets returned HTTP $code. Check the Web App URL and that access is set to 'Anyone'.")
        }
        val text = conn.inputStream.bufferedReader().use { it.readText() }
        conn.disconnect()

        val json = try {
            JSONObject(text)
        } catch (e: Exception) {
            throw IOException("Unexpected reply from Google (is the URL the /exec deployment link?)")
        }
        if (!json.optBoolean("ok")) throw IOException(json.optString("error", "Unknown error from script"))
        return json
    }
}
