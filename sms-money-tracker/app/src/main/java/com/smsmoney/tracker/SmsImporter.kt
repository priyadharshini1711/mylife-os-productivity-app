package com.smsmoney.tracker

import android.content.Context
import android.provider.Telephony

/** One-time import of past transaction SMS from the phone's inbox. */
object SmsImporter {

    data class Result(val scanned: Int, val matched: Int, val queued: Int)

    /** Must run off the main thread. */
    fun importSince(context: Context, fromMillis: Long): Result {
        val projection = arrayOf(
            Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE, Telephony.Sms.DATE_SENT
        )
        val batch = mutableListOf<Pending>()
        var scanned = 0
        context.contentResolver.query(
            Telephony.Sms.Inbox.CONTENT_URI,
            projection,
            "${Telephony.Sms.DATE} >= ?",
            arrayOf(fromMillis.toString()),
            "${Telephony.Sms.DATE} ASC"
        )?.use { c ->
            val iAddr = c.getColumnIndexOrThrow(Telephony.Sms.ADDRESS)
            val iBody = c.getColumnIndexOrThrow(Telephony.Sms.BODY)
            val iDate = c.getColumnIndexOrThrow(Telephony.Sms.DATE)
            val iSent = c.getColumnIndexOrThrow(Telephony.Sms.DATE_SENT)
            while (c.moveToNext()) {
                scanned++
                val sender = c.getString(iAddr) ?: continue
                val body = c.getString(iBody) ?: continue
                if (!TransactionParser.isTransaction(sender, body)) continue
                val received = c.getLong(iDate)
                // DATE_SENT holds the same network timestamp the live receiver uses for the ID.
                val sent = c.getLong(iSent).takeIf { it > 0 } ?: received
                batch += SmsRecord.build(sender, body, sent, received)
            }
        }
        val queued = PendingStore.get(context).addAll(batch)
        if (batch.isNotEmpty()) SyncWorker.enqueue(context)
        return Result(scanned, batch.size, queued)
    }
}
