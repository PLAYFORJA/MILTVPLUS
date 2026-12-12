export interface MfaSessionAssurance {
  requiresMfaChallenge: boolean;
  assuranceCheckFailed: boolean;
}

/** Never sync account-scoped data when assurance is unknown or AAL2 is still required. */
export function shouldDeferCloudSync(assurance: MfaSessionAssurance): boolean {
  return assurance.assuranceCheckFailed || assurance.requiresMfaChallenge;
}
