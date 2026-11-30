// BolMechanic - Diagnostic Engine
// Processes diagnostic intents, step follow-ups, and diagnostic questions in English or Hinglish

export function getDiagnosticResponse(intent, forcedLang = null) {
  const { dtcData, vehicle, symptoms } = intent;
  const lang = forcedLang || intent.lang || 'en';

  if (dtcData) {
    const defaultVehicle = lang === 'en' ? 'Vehicle' : 'Gaadi';
    const vehicleName = vehicle ? `${vehicle.brand || ''} ${vehicle.name}`.trim() : defaultVehicle;
    const fuel = vehicle?.fuel ? ` ${vehicle.fuel}` : '';
    const vehicleLabel = `${vehicleName}${fuel}`;

    if (lang === 'en') {
      return {
        type: 'diagnostic',
        lang: 'en',
        code: dtcData.code,
        title: dtcData.title,
        titleEn: dtcData.title,
        severity: dtcData.severity,
        vehicle: vehicleLabel,
        greeting: `${vehicleLabel} reports ${dtcData.code} — ${dtcData.title}.`,
        steps: dtcData.steps,
        currentStep: 0,
        rootCauses: dtcData.rootCauses,
        spokenResponse: `${vehicleLabel} has fault code ${dtcData.code}, ${dtcData.title}. Step 1: ${dtcData.steps[0].instructionEn} Tell me your reading or say next step when done.`,
      };
    }

    return {
      type: 'diagnostic',
      lang: 'hi',
      code: dtcData.code,
      title: dtcData.titleHi,
      titleEn: dtcData.title,
      severity: dtcData.severity,
      vehicle: vehicleLabel,
      greeting: `${vehicleLabel} me ${dtcData.code} ka matlab hai — ${dtcData.titleHi}.`,
      steps: dtcData.steps,
      currentStep: 0,
      rootCauses: dtcData.rootCauses,
      spokenResponse: `${vehicleLabel} me ${dtcData.code} ka matlab hai ${dtcData.titleHi}. Step 1: ${dtcData.steps[0].instructionHi} Reading batao ya check hone par agla step bolo.`,
    };
  }

  // Vehicle named without symptom or OBD code yet -> ask specifically to advance goal
  if (vehicle && (!symptoms || symptoms.length === 0)) {
    const vehicleLabel = `${vehicle.brand || ''} ${vehicle.name}`.trim();
    if (lang === 'en') {
      return {
        type: 'clarification',
        lang: 'en',
        vehicle,
        message: `Got it — ${vehicleLabel}. What issue or OBD trouble code are you seeing (e.g., pickup drop, starting issue, brake noise, or P0401)?`,
        spokenResponse: `Got it, ${vehicleLabel}. What symptom or OBD trouble code are you seeing?`,
      };
    }
    return {
      type: 'clarification',
      lang: 'hi',
      vehicle,
      message: `Theek hai, ${vehicleLabel}. Gaadi me kya problem aa rahi hai — starting, pickup, brake, ya koi OBD code?`,
      spokenResponse: `Theek hai, ${vehicleLabel}. Gaadi me kya problem aa rahi hai ya kaunsa code aa raha hai?`,
    };
  }

  // Symptom-based response without specific DTC match
  if (symptoms && symptoms.length > 0) {
    const symptomText = symptoms.join(', ').replace(/_/g, ' ');
    if (lang === 'en') {
      return {
        type: 'clarification',
        lang: 'en',
        message: `Got it — ${symptomText}. Is there an OBD code on the scanner, or describe what happens when you crank or rev the engine.`,
        spokenResponse: `I detected ${symptomText}. Tell me any OBD code, or describe what happens when you start or rev the vehicle.`,
      };
    }
    return {
      type: 'clarification',
      lang: 'hi',
      message: `${symptomText} problem samajh aaya. Scanner pe koi OBD code aa raha hai, ya gaadi chalane par kya hota hai batao?`,
      spokenResponse: `Aapki gaadi me ${symptomText} ki problem samajh aaya. Koi code aa raha hai ya gaadi chalane par kya hota hai batao?`,
    };
  }

  if (lang === 'en') {
    return {
      type: 'clarification',
      lang: 'en',
      message: 'Which vehicle are you working on, and what symptom or OBD fault code do you see?',
      spokenResponse: 'Which vehicle are you working on, and what symptom or fault code do you see?',
    };
  }

  return {
    type: 'clarification',
    lang: 'hi',
    message: 'Kaunsi gaadi hai ustaad? Aur kya problem aa rahi hai — batao toh diagnosis karte hain.',
    spokenResponse: 'Kaunsi gaadi hai ustaad? Aur kya problem aa rahi hai — batao toh diagnosis karte hain.',
  };
}

