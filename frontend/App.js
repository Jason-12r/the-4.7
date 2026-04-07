import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import LoginScreen from './screens/LoginScreen';
import HomeScreen from './screens/HomeScreen';

const Stack = createStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="登录" component={LoginScreen} />
        <Stack.Screen name="首页" component={HomeScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}