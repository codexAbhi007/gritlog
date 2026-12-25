import {
  getHeightCmFromDraft,
  getWeightKgFromValue,
  inToCm,
  type OnboardingDraft,
} from './profile';

export type StepErrors = Partial<Record<keyof OnboardingDraft | 'height', string>>;

const NAME_REGEX = /^[a-zA-ZÀ-ÿ\s'-]+$/;

export function validateStep(stepIndex: number, draft: OnboardingDraft): StepErrors {
  const errors: StepErrors = {};

  if (stepIndex === 0) {
    const first = draft.firstName.trim();
    if (!first) {
      errors.firstName = 'Please enter your first name.';
    } else if (first.length < 2) {
      errors.firstName = 'First name must be at least 2 characters.';
    } else if (!NAME_REGEX.test(first)) {
      errors.firstName = 'Use letters, spaces, apostrophes, or hyphens only.';
    }

    const last = draft.lastName.trim();
    if (last && !NAME_REGEX.test(last)) {
      errors.lastName = 'Last name should only contain letters.';
    }

    if (!draft.age.trim()) {
      errors.age = 'Age is required to personalize your plan.';
    } else if (!/^\d+$/.test(draft.age.trim())) {
      errors.age = 'Enter a whole number for age.';
    } else {
      const ageNum = parseInt(draft.age.trim(), 10);
      if (ageNum < 13 || ageNum > 100) {
        errors.age = 'Enter an age between 13 and 100.';
      }
    }

    if (!draft.gender) {
      errors.gender = 'Select an option to continue.';
    }
  }

  if (stepIndex === 1) {
    if (!draft.weight.trim()) {
      errors.weight = 'Current weight is required.';
    } else {
      const wKg = getWeightKgFromValue(draft.weight.trim(), draft.unitSystem);
      if (Number.isNaN(wKg) || wKg < 30 || wKg > 300) {
        errors.weight =
          draft.unitSystem === 'metric'
            ? 'Enter a realistic weight (30 – 300 kg).'
            : 'Enter a realistic weight (66 – 660 lb).';
      }
    }

    if (draft.unitSystem === 'metric') {
      if (!draft.heightCm.trim()) {
        errors.height = 'Height is required.';
      } else {
        const cm = getHeightCmFromDraft(draft);
        if (Number.isNaN(cm) || cm < 100 || cm > 250) {
          errors.height = 'Enter a height between 100 and 250 cm.';
        }
      }
    } else {
      if (!draft.heightFt.trim()) {
        errors.height = 'Enter your height in feet and inches.';
      } else {
        const ft = parseInt(draft.heightFt.trim(), 10);
        const inches = draft.heightIn.trim() ? parseInt(draft.heightIn.trim(), 10) : 0;
        if (
          Number.isNaN(ft) ||
          Number.isNaN(inches) ||
          ft < 3 ||
          ft > 8 ||
          inches < 0 ||
          inches > 11
        ) {
          errors.height = "Enter a valid height (3'0\" – 8'11\").";
        }
      }
    }

    if (draft.waist.trim()) {
      const rawWaist = parseFloat(draft.waist.trim());
      const waistCm = draft.unitSystem === 'imperial' ? inToCm(rawWaist) : rawWaist;
      if (Number.isNaN(rawWaist) || waistCm < 40 || waistCm > 200) {
        errors.waist =
          draft.unitSystem === 'metric'
            ? 'Waist should be between 40 and 200 cm.'
            : 'Waist should be between 16 and 79 in.';
      }
    }
  }

  if (stepIndex === 2) {
    if (!draft.activityLevel) {
      errors.activityLevel = 'Pick the activity level closest to your typical week.';
    }
  }

  if (stepIndex === 3) {
    if (!draft.goal) {
      errors.goal = 'Choose your primary focus so we can calibrate your dashboard.';
    }
  }

  if (stepIndex === 4) {
    if (!draft.focusAreas || draft.focusAreas.length === 0) {
      errors.focusAreas = 'Select at least one focus area.';
    }
  }

  // Step 5 is optional Health & Joint Limitations — always valid (defaults to 'none')
  if (stepIndex === 6) {
    if (!draft.targetWeight.trim()) {
      errors.targetWeight = 'Enter a target weight to set your milestone.';
    } else {
      const tKg = getWeightKgFromValue(draft.targetWeight.trim(), draft.unitSystem);
      const cKg = getWeightKgFromValue(draft.weight.trim(), draft.unitSystem);
      if (Number.isNaN(tKg) || tKg < 30 || tKg > 300) {
        errors.targetWeight =
          draft.unitSystem === 'metric'
            ? 'Enter a realistic target (30 – 300 kg).'
            : 'Enter a realistic target (66 – 660 lb).';
      } else if (draft.goal === 'lose_fat' && !Number.isNaN(cKg) && tKg >= cKg) {
        errors.targetWeight = 'For fat loss, target weight should be lower than your current weight.';
      } else if (draft.goal === 'build_muscle' && !Number.isNaN(cKg) && tKg <= cKg) {
        errors.targetWeight =
          'For muscle gain, target weight should be higher than your current weight.';
      }
    }
  }

  return errors;
}

export function isStepValid(stepIndex: number, draft: OnboardingDraft): boolean {
  return Object.keys(validateStep(stepIndex, draft)).length === 0;
}
