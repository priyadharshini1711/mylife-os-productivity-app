# Fresh start: move to version 3 and erase old data

Do this once if you deployed an earlier version. It takes about 10 minutes. Your web app URL and access key stay the same.

**This permanently deletes every row in your spreadsheet and removes tabs the new version doesn't use.** Copy out anything you want to keep first.

## 1. Replace the backend

1. Open your project at [script.google.com](https://script.google.com).
2. Replace all of `Code.gs` with `dist-backend/Code.gs`.
3. Replace all of `appsscript.json` with `dist-backend/appsscript.json`. Check `timeZone` is right for you.
4. Press **Ctrl+S**.

## 2. Erase and rebuild the sheet

1. In the function dropdown, select **eraseAllDataAndStartFresh**, then click **Run**. Approve permissions if asked.
2. The Execution log should say `All rows erased.` and `Setup complete.`
3. Select **selfTest** and click **Run**. Every line should say `PASS`.

To remove old rows from Sheets' version history too, delete the old spreadsheet from Drive instead. Then go to Project Settings → Script Properties, delete `SPREADSHEET_ID`, and run `setup`. That creates a brand-new spreadsheet.

## 3. Connect the SMS tracker (optional)

Select **createSmsSecret** and click **Run**, then copy the phrase from the log. In the SMS Money Tracker app, enter your MyLife web app URL and that phrase, and tap **Save and test**.

## 4. Publish

1. Go to **Deploy → Manage deployments → pencil icon → Version: New version → Deploy**.
2. Run `npm run build` if you changed `.env.local`.
3. Upload the `dist` folder to Netlify.
4. On your phone, close and reopen the app twice to pick up the new version.

**Settings → Connection** should then say version 3.0.0.
