package com.smsmoney.tracker

import org.json.JSONObject
import java.security.MessageDigest

/** Builds the JSON row sent to Google Sheets for one transaction SMS. */
object SmsRecord {

    /**
     * Stable ID from sender + network timestamp + text, so the same SMS seen live
     * and again during an import produces the same ID and the sheet skips the duplicate.
     */
    fun idFor(sender: String, sentAtMillis: Long, body: String): String {
        val digest = MessageDigest.getInstance("SHA-256")
            .digest("$sender|$sentAtMillis|$body".toByteArray(Charsets.UTF_8))
        // "m" prefix keeps Sheets from ever reading the ID as a number.
        return "m" + digest.take(10).joinToString("") { "%02x".format(it) }
    }

    fun build(sender: String, body: String, sentAtMillis: Long, receivedAtMillis: Long): Pending {
        val p = TransactionParser.parse(body)
        val id = idFor(sender, sentAtMillis, body)
        val json = JSONObject()
            .put("id", id)
            .put("receivedAt", receivedAtMillis)
            .put("sender", sender)
            .put("type", p.type)
            .put("amount", p.amount ?: JSONObject.NULL)
            .put("mode", p.mode)
            .put("account", p.account)
            .put("counterparty", p.counterparty)
            .put("reference", p.reference)
            .put("balance", p.balance ?: JSONObject.NULL)
            .put("raw", body)
        return Pending(id, receivedAtMillis, json.toString())
    }
}

data class Pending(val id: String, val receivedAt: Long, val payload: String)
