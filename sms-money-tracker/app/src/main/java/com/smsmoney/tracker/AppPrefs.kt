package com.smsmoney.tracker

import android.content.Context
import java.util.Calendar

/** Small wrapper around SharedPreferences for the app's settings and sync status. */
class AppPrefs(context: Context) {
    private val sp = context.applicationContext.getSharedPreferences("settings", Context.MODE_PRIVATE)

    var webAppUrl: String
        get() = sp.getString("url", "") ?: ""
        set(v) = sp.edit().putString("url", v.trim()).apply()

    var secret: String
        get() = sp.getString("secret", "") ?: ""
        set(v) = sp.edit().putString("secret", v.trim()).apply()

    var importFrom: Long
        get() = sp.getLong("importFrom", defaultImportFrom())
        set(v) = sp.edit().putLong("importFrom", v).apply()

    var lastSync: Long
        get() = sp.getLong("lastSync", 0L)
        set(v) = sp.edit().putLong("lastSync", v).apply()

    var lastError: String
        get() = sp.getString("lastError", "") ?: ""
        set(v) = sp.edit().putString("lastError", v).apply()

    var totalUploaded: Long
        get() = sp.getLong("totalUploaded", 0L)
        set(v) = sp.edit().putLong("totalUploaded", v).apply()

    companion object {
        /** Start of the previous month (e.g. 1 October when it is November). */
        fun defaultImportFrom(): Long = Calendar.getInstance().apply {
            add(Calendar.MONTH, -1)
            set(Calendar.DAY_OF_MONTH, 1)
            set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
        }.timeInMillis
    }
}