export function answerDiagnosticQuestion(rawText, currentDiagnostic, currentStep = 0, lang = 'en') {
  if (!currentDiagnostic) {
    return lang === 'en'
      ? 'Tell me the vehicle and OBD code or symptom first so I can answer your question.'
      : 'Pehle gaadi aur fault code ya problem batao toh sahi jawab de sakta hoon.';
  }

  const lower = String(rawText || '').toLowerCase();
  const step = currentDiagnostic.steps?.[currentStep];

  if (/\b(breakdown|break down|band pad gayi|band ho gayi)\b/i.test(lower)) {
    return lang === 'en'
      ? `A breakdown occurs when ${currentDiagnostic.title} fails completely. We are checking step ${currentStep + 1} to isolate the exact component. Let me know what you find!`
      : `Gaadi band padne ka reason ${currentDiagnostic.title} ka fail hona ho sakta hai. Hum step ${currentStep + 1} check kar rahe hain taaki exact fault mil sake. Check karke batao!`;
  }

  if (/\b(root cause|causes|kya kharab|why)\b/i.test(lower) && !/\b(you|robot|voice|sound|robotic)\b/i.test(lower)) {
    const causes = (currentDiagnostic.rootCauses || []).join(', ');
    return lang === 'en'
      ? `For ${currentDiagnostic.code}, the main root causes are: ${causes}. Do you want to check the next step or create a bill?`
      : `${currentDiagnostic.code} ke main reasons ho sakte hain: ${causes}. Agla step check karein ya bill banana hai?`;
  }

  if (step?.normalRange) {
    return lang === 'en'
      ? `For this step, the normal range is ${step.normalRange.min} to ${step.normalRange.max} ${step.unit}. Measure it and tell me your reading.`
      : `Is step me normal range ${step.normalRange.min} se ${step.normalRange.max} ${step.unit} honi chahiye. Check karke reading batao.`;
  }

  return lang === 'en'
    ? `Current step: ${step?.instructionEn || currentDiagnostic.title}. Tell me what you observe or say next step.`
    : `Abhi ka step: ${step?.instructionHi || currentDiagnostic.title}. Jo dikhe woh batao ya agla step bolo.`;
}

