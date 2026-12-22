import { registerRootComponent } from 'expo';
import * as React from 'react';
import { Text, View } from 'react-native';

function App(): React.JSX.Element {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>Expense Tracker</Text>
    </View>
  );
}

registerRootComponent(App);
