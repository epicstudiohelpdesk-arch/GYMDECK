import { useCallback, useEffect, useRef } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Two-stage outside-tap dismissal for the search modal:
 * 1st tap outside while the keyboard is open dismisses the keyboard only.
 * 2nd tap outside (once the keyboard is already hidden) closes the search modal.
 */
export function useSearchModalDismiss(onCloseModal: () => void) {
  const isKeyboardOpenRef = useRef(false);
  const onCloseRef = useRef(onCloseModal);
  onCloseRef.current = onCloseModal;

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, () => {
      isKeyboardOpenRef.current = true;
    });
    const didShowSub =
      Platform.OS === 'ios'
        ? Keyboard.addListener('keyboardDidShow', () => {
            isKeyboardOpenRef.current = true;
          })
        : null;

    const hideSub = Keyboard.addListener(hideEvent, () => {
      isKeyboardOpenRef.current = false;
    });
    const didHideSub =
      Platform.OS === 'ios'
        ? Keyboard.addListener('keyboardDidHide', () => {
            isKeyboardOpenRef.current = false;
          })
        : null;

    return () => {
      showSub.remove();
      didShowSub?.remove();
      hideSub.remove();
      didHideSub?.remove();
    };
  }, []);

  const handleOutsidePress = useCallback(() => {
    if (isKeyboardOpenRef.current) {
      isKeyboardOpenRef.current = false;
      Keyboard.dismiss();
      return;
    }
    onCloseRef.current();
  }, []);

  return { handleOutsidePress };
}
