import React, { useEffect, useRef } from 'react';
import { Animated, View, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const AnimatedLinearGradient = Animated.createAnimatedComponent(LinearGradient);

const AnimatedGradient = () => {
  const { width, height } = Dimensions.get('window');
  const animation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animate = () => {
      Animated.sequence([
        Animated.timing(animation, {
          toValue: 1,
          duration: 5000,
          useNativeDriver: false,
        }),
        Animated.timing(animation, {
          toValue: 0,
          duration: 5000,
          useNativeDriver: false,
        }),
      ]).start(() => animate());
    };

    animate();
  }, []);

  const firstGradient = ['#4158D0', '#C850C0', '#FFCC70'];
  const secondGradient = ['#43C6AC', '#191654', '#43C6AC'];

  const colors = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [firstGradient, secondGradient],
  });

  return (
    <View style={{ position: 'absolute', width, height }}>
      <AnimatedLinearGradient
        colors={colors}
        style={{ flex: 1 }}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
    </View>
  );
};

export default AnimatedGradient;