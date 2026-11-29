package com.smsmoney.tracker

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony

/** Called by Android for every incoming SMS, even when the app isn't open. */
class SmsReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val parts = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
        val store = PendingStore.get(context)
        var added = 0

        // Long SMS arrive in several parts; join them per sender.
        for ((sender, msgs) in parts.filterNotNull().groupBy { it.originatingAddress ?: "" }) {
            val body = msgs.joinToString("") { it.messageBody ?: "" }
            if (!TransactionParser.isTransaction(sender, body)) continue
            val sentAt = msgs.first().timestampMillis
            if (store.add(SmsRecord.build(sender, body, sentAt, System.currentTimeMillis()))) added++
        }

        if (added > 0) SyncWorker.enqueue(context)
    }
}
