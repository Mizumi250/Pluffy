// ARKZEN CUSTOM LAYOUT — kakitori/bare [Expo]

import React from 'react'
import { View } from 'react-native'

/* @arkzen:resolved:import expo */
export const BareLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <View style={{ flex: 1 }}>{children}</View>
)
