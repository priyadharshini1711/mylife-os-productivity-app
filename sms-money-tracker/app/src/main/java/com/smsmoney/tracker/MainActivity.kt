package com.smsmoney.tracker

import android.Manifest
import android.annotation.SuppressLint
import android.app.DatePickerDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.text.DateFormat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var prefs: AppPrefs
    private lateinit var urlInput: EditText
    private lateinit var secretInput: EditText
    private lateinit var permStatus: TextView
    private lateinit var dateButton: Button
    private lateinit var statusText: TextView

    private val handler = Handler(Looper.getMainLooper())
    private val refresher = object : Runnable {
        override fun run() { refreshStatus(); handler.postDelayed(this, 2000) }
    }

    private val smsPermissions = arrayOf(Manifest.permission.RECEIVE_SMS, Manifest.permission.READ_SMS)

    private val permissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { refreshStatus() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        prefs = AppPrefs(this)

        urlInput = findViewById(R.id.urlInput)
        secretInput = findViewById(R.id.secretInput)
        permStatus = findViewById(R.id.permStatus)
        dateButton = findViewById(R.id.dateButton)
        statusText = findViewById(R.id.statusText)

        urlInput.setText(prefs.webAppUrl)
        secretInput.setText(prefs.secret)

        findViewById<Button>(R.id.saveButton).setOnClickListener { saveAndTest() }
        findViewById<Button>(R.id.permButton).setOnClickListener { permissionLauncher.launch(smsPermissions) }
        findViewById<Button>(R.id.batteryButton).setOnClickListener { askIgnoreBatteryOptimizations() }
        dateButton.setOnClickListener { pickImportDate() }
        findViewById<Button>(R.id.importButton).setOnClickListener { runImport() }
        findViewById<Button>(R.id.syncButton).setOnClickListener {
            SyncWorker.enqueue(this)
            Toast.makeText(this, "Sync started", Toast.LENGTH_SHORT).show()
        }

        SyncWorker.schedulePeriodic(this)
        updateDateButton()
    }

    override fun onResume() {
        super.onResume()
        handler.post(refresher)
    }

    override fun onPause() {
        super.onPause()
        handler.removeCallbacks(refresher)
    }

    private fun hasSmsPermission() = smsPermissions.all {
        ContextCompat.checkSelfPermission(this, it) == PackageManager.PERMISSION_GRANTED
    }

    private fun saveAndTest() {
        val url = urlInput.text.toString().trim()
        if (!url.startsWith("https://script.google.com/") || !url.contains("/exec")) {
            Toast.makeText(this, "Paste the Web App URL ending in /exec", Toast.LENGTH_LONG).show()
            return
        }
        prefs.webAppUrl = url
        prefs.secret = secretInput.text.toString()
        Toast.makeText(this, "Saved. Testing…", Toast.LENGTH_SHORT).show()
        Thread {
            val message = try {
                val body = JSONObject().put("secret", prefs.secret).put("ping", true).toString()
                SheetUploader.post(url, body)
                "Connected to your Google Sheet ✔"
            } catch (e: Exception) {
                "Connection failed: ${e.message}"
            }
            runOnUiThread { AlertDialog.Builder(this).setMessage(message).setPositiveButton("OK", null).show() }
        }.start()
    }

    @SuppressLint("BatteryLife")
    private fun askIgnoreBatteryOptimizations() {
        val pm = getSystemService(PowerManager::class.java)
        if (pm.isIgnoringBatteryOptimizations(packageName)) {
            Toast.makeText(this, "Already allowed ✔", Toast.LENGTH_SHORT).show()
            return
        }
        startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
    }

    private fun pickImportDate() {
        val cal = Calendar.getInstance().apply { timeInMillis = prefs.importFrom }
        DatePickerDialog(this, { _, y, m, d ->
            prefs.importFrom = Calendar.getInstance().apply {
                set(y, m, d, 0, 0, 0); set(Calendar.MILLISECOND, 0)
            }.timeInMillis
            updateDateButton()
        }, cal.get(Calendar.YEAR), cal.get(Calendar.MONTH), cal.get(Calendar.DAY_OF_MONTH)).show()
    }

    private fun updateDateButton() {
        val label = SimpleDateFormat("d MMM yyyy", Locale.getDefault()).format(Date(prefs.importFrom))
        dateButton.text = "Import from: $label (tap to change)"
    }

    private fun runImport() {
        if (!hasSmsPermission()) {
            Toast.makeText(this, "Grant SMS permission first", Toast.LENGTH_LONG).show()
            return
        }
        if (prefs.webAppUrl.isBlank()) {
            Toast.makeText(this, "Save your Web App URL first", Toast.LENGTH_LONG).show()
            return
        }
        Toast.makeText(this, "Reading inbox…", Toast.LENGTH_SHORT).show()
        Thread {
            val msg = try {
                val r = SmsImporter.importSince(this, prefs.importFrom)
                "Scanned ${r.scanned} messages.\nFound ${r.matched} money transactions, queued ${r.queued} for upload.\n\n" +
                    "They'll appear in your sheet over the next minute. Duplicates are skipped automatically."
            } catch (e: Exception) {
                "Import failed: ${e.message}"
            }
            runOnUiThread { AlertDialog.Builder(this).setMessage(msg).setPositiveButton("OK", null).show() }
        }.start()
    }

    private fun refreshStatus() {
        val granted = hasSmsPermission()
        permStatus.text = if (granted) "SMS access: allowed ✔" else "SMS access: not allowed yet"
        Thread {
            val pending = PendingStore.get(this).count()
            val fmt = DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT)
            val text = buildString {
                append("Listening for new messages: ").append(if (granted && prefs.webAppUrl.isNotBlank()) "yes" else "no").append('\n')
                append("Waiting to upload: ").append(pending).append('\n')
                append("Uploaded so far: ").append(prefs.totalUploaded).append('\n')
                append("Last sync: ").append(if (prefs.lastSync == 0L) "never" else fmt.format(Date(prefs.lastSync)))
                if (prefs.lastError.isNotBlank() && pending > 0) append("\nLast error: ").append(prefs.lastError)
            }
            runOnUiThread { statusText.text = text }
        }.start()
    }
}
