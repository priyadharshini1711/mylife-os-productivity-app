package com.smsmoney.tracker

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper

/** Local queue of transactions waiting to be uploaded (survives offline periods and reboots). */
class PendingStore private constructor(context: Context) :
    SQLiteOpenHelper(context, "pending.db", null, 1) {

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("CREATE TABLE pending (id TEXT PRIMARY KEY, received_at INTEGER NOT NULL, payload TEXT NOT NULL)")
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {}

    /** Returns true if newly queued, false if this message was already waiting. */
    fun add(item: Pending): Boolean {
        val values = ContentValues().apply {
            put("id", item.id)
            put("received_at", item.receivedAt)
            put("payload", item.payload)
        }
        return writableDatabase.insertWithOnConflict("pending", null, values, SQLiteDatabase.CONFLICT_IGNORE) != -1L
    }

    fun addAll(items: List<Pending>): Int {
        var added = 0
        writableDatabase.beginTransaction()
        try {
            items.forEach { if (add(it)) added++ }
            writableDatabase.setTransactionSuccessful()
        } finally {
            writableDatabase.endTransaction()
        }
        return added
    }

    /** Oldest first, so the sheet fills in date order. */
    fun peek(limit: Int): List<Pending> {
        val out = mutableListOf<Pending>()
        readableDatabase.rawQuery(
            "SELECT id, received_at, payload FROM pending ORDER BY received_at ASC LIMIT ?",
            arrayOf(limit.toString())
        ).use { c ->
            while (c.moveToNext()) out += Pending(c.getString(0), c.getLong(1), c.getString(2))
        }
        return out
    }

    fun delete(ids: List<String>) {
        if (ids.isEmpty()) return
        val marks = ids.joinToString(",") { "?" }
        writableDatabase.delete("pending", "id IN ($marks)", ids.toTypedArray())
    }

    fun count(): Long =
        readableDatabase.compileStatement("SELECT COUNT(*) FROM pending").simpleQueryForLong()

    companion object {
        @Volatile private var instance: PendingStore? = null
        fun get(context: Context): PendingStore =
            instance ?: synchronized(this) {
                instance ?: PendingStore(context.applicationContext).also { instance = it }
            }
    }
}
