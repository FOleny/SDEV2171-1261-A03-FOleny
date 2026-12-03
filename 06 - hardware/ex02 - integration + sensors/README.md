# Lesson 20: Sensors and Device Data

The starter app is the app as it was at the end of last class. The Save Session form can take a photo, but the photo is lost when the session is saved. 
In this lesson, you'll save the photo with the session, and add a focus check: the user puts the phone down and studies, and the accelerometer measures how much the phone moved (hello, HR?????).

Assignment 4 asks for one hardware feature connected to a record in your app. We'll walk through motion sensors in this lesson, and I've also included challenges + solutions at the bottom of this readme for microphone and pedometer (in case you'll want to pick those).


## Setup

### 1. Start the backend

It's the same backend as last class. From this lesson's folder:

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

The starter adds `expo-sensors`, a native module, and its config plugin in `app.json`. The plugin adds the iOS Motion & Fitness text that the pedometer needs:

```json
["expo-sensors", { "motionPermission": "Allow $(PRODUCT_NAME) to count your steps during study breaks." }]
```

Rebuild your development build before you use it:

```bash
npm run android:dev   # or npm run ios:dev on a Mac
```

Start the rebuild at the beginning of class, and use the browser until it's done.

### Where to test

| | Browser | Android emulator | iOS Simulator | Phone |
| --- | --- | --- | --- | --- |
| Saving the photo | yes | yes | only if you added Choose from library to `PhotoField` | yes |
| Focus check | shows the "no motion sensor" message | yes | shows the "no motion sensor" message | yes |

To move the Android emulator, open its Extended controls (the `...` button beside the emulator), then Virtual sensors. Dragging the phone image, or changing the sliders, changes the accelerometer's readings. The readings only change while you're moving it.

| Change | What you check after it |
| --- | --- |
| Save the photo with the session | the photo appears on the Plan screen after saving |
| Read the accelerometer | readings appear while the check runs, and stop when it ends |
| Turn readings into a result, and save it | the result appears on the form, and on the Plan screen after saving |

## 1. Save the photo with the session

The form keeps the photo's URI in its own state, but `saveSession` doesn't receive it.

1. In `src/context/StudyPlanContext.js`, give `saveSession` a `photoUri` parameter, and include it in the saved session
2. In `src/app/session-form.js`, pass `photoUri` to `saveSession`
3. In `src/app/plan.js`, show the photo in the saved session card when there is one. `styles.photo` is ready for it

| Test | Expected |
| --- | --- |
| Take a photo, fill in a title, and save | the Plan screen's saved session shows the photo |
| Save a session with no photo | the saved session shows no photo, and no empty box |

Commit: `2. Save the photo with the session`

<details>
<summary>Solution</summary>

In `src/context/StudyPlanContext.js`:

```js
function saveSession({ title, goal, photoUri }) {
  // The session keeps the plan as it was when it was saved.
  setSavedSession({ title, goal, photoUri, steps: selectedSteps });
}
```

In `src/app/session-form.js`:

```js
saveSession({ title: title.trim(), goal: goal.trim(), photoUri });
```

In `src/app/plan.js`, add `Image` to the `react-native` import, and below `Steps saved`:

```jsx
{savedSession.photoUri && <Image source={{ uri: savedSession.photoUri }} style={styles.photo} />}
```

</details>

## 2. Read the accelerometer

### What the accelerometer reports

Each returned accelerometer reading is an object with `x`, `y` and `z`: the force on the phone along each axis, in `g` (graviational force). 1g is the pull of Earth's gravity (9.81m/s² if u even care).

- A phone lying flat & not moving reads roughly `{ x: 0, y: 0, z: 1 }`, because gravity pulls straight down through the screen
- If you tilt it, the 1 g is shared between the axes, but the total force stays about 1 g
- If you move it, the total goes above or below 1 g

The total force is the length of the vector `(x, y, z)`, which `Math.hypot(x, y, z)` calculates. How far the total is from 1 g measures how much the phone is moving, whichever way up it is:

```js
const GRAVITY = 1; // the accelerometer reports in g, so gravity alone reads 1

function getMovement({ x, y, z }) {
  return Math.abs(Math.hypot(x, y, z) - GRAVITY); // you may feel embarrassed using this constant, but it beats a random "- 1", commented or not
}
```

### Other ways to measure movement

`getMovement` can be written in several ways. The first  is what this lesson uses. The others are worth knowing for Assignment 4.

<details>
<summary>1. <code>Math.hypot</code> and a named constant (this lesson's version)</summary>

`Math.hypot` calculates the length of a vector, which is the square root of the sum of the squares. Naming `GRAVITY` explains the `1`, which would otherwise be a magic number.

```js
const GRAVITY = 1; // the accelerometer reports in g, so gravity alone reads 1

function getMovement({ x, y, z }) {
  return Math.abs(Math.hypot(x, y, z) - GRAVITY);
}
```

</details>

<details>
<summary>2. Named steps</summary>

The same calculation, with each part named. It's longer, but each line says what it calculates.

```js
function getMovement({ x, y, z }) {
  const totalForce = Math.hypot(x, y, z);
  const forceFromMovement = totalForce - GRAVITY;
  return Math.abs(forceFromMovement);
}
```

</details>

<details>
<summary>3. Let the operating system remove gravity, with <code>DeviceMotion</code></summary>

`DeviceMotion`, also from `expo-sensors`, reports `acceleration` with gravity already removed, so the total is the movement:

```js
import { DeviceMotion } from 'expo-sensors';

function getMovement({ acceleration }) {
  return Math.hypot(acceleration.x, acceleration.y, acceleration.z);
}

const subscription = DeviceMotion.addListener((data) => {
  // some Android devices can't separate out gravity, and report acceleration as null.
  if (data.acceleration === null) return;
  const movement = getMovement(data);
});
```

This changes more than the function:

- `acceleration` is in m/s², not g, so the thresholds change. 1g is about 9.81 m/s²
- some Android devices report `acceleration` as `null`, so we write a fallback for deriving vectors, e.g. via the accelerometer
- on iOS, `DeviceMotion` uses the Motion & Fitness permission, so request it with `DeviceMotion.requestPermissionsAsync()` first. The starter's `app.json` already has the permission text

</details>

<details>
<summary>4. Measure how much the total changes</summary>

Instead of comparing each reading to 1 g, keep each reading's total force, and measure how much the totals vary over the whole sample. The measure of that is the **standard deviation**. A phone whose sensor reads 0.98 g at rest still gives ~0, because the total doesn't change while it's still.

```js
// For each reading, keep the total force instead of the movement
function getTotalForce({ x, y, z }) {
  return Math.hypot(x, y, z);
}

// At the end of the sample: how far the totals are from their own average
function getStandardDeviation(values) {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}
```

The calculation moves from each reading to the end of the sample, and the thresholds change, so test them again on a device.

</details>

### Subscriptions

A camera call returns one result. A sensor sends readings until you tell it to stop:

```js
Accelerometer.setUpdateInterval(100); // one reading every 100 ms

const subscription = Accelerometer.addListener((reading) => {
  // runs every time a new reading arrives
});

subscription.remove(); // stops the readings
```

The sensor keeps running until every subscription is removed, even after the user leaves the screen. Every subscription your code starts has to be removed by your code.

### 2.1 Create the field, with hard-coded availability

Create `src/components/MovementCheck.js`. Start with the constants, `getMovement`, and a component that only shows whether there's a sensor. Hard-code `isAvailable` for now.

<details>
<summary>Code for this step</summary>

```js
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

const SAMPLE_SECONDS = 15;
const READINGS_PER_SECOND = 10;
const GRAVITY = 1; // the accelerometer reports in g, so gravity alone reads 1

function getMovement({ x, y, z }) {
  return Math.abs(Math.hypot(x, y, z) - GRAVITY);
}

export function MovementCheck({ label }) {
  const [isAvailable, setIsAvailable] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      {isAvailable === null && <Text style={styles.body}>Checking for a motion sensor...</Text>}

      {isAvailable === false && (
        <Text style={styles.notice}>
          This device has no motion sensor, so the focus check can't run here. You can still save the session.
        </Text>
      )}
    </View>
  );
}
```

Copy the `styles` from the solution at the end of this stage. They include the styles later steps use.

</details>

### 2.2 Add the field to the form

In `src/app/session-form.js`, import `MovementCheck` and render it below the photo field. The browser shows the "no motion sensor" message. Change the hard-coded value to `true`, and the message disappears.

<details>
<summary>Code for this step</summary>

```js
import { MovementCheck } from '../components/MovementCheck';
```

```jsx
<MovementCheck label="Focus check (optional)" />
```

</details>

### 2.3 Check for a real sensor

Start `isAvailable` as `null`, which means "still checking", and ask `Accelerometer.isAvailableAsync()` once, when the component mounts.

The web needs a special case. In a desktop browser, `expo-sensors` reports that an accelerometer is available, but throws `this._nativeModule.addListener is not a function` when you subscribe to it. Treat the web as having no sensor.

<details>
<summary>Code for this step</summary>

Add `useEffect` to the `react` import, `Platform` to the `react-native` import, and:

```js
import { Accelerometer } from 'expo-sensors';
```

```js
const [isAvailable, setIsAvailable] = useState(null); // null until the availability check finishes

useEffect(() => {
  // In a browser, expo-sensors can report an accelerometer that it can't listen to, so don't use it there.
  if (Platform.OS === 'web') {
    setIsAvailable(false);
  } else {
    Accelerometer.isAvailableAsync().then(setIsAvailable);
  }
}, []);
```

</details>

### 2.4 Keep the sample's data in refs

A sample needs three values that the screen never shows: the list of readings, the subscription, and the timer that ends the sample. Keep them in refs.

A ref keeps its value between renders, and changing it doesn't re-render the component. 

There's a second reason to use one here, too: The timer that ends the sample is created *when the sample starts*, so the function it calls sees the values from that render. 

If the readings were in state, it would see the empty list from the start of the sample. A ref, however, would always hold the current list.

The screen does show how many readings have arrived, and the latest one, so those two use state.

<details>
<summary>Code for this step</summary>

Add `useRef` to the `react` import:

```js
const [isSampling, setIsSampling] = useState(false);
const [readingCount, setReadingCount] = useState(0);
const [latestMovement, setLatestMovement] = useState(null);
const [errorMessage, setErrorMessage] = useState('');

// The screen doesn't display these values, so they're kept in refs instead of state.
// A ref keeps its value between renders, and changing it doesn't re-render the component.
const readings = useRef([]);
const subscription = useRef(null);
const timer = useRef(null);
```

</details>

### 2.5 Start a sample

Write `startSample`. It clears the last sample, sets the update interval, subscribes, and starts a timer that ends the sample after 15 seconds. Each reading is turned into a movement value with `getMovement`, added to `readings`, and shown.

Add a Start focus check button that calls it, shown when there's a sensor and no sample is running.

<details>
<summary>Code for this step</summary>

```js
function startSample() {
  setErrorMessage('');
  setReadingCount(0);
  setLatestMovement(null);
  readings.current = [];

  Accelerometer.setUpdateInterval(1000 / READINGS_PER_SECOND);
  subscription.current = Accelerometer.addListener((reading) => {
    const movement = getMovement(reading);
    readings.current.push(movement);
    setReadingCount(readings.current.length);
    setLatestMovement(movement);
  });

  timer.current = setTimeout(finishSample, SAMPLE_SECONDS * 1000);
  setIsSampling(true);
}
```

`finishSample` is written in step 2.7, so test the sample after that step. Add `Pressable` to the `react-native` import, and below the "no motion sensor" message:

```jsx
{isAvailable && !isSampling && (
  <>
    <Text style={styles.body}>
      Start the check, put your phone down, and study. It measures how much the phone moves for{' '}
      {SAMPLE_SECONDS} seconds.
    </Text>
    {readingCount > 0 && <Text style={styles.reading}>Collected {readingCount} readings.</Text>}
    <View style={styles.row}>
      <Pressable style={styles.button} onPress={startSample}>
        <Text style={styles.buttonLabel}>Start focus check</Text>
      </Pressable>
    </View>
  </>
)}
```

</details>

### 2.6 Show the sample while it runs

While `isSampling` is `true`, show the number of readings, the latest movement, and a Stop early button.

<details>
<summary>Code for this step</summary>

```jsx
{isAvailable && isSampling && (
  <>
    <Text style={styles.body}>
      Measuring for {SAMPLE_SECONDS} seconds. Put your phone down and keep studying.
    </Text>
    <Text style={styles.reading}>
      {readingCount} readings
      {latestMovement !== null && `, latest movement ${latestMovement.toFixed(3)} g`}
    </Text>
    <View style={styles.row}>
      <Pressable style={styles.secondaryButton} onPress={finishSample}>
        <Text style={styles.secondaryButtonLabel}>Stop early</Text>
      </Pressable>
    </View>
  </>
)}
```

Below everything else in the field:

```jsx
{errorMessage !== '' && <Text style={styles.errorText}>{errorMessage}</Text>}
```

</details>

### 2.7 End the sample

A sample ends in two ways: the timer runs out, or the user presses Stop early. Both call `finishSample`, which stops the sensor and the timer.

Stopping is its own function, `stopListening`, because the next step needs it too. If no readings arrived, for example because the sensor stopped responding, show an error instead of a result.

<details>
<summary>Code for this step</summary>

```js
function stopListening() {
  subscription.current?.remove();
  subscription.current = null;
  clearTimeout(timer.current);
}

// Runs when the time is up, or when the user presses Stop early.
function finishSample() {
  stopListening();
  setIsSampling(false);

  if (readings.current.length === 0) {
    setErrorMessage('No readings arrived from the motion sensor, so there is no result.');
  }
}
```

</details>

### 2.8 Stop the sensor when the screen closes

If the user goes back to the Plan screen during a sample, the component unmounts, but the subscription and the timer keep running. An effect's cleanup function runs when the component unmounts, so return `stopListening` from the effect you wrote in step 2.3.

<details>
<summary>Code for this step</summary>

In the effect from step 2.3, after the `if`/`else`:

```js
// If the user leaves the screen during a sample, stop listening to the sensor.
return () => stopListening();
```

</details>

### Test

| Test | Expected |
| --- | --- |
| Browser | `This device has no motion sensor, so the focus check can't run here.` The rest of the form still works |
| Emulator or phone: Start focus check | the number of readings goes up about 10 times a second |
| Move the phone, or move the emulator in Virtual sensors | the latest movement goes up |
| Stop early | the readings stop, and `Collected N readings.` appears |
| Start a check, then go back to the Plan screen before it ends | no errors, and no result appears later |

Commit: `3. Read the accelerometer during a focus check`

<details>
<summary>Solution</summary>

`src/components/MovementCheck.js`:

```js
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Accelerometer } from 'expo-sensors';

const SAMPLE_SECONDS = 15;
const READINGS_PER_SECOND = 10;
const GRAVITY = 1; // the accelerometer reports in g, so gravity alone reads 1

// How far one reading is from the pull of gravity alone, in g.
// Math.hypot(x, y, z) is the total force on the phone, the length of the vector (x, y, z).
// A phone lying still measures a total of about 1 g whichever way up it is, so this is close to 0 when it's still.
function getMovement({ x, y, z }) {
  return Math.abs(Math.hypot(x, y, z) - GRAVITY);
}

// A focus check: the user puts the phone down and studies, and the accelerometer measures how much it moves.
export function MovementCheck({ label }) {
  const [isAvailable, setIsAvailable] = useState(null); // null until the availability check finishes
  const [isSampling, setIsSampling] = useState(false);
  const [readingCount, setReadingCount] = useState(0);
  const [latestMovement, setLatestMovement] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  // The screen doesn't display these values, so they're kept in refs instead of state.
  // A ref keeps its value between renders, and changing it doesn't re-render the component.
  const readings = useRef([]);
  const subscription = useRef(null);
  const timer = useRef(null);

  useEffect(() => {
    // In a browser, expo-sensors can report an accelerometer that it can't listen to, so don't use it there.
    if (Platform.OS === 'web') {
      setIsAvailable(false);
    } else {
      Accelerometer.isAvailableAsync().then(setIsAvailable);
    }

    // If the user leaves the screen during a sample, stop listening to the sensor.
    return () => stopListening();
  }, []);

  function stopListening() {
    subscription.current?.remove();
    subscription.current = null;
    clearTimeout(timer.current);
  }

  function startSample() {
    setErrorMessage('');
    setReadingCount(0);
    setLatestMovement(null);
    readings.current = [];

    Accelerometer.setUpdateInterval(1000 / READINGS_PER_SECOND);
    subscription.current = Accelerometer.addListener((reading) => {
      const movement = getMovement(reading);
      readings.current.push(movement);
      setReadingCount(readings.current.length);
      setLatestMovement(movement);
    });

    timer.current = setTimeout(finishSample, SAMPLE_SECONDS * 1000);
    setIsSampling(true);
  }

  // Runs when the time is up, or when the user presses Stop early.
  function finishSample() {
    stopListening();
    setIsSampling(false);

    if (readings.current.length === 0) {
      setErrorMessage('No readings arrived from the motion sensor, so there is no result.');
    }
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      {isAvailable === null && <Text style={styles.body}>Checking for a motion sensor...</Text>}

      {isAvailable === false && (
        <Text style={styles.notice}>
          This device has no motion sensor, so the focus check can't run here. You can still save the session.
        </Text>
      )}

      {isAvailable && isSampling && (
        <>
          <Text style={styles.body}>
            Measuring for {SAMPLE_SECONDS} seconds. Put your phone down and keep studying.
          </Text>
          <Text style={styles.reading}>
            {readingCount} readings
            {latestMovement !== null && `, latest movement ${latestMovement.toFixed(3)} g`}
          </Text>
          <View style={styles.row}>
            <Pressable style={styles.secondaryButton} onPress={finishSample}>
              <Text style={styles.secondaryButtonLabel}>Stop early</Text>
            </Pressable>
          </View>
        </>
      )}

      {isAvailable && !isSampling && (
        <>
          <Text style={styles.body}>
            Start the check, put your phone down, and study. It measures how much the phone moves for{' '}
            {SAMPLE_SECONDS} seconds.
          </Text>
          {readingCount > 0 && <Text style={styles.reading}>Collected {readingCount} readings.</Text>}
          <View style={styles.row}>
            <Pressable style={styles.button} onPress={startSample}>
              <Text style={styles.buttonLabel}>Start focus check</Text>
            </Pressable>
          </View>
        </>
      )}

      {errorMessage !== '' && <Text style={styles.errorText}>{errorMessage}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  body: { fontSize: 14, color: '#5d554d' },
  reading: { fontSize: 14, fontVariant: ['tabular-nums'], color: '#2d2620' },
  result: { padding: 12, borderRadius: 12, fontSize: 15, fontWeight: '700', color: '#2d2620', backgroundColor: '#d9e6d6' },
  notice: { padding: 12, borderRadius: 12, fontSize: 14, color: '#4d3214', backgroundColor: '#ece2d1' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  button: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#8c5d35' },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: '#fffdfb' },
  secondaryButton: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#ece2d1' },
  secondaryButtonLabel: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  errorText: { fontSize: 13, color: '#b4533a' },
});
```

In `src/app/session-form.js`:

```js
import { MovementCheck } from '../components/MovementCheck';
```

and below the photo field:

```jsx
<MovementCheck label="Focus check (optional)" />
```

</details>

## 3. Turn the readings into a result, and save it

A list of numbers doesn't mean anything to the user. This stage averages the movement, turns the average into a label, and saves it with the session, the same way stage 1 saved the photo.

| Average movement | Label |
| --- | --- |
| under 0.03 g | Still |
| 0.03 g to 0.15 g | Some movement |
| 0.15 g or more | Lots of movement |

These thresholds are a starting point. Test them on your own device, and adjust them if they don't match what you see.

### 3.1 Classify an average

Add `classifyMovement` above the component. It takes an average movement and returns a label.

<details>
<summary>Code for this step</summary>

```js
// These thresholds are a starting point. Test them on your own device, and adjust them.
function classifyMovement(averageMovement) {
  if (averageMovement < 0.03) return 'Still';
  if (averageMovement < 0.15) return 'Some movement';
  return 'Lots of movement';
}
```

</details>

### 3.2 Give the field a result, with a hard-coded value

Like `PhotoField`, `MovementCheck` becomes a controlled component. The form keeps the result in its state, and passes it in as `result`. `MovementCheck` calls `onChange` with a new result, or with `null` to remove it.

Show the result when there is one, with Check again and Remove buttons. To check this before any real result exists, start the form's state with a hard-coded result, then put `null` back.

<details>
<summary>Code for this step</summary>

In `src/app/session-form.js`:

```js
const [focusCheck, setFocusCheck] = useState({ level: 'Still', averageMovement: 0.012, seconds: 15 });
```

```jsx
<MovementCheck label="Focus check (optional)" result={focusCheck} onChange={setFocusCheck} />
```

In `MovementCheck.js`, change the component's props:

```js
export function MovementCheck({ label, result, onChange }) {
```

and replace the block for `isAvailable && !isSampling`:

```jsx
{isAvailable && !isSampling && (
  <>
    {result ? (
      <Text style={styles.result}>
        {result.level}: average movement {result.averageMovement.toFixed(3)} g over {result.seconds} seconds
      </Text>
    ) : (
      <Text style={styles.body}>
        Start the check, put your phone down, and study. It measures how much the phone moves for{' '}
        {SAMPLE_SECONDS} seconds.
      </Text>
    )}
    <View style={styles.row}>
      <Pressable style={styles.button} onPress={startSample}>
        <Text style={styles.buttonLabel}>{result ? 'Check again' : 'Start focus check'}</Text>
      </Pressable>
      {result && (
        <Pressable style={styles.secondaryButton} onPress={() => onChange(null)}>
          <Text style={styles.secondaryButtonLabel}>Remove</Text>
        </Pressable>
      )}
    </View>
  </>
)}
```

The hard-coded result shows, and Remove clears it. Then change the form's state back:

```js
const [focusCheck, setFocusCheck] = useState(null);
```

</details>

### 3.3 Calculate the result

At the end of a sample, average the readings, classify the average, and work out how many seconds the sample ran, which is less than 15 after Stop early. Then pass the result to `onChange`. Record when the sample started in another ref.

<details>
<summary>Code for this step</summary>

Below the other refs:

```js
const startedAt = useRef(0);
```

In `startSample`, after `readings.current = [];`:

```js
startedAt.current = Date.now();
```

Replace `finishSample`:

```js
// Runs when the time is up, or when the user presses Stop early.
function finishSample() {
  stopListening();
  setIsSampling(false);

  const values = readings.current;
  if (values.length === 0) {
    setErrorMessage('No readings arrived from the motion sensor, so there is no result.');
    return;
  }

  const averageMovement = values.reduce((sum, value) => sum + value, 0) / values.length;
  const seconds = Math.round((Date.now() - startedAt.current) / 1000);

  onChange({ level: classifyMovement(averageMovement), averageMovement, seconds });
}
```

The check for zero readings comes before the division, so a silent sensor gives a message instead of `NaN`.

</details>

### 3.4 Save the result with the session

Pass `focusCheck` to `saveSession`, and save it in `StudyPlanContext.js`, the same way as `photoUri` in stage 1.

<details>
<summary>Code for this step</summary>

In `src/app/session-form.js`:

```js
saveSession({ title: title.trim(), goal: goal.trim(), photoUri, focusCheck });
```

In `src/context/StudyPlanContext.js`:

```js
function saveSession({ title, goal, photoUri, focusCheck }) {
  // The session keeps the plan as it was when it was saved.
  setSavedSession({ title, goal, photoUri, focusCheck, steps: selectedSteps });
}
```

</details>

### 3.5 Show the result on the Plan screen

In `src/app/plan.js`, show the focus check in the saved session card, above the photo.

<details>
<summary>Code for this step</summary>

```jsx
{savedSession.focusCheck && (
  <Text style={styles.cardBody}>
    Focus check: {savedSession.focusCheck.level} ({savedSession.focusCheck.averageMovement.toFixed(3)} g
    average over {savedSession.focusCheck.seconds} seconds)
  </Text>
)}
```

</details>

### Test

| Test (emulator or phone) | Expected |
| --- | --- |
| Start a check, and leave the phone on the desk | after 15 seconds, `Still` and a small average |
| Start a check, and move the phone around, then Stop early | `Lots of movement`, and the number of seconds it ran |
| Remove | the result is gone |
| Run a check, fill in a title, and save | the Plan screen shows `Focus check:` with the label, the average and the seconds |
| Browser: save a session | the Plan screen shows no focus check |

Commit: `4. Save a focus check result with the session`

<details>
<summary>Solution</summary>

`src/components/MovementCheck.js`:

```js
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Accelerometer } from 'expo-sensors';

const SAMPLE_SECONDS = 15;
const READINGS_PER_SECOND = 10;
const GRAVITY = 1; // the accelerometer reports in g, so gravity alone reads 1

// How far one reading is from the pull of gravity alone, in g.
// Math.hypot(x, y, z) is the total force on the phone, the length of the vector (x, y, z).
// A phone lying still measures a total of about 1 g whichever way up it is, so this is close to 0 when it's still.
function getMovement({ x, y, z }) {
  return Math.abs(Math.hypot(x, y, z) - GRAVITY);
}

// These thresholds are a starting point. Test them on your own device, and adjust them.
function classifyMovement(averageMovement) {
  if (averageMovement < 0.03) return 'Still';
  if (averageMovement < 0.15) return 'Some movement';
  return 'Lots of movement';
}

// A focus check: the user puts the phone down and studies, and the accelerometer measures how much it moves.
// The screen that uses it keeps the result in its own state, the same way it keeps the photo's URI.
export function MovementCheck({ label, result, onChange }) {
  const [isAvailable, setIsAvailable] = useState(null); // null until the availability check finishes
  const [isSampling, setIsSampling] = useState(false);
  const [readingCount, setReadingCount] = useState(0);
  const [latestMovement, setLatestMovement] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  // The screen doesn't display these values, so they're kept in refs instead of state.
  // A ref keeps its value between renders, and changing it doesn't re-render the component.
  const readings = useRef([]);
  const startedAt = useRef(0);
  const subscription = useRef(null);
  const timer = useRef(null);

  useEffect(() => {
    // In a browser, expo-sensors can report an accelerometer that it can't listen to, so don't use it there.
    if (Platform.OS === 'web') {
      setIsAvailable(false);
    } else {
      Accelerometer.isAvailableAsync().then(setIsAvailable);
    }

    // If the user leaves the screen during a sample, stop listening to the sensor.
    return () => stopListening();
  }, []);

  function stopListening() {
    subscription.current?.remove();
    subscription.current = null;
    clearTimeout(timer.current);
  }

  function startSample() {
    setErrorMessage('');
    setReadingCount(0);
    setLatestMovement(null);
    readings.current = [];
    startedAt.current = Date.now();

    Accelerometer.setUpdateInterval(1000 / READINGS_PER_SECOND);
    subscription.current = Accelerometer.addListener((reading) => {
      const movement = getMovement(reading);
      readings.current.push(movement);
      setReadingCount(readings.current.length);
      setLatestMovement(movement);
    });

    timer.current = setTimeout(finishSample, SAMPLE_SECONDS * 1000);
    setIsSampling(true);
  }

  // Runs when the time is up, or when the user presses Stop early.
  function finishSample() {
    stopListening();
    setIsSampling(false);

    const values = readings.current;
    if (values.length === 0) {
      setErrorMessage('No readings arrived from the motion sensor, so there is no result.');
      return;
    }

    const averageMovement = values.reduce((sum, value) => sum + value, 0) / values.length;
    const seconds = Math.round((Date.now() - startedAt.current) / 1000);

    onChange({ level: classifyMovement(averageMovement), averageMovement, seconds });
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      {isAvailable === null && <Text style={styles.body}>Checking for a motion sensor...</Text>}

      {isAvailable === false && (
        <Text style={styles.notice}>
          This device has no motion sensor, so the focus check can't run here. You can still save the session.
        </Text>
      )}

      {isAvailable && isSampling && (
        <>
          <Text style={styles.body}>
            Measuring for {SAMPLE_SECONDS} seconds. Put your phone down and keep studying.
          </Text>
          <Text style={styles.reading}>
            {readingCount} readings
            {latestMovement !== null && `, latest movement ${latestMovement.toFixed(3)} g`}
          </Text>
          <View style={styles.row}>
            <Pressable style={styles.secondaryButton} onPress={finishSample}>
              <Text style={styles.secondaryButtonLabel}>Stop early</Text>
            </Pressable>
          </View>
        </>
      )}

      {isAvailable && !isSampling && (
        <>
          {result ? (
            <Text style={styles.result}>
              {result.level}: average movement {result.averageMovement.toFixed(3)} g over {result.seconds} seconds
            </Text>
          ) : (
            <Text style={styles.body}>
              Start the check, put your phone down, and study. It measures how much the phone moves for{' '}
              {SAMPLE_SECONDS} seconds.
            </Text>
          )}
          <View style={styles.row}>
            <Pressable style={styles.button} onPress={startSample}>
              <Text style={styles.buttonLabel}>{result ? 'Check again' : 'Start focus check'}</Text>
            </Pressable>
            {result && (
              <Pressable style={styles.secondaryButton} onPress={() => onChange(null)}>
                <Text style={styles.secondaryButtonLabel}>Remove</Text>
              </Pressable>
            )}
          </View>
        </>
      )}

      {errorMessage !== '' && <Text style={styles.errorText}>{errorMessage}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  body: { fontSize: 14, color: '#5d554d' },
  reading: { fontSize: 14, fontVariant: ['tabular-nums'], color: '#2d2620' },
  result: { padding: 12, borderRadius: 12, fontSize: 15, fontWeight: '700', color: '#2d2620', backgroundColor: '#d9e6d6' },
  notice: { padding: 12, borderRadius: 12, fontSize: 14, color: '#4d3214', backgroundColor: '#ece2d1' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  button: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#8c5d35' },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: '#fffdfb' },
  secondaryButton: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#ece2d1' },
  secondaryButtonLabel: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  errorText: { fontSize: 13, color: '#b4533a' },
});
```

`src/app/session-form.js`:

```js
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useStudyPlan } from '../context/StudyPlanContext';
import { FormField } from '../components/FormField';
import { MovementCheck } from '../components/MovementCheck';
import { PhotoField } from '../components/PhotoField';

// Returns one message per problem. An empty object means the draft is valid.
function validateSession({ title, steps }) {
  const errors = {};

  if (title.trim() === '') {
    errors.title = 'Give the session a title.';
  }

  if (steps.length === 0) {
    errors.steps = 'Add at least one step to your plan before saving.';
  }

  return errors;
}

export default function SessionFormScreen() {
  const router = useRouter();
  const { selectedSteps, saveSession } = useStudyPlan();
  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState('');
  const [photoUri, setPhotoUri] = useState(null);
  const [focusCheck, setFocusCheck] = useState(null);
  const [hasTriedToSave, setHasTriedToSave] = useState(false);

  // Errors are worked out from the draft on every render, so they're never out of date.
  const errors = validateSession({ title, steps: selectedSteps });
  const isValid = Object.keys(errors).length === 0;

  // Don't show errors before the first save attempt.
  const titleError = hasTriedToSave ? errors.title : undefined;
  const stepsError = hasTriedToSave ? errors.steps : undefined;

  function handleSave() {
    setHasTriedToSave(true);
    if (!isValid) return;

    saveSession({ title: title.trim(), goal: goal.trim(), photoUri, focusCheck });
    router.back();
  }

  return (
    <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <Text style={styles.intro}>Steps in this session: {selectedSteps.length}</Text>

      <FormField
        label="Title"
        value={title}
        onChangeText={setTitle}
        placeholder="Week 3 lab prep"
        maxLength={40}
        error={titleError}
      />

      <FormField
        label="Goal (optional)"
        value={goal}
        onChangeText={setGoal}
        placeholder="What should this session get done?"
        multiline
        style={styles.multiline}
      />

      <PhotoField label="Photo of your notes (optional)" uri={photoUri} onChange={setPhotoUri} />

      <MovementCheck label="Focus check (optional)" result={focusCheck} onChange={setFocusCheck} />

      {stepsError && <Text style={styles.formError}>{stepsError}</Text>}

      <Pressable style={styles.button} onPress={handleSave}>
        <Text style={styles.buttonLabel}>Save session</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flexGrow: 1, gap: 16, padding: 24, backgroundColor: '#f5efe7' },
  intro: { fontSize: 15, color: '#5d554d' },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  formError: { padding: 12, borderRadius: 12, fontSize: 14, color: '#7a2e1c', backgroundColor: '#fff4f1' },
  button: { alignSelf: 'flex-start', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#8c5d35' },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: '#fffdfb' },
});
```

`src/app/plan.js`:

```js
import { useRouter } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useStudyPlan } from '../context/StudyPlanContext';

export default function PlanScreen() {
  const router = useRouter();
  const { selectedSteps: planSteps, removeStep, savedSession } = useStudyPlan();

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      {savedSession ? (
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Saved session</Text>
          <Text style={styles.cardTitle}>{savedSession.title}</Text>
          {savedSession.goal !== '' && <Text style={styles.cardBody}>{savedSession.goal}</Text>}
          <Text style={styles.cardBody}>Steps saved: {savedSession.steps.length}</Text>
          {savedSession.focusCheck && (
            <Text style={styles.cardBody}>
              Focus check: {savedSession.focusCheck.level} ({savedSession.focusCheck.averageMovement.toFixed(3)} g
              average over {savedSession.focusCheck.seconds} seconds)
            </Text>
          )}
          {savedSession.photoUri && <Image source={{ uri: savedSession.photoUri }} style={styles.photo} />}
        </View>
      ) : (
        <Text style={styles.empty}>No saved session yet.</Text>
      )}

      <Text style={styles.count}>{planSteps.length} in your plan</Text>

      {planSteps.length === 0 && <Text style={styles.empty}>Your plan is empty. Add steps on the Study Steps screen.</Text>}

      {planSteps.map((step) => (
        <View key={step.id} style={styles.row}>
          <Text style={styles.rowLabel}>{step.label}</Text>
          <Pressable style={styles.removeChip} onPress={() => removeStep(step.id)}>
            <Text style={styles.chipLabel}>Remove</Text>
          </Pressable>
        </View>
      ))}

      <Pressable style={styles.button} onPress={() => router.push('/session-form')}>
        <Text style={styles.buttonLabel}>Save as session</Text>
      </Pressable>

      <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
        <Text style={styles.secondaryButtonLabel}>Go back</Text>
      </Pressable>
    </ScrollView>
  );
}

// Includes styles that later steps use (button, card, photo), so the commits only change logic and JSX.
const styles = StyleSheet.create({
  screen: { flexGrow: 1, gap: 16, padding: 24, backgroundColor: '#f5efe7' },
  count: { fontSize: 22, fontWeight: '800', color: '#1f1b18' },
  empty: { fontSize: 15, color: '#5d554d' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowLabel: { flex: 1, fontSize: 15, color: '#2d2620' },
  removeChip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, backgroundColor: '#d9e6d6' },
  chipLabel: { fontSize: 12, fontWeight: '700', color: '#2d2620' },
  card: { padding: 18, gap: 6, borderWidth: 1, borderColor: '#d7cec4', borderRadius: 16, backgroundColor: '#fff8f2' },
  cardLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', color: '#8c5d35' },
  cardTitle: { fontSize: 17, fontWeight: '800', color: '#2d2620' },
  cardBody: { fontSize: 15, color: '#5d554d' },
  photo: { width: '100%', maxWidth: 360, aspectRatio: 4 / 3, marginTop: 6, borderRadius: 12, backgroundColor: '#ece2d1' },
  button: { alignSelf: 'flex-start', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#8c5d35' },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: '#fffdfb' },
  secondaryButton: { alignSelf: 'flex-start', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#ece2d1' },
  secondaryButtonLabel: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
});
```

`src/context/StudyPlanContext.js`:

```js
import { createContext, useContext, useState } from 'react';

const StudyPlanContext = createContext(null);

export function StudyPlanProvider({ children }) {
  const [selectedSteps, setSelectedSteps] = useState([]);
  const [savedSession, setSavedSession] = useState(null);

  function toggleStep(step) {
    setSelectedSteps((currentSteps) => {
      const alreadySelected = currentSteps.some((entry) => entry.id === step.id);

      if (alreadySelected) {
        return currentSteps.filter((entry) => entry.id !== step.id);
      }

      return [...currentSteps, step];
    });
  }

  function removeStep(id) {
    setSelectedSteps((currentSteps) => currentSteps.filter((step) => step.id !== id));
  }

  function saveSession({ title, goal, photoUri, focusCheck }) {
    // The session keeps the plan as it was when it was saved.
    setSavedSession({ title, goal, photoUri, focusCheck, steps: selectedSteps });
  }

  const value = { selectedSteps, toggleStep, removeStep, savedSession, saveSession };

  return <StudyPlanContext value={value}>{children}</StudyPlanContext>;
}

export function useStudyPlan() {
  const context = useContext(StudyPlanContext);

  if (!context) {
    throw new Error('useStudyPlan must be used inside StudyPlanProvider');
  }

  return context;
}
```

</details>

## Testing a hardware feature

Hardware features fail in ways the rest of the app doesn't: the hardware might be missing, the user might say no, or the readings might not arrive. Test each of these on purpose, in every environment you can, and record what you saw.

Copy this table into your notes, and fill it in:

| Test | Browser | Emulator | Phone |
| --- | --- | --- | --- |
| The photo appears on the Plan screen after saving | | | |
| The focus check shows a message when there's no sensor | | | |
| A focus check with the phone still gives `Still` | | | |
| A focus check with the phone moving gives `Lots of movement` | | | |
| Leaving the screen during a check causes no errors | | | |
| The focus check result appears on the Plan screen | | | |

Write `pass`, `fail`, or `can't test here` in each cell. When something can't be tested in an environment, say why, for example "the browser has no motion sensor".

## How production apps do this

- **Batch and background work.** Fitness apps that count steps or track activity all day use the system's own records (Health Connect on Android, HealthKit on iOS) instead of keeping a sensor subscription open, which would drain the battery.
- **Sample rates.** Apps ask for the slowest rate that still answers the question. Android 12 and later require an extra permission for rates above 200 readings a second.
- **Calibrating thresholds.** Apps that classify movement test their thresholds on many devices, because sensors differ in noise and accuracy between phone models.
- **Privacy.** A microphone level check records audio to measure it. Apps that only need the level discard the recording, and say so.

## Challenges

Pick one after class. Each one names a term to look up. Read until you understand it, then implement a solution on top of your finished app, and commit it on its own.

### Count steps during a study break

This is Assignment 4's pedometer option. Look up **the Android step counter sensor**, and `Pedometer.watchStepCount` in the `expo-sensors` documentation.

- **Trigger it:** there's no way to record a break away from the desk
- **Your solution:** a `StepCount` field on the form. Start break asks for permission, then counts steps until End break. The result (steps and minutes) is saved with the session, and shown on the Plan screen. A device without a step counter shows a message, and a denied permission offers Open Settings
- **Hint:** `Pedometer.isAvailableAsync()`, then `Pedometer.requestPermissionsAsync()`, then `Pedometer.watchStepCount((update) => ...)`, where `update.steps` counts from the moment the subscription started. The browser, the iOS Simulator and most Android emulators have no step counter, so test this on a phone. The starter's `app.json` already has the iOS permission text

<details>
<summary>Solution</summary>

`src/components/StepCount.js`:

```js
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Pedometer } from 'expo-sensors';

// Counts steps during a study break, using the phone's step counter.
// The screen that uses it keeps the result in its own state, like the focus check's result.
export function StepCount({ label, result, onChange }) {
  const [isAvailable, setIsAvailable] = useState(null); // null until the availability check finishes
  const [isDenied, setIsDenied] = useState(false);
  const [isCounting, setIsCounting] = useState(false);
  const [steps, setSteps] = useState(0);

  const subscription = useRef(null);
  const startedAt = useRef(0);

  useEffect(() => {
    // The web, the iOS Simulator, and most Android emulators have no step counter.
    Pedometer.isAvailableAsync().then(setIsAvailable);

    return () => subscription.current?.remove();
  }, []);

  async function startCounting() {
    // Physical activity on Android 10 and later, and Motion & Fitness on iOS.
    const permission = await Pedometer.requestPermissionsAsync();
    if (!permission.granted) {
      setIsDenied(true);
      return;
    }

    setIsDenied(false);
    setSteps(0);
    startedAt.current = Date.now();

    // Called with the number of steps since this subscription started, each time it changes.
    // Android's step counter can report a few seconds late, so the count doesn't update with every step.
    subscription.current = Pedometer.watchStepCount((update) => setSteps(update.steps));
    setIsCounting(true);
  }

  function stopCounting() {
    subscription.current?.remove();
    subscription.current = null;
    setIsCounting(false);

    const minutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000));
    onChange({ steps, minutes });
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      {isAvailable === null && <Text style={styles.body}>Checking for a step counter...</Text>}

      {isAvailable === false && (
        <Text style={styles.notice}>This device has no step counter. You can still save the session.</Text>
      )}

      {isAvailable && isDenied && (
        <>
          <Text style={styles.notice}>
            Step counting needs Physical activity access on Android, or Motion & Fitness access on iOS. Turn it on in
            Settings to count your steps.
          </Text>
          <View style={styles.row}>
            <Pressable style={styles.button} onPress={() => Linking.openSettings()}>
              <Text style={styles.buttonLabel}>Open Settings</Text>
            </Pressable>
          </View>
        </>
      )}

      {isAvailable && isCounting && (
        <>
          <Text style={styles.reading}>{steps} steps so far</Text>
          <View style={styles.row}>
            <Pressable style={styles.button} onPress={stopCounting}>
              <Text style={styles.buttonLabel}>End break</Text>
            </Pressable>
          </View>
        </>
      )}

      {isAvailable && !isCounting && !isDenied && (
        <>
          {result ? (
            <Text style={styles.result}>
              {result.steps} steps over {result.minutes} {result.minutes === 1 ? 'minute' : 'minutes'}
            </Text>
          ) : (
            <Text style={styles.body}>Start a break before you get up, and end it when you're back.</Text>
          )}
          <View style={styles.row}>
            <Pressable style={styles.button} onPress={startCounting}>
              <Text style={styles.buttonLabel}>{result ? 'Start another break' : 'Start break'}</Text>
            </Pressable>
            {result && (
              <Pressable style={styles.secondaryButton} onPress={() => onChange(null)}>
                <Text style={styles.secondaryButtonLabel}>Remove</Text>
              </Pressable>
            )}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  body: { fontSize: 14, color: '#5d554d' },
  reading: { fontSize: 15, fontVariant: ['tabular-nums'], color: '#2d2620' },
  result: { padding: 12, borderRadius: 12, fontSize: 15, fontWeight: '700', color: '#2d2620', backgroundColor: '#d9e6d6' },
  notice: { padding: 12, borderRadius: 12, fontSize: 14, color: '#4d3214', backgroundColor: '#ece2d1' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  button: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#8c5d35' },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: '#fffdfb' },
  secondaryButton: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#ece2d1' },
  secondaryButtonLabel: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
});
```

In `src/app/session-form.js`, import it, add `const [breakSteps, setBreakSteps] = useState(null);`, pass `breakSteps` to `saveSession`, and render it below the focus check:

```jsx
<StepCount label="Steps on your study break (optional)" result={breakSteps} onChange={setBreakSteps} />
```

Add `breakSteps` to `saveSession` in `StudyPlanContext.js`, and in `plan.js`:

```jsx
{savedSession.breakSteps && (
  <Text style={styles.cardBody}>
    Study break: {savedSession.breakSteps.steps} steps over {savedSession.breakSteps.minutes} min
  </Text>
)}
```

</details>

### Check how noisy the room is

This is Assignment 4's audio-level option. Look up **dBFS**, and metering in the `expo-audio` documentation.

- **Trigger it:** a student wants to know whether a room is quiet enough to study in
- **Your solution:** a `NoiseCheck` field on the form that listens for 5 seconds, averages the microphone level, and labels it `Quiet`, `Some noise` or `Noisy`. The result is saved with the session, and shown on the Plan screen. The app keeps only the level, never the recording
- **Hint:** `useAudioRecorder({ ...RecordingPresets.LOW_QUALITY, isMeteringEnabled: true })` creates the recorder, and `useAudioRecorderState(recorder, 200)` re-reads its `metering` level every 200 ms. Ask with `requestRecordingPermissionsAsync()`, and call `setAudioModeAsync({ allowsRecording: true })` before recording, which iOS requires. The browser and the iOS Simulator can use your computer's microphone

This one needs a new native module and a change to the camera's plugin:

```bash
npx expo install expo-audio
```

In `app.json`, add the `expo-audio` plugin, and **remove `"microphonePermission": false`** from the `expo-image-picker` plugin. That setting removes the microphone permission from the whole app, including the one `expo-audio` adds, so recording would fail on Android and crash on iOS:

```json
"plugins": [
  ["expo-image-picker", { "cameraPermission": "Allow $(PRODUCT_NAME) to use your camera to add photos of your notes." }],
  ["expo-sensors", { "motionPermission": "Allow $(PRODUCT_NAME) to count your steps during study breaks." }],
  ["expo-audio", { "microphonePermission": "Allow $(PRODUCT_NAME) to use the microphone to check how noisy the room is." }]
]
```

Then rebuild your development build.

<details>
<summary>Solution</summary>

`src/components/NoiseCheck.js`:

```js
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';

const SAMPLE_SECONDS = 5;

// Levels are in dBFS. 0 is the loudest sound the microphone can record, and quieter sounds are more negative.
// These thresholds are a starting point. Test them on your own device, and adjust them.
function classifyLevel(averageLevel) {
  if (averageLevel < -45) return 'Quiet';
  if (averageLevel < -30) return 'Some noise';
  return 'Noisy';
}

// Measures how noisy the room is for a few seconds, using the microphone's level.
// It keeps only the level. The recording itself is never played, saved with the session, or sent anywhere.
export function NoiseCheck({ label, result, onChange }) {
  const recorder = useAudioRecorder({ ...RecordingPresets.LOW_QUALITY, isMeteringEnabled: true });
  // Reads the recorder's state, including the current level, every 200 ms.
  const recorderState = useAudioRecorderState(recorder, 200);
  const [isSampling, setIsSampling] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const levels = useRef([]);
  const timer = useRef(null);

  // Each time the recorder's state is read during a sample, keep its level.
  useEffect(() => {
    if (isSampling && Number.isFinite(recorderState.metering)) {
      levels.current.push(recorderState.metering);
    }
  }, [isSampling, recorderState]);

  // If the user leaves the screen during a sample, don't finish it.
  useEffect(() => () => clearTimeout(timer.current), []);

  async function startSample() {
    setErrorMessage('');

    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      setErrorMessage('Microphone access was denied. Turn it on in Settings to check the noise level.');
      return;
    }

    try {
      // iOS only allows recording after the app's audio mode says so.
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      levels.current = [];
      recorder.record();
      setIsSampling(true);
      timer.current = setTimeout(finishSample, SAMPLE_SECONDS * 1000);
    } catch (error) {
      setErrorMessage(`The microphone couldn't start: ${error.message}`);
    }
  }

  async function finishSample() {
    setIsSampling(false);
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false });

    const values = levels.current;
    if (values.length === 0) {
      setErrorMessage('No levels arrived from the microphone, so there is no result.');
      return;
    }

    const averageLevel = values.reduce((sum, value) => sum + value, 0) / values.length;
    onChange({ level: classifyLevel(averageLevel), averageLevel, seconds: SAMPLE_SECONDS });
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      {isSampling ? (
        <Text style={styles.reading}>
          Listening for {SAMPLE_SECONDS} seconds
          {Number.isFinite(recorderState.metering) && `, current level ${recorderState.metering.toFixed(0)} dBFS`}
        </Text>
      ) : (
        <>
          {result ? (
            <Text style={styles.result}>
              {result.level}: average level {result.averageLevel.toFixed(0)} dBFS over {result.seconds} seconds
            </Text>
          ) : (
            <Text style={styles.body}>Check whether the room is quiet enough to study.</Text>
          )}
          <View style={styles.row}>
            <Pressable style={styles.button} onPress={startSample}>
              <Text style={styles.buttonLabel}>{result ? 'Check again' : 'Check the noise level'}</Text>
            </Pressable>
            {result && (
              <Pressable style={styles.secondaryButton} onPress={() => onChange(null)}>
                <Text style={styles.secondaryButtonLabel}>Remove</Text>
              </Pressable>
            )}
          </View>
        </>
      )}

      {errorMessage !== '' && <Text style={styles.errorText}>{errorMessage}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  body: { fontSize: 14, color: '#5d554d' },
  reading: { fontSize: 15, fontVariant: ['tabular-nums'], color: '#2d2620' },
  result: { padding: 12, borderRadius: 12, fontSize: 15, fontWeight: '700', color: '#2d2620', backgroundColor: '#d9e6d6' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  button: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#8c5d35' },
  buttonLabel: { fontSize: 14, fontWeight: '700', color: '#fffdfb' },
  secondaryButton: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#ece2d1' },
  secondaryButtonLabel: { fontSize: 14, fontWeight: '700', color: '#4d3214' },
  errorText: { fontSize: 13, color: '#b4533a' },
});
```

In `src/app/session-form.js`, import it, add `const [noiseCheck, setNoiseCheck] = useState(null);`, pass `noiseCheck` to `saveSession`, and render it below the focus check:

```jsx
<NoiseCheck label="Noise check (optional)" result={noiseCheck} onChange={setNoiseCheck} />
```

Add `noiseCheck` to `saveSession` in `StudyPlanContext.js`, and in `plan.js`:

```jsx
{savedSession.noiseCheck && (
  <Text style={styles.cardBody}>
    Noise check: {savedSession.noiseCheck.level} ({savedSession.noiseCheck.averageLevel.toFixed(0)} dBFS average)
  </Text>
)}
```

</details>

### Cancel a focus check when the user leaves the app

If the user switches to another app during a focus check, the system can pause the app or stop its sensor updates, so the result would describe only part of the sample. Look up **React Native AppState**.

- **Trigger it:** start a focus check, switch to another app for a few seconds, and come back. The check carries on as if nothing happened
- **Your solution:** leaving the app during a sample cancels it, and the field shows `The focus check stopped because you left the app. Start it again when you are ready.`
- **Hint:** `PhotoField` already uses `AppState.addEventListener('change', ...)`. Only subscribe while a sample is running, by using `isSampling` as the effect's dependency

<details>
<summary>Solution</summary>

In `src/components/MovementCheck.js`, add `AppState` to the `react-native` import, and above `stopListening`:

```js
// When the user switches apps, the system can pause the app or stop its sensor updates,
// so a sample that was partly taken in the background isn't reliable. Cancel it instead.
useEffect(() => {
  if (!isSampling) return;

  const appStateSubscription = AppState.addEventListener('change', (state) => {
    if (state !== 'active') {
      stopListening();
      setIsSampling(false);
      setErrorMessage('The focus check stopped because you left the app. Start it again when you are ready.');
    }
  });

  return () => appStateSubscription.remove();
}, [isSampling]);
```

</details>

## If you're stuck

| Problem | Try |
| --- | --- |
| `Cannot find native module 'ExponentAccelerometer'` | Rebuild your development build. The old build doesn't include `expo-sensors` |
| `this._nativeModule.addListener is not a function` in the browser | The browser can't listen to the sensor. Treat `Platform.OS === 'web'` as unavailable |
| The emulator's readings never change | Move it in Extended controls, Virtual sensors. The readings only change while it's moving |
| The focus check always says `Still` | The emulator only moves while you drag it. Use a phone, or keep dragging during the check |
| A result appears after you've left the screen, or a warning about updating an unmounted component | The effect's cleanup doesn't remove the subscription and clear the timer |
| The Plan screen doesn't show the result | Check each step of the path: the form's state, the `saveSession` call, `saveSession` itself, and `plan.js` |
| Still stuck | Compare with the class repository's commit for that step |

