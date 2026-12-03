# Lesson 19: The Camera and Permissions

The starter app is the finished lesson 18 app, with accounts, saved sessions and guarded screens. This lesson adds an optional photo of your notes to the Save Session form. The photo comes from the phone's camera, which means the app has to ask for permission, and has to handle the user saying no.

You'll build one component, `PhotoField`, that works like the form's text fields: the form keeps the value, and the field shows it and reports changes.

## Setup

### 1. Start the backend

It's the same backend as lesson 18. From this lesson's folder:

```bash
cd backend
node server.js
```

| Email | Password |
| --- | --- |
| `student1@example.com` | `Password123!` |
| `student2@example.com` | `Password123!` |

### 2. Run the starter app, and rebuild your development build

```bash
cd starter-app
npm install
npm start
```

The starter adds `expo-image-picker`, which is a native module, and its config plugin in `app.json`:

```json
"plugins": [
  [
    "expo-image-picker",
    {
      "cameraPermission": "Allow $(PRODUCT_NAME) to use your camera to add photos of your notes.",
      "microphonePermission": false
    }
  ]
]
```

The plugin writes the camera permission into the native Android and iOS projects, so your development build has to be rebuilt before it can use the camera:

```bash
npm run android:dev   # or npm run ios:dev on a Mac
```

Start the rebuild at the beginning of class, and use the browser until it's done. The starter's `.gitignore` now ignores the `android` and `ios` folders that the rebuild creates: they're generated from `app.json`, so they don't belong in your repository.

### Where to test

| Where | Take photo | Permission states |
| --- | --- | --- |
| Browser | opens a file chooser | always granted. You can only test the granted path |
| iOS Simulator | shows a message: the simulator has no camera | can be tested |
| Android emulator | opens a virtual camera with a test scene | can be tested |
| Your phone | opens the real camera | can be tested |

Getting to each permission state on a phone or emulator:

| State | How |
| --- | --- |
| Not asked yet | uninstall the app, and install it again (see below) |
| Denied, can ask again | on Android, say "Don't allow" once |
| Blocked | on Android, say "Don't allow" twice. On iOS, say "Don't allow" once |
| Granted again | in the app's page in Settings, set Camera to Allow |

To reinstall your Android development build without rebuilding it:

```bash
adb uninstall ca.nait.sdev2171.loadingerrorreference
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

On iOS, delete the app and run `npm run ios:dev` again.

## How to build and commit a change

1. Write the shape first, with hard-coded values
2. Connect everything that uses it
3. Check that the app runs and shows the hard-coded values
4. Replace the hard-coded values with the real logic
5. Test the whole flow
6. Commit

| Change | What you check after it |
| --- | --- |
| Take a photo and show it | the photo appears on the form, and Remove clears it |
| Show the right action for each permission state | a blocked camera shows Open Settings instead of Take photo |
| Read the permission again when the app comes back | turning the camera on in Settings updates the form straight away |

To reach the form: Home, Open study steps, add a step, Open plan, Save as session.

## 1. Take a photo and show it

`ImagePicker.launchCameraAsync` opens the phone's camera app, and resolves when the user comes back:

| Result | Meaning |
| --- | --- |
| `{ canceled: true, assets: null }` | the user closed the camera without taking a photo |
| `{ canceled: false, assets: [{ uri, width, height, ... }] }` | `assets[0].uri` is the photo, as a file on the device |

Before opening the camera, ask for permission with `ImagePicker.requestCameraPermissionsAsync()`. It resolves with an object whose `granted` field says whether the app can use the camera.

1. Create `src/components/PhotoField.js`. It takes three props: `label`, `uri` (the photo, or `null`), and `onChange` (called with a new URI, or `null` to remove the photo)
2. Show the label, then the photo in an `<Image>` if there is one, or an empty box that says `No photo yet`
3. Below it, a Take photo button (Retake photo once there's a photo), and a Remove button when there's a photo
4. Check the shape first: make Take photo call `onChange('https://picsum.photos/seed/notes/800/600')`, and add the field to the form (next step). The test image appears, and Remove clears it
5. In `src/app/session-form.js`, add `const [photoUri, setPhotoUri] = useState(null);` and render the field below Goal:

   ```jsx
   <PhotoField label="Photo of your notes (optional)" uri={photoUri} onChange={setPhotoUri} />
   ```

6. Replace the hard-coded URI: request permission, stop with an error message if it isn't granted, then open the camera and pass the photo to `onChange`. Closing the camera without a photo isn't an error. Wrap the camera call in `try`/`catch`, because it throws when there's no camera app to open. On the iOS Simulator, show a message instead of opening the camera (`Platform.OS === 'ios' && !Device.isDevice`, with `expo-device`), because opening it there can crash the app

| Test | Expected |
| --- | --- |
| Browser: Take photo, and pick an image file | the image appears, and the button says Retake photo |
| Remove | `No photo yet` |
| Device: Take photo, Allow, take a photo | the photo appears |
| Device: Take photo, then close the camera without a photo | nothing changes |
| Device: Take photo, Don't allow | `Camera access was denied.` |
| iOS Simulator: Take photo | `The iOS Simulator has no camera. Test the camera on a phone or the Android emulator.` |

The photo isn't saved with the session yet. That's the next lesson.

Commit: `2. Take a photo of your notes on the Save Session form`

<details>
<summary>Solution</summary>

`src/components/PhotoField.js`:

```js
import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Device from 'expo-device';
import * as ImagePicker from 'expo-image-picker';

