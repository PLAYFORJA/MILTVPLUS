export interface MfaSessionAssurance {
  requiresMfaChallenge: boolean;
  assuranceCheckFailed: boolean;
}

/** Never restore or sync account-scoped data when assurance is unknown or AAL2 is still required. */
export function shouldDeferPrivateAccountData(assurance: MfaSessionAssurance): boolean {
  return assurance.assuranceCheckFailed || assurance.requiresMfaChallenge;
}

/** Backward-compatible name for the cloud-sync gate used by the app shell. */
export function shouldDeferCloudSync(assurance: MfaSessionAssurance): boolean {
  return shouldDeferPrivateAccountData(assurance);
}

export function hasVerifiedTotpFactor(factors: readonly { status?: string }[]): boolean {
  return factors.some((factor) => factor.status === 'verified');
}

/** Return every verified TOTP factor so login can offer a backup authenticator. */
export function getVerifiedTotpFactors<T extends { id: string; status?: string }>(
  factors: readonly T[],
): T[] {
  return factors.filter((factor) => factor.status === 'verified' && factor.id.trim().length > 0);
}


export interface BackupTotpEnrollmentState {
  factorsLoaded: boolean;
  assurance: 'aal1' | 'aal2' | 'unknown';
  verifiedFactorCount: number;
}

/** Only allow adding a recovery authenticator after the current session is verified at AAL2. */
export function canEnrollBackupTotp(state: BackupTotpEnrollmentState): boolean {
  return state.factorsLoaded && state.assurance === 'aal2' && state.verifiedFactorCount > 0;
}


export function isVerifiedTotpFactor(
  factors: readonly { id: string; status?: string }[],
  factorId: string,
): boolean {
  return factors.some((factor) => factor.id === factorId && factor.status === 'verified');
}
