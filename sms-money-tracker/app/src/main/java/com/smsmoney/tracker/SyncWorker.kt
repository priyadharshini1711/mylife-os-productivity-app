package com.smsmoney.tracker

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/** Drains the local queue to Google Sheets in batches. WorkManager retries it when offline or on errors. */
class SyncWorker(context: Context, params: WorkerParameters) : Worker(context, params) {

    override fun doWork(): Result {
        val prefs = AppPrefs(applicationContext)
        if (prefs.webAppUrl.isBlank()) {
            prefs.lastError = "Web App URL is not set yet."
            return Result.failure()
        }
        val store = PendingStore.get(applicationContext)
        return try {
            while (true) {
                val batch = store.peek(BATCH_SIZE)
                if (batch.isEmpty()) break
                val rows = JSONArray().apply { batch.forEach { put(JSONObject(it.payload)) } }
                val request = JSONObject().put("secret", prefs.secret).put("rows", rows)
                SheetUploader.post(prefs.webAppUrl, request.toString())
                store.delete(batch.map { it.id })
                prefs.totalUploaded = prefs.totalUploaded + batch.size
                prefs.lastSync = System.currentTimeMillis()
                prefs.lastError = ""
            }
            Result.success()
        } catch (e: Exception) {
            prefs.lastError = e.message ?: e.toString()
            if (runAttemptCount < 10) Result.retry() else Result.failure()
        }
    }

    companion object {
        private const val BATCH_SIZE = 100

        private val network = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

        /** Upload whatever is queued, as soon as there is internet. */
        fun enqueue(context: Context) {
            val req = OneTimeWorkRequestBuilder<SyncWorker>()
                .setConstraints(network)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .build()
            WorkManager.getInstance(context)
                .enqueueUniqueWork("sync-now", ExistingWorkPolicy.APPEND_OR_REPLACE, req)
        }

        /** Safety net: retry anything left in the queue every few hours. */
        fun schedulePeriodic(context: Context) {
            val req = PeriodicWorkRequestBuilder<SyncWorker>(6, TimeUnit.HOURS)
                .setConstraints(network)
                .build()
            WorkManager.getInstance(context)
                .enqueueUniquePeriodicWork("sync-periodic", ExistingPeriodicWorkPolicy.KEEP, req)
        }
    }
}
