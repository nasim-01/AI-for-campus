# Refind

Turkish-first lost and found for Pamukkale Üniversitesi’s Kınıklı campus. A finder photographs an object, a student gets an explained match, and the campus desk verifies the claim and issues a pickup code. The student app and the institutional dashboard also support English.

## Run on the laptop

Use Node 24 LTS and npm. From the repository root:

```sh
npm run setup
npm run demo
```

The second command builds the Expo web app and starts the local server. On subsequent runs, use `npm start` to reuse the web build. Run `npm run demo` again after changing app code.

| View | Local address |
| --- | --- |
| Elif’s phone trail and assistant | [Owner](http://localhost:4000/?role=owner) |
| Can’s finder and camera | [Finder](http://localhost:4000/post?role=finder) |
| Ayşe’s desk and Murat’s campus dashboard | [Institutional dashboard](http://localhost:4000/admin) |
| Campus map | [Map](http://localhost:4000/map) |

For live AI, copy `server/.env.example` to `server/.env` and fill in an OpenRouter or Groq key. Both can be configured for failover. The server loads the keys locally. Photos and the inputs needed for each AI task are sent to the selected provider. The default OpenRouter model uses free routing. If both providers are unavailable, manual posting, local matching, staff approval and analytics still work. The dashboard labels its generated 60-day history as demo data.

## Run the phone

Keep the backend running. Install the compatible Expo Go app (SDK 57) and run `npm run phone` in a second terminal. Scan the Expo QR code from the phone on the same hotspot as the laptop. The app infers the server address from Metro. If the hotspot changes, the profile screen accepts the laptop’s new address on port 4000.

For an Android phone connected over USB with ADB already authorized, use `npm run phone:usb`. Open the localhost Expo URL on the phone, or open **http://localhost:4000/?role=owner** in its browser through the port forward. Laptop Chrome at `localhost` can use its webcam. On the Wi-Fi demo link, **Kamerayı aç / Open camera** opens the phone’s system capture control. For a browser GPS prompt on Android, connect by USB, run `adb reverse tcp:4000 tcp:4000`, and open `http://localhost:4000/post?role=finder` on the phone. Tap **Kamera çekimine konumumu ekle / Add my location to camera capture** before taking the picture. Expo Go also supports device GPS on the same Wi-Fi. Browser GPS requires localhost or trusted HTTPS.

Open **Kayıp bildir / Report a loss** from Home to submit a description alone. **İlanlarım / My reports** shows past lost and found reports for the selected profile. New possible matches appear in the owner’s notification inbox. Supported secure browsers can enable background alerts there using their browser push service. No paid notification account is required.

## Four-minute classroom demo

1. **Show the private trail.** Open Elif’s view and replay her simulated day. Point to the Bluetooth connection in the library and the meal-card swipe. These are replayable demo events. Real foreground GPS is an optional setting. The institutional dashboard uses aggregate item reports.
2. **Report the object on the desk.** Describe it in Turkish. For a blue bottle, try *“Mavi çelik mataramı mühendislikteki sınıfta unuttum.”* If Elif has a previous picture, select **İlana fotoğraf ekle**. She can also start with **Fotoğrafla kayıp bildir** in the assistant or profile. Refind analyzes her photo with the same vision model as a found item. Elif confirms the last-seen building and time separately. She can reopen the private reference image under her own lost reports.
3. **Photograph it live as Can.** Show the analysis before publishing. Read the object description, color, distinguishing features, provider and capture information. Choose the classroom manually if indoor GPS is unavailable. Add a private ownership detail if needed. Hand the object in at the security desk.
4. **Close the recovery.** Open the match in Elif’s view, show its score breakdown and submit a claim. Approve it in the staff queue and show the four-digit code on Elif’s screen. Switch to the institutional dashboard to show recovery rate, time to return, categories, heatmap and insights.

The seeded alternative uses *“AirPods kulaklığımı kaybettim”* to retrace Elif’s day and *“Öğrenci kimliğimi kaybettim”* for an existing found item. At startup or reset, the server dates the full replay to the most recent completed demo day in Istanbul. Before its final event (currently 14:30), the replay is dated yesterday. Live camera posts keep their actual capture time. The default demo server on port 4000 keeps reports, claims, notifications and private reference indexes across restarts in the local ignored `.refind/demo-state.json`. Reset from the demo controls to load a fresh seed. Demo identity switching is intended for a trusted local network.

For a camera-free rehearsal, use the included [espresso photograph](demo/espresso.png). Report a brown espresso cup and saucer first, then select the photograph in the finder view. The same vision endpoint analyzes uploads and live captures. The photograph is by Rachel Michetti at Pikolo Espresso Bar and was released under CC0. [Photo provenance](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.coffee)

## Verify

The [57-second Turkish backup video](demo/refind-tr.mp4) shows an actual rehearsal from an owner’s reference photo to pickup and campus analytics. All map layers use PAÜ’s published pins. Indoor services share the coordinate of their building. [Campus location sources and footprint checks](plan/campus-locations.md)

```sh
npm run typecheck
npm test
```

The recovery test starts a disposable local server with AI calls disabled, checks a student-to-desk recovery, and shuts it down. It uses a separate upload directory and leaves the live rehearsal session alone.
