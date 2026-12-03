# Starter App

The starter is the app as it was at the end of last class, with the photo field on the Save Session form. In this lesson, the photo is saved with the session, and the form gets a focus check that uses the accelerometer.

## Run it

Start the backend first, in its own terminal. It's the same backend as last class.

```bash
cd ../backend
node server.js
```

Then, in a second terminal:

```bash
npm install
npm start          # press w to open it in the browser
```

This starter adds `expo-sensors`, a native module, and its config plugin in `app.json`. Rebuild your development build once after `npm install`:

```bash
npm run android:dev   # or npm run ios:dev on a Mac
```

The browser needs no rebuild, but it can't read the motion sensors, so the focus check only runs on a phone or the Android emulator.