export function evaluateReading(reading, currentDiagnostic, forcedLang = null) {
  const lang = forcedLang || currentDiagnostic?.lang || 'en';

  if (!currentDiagnostic || !currentDiagnostic.steps) {
    if (lang === 'en') {
      return {
        type: 'info',
        lang: 'en',
        message: `Measured ${reading.value} ${reading.unit}. Tell me the vehicle and OBD code first so I can evaluate it against OEM limits.`,
        spokenResponse: `Measured ${reading.value} ${reading.unit}. First tell me the vehicle or fault code.`,
      };
    }
    return {
      type: 'info',
      lang: 'hi',
      message: `${reading.value} ${reading.unit} reading mili hai. Pehle gaadi aur problem batao toh context me evaluate kar sakta hoon.`,
      spokenResponse: `${reading.value} ${reading.unit} reading mili hai. Pehle gaadi aur problem batao.`,
    };
  }

  const currentStep = currentDiagnostic.steps[currentDiagnostic.currentStep];
  if (!currentStep) {
    if (lang === 'en') {
      return {
        type: 'info',
        lang: 'en',
        message: 'All diagnostic steps are complete. Dictate replaced parts and labour charges whenever you are ready to make the customer bill.',
        spokenResponse: 'All diagnostic steps are complete. Dictate parts and labour whenever you want to generate the bill.',
      };
    }
    return {
      type: 'info',
      lang: 'hi',
      message: 'Saare diagnostic steps complete ho gaye hain. Bill banana ho toh parts aur charges bolo.',
      spokenResponse: 'Saare diagnostic steps complete ho gaye hain. Bill banana ho toh parts aur labour charges bolo.',
    };
  }

  if (currentStep.normalRange) {
    const { min, max } = currentStep.normalRange;
    const { value } = reading;

    if (value >= min && value <= max) {
      const nextStep = currentDiagnostic.currentStep + 1;
      const hasNext = nextStep < currentDiagnostic.steps.length;

      if (lang === 'en') {
        const nextText = hasNext
          ? `Next step: ${currentDiagnostic.steps[nextStep].instructionEn}`
          : 'All checks passed. Would you like to create a customer bill, or inspect anything else?';
        return {
          type: 'normal',
          lang: 'en',
          message: `${value} ${reading.unit} is within normal range (${min}–${max} ${reading.unit}). This component looks healthy.`,
          spokenResponse: `${value} ${reading.unit} is within the normal range. ${nextText}`,
          advanceStep: true,
          nextStep: hasNext ? nextStep : null,
        };
      }

      const nextTextHi = hasNext
        ? `Agla step: ${currentDiagnostic.steps[nextStep].instructionHi}`
        : 'Saare check theek hain. Customer ka bill banana hai ya kuch aur inspect karein?';
      return {
        type: 'normal',
        lang: 'hi',
        message: `${value} ${reading.unit} — yeh normal range me hai (${min}-${max} ${reading.unit}). Yeh part theek hai.`,
        spokenResponse: `${value} ${reading.unit} normal range me hai. Yeh part theek hai. ${nextTextHi}`,
        advanceStep: true,
        nextStep: hasNext ? nextStep : null,
      };
    } else {
      const isLow = value < min;

      if (lang === 'en') {
        const dir = isLow ? 'below' : 'above';
        return {
          type: 'fault_found',
          lang: 'en',
          message: `${value} ${reading.unit} is ${dir} normal range (${min}–${max} ${reading.unit}). Fault isolated — repair or replace this circuit/component.`,
          spokenResponse: `Fault isolated! ${value} ${reading.unit} is ${dir} the normal ${min} to ${max} ${reading.unit} range. Dictate parts and labour charges whenever you are ready to make the bill.`,
          faultConfirmed: true,
          rootCause: currentStep.instructionEn,
        };
      }

      const direction = isLow ? 'kam' : 'zyada';
      return {
        type: 'fault_found',
        lang: 'hi',
        message: `${value} ${reading.unit} — yeh normal se ${direction} hai! Normal range ${min}-${max} ${reading.unit} honi chahiye. Yeh faulty hai — isko replace ya repair karo.`,
        spokenResponse: `Fault mil gaya! ${value} ${reading.unit} reading normal se ${direction} hai. Normal ${min} se ${max} ${reading.unit} honi chahiye. Isko repair karke bill ke items aur charges batao.`,
        faultConfirmed: true,
        rootCause: currentStep.instructionEn,
      };
    }
  }

  if (lang === 'en') {
    return {
      type: 'acknowledged',
      lang: 'en',
      message: `Noted ${reading.value} ${reading.unit}. Moving to the next step.`,
      spokenResponse: `Noted ${reading.value} ${reading.unit}. Moving to the next inspection step.`,
      advanceStep: true,
    };
  }

  return {
    type: 'acknowledged',
    lang: 'hi',
    message: `${reading.value} ${reading.unit} reading note kar li. Agle step pe chalo.`,
    spokenResponse: `${reading.value} ${reading.unit} reading note kar li. Agle step pe chalo.`,
    advanceStep: true,
  };
}

export function getProactiveCheckIn(diagnostic, currentStepIdx = 0, vehicle = null, lang = 'en', checkInCount = 0) {
  const vName = vehicle ? `${vehicle.brand || ''} ${vehicle.name}`.trim() : (lang === 'en' ? 'vehicle' : 'gaadi');

  if (diagnostic && diagnostic.steps && diagnostic.steps[currentStepIdx]) {
    const step = diagnostic.steps[currentStepIdx];
    const target = step.normalRange ? `${step.normalRange.min}–${step.normalRange.max} ${step.unit}` : null;

    if (lang === 'en') {
      if (checkInCount <= 1) {
        return target
          ? `Take your time ustaad! Were you able to check step ${currentStepIdx + 1} with the multimeter? Target is ${target}.`
          : `Take your time ustaad! Were you able to inspect step ${currentStepIdx + 1} on the ${vName}?`;
      }
      return `Still working on step ${currentStepIdx + 1}? No rush at all—I'm right here in the background listening whenever you're ready.`;
    }

    if (checkInCount <= 1) {
      return target
        ? `Araam se check karo ustaad! Step ${currentStepIdx + 1} ka multimeter reading mila kya? Target ${target} hona chahiye.`
        : `Araam se check karo ustaad! ${vName} ka step ${currentStepIdx + 1} check hua kya?`;
    }
    return `Step ${currentStepIdx + 1} check ho raha hai na? Koi jaldi nahi hai—main background me sun raha hoon, jab ho jaaye bata dena.`;
  }

  if (lang === 'en') {
    return `Still inspecting the ${vName}? Take your time—whenever you see a symptom or OBD code, speak aloud and I'll guide you.`;
  }
  return `${vName} check ho rahi hai na ustaad? Araam se dekho—jab bhi symptom ya code dikhe, bas bol dena, main sun raha hoon.`;
}