// A photo taken with the camera, with a preview.
// The screen that uses it keeps the photo's URI in its own state, the same way it keeps a TextInput's value.
export function PhotoField({ label, uri, onChange }) {
  const [errorMessage, setErrorMessage] = useState('');

  async function takePhoto() {
    setErrorMessage('');

    // The iOS Simulator has no camera, and opening it there can crash the app instead of throwing an error.
    if (Platform.OS === 'ios' && !Device.isDevice) {
      setErrorMessage('The iOS Simulator has no camera. Test the camera on a phone or the Android emulator.');
      return;
    }

    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setErrorMessage('Camera access was denied.');
      return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });

      // Closing the camera without taking a photo isn't an error. Keep whatever photo was there.
      if (!result.canceled) {
        onChange(result.assets[0].uri);
      }
    } catch (error) {
      // For example, an Android emulator with its camera turned off.
      setErrorMessage(`The camera couldn't open: ${error.message}`);
    }
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      {uri ? (
        <Image source={{ uri }} style={styles.preview} />
      ) : (
        <View style={[styles.preview, styles.empty]}>
          <Text style={styles.emptyText}>No photo yet</Text>
        </View>
      )}

      <View style={styles.row}>
        <Pressable style={styles.button} onPress={takePhoto}>
          <Text style={styles.buttonLabel}>{uri ? 'Retake photo' : 'Take photo'}</Text>
        </Pressable>

        {uri && (
          <Pressable style={styles.secondaryButton} onPress={() => onChange(null)}>
            <Text style={styles.secondaryButtonLabel}>Remove</Text>
          </Pressable>
        )}
      </View>

      {errorMessage !== '' && <Text style={styles.errorText}>{errorMessage}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  preview: { width: '100%', maxWidth: 360, aspectRatio: 4 / 3, borderRadius: 12, backgroundColor: '#ece2d1' },
  empty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#d2c4b5', borderStyle: 'dashed' },
  emptyText: { fontSize: 14, color: '#8a7666' },
  row: { flexDirection: 'row', gap: 10 },
  button: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#8c5d35' },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: '#fffdfb' },
  secondaryButton: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#ece2d1' },
  secondaryButtonLabel: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  errorText: { fontSize: 13, color: '#b4533a' },
});
```

In `src/app/session-form.js`:

```js
import { PhotoField } from '../components/PhotoField';
```

```js
const [photoUri, setPhotoUri] = useState(null);
```

and below the Goal field:

```jsx
<PhotoField label="Photo of your notes (optional)" uri={photoUri} onChange={setPhotoUri} />
```

</details>

## 2. Show the right action for each permission state

After step 1, a denied permission always shows the same message, even when the app can't ask anymore and pressing Take photo does nothing. The field should show what the user can actually do:

| State | How you know | What the field shows |
| --- | --- | --- |
| Checking | `permission` is still `null` | Take photo, disabled |
| Can ask | `canAskAgain` is `true` | Take photo, which asks first. If the user has denied it once, also `Camera access was denied. Take photo will ask again.` |
| Granted | `granted` is `true` | Take photo, which opens the camera |
| Blocked | `granted` and `canAskAgain` are both `false` | `Camera access is turned off for this app. Turn it on in Settings to take a photo.` and an Open Settings button |

`ImagePicker.useCameraPermissions()` reads the permission when the component mounts, and returns `[permission, requestPermission, getPermission]`. `permission` is `null` until the first read finishes, and `requestPermission` updates it with the user's answer.

1. Write a function outside the component, `getCameraAccess(permission)`, that returns `'checking'`, `'can-ask'`, `'granted'` or `'blocked'`
2. Check the shape first: replace the hook with `const permission = { status: 'denied', granted: false, canAskAgain: false };` and render the blocked notice and the Open Settings button. Then try `canAskAgain: true` and `granted: true`
3. Replace the hard-coded permission with the hook
4. In `takePhoto`, only request permission when the state is `'can-ask'`. If the answer isn't granted, stop: the hook has the new permission, and the field shows the next step on its own
5. Open Settings calls `Linking.openSettings()`, imported from `react-native`

| Test (device) | Expected |
| --- | --- |
| Not asked yet: Take photo | the system prompt appears |
| Don't allow, once (Android) | `Camera access was denied. Take photo will ask again.` |
| Don't allow, a second time (Android), or once (iOS) | the blocked notice and Open Settings |
| Open Settings | your app's page in the Settings app |
| Browser | Take photo opens the file chooser, as before |

Commit: `3. Show the right camera action for each permission state`

<details>
<summary>Solution</summary>

`src/components/PhotoField.js`:

```js
import { useState } from 'react';
import { Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Device from 'expo-device';
import * as ImagePicker from 'expo-image-picker';

// What the app can do about camera access right now.
function getCameraAccess(permission) {
  if (permission === null) return 'checking'; // the hook hasn't read the permission yet
  if (permission.granted) return 'granted';
  if (permission.canAskAgain) return 'can-ask'; // never asked, or denied but the system will ask again
  return 'blocked'; // denied, and only the Settings app can change it
}

// A photo taken with the camera, with a preview.
// The screen that uses it keeps the photo's URI in its own state, the same way it keeps a TextInput's value.
export function PhotoField({ label, uri, onChange }) {
  // Reads the camera permission when the component mounts, and updates it after each request.
  const [permission, requestPermission] = ImagePicker.useCameraPermissions();
  const [errorMessage, setErrorMessage] = useState('');
  const access = getCameraAccess(permission);

  async function takePhoto() {
    setErrorMessage('');

    // The iOS Simulator has no camera, and opening it there can crash the app instead of throwing an error.
    if (Platform.OS === 'ios' && !Device.isDevice) {
      setErrorMessage('The iOS Simulator has no camera. Test the camera on a phone or the Android emulator.');
      return;
    }

    if (access === 'can-ask') {
      const response = await requestPermission();
      // If the user said no, the hook has the new permission, and the screen shows what to do next.
      if (!response.granted) return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });

      // Closing the camera without taking a photo isn't an error. Keep whatever photo was there.
      if (!result.canceled) {
        onChange(result.assets[0].uri);
      }
    } catch (error) {
      // For example, an Android emulator with its camera turned off.
      setErrorMessage(`The camera couldn't open: ${error.message}`);
    }
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      {uri ? (
        <Image source={{ uri }} style={styles.preview} />
      ) : (
        <View style={[styles.preview, styles.empty]}>
          <Text style={styles.emptyText}>No photo yet</Text>
        </View>
      )}

      {access === 'can-ask' && permission.status === 'denied' && (
        <Text style={styles.notice}>Camera access was denied. Take photo will ask again.</Text>
      )}

      {access === 'blocked' && (
        <Text style={styles.notice}>Camera access is turned off for this app. Turn it on in Settings to take a photo.</Text>
      )}

      <View style={styles.row}>
        {access === 'blocked' ? (
          <Pressable style={styles.button} onPress={() => Linking.openSettings()}>
            <Text style={styles.buttonLabel}>Open Settings</Text>
          </Pressable>
        ) : (
          <Pressable
            style={[styles.button, access === 'checking' && styles.buttonDisabled]}
            onPress={takePhoto}
            disabled={access === 'checking'}
          >
            <Text style={styles.buttonLabel}>{uri ? 'Retake photo' : 'Take photo'}</Text>
          </Pressable>
        )}

        {uri && (
          <Pressable style={styles.secondaryButton} onPress={() => onChange(null)}>
            <Text style={styles.secondaryButtonLabel}>Remove</Text>
          </Pressable>
        )}
      </View>

      {errorMessage !== '' && <Text style={styles.errorText}>{errorMessage}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  preview: { width: '100%', maxWidth: 360, aspectRatio: 4 / 3, borderRadius: 12, backgroundColor: '#ece2d1' },
  empty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#d2c4b5', borderStyle: 'dashed' },
  emptyText: { fontSize: 14, color: '#8a7666' },
  notice: { padding: 12, borderRadius: 12, fontSize: 14, color: '#4d3214', backgroundColor: '#ece2d1' },
  row: { flexDirection: 'row', gap: 10 },
  button: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#8c5d35' },
  buttonDisabled: { opacity: 0.5 },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: '#fffdfb' },
  secondaryButton: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#ece2d1' },
  secondaryButtonLabel: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  errorText: { fontSize: 13, color: '#b4533a' },
});
```

</details>

## 3. Read the permission again when the app comes back

Block the camera, press Open Settings, set Camera to Allow, and go back to the app. The field still says the camera is turned off, because the hook only read the permission when the form opened.

React Native's `AppState` reports when the app moves between the background and the foreground (`'active'`). Read the permission again with `getPermission` each time the app becomes active.

1. Take `getPermission` from the hook, as its third value
2. In a `useEffect`, subscribe with `AppState.addEventListener('change', ...)`, and call `getPermission()` when the new state is `'active'`
3. Return a cleanup function that calls `subscription.remove()`, so the listener stops when the form closes

| Test (device) | Expected |
| --- | --- |
| Blocked: Open Settings, set Camera to Allow, and go back | Take photo, which opens the camera |
| Granted: in Settings, set Camera to Don't allow, and go back | Android closes and restarts the app when a permission is turned off. Open the form again: Take photo no longer opens the camera straight away |

Commit: `4. Read the camera permission again when the app comes back`

<details>
<summary>Solution</summary>

`src/components/PhotoField.js`:

```js
import { useEffect, useState } from 'react';
import { AppState, Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Device from 'expo-device';
import * as ImagePicker from 'expo-image-picker';

// What the app can do about camera access right now.
function getCameraAccess(permission) {
  if (permission === null) return 'checking'; // the hook hasn't read the permission yet
  if (permission.granted) return 'granted';
  if (permission.canAskAgain) return 'can-ask'; // never asked, or denied but the system will ask again
  return 'blocked'; // denied, and only the Settings app can change it
}

// A photo taken with the camera, with a preview.
// The screen that uses it keeps the photo's URI in its own state, the same way it keeps a TextInput's value.
export function PhotoField({ label, uri, onChange }) {
  // Reads the camera permission when the component mounts, and updates it after each request.
  const [permission, requestPermission, getPermission] = ImagePicker.useCameraPermissions();
  const [errorMessage, setErrorMessage] = useState('');
  const access = getCameraAccess(permission);

  // The user can change the permission in Settings while the app is in the background.
  // The hook only reads it once, so read it again whenever the app comes back to the foreground.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        getPermission();
      }
    });

    return () => subscription.remove();
  }, [getPermission]);

  async function takePhoto() {
    setErrorMessage('');

    // The iOS Simulator has no camera, and opening it there can crash the app instead of throwing an error.
    if (Platform.OS === 'ios' && !Device.isDevice) {
      setErrorMessage('The iOS Simulator has no camera. Test the camera on a phone or the Android emulator.');
      return;
    }

    if (access === 'can-ask') {
      const response = await requestPermission();
      // If the user said no, the hook has the new permission, and the screen shows what to do next.
      if (!response.granted) return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });

      // Closing the camera without taking a photo isn't an error. Keep whatever photo was there.
      if (!result.canceled) {
        onChange(result.assets[0].uri);
      }
    } catch (error) {
      // For example, an Android emulator with its camera turned off.
      setErrorMessage(`The camera couldn't open: ${error.message}`);
    }
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      {uri ? (
        <Image source={{ uri }} style={styles.preview} />
      ) : (
        <View style={[styles.preview, styles.empty]}>
          <Text style={styles.emptyText}>No photo yet</Text>
        </View>
      )}

      {access === 'can-ask' && permission.status === 'denied' && (
        <Text style={styles.notice}>Camera access was denied. Take photo will ask again.</Text>
      )}

      {access === 'blocked' && (
        <Text style={styles.notice}>Camera access is turned off for this app. Turn it on in Settings to take a photo.</Text>
      )}

      <View style={styles.row}>
        {access === 'blocked' ? (
          <Pressable style={styles.button} onPress={() => Linking.openSettings()}>
            <Text style={styles.buttonLabel}>Open Settings</Text>
          </Pressable>
        ) : (
          <Pressable
            style={[styles.button, access === 'checking' && styles.buttonDisabled]}
            onPress={takePhoto}
            disabled={access === 'checking'}
          >
            <Text style={styles.buttonLabel}>{uri ? 'Retake photo' : 'Take photo'}</Text>
          </Pressable>
        )}

        {uri && (
          <Pressable style={styles.secondaryButton} onPress={() => onChange(null)}>
            <Text style={styles.secondaryButtonLabel}>Remove</Text>
          </Pressable>
        )}
      </View>

      {errorMessage !== '' && <Text style={styles.errorText}>{errorMessage}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  preview: { width: '100%', maxWidth: 360, aspectRatio: 4 / 3, borderRadius: 12, backgroundColor: '#ece2d1' },
  empty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#d2c4b5', borderStyle: 'dashed' },
  emptyText: { fontSize: 14, color: '#8a7666' },
  notice: { padding: 12, borderRadius: 12, fontSize: 14, color: '#4d3214', backgroundColor: '#ece2d1' },
  row: { flexDirection: 'row', gap: 10 },
  button: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#8c5d35' },
  buttonDisabled: { opacity: 0.5 },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: '#fffdfb' },
  secondaryButton: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#ece2d1' },
  secondaryButtonLabel: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  errorText: { fontSize: 13, color: '#b4533a' },
});
```

</details>

## How production apps do this

- **Ask at the moment of use.** Apps that ask for every permission on launch get more "Don't allow" answers, because the user doesn't know yet why the app wants them.
- **Explain before the system prompt.** iOS only shows the prompt once, so many apps show their own explanation first. That's the second challenge.
- **Use the system photo picker when you can.** It needs no permission, because the app only receives the photo the user picks. That's the first challenge.
- **Keep the photos you need.** `launchCameraAsync` saves the photo in the app's cache, which the system can clear. Apps that keep photos copy them with `expo-file-system`, or upload them to a server.
- **Shrink photos before uploading them.** `quality` reduces the file size. `expo-image-manipulator` can also resize, which matters when a phone camera takes 12-megapixel photos.

## Challenges

Pick one after class. Each one names a term to look up. Read until you understand it, then implement a solution on top of your finished app, and commit it on its own.

### Choose a photo from the library

A user with a blocked camera, or a photo they already took, can't add it. Look up **the Android photo picker** (or **PHPickerViewController** on iOS).

- **Trigger it:** block the camera, or run the app on the iOS Simulator. There's no way to add a photo
- **Your solution:** a Choose from library button that opens the system photo picker, and works even when the camera is blocked
- **Hint:** `ImagePicker.launchImageLibraryAsync` takes the same options as `launchCameraAsync`, returns the same result, and doesn't need a permission request

<details>
<summary>Solution</summary>

`src/components/PhotoField.js`:

```js
import { useEffect, useState } from 'react';
import { AppState, Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Device from 'expo-device';
import * as ImagePicker from 'expo-image-picker';

// What the app can do about camera access right now.
function getCameraAccess(permission) {
  if (permission === null) return 'checking'; // the hook hasn't read the permission yet
  if (permission.granted) return 'granted';
  if (permission.canAskAgain) return 'can-ask'; // never asked, or denied but the system will ask again
  return 'blocked'; // denied, and only the Settings app can change it
}

// A photo taken with the camera, with a preview.
// The screen that uses it keeps the photo's URI in its own state, the same way it keeps a TextInput's value.
export function PhotoField({ label, uri, onChange }) {
  // Reads the camera permission when the component mounts, and updates it after each request.
  const [permission, requestPermission, getPermission] = ImagePicker.useCameraPermissions();
  const [errorMessage, setErrorMessage] = useState('');
  const access = getCameraAccess(permission);

  // The user can change the permission in Settings while the app is in the background.
  // The hook only reads it once, so read it again whenever the app comes back to the foreground.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        getPermission();
      }
    });

    return () => subscription.remove();
  }, [getPermission]);

  async function takePhoto() {
    setErrorMessage('');

    // The iOS Simulator has no camera, and opening it there can crash the app instead of throwing an error.
    if (Platform.OS === 'ios' && !Device.isDevice) {
      setErrorMessage('The iOS Simulator has no camera. Test the camera on a phone or the Android emulator.');
      return;
    }

    if (access === 'can-ask') {
      const response = await requestPermission();
      // If the user said no, the hook has the new permission, and the screen shows what to do next.
      if (!response.granted) return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });

      // Closing the camera without taking a photo isn't an error. Keep whatever photo was there.
      if (!result.canceled) {
        onChange(result.assets[0].uri);
      }
    } catch (error) {
      // For example, an Android emulator with its camera turned off.
      setErrorMessage(`The camera couldn't open: ${error.message}`);
    }
  }

  // The system photo picker runs outside the app and only gives the app the photo the user picks,
  // so it doesn't need a permission request, and it works even when camera access is blocked.
  async function choosePhoto() {
    setErrorMessage('');

    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });

    if (!result.canceled) {
      onChange(result.assets[0].uri);
    }
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      {uri ? (
        <Image source={{ uri }} style={styles.preview} />
      ) : (
        <View style={[styles.preview, styles.empty]}>
          <Text style={styles.emptyText}>No photo yet</Text>
        </View>
      )}

      {access === 'can-ask' && permission.status === 'denied' && (
        <Text style={styles.notice}>Camera access was denied. Take photo will ask again.</Text>
      )}

      {access === 'blocked' && (
        <Text style={styles.notice}>Camera access is turned off for this app. Turn it on in Settings to take a photo.</Text>
      )}

      <View style={styles.row}>
        {access === 'blocked' ? (
          <Pressable style={styles.button} onPress={() => Linking.openSettings()}>
            <Text style={styles.buttonLabel}>Open Settings</Text>
          </Pressable>
        ) : (
          <Pressable
            style={[styles.button, access === 'checking' && styles.buttonDisabled]}
            onPress={takePhoto}
            disabled={access === 'checking'}
          >
            <Text style={styles.buttonLabel}>{uri ? 'Retake photo' : 'Take photo'}</Text>
          </Pressable>
        )}

        <Pressable style={styles.secondaryButton} onPress={choosePhoto}>
          <Text style={styles.secondaryButtonLabel}>Choose from library</Text>
        </Pressable>

        {uri && (
          <Pressable style={styles.secondaryButton} onPress={() => onChange(null)}>
            <Text style={styles.secondaryButtonLabel}>Remove</Text>
          </Pressable>
        )}
      </View>

      {errorMessage !== '' && <Text style={styles.errorText}>{errorMessage}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  preview: { width: '100%', maxWidth: 360, aspectRatio: 4 / 3, borderRadius: 12, backgroundColor: '#ece2d1' },
  empty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#d2c4b5', borderStyle: 'dashed' },
  emptyText: { fontSize: 14, color: '#8a7666' },
  notice: { padding: 12, borderRadius: 12, fontSize: 14, color: '#4d3214', backgroundColor: '#ece2d1' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  button: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#8c5d35' },
  buttonDisabled: { opacity: 0.5 },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: '#fffdfb' },
  secondaryButton: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#ece2d1' },
  secondaryButtonLabel: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  errorText: { fontSize: 13, color: '#b4533a' },
});
```

</details>

### Explain before the system asks

On iOS, the first "Don't allow" is final. Look up **permission priming**.

- **Trigger it:** reinstall the app, and press Take photo. The system prompt appears straight away, with no explanation from the app
- **Your solution:** the first time, Take photo shows the app's own explanation, with Continue and Not now buttons. Continue shows the system prompt. Not now closes the explanation without asking, so the system prompt is still available later
- **Hint:** only explain when `permission.status === 'undetermined'`. Keep an `isExplaining` state, and only call `takePhoto` from Continue

<details>
<summary>Solution</summary>

`src/components/PhotoField.js`:

```js
import { useEffect, useState } from 'react';
import { AppState, Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Device from 'expo-device';
import * as ImagePicker from 'expo-image-picker';

// What the app can do about camera access right now.
function getCameraAccess(permission) {
  if (permission === null) return 'checking'; // the hook hasn't read the permission yet
  if (permission.granted) return 'granted';
  if (permission.canAskAgain) return 'can-ask'; // never asked, or denied but the system will ask again
  return 'blocked'; // denied, and only the Settings app can change it
}

// A photo taken with the camera, with a preview.
// The screen that uses it keeps the photo's URI in its own state, the same way it keeps a TextInput's value.
export function PhotoField({ label, uri, onChange }) {
  // Reads the camera permission when the component mounts, and updates it after each request.
  const [permission, requestPermission, getPermission] = ImagePicker.useCameraPermissions();
  const [errorMessage, setErrorMessage] = useState('');
  // True while the app explains why it wants the camera, before the system asks for the first time.
  const [isExplaining, setIsExplaining] = useState(false);
  const access = getCameraAccess(permission);

  // The user can change the permission in Settings while the app is in the background.
  // The hook only reads it once, so read it again whenever the app comes back to the foreground.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        getPermission();
      }
    });

    return () => subscription.remove();
  }, [getPermission]);

  function handleTakePhotoPress() {
    // The system only asks once on iOS, so make sure the user knows why before it does.
    if (permission.status === 'undetermined') {
      setIsExplaining(true);
      return;
    }

    takePhoto();
  }

  function handleContinue() {
    setIsExplaining(false);
    takePhoto();
  }

  async function takePhoto() {
    setErrorMessage('');

    // The iOS Simulator has no camera, and opening it there can crash the app instead of throwing an error.
    if (Platform.OS === 'ios' && !Device.isDevice) {
      setErrorMessage('The iOS Simulator has no camera. Test the camera on a phone or the Android emulator.');
      return;
    }

    if (access === 'can-ask') {
      const response = await requestPermission();
      // If the user said no, the hook has the new permission, and the screen shows what to do next.
      if (!response.granted) return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });

      // Closing the camera without taking a photo isn't an error. Keep whatever photo was there.
      if (!result.canceled) {
        onChange(result.assets[0].uri);
      }
    } catch (error) {
      // For example, an Android emulator with its camera turned off.
      setErrorMessage(`The camera couldn't open: ${error.message}`);
    }
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      {uri ? (
        <Image source={{ uri }} style={styles.preview} />
      ) : (
        <View style={[styles.preview, styles.empty]}>
          <Text style={styles.emptyText}>No photo yet</Text>
        </View>
      )}

      {access === 'can-ask' && permission.status === 'denied' && (
        <Text style={styles.notice}>Camera access was denied. Take photo will ask again.</Text>
      )}

      {isExplaining && (
        <View style={styles.explainer}>
          <Text style={styles.explainerText}>
            Study Steps uses the camera only to add a photo of your notes to a session. Your phone will ask for
            permission next.
          </Text>
          <View style={styles.row}>
            <Pressable style={styles.button} onPress={handleContinue}>
              <Text style={styles.buttonLabel}>Continue</Text>
            </Pressable>
            <Pressable style={styles.secondaryButton} onPress={() => setIsExplaining(false)}>
              <Text style={styles.secondaryButtonLabel}>Not now</Text>
            </Pressable>
          </View>
        </View>
      )}

      {access === 'blocked' && (
        <Text style={styles.notice}>Camera access is turned off for this app. Turn it on in Settings to take a photo.</Text>
      )}

      <View style={styles.row}>
        {access === 'blocked' ? (
          <Pressable style={styles.button} onPress={() => Linking.openSettings()}>
            <Text style={styles.buttonLabel}>Open Settings</Text>
          </Pressable>
        ) : (
          <Pressable
            style={[styles.button, access === 'checking' && styles.buttonDisabled]}
            onPress={handleTakePhotoPress}
            disabled={access === 'checking'}
          >
            <Text style={styles.buttonLabel}>{uri ? 'Retake photo' : 'Take photo'}</Text>
          </Pressable>
        )}

        {uri && (
          <Pressable style={styles.secondaryButton} onPress={() => onChange(null)}>
            <Text style={styles.secondaryButtonLabel}>Remove</Text>
          </Pressable>
        )}
      </View>

      {errorMessage !== '' && <Text style={styles.errorText}>{errorMessage}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  preview: { width: '100%', maxWidth: 360, aspectRatio: 4 / 3, borderRadius: 12, backgroundColor: '#ece2d1' },
  empty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#d2c4b5', borderStyle: 'dashed' },
  emptyText: { fontSize: 14, color: '#8a7666' },
  notice: { padding: 12, borderRadius: 12, fontSize: 14, color: '#4d3214', backgroundColor: '#ece2d1' },
  explainer: { gap: 10, padding: 12, borderRadius: 12, backgroundColor: '#ece2d1' },
  explainerText: { fontSize: 14, color: '#4d3214' },
  row: { flexDirection: 'row', gap: 10 },
  button: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#8c5d35' },
  buttonDisabled: { opacity: 0.5 },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: '#fffdfb' },
  secondaryButton: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#ece2d1' },
  secondaryButtonLabel: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  errorText: { fontSize: 13, color: '#b4533a' },
});
```

</details>

### Show the photo full screen

The preview is too small to read the notes in it. Look up **the React Native `Modal` component**, and what `onRequestClose` does.

- **Trigger it:** take a photo of a page of notes, and try to read it in the preview
- **Your solution:** tapping the preview shows the photo full screen on a black background. Tapping it again, or pressing Android's back button, closes it
- **Hint:** wrap the preview's `<Image>` in a `Pressable`, and keep an `isViewing` state. In the full-screen image, `resizeMode="contain"` shows the whole photo without cropping it

<details>
<summary>Solution</summary>

`src/components/PhotoField.js`:

```js
import { useEffect, useState } from 'react';
import { AppState, Image, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Device from 'expo-device';
import * as ImagePicker from 'expo-image-picker';

// What the app can do about camera access right now.
function getCameraAccess(permission) {
  if (permission === null) return 'checking'; // the hook hasn't read the permission yet
  if (permission.granted) return 'granted';
  if (permission.canAskAgain) return 'can-ask'; // never asked, or denied but the system will ask again
  return 'blocked'; // denied, and only the Settings app can change it
}

// A photo taken with the camera, with a preview.
// The screen that uses it keeps the photo's URI in its own state, the same way it keeps a TextInput's value.
export function PhotoField({ label, uri, onChange }) {
  // Reads the camera permission when the component mounts, and updates it after each request.
  const [permission, requestPermission, getPermission] = ImagePicker.useCameraPermissions();
  const [errorMessage, setErrorMessage] = useState('');
  const [isViewing, setIsViewing] = useState(false);
  const access = getCameraAccess(permission);

  // The user can change the permission in Settings while the app is in the background.
  // The hook only reads it once, so read it again whenever the app comes back to the foreground.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        getPermission();
      }
    });

    return () => subscription.remove();
  }, [getPermission]);

  async function takePhoto() {
    setErrorMessage('');

    // The iOS Simulator has no camera, and opening it there can crash the app instead of throwing an error.
    if (Platform.OS === 'ios' && !Device.isDevice) {
      setErrorMessage('The iOS Simulator has no camera. Test the camera on a phone or the Android emulator.');
      return;
    }

    if (access === 'can-ask') {
      const response = await requestPermission();
      // If the user said no, the hook has the new permission, and the screen shows what to do next.
      if (!response.granted) return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });

      // Closing the camera without taking a photo isn't an error. Keep whatever photo was there.
      if (!result.canceled) {
        onChange(result.assets[0].uri);
      }
    } catch (error) {
      // For example, an Android emulator with its camera turned off.
      setErrorMessage(`The camera couldn't open: ${error.message}`);
    }
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      {uri ? (
        <Pressable onPress={() => setIsViewing(true)} accessibilityLabel="View the photo full screen">
          <Image source={{ uri }} style={styles.preview} />
        </Pressable>
      ) : (
        <View style={[styles.preview, styles.empty]}>
          <Text style={styles.emptyText}>No photo yet</Text>
        </View>
      )}

      {access === 'can-ask' && permission.status === 'denied' && (
        <Text style={styles.notice}>Camera access was denied. Take photo will ask again.</Text>
      )}

      {access === 'blocked' && (
        <Text style={styles.notice}>Camera access is turned off for this app. Turn it on in Settings to take a photo.</Text>
      )}

      <View style={styles.row}>
        {access === 'blocked' ? (
          <Pressable style={styles.button} onPress={() => Linking.openSettings()}>
            <Text style={styles.buttonLabel}>Open Settings</Text>
          </Pressable>
        ) : (
          <Pressable
            style={[styles.button, access === 'checking' && styles.buttonDisabled]}
            onPress={takePhoto}
            disabled={access === 'checking'}
          >
            <Text style={styles.buttonLabel}>{uri ? 'Retake photo' : 'Take photo'}</Text>
          </Pressable>
        )}

        {uri && (
          <Pressable style={styles.secondaryButton} onPress={() => onChange(null)}>
            <Text style={styles.secondaryButtonLabel}>Remove</Text>
          </Pressable>
        )}
      </View>

      {errorMessage !== '' && <Text style={styles.errorText}>{errorMessage}</Text>}

      {/* onRequestClose runs when the user presses Android's back button. */}
      <Modal visible={isViewing && uri !== null} animationType="fade" onRequestClose={() => setIsViewing(false)}>
        <Pressable style={styles.viewer} onPress={() => setIsViewing(false)} accessibilityLabel="Close the photo">
          <Image source={{ uri }} style={styles.viewerImage} resizeMode="contain" />
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  preview: { width: '100%', maxWidth: 360, aspectRatio: 4 / 3, borderRadius: 12, backgroundColor: '#ece2d1' },
  empty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#d2c4b5', borderStyle: 'dashed' },
  emptyText: { fontSize: 14, color: '#8a7666' },
  notice: { padding: 12, borderRadius: 12, fontSize: 14, color: '#4d3214', backgroundColor: '#ece2d1' },
  row: { flexDirection: 'row', gap: 10 },
  button: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#8c5d35' },
  buttonDisabled: { opacity: 0.5 },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: '#fffdfb' },
  secondaryButton: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#ece2d1' },
  secondaryButtonLabel: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  viewer: { flex: 1, justifyContent: 'center', backgroundColor: '#000' },
  viewerImage: { width: '100%', height: '100%' },
  errorText: { fontSize: 13, color: '#b4533a' },
});
```

</details>

## If you're stuck

| Problem | Try |
| --- | --- |
| `Cannot find native module 'ExponentImagePicker'` | Rebuild your development build. The old build doesn't include the new native code |
| The permission prompt never appears on iOS | iOS only asks once. Delete the app and install it again |
| The app crashes on iOS when it asks for the camera | the `cameraPermission` text is missing from the build. Check `app.json`, and rebuild |
| Take photo does nothing on Android | the permission is blocked. Step 2 shows Open Settings for this state |
| The camera opens, but no photo appears | check `result.canceled`, and that you pass `result.assets[0].uri`, not `result.uri` |
| The field still says blocked after you allowed the camera in Settings | step 3: the permission is only read when the form opens |
| The app crashes on the iOS Simulator when you press Take photo | the simulator has no camera. Step 1's `Device.isDevice` check shows a message instead |
| Still stuck | Compare with the class repository's commit for that step |

## Exercise

Do one challenge, then submit a write-up of 1 to 2 pages (Markdown or PDF):

1. **The problem:** in your own words, what the challenge's term means and what problem it solves. Name one source you read
2. **Your solution:** paste the code you changed, and explain how it works
3. **Proof:** the steps you took to test it, where you tested it (browser, emulator, simulator or phone), and one screenshot of the result with a caption
4. **The permission states:** for each of the four states, say what `permission` contains, what the field shows, and how you got your device into that state
