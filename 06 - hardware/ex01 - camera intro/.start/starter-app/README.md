# Lesson 19 Starter App

The starting point for lesson 19: the finished lesson 18 app, with accounts, saved sessions, and guarded screens. This lesson adds a photo of your notes to the Save Session form, taken with the camera.

## Run it

Start the backend first, in its own terminal. It's the same backend as lesson 18.

```bash
cd ../backend
node server.js
```

Then, in a second terminal:

```bash
npm install
npm start          # press w to open it in the browser
```

This starter adds `expo-image-picker`, a native module, and its config plugin in `app.json`. Your development build needs rebuilding once after `npm install`:

```bash
npm run android:dev   # or npm run ios:dev on a Mac
```

The browser needs no rebuild, but it opens a file chooser instead of a camera, and it always reports camera access as granted.
