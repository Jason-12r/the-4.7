import React, { useState } from 'react';
import { View, Text, TextInput, Button } from 'react-native';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = () => {
    // 登录逻辑（调用后端）
    navigation.navigate('首页');
  };

  return (
    <View>
      <Text>登录社交平台</Text>
      <TextInput placeholder="邮箱" value={email} onChangeText={setEmail} />
      <TextInput
        placeholder="密码"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      <Button title="登录" onPress={handleLogin} />
    </View>
  );
}