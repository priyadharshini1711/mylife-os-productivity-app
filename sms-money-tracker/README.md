# SMS Money Tracker

An Android app that reads your bank, card and UPI SMS and adds each transaction as a row in a Google Sheet. You get the parsed fields (amount, debit/credit, account, payee) and the raw message.

- **Live:** new transaction SMS are sent automatically, even when the app is closed. If you're offline they wait and upload later.
- **History:** a one-time import of past messages (defaults to the 1st of last month, e.g. 1 October).
- **No duplicates:** each SMS gets a fixed ID, and the sheet skips IDs it already has, so importing twice is safe.
- **Filtered:** OTPs, bill-due reminders, UPI "collect" requests, offers and messages from personal phone numbers are ignored.

Sheet columns: `ID · Date · Sender · Type · Amount · Mode · Account · Counterparty · Reference · Balance · Raw Message · Synced At`

---

## Step 1: Set up the Google Sheet (5 min)

1. Create a new Google Sheet (any name).
2. Click **Extensions → Apps Script**.
3. Delete the sample code and paste everything from [`google-apps-script/Code.gs`](google-apps-script/Code.gs).
4. On the `SECRET` line, replace `CHANGE-ME-to-a-long-random-phrase` with your own phrase, e.g. `blue-mango-river-7731`. You'll type it into the app later.
5. Click the **Project Settings** gear and set the time zone to `(GMT+05:30) India Standard Time`.
6. Click **Deploy → New deployment** → gear icon → **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy**, then **Authorize access** and allow it. Google may say the app isn't verified because it's your own script: click **Advanced → Go to … (unsafe)**.
7. Copy the **Web app URL**. It ends in `/exec`.

> If you change `Code.gs` later, use **Deploy → Manage deployments → Edit → Version: New version** so the URL stays the same.

## Step 2: Build and install the app

1. Install **Android Studio** from https://developer.android.com/studio (it includes everything needed).
2. **File → Open** and select this `sms-money-tracker` folder. Wait for "Gradle sync" to finish. Accept any SDK download or upgrade prompts.
3. On your phone, turn on Developer Options and USB debugging: **Settings → About phone → tap "Build number" 7 times**, then **Developer options → USB debugging: On**.
4. Connect the phone by USB, pick it in the device dropdown, and press **Run ▶**. The app installs and opens.

   *Alternative:* **Build → Build App Bundle(s)/APK(s) → Build APK(s)**, then copy `app/build/outputs/apk/debug/app-debug.apk` to the phone and open it.

> **Android 13+ and APK files:** if you installed from an APK file and the SMS permission is greyed out or shows "Restricted setting", go to **Settings → Apps → SMS Money Tracker → ⋮ (top right) → Allow restricted settings**, then grant the permission again. Installing with **Run ▶** over USB usually avoids this.

## Step 3: Set up the app

1. Paste the **Web App URL** and your **secret**, then tap **Save and test connection**. You should see "Connected ✔".
2. Tap **Grant SMS permission** and allow it.
3. Tap **Keep running in background** and allow it. On Xiaomi, Oppo, Vivo, Realme, OnePlus and Samsung, also set the app's battery setting to **No restrictions / Allow background activity** and turn on **Autostart** if that option exists.
4. Check the **Import from** date (defaults to 1 October) and tap **Import past transactions**. October and November will appear in your sheet within a minute or two.

You can close the app now. New money SMS appear in the sheet within seconds of arriving.

---

## Good to know

- **Accuracy:** bank SMS formats vary. The raw message is always kept, so if a parsed field is blank or wrong, the information is still there. Send me examples of any messages that parse badly and I can tune the rules in [`TransactionParser.kt`](app/src/main/java/com/smsmoney/tracker/TransactionParser.kt).
- **UPI app notifications:** GPay and PhonePe show notifications, but your **bank** also sends an SMS for every UPI payment, and that's what this app reads.
- **Privacy:** data goes straight from your phone to your own Google Sheet. Only someone with both the URL and the secret can write to the sheet, and nobody can read it through the URL.
- **Not on the Play Store:** Google doesn't allow personal SMS-reading apps there. Installing it yourself is fine.
- **Tests:** `TransactionParserTest` has sample messages. Run it in Android Studio by right-clicking the file → Run.
