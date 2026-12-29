import { ASSET_TYPES } from '../constants/domain.js';
import { COMPLIANCE_POLICY } from '../constants/compliance.js';

function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[\u2018\u2019'`"]/g, '')
    .replace(/[\u2013\u2014\-_/.,;:!?()[\]{}]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findMatchingPhrases(rawText, phraseList) {
  const normalized = normalizeText(rawText);
  if (!normalized) return [];

  const matches = [];
  for (const phrase of phraseList) {
    const normalizedPhrase = normalizeText(phrase);
    if (!normalizedPhrase) continue;
    // Boundary-safe matching that works cleanly even for phrases starting with digits or "%"
    const pattern = new RegExp(`(?:^|\\s)${escapeRegex(normalizedPhrase)}(?=\\s|$)`, 'i');
    if (pattern.test(normalized)) {
      matches.push(phrase);
    }
  }
  return matches;
}

function pushFieldIssue(fieldIssues, field, message) {
  if (!fieldIssues[field]) fieldIssues[field] = [];
  fieldIssues[field].push(message);
}

function collectTextFields(asset) {
  const content = asset?.content || {};
  const entries = [];

  if (asset.type === ASSET_TYPES.AD_COPY) {
    entries.push(['headline', content.headline]);
    entries.push(['description', content.description]);
    entries.push(['primaryText', content.primaryText]);
    entries.push(['callToAction', content.callToAction]);
  } else if (asset.type === ASSET_TYPES.LANDING_PAGE) {
    entries.push(['heroHeading', content.heroHeading]);
    entries.push(['subheading', content.subheading]);
    entries.push(['programIntroduction', content.programIntroduction]);
    entries.push(['ctaLabel', content.ctaLabel]);
    entries.push(['ctaNote', content.ctaNote]);
    entries.push(['footer', content.footer]);
    if (Array.isArray(content.benefits)) {
      content.benefits.forEach((b, idx) => entries.push([`benefits[${idx}]`, b]));
    }
  } else if (asset.type === ASSET_TYPES.REGISTRATION_FORM) {
    entries.push(['formTitle', content.formTitle]);
    entries.push(['formSubtitle', content.formSubtitle]);
    entries.push(['submitLabel', content.submitLabel]);
    entries.push(['privacyNote', content.privacyNote]);
    if (content.emailConsent?.consentLanguage) {
      entries.push(['emailConsent.consentLanguage', content.emailConsent.consentLanguage]);
    }
  }

  return entries;
}

/**
 * Centralized server-side compliance engine.
 * Runs all 5 mandatory checks independently of any client-submitted status.
 */
export function validateAssetCompliance(asset, policy = COMPLIANCE_POLICY) {
  const passedChecks = [];
  const failedChecks = [];
  const warnings = [];
  const errors = [];
  const fieldIssues = {};

  const content = asset?.content || {};
  const type = asset?.type;
  const channel = asset?.channel || content.channel || null;

  // --- CHECK 5: Asset completeness ---
  let missingFields = [];
  if (type === ASSET_TYPES.AD_COPY) {
    const required = ['headline', 'description', 'primaryText', 'callToAction'];
    missingFields = required.filter((f) => !String(content[f] ?? '').trim());
  } else if (type === ASSET_TYPES.LANDING_PAGE) {
    const required = ['heroHeading', 'subheading', 'programIntroduction', 'ctaLabel', 'footer'];
    missingFields = required.filter((f) => !String(content[f] ?? '').trim());
    if (!Array.isArray(content.benefits) || content.benefits.filter((b) => String(b).trim()).length === 0) {
      missingFields.push('benefits');
    }
  } else if (type === ASSET_TYPES.REGISTRATION_FORM) {
    const required = ['formTitle', 'submitLabel'];
    missingFields = required.filter((f) => !String(content[f] ?? '').trim());
    const providedFieldNames = new Set(
      Array.isArray(content.fields) ? content.fields.map((f) => f?.name) : []
    );
    for (const reqField of policy.requiredRegistrationFields) {
      if (!providedFieldNames.has(reqField)) {
        missingFields.push(`fields.${reqField}`);
      }
    }
  } else {
    missingFields.push('type');
  }

  if (missingFields.length > 0) {
    const msg = `Missing required content field(s): ${missingFields.join(', ')}.`;
    failedChecks.push({
      code: 'ASSET_COMPLETENESS',
      label: 'Asset Completeness',
      message: msg,
      field: missingFields[0],
      severity: 'error',
    });
    errors.push(msg);
    missingFields.forEach((f) => pushFieldIssue(fieldIssues, f, 'This field is required and cannot be empty.'));
  } else {
    passedChecks.push({
      code: 'ASSET_COMPLETENESS',
      label: 'Asset Completeness',
      message: 'All required content fields are present and non-empty.',
      field: null,
      severity: 'pass',
    });
  }

  // --- CHECK 1: Google Search character limits ---
  if (type === ASSET_TYPES.AD_COPY && channel === 'google_search') {
    const headline = String(content.headline ?? '').trim();
    const description = String(content.description ?? '').trim();
    const hMax = policy.googleSearchLimits.headlineMax;
    const dMax = policy.googleSearchLimits.descriptionMax;

    if (headline.length > hMax) {
      const msg = `Google Search headline is ${headline.length} characters (maximum allowed is ${hMax}).`;
      failedChecks.push({
        code: 'GOOGLE_HEADLINE_LIMIT',
        label: 'Google Search Headline Limit',
        message: msg,
        field: 'headline',
        severity: 'error',
      });
      errors.push(msg);
      pushFieldIssue(fieldIssues, 'headline', msg);
    } else if (headline.length > 0) {
      passedChecks.push({
        code: 'GOOGLE_HEADLINE_LIMIT',
        label: 'Google Search Headline Limit',
        message: `Headline is ${headline.length}/${hMax} characters.`,
        field: 'headline',
        severity: 'pass',
      });
      if (headline.length >= hMax - 2) {
        warnings.push({
          code: 'GOOGLE_HEADLINE_NEAR_LIMIT',
          label: 'Headline Near Character Limit',
          message: `Headline uses ${headline.length}/${hMax} characters.`,
          field: 'headline',
          severity: 'warning',
        });
      }
    }

    if (description.length > dMax) {
      const msg = `Google Search description is ${description.length} characters (maximum allowed is ${dMax}).`;
      failedChecks.push({
        code: 'GOOGLE_DESCRIPTION_LIMIT',
        label: 'Google Search Description Limit',
        message: msg,
        field: 'description',
        severity: 'error',
      });
      errors.push(msg);
      pushFieldIssue(fieldIssues, 'description', msg);
    } else if (description.length > 0) {
      passedChecks.push({
        code: 'GOOGLE_DESCRIPTION_LIMIT',
        label: 'Google Search Description Limit',
        message: `Description is ${description.length}/${dMax} characters.`,
        field: 'description',
        severity: 'pass',
      });
      if (description.length >= dMax - 5) {
        warnings.push({
          code: 'GOOGLE_DESCRIPTION_NEAR_LIMIT',
          label: 'Description Near Character Limit',
          message: `Description uses ${description.length}/${dMax} characters.`,
          field: 'description',
          severity: 'warning',
        });
      }
    }
  } else if (type === ASSET_TYPES.AD_COPY) {
    passedChecks.push({
      code: 'CHANNEL_LIMIT_NOT_REQUIRED',
      label: 'Channel Character Limits',
      message: 'Strict Google Search 30/90 character limits do not apply to this channel.',
      field: null,
      severity: 'pass',
    });
  }

  // --- CHECK 2: Prohibited admission promises ---
  const textEntries = collectTextFields(asset);
  const admissionViolations = [];
  for (const [field, val] of textEntries) {
    const hits = findMatchingPhrases(val, policy.prohibitedAdmissionPhrases);
    for (const hit of hits) {
      admissionViolations.push({ field, phrase: hit });
    }
  }

  if (admissionViolations.length > 0) {
    for (const v of admissionViolations) {
      const msg = `Prohibited admission promise "${v.phrase}" detected in ${v.field}.`;
      failedChecks.push({
        code: 'PROHIBITED_ADMISSION_PROMISE',
        label: 'Prohibited Admission Promise',
        message: msg,
        field: v.field,
        severity: 'error',
      });
      errors.push(msg);
      pushFieldIssue(fieldIssues, v.field, `Remove misleading admission promise: "${v.phrase}".`);
    }
  } else {
    passedChecks.push({
      code: 'PROHIBITED_ADMISSION_PROMISE',
      label: 'No Prohibited Admission Promises',
      message: 'No guaranteed admission or acceptance phrases detected.',
      field: null,
      severity: 'pass',
    });
  }

  // --- CHECK 3: Prohibited outcome promises ---
  const outcomeViolations = [];
  for (const [field, val] of textEntries) {
    const hits = findMatchingPhrases(val, policy.prohibitedOutcomePhrases);
    for (const hit of hits) {
      outcomeViolations.push({ field, phrase: hit });
    }
  }

  if (outcomeViolations.length > 0) {
    for (const v of outcomeViolations) {
      const msg = `Prohibited employment/outcome promise "${v.phrase}" detected in ${v.field}.`;
      failedChecks.push({
        code: 'PROHIBITED_OUTCOME_PROMISE',
        label: 'Prohibited Outcome Promise',
        message: msg,
        field: v.field,
        severity: 'error',
      });
      errors.push(msg);
      pushFieldIssue(fieldIssues, v.field, `Remove unsupported outcome claim: "${v.phrase}".`);
    }
  } else {
    passedChecks.push({
      code: 'PROHIBITED_OUTCOME_PROMISE',
      label: 'No Prohibited Outcome Promises',
      message: 'No guaranteed job, salary, placement, or employment claims detected.',
      field: null,
      severity: 'pass',
    });
  }

  // --- CHECK 4: Email marketing consent (REGISTRATION_FORM only) ---
  if (type === ASSET_TYPES.REGISTRATION_FORM) {
    const consent = content.emailConsent;
    const consentErrors = [];

    if (!consent || typeof consent !== 'object') {
      consentErrors.push('Registration form is missing the required explicit email marketing consent field.');
    } else {
      if (consent.type !== 'checkbox') {
        consentErrors.push('Email consent field must be a checkbox.');
      }
      if (!String(consent.consentLanguage ?? '').trim() || String(consent.consentLanguage).trim().length < 20) {
        consentErrors.push('Email consent field must include clear consent language.');
      }
      if (consent.required !== false) {
        consentErrors.push('Email marketing consent must be optional (required must be false).');
      }
      if (consent.defaultChecked !== false) {
        consentErrors.push('Email marketing consent must be unchecked by default (defaultChecked must be false).');
      }
    }

    if (consentErrors.length > 0) {
      for (const msg of consentErrors) {
        failedChecks.push({
          code: 'EMAIL_CONSENT',
          label: 'Email Marketing Consent',
          message: msg,
          field: 'emailConsent',
          severity: 'error',
        });
        errors.push(msg);
        pushFieldIssue(fieldIssues, 'emailConsent', msg);
      }
    } else {
      passedChecks.push({
        code: 'EMAIL_CONSENT',
        label: 'Email Marketing Consent',
        message: 'Explicit email consent checkbox is present, optional, and unchecked by default.',
        field: 'emailConsent',
        severity: 'pass',
      });
    }
  }

  return {
    isCompliant: failedChecks.length === 0,
    passedChecks,
    failedChecks,
    warnings,
    errors,
    fieldIssues,
    validatedAt: new Date(),
  };
}
