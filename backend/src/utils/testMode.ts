/**
 * Test Mode Utility Functions
 * 
 * Provides consistent test mode enforcement across all backend routes.
 * Ensures that test-mode users only see/create is_test = true records,
 * and live users only see/create is_test = false records.
 */

import { Request } from 'express';

/**
 * Get the test mode status for the current user from the request
 * @param req Express request with authenticated user
 * @returns boolean indicating if user is in test mode
 */
export function getTestMode(req: Request): boolean {
  return req.user?.profile?.test_mode_enabled || false;
}

/**
 * Get the is_test value to use for filtering queries
 * This ensures users only see records matching their test mode status
 * @param req Express request with authenticated user
 * @returns boolean value for is_test filter
 */
export function getTestModeFilter(req: Request): boolean {
  return getTestMode(req);
}

/**
 * Get the is_test value to use when creating new records
 * This ensures new records match the user's test mode status
 * @param req Express request with authenticated user
 * @returns boolean value for is_test in inserts
 */
export function getTestModeForInsert(req: Request): boolean {
  return getTestMode(req);
}

/**
 * Validate that a record's is_test value matches the user's test mode
 * Throws an error if there's a mismatch (security check)
 * @param req Express request with authenticated user
 * @param recordIsTest The is_test value from the record
 * @param recordType Optional type name for error message
 */
export function validateTestModeMatch(
  req: Request,
  recordIsTest: boolean,
  recordType: string = 'Record'
): void {
  const userIsTest = getTestMode(req);
  if (recordIsTest !== userIsTest) {
    throw new Error(
      `${recordType} test mode (${recordIsTest}) does not match user test mode (${userIsTest}). Access denied.`
    );
  }
}

