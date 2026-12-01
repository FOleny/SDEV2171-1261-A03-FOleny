import { Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { StudyPlanProvider } from '../context/StudyPlanContext';

export default function Layout() {
  return (
    <AuthProvider>
      <StudyPlanProvider>
        <RootNavigator />
      </StudyPlanProvider>
    </AuthProvider>
  );
}

// A separate component, so it renders inside AuthProvider and can call useAuth.
function RootNavigator() {
  const { isSignedIn, isRestoring } = useAuth();

  // Until the saved session has been checked, we don't know whether to show Home or Sign In.
  // Rendering the Stack now would show Sign In for a moment, even to a signed-in user.
  if (isRestoring) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5efe7' }}>
        <ActivityIndicator size="large" color="#8c5d35" />
      </View>
    );
  }

  return (
    <Stack>
      <Stack.Protected guard={isSignedIn}>
        <Stack.Screen name="index" options={{ title: 'Home' }} />
        <Stack.Screen name="details" options={{ title: 'Study Steps' }} />
        <Stack.Screen name="plan" options={{ title: 'Plan' }} />
        <Stack.Screen name="session-form" options={{ title: 'Save Session' }} />
      </Stack.Protected>

      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="login" options={{ title: 'Sign In' }} />
        <Stack.Screen name="register" options={{ title: 'Create Account' }} />
      </Stack.Protected>
    </Stack>
  );
}
