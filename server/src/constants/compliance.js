/**
 * Configurable compliance policy rules for Connected University.
 * Used exclusively by the backend complianceService during validation,
 * asset approval, and campaign launch gates.
 */
export const COMPLIANCE_POLICY = Object.freeze({
  googleSearchLimits: {
    headlineMax: 30,
    descriptionMax: 90,
  },
  prohibitedAdmissionPhrases: [
    'guaranteed admission',
    '100% admission',
    '100 percent admission',
    'guaranteed acceptance',
    '100% acceptance',
    '100 percent acceptance',
    'direct admission guaranteed',
    'automatic admission',
    'assured admission',
    'guaranteed entry',
    'definite admission',
    'promise admission',
    'we guarantee you will be admitted',
  ],
  prohibitedOutcomePhrases: [
    'guaranteed job',
    'guaranteed salary',
    'guaranteed placement',
    'guaranteed employment',
    '100% placement',
    '100 percent placement',
    '100% job placement',
    '100% employment',
    'guaranteed career',
    'guaranteed income',
    'guaranteed promotion',
    'guaranteed raise',
    'job guaranteed',
    'placement guaranteed',
    'salary guaranteed',
    'employment guaranteed',
    'assured placement',
    'assured job',
  ],
  requiredRegistrationFields: [
    'firstName',
    'lastName',
    'email',
    'programOfInterest',
    'studentCategory',
  ],
});
