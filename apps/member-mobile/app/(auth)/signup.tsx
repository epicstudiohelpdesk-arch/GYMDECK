/**
 * GymDeck Member Mobile - Sign Up Route Wrapper
 * Renders the unified MemberAuthScreen initialized to the 'signup' tab.
 */

import React from 'react';
import MemberAuthScreen from './login';

export default function SignupScreen() {
  return <MemberAuthScreen initialTab="signup" />;
}
