import { getErrorMessage } from '../services/apiClient';

export interface FriendlyError {
  title: string;
  message: string;
}

/**
 * Wraps the centralized getErrorMessage helper for components that also display a title.
 */
export function getFriendlyErrorMessage(
  error: unknown,
  fallbackTitle: string = 'Operation Failed'
): FriendlyError {
  return {
    title: fallbackTitle,
    message: getErrorMessage(error),
  };
}
