import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '@/store/useAuth';
import { LoginScreen } from '@/features/auth/LoginScreen';
import { FeedScreen } from '@/features/feed/FeedScreen';

const Stack = createNativeStackNavigator();

/**
 * Auth-gated navigation: the token in the store decides which stack renders.
 * On 401 the Axios interceptor clears the token → we fall back to Login.
 */
export function RootNavigator() {
  const token = useAuth((s) => s.token);

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {token ? (
        <Stack.Screen name="Feed" component={FeedScreen} />
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} />
      )}
    </Stack.Navigator>
  );
}
