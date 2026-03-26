const { getPatientId, toFiniteNumber, uniqueSorted } = require("./utils");

// Parse "systolic/diastolic" strings and reject partial or malformed readings.
function parseBloodPressure(bp) {
  if (typeof bp !== "string" || !bp.includes("/")) {
    return { systolic: null, diastolic: null };
  }

  const [sRaw, dRaw] = bp.split("/");
  const systolic = toFiniteNumber(sRaw);
  const diastolic = toFiniteNumber(dRaw);

  if (systolic === null || diastolic === null) {
    return { systolic: null, diastolic: null };
  }

  return { systolic, diastolic };
}

// Apply the blood pressure scoring rules using the higher-risk category.
function getBloodPressureScore(bp) {
  const { systolic, diastolic } = parseBloodPressure(bp);

  if (systolic === null || diastolic === null) {
    return 0;
  }

  if (systolic >= 140 || diastolic >= 90) {
    return 4;
  }

  if (
    (systolic >= 130 && systolic <= 139) ||
    (diastolic >= 80 && diastolic <= 89)
  ) {
    return 3;
  }

  if (systolic >= 120 && systolic <= 129 && diastolic < 80) {
    return 2;
  }

  if (systolic < 120 && diastolic < 80) {
    return 1;
  }

  return 0;
}

// Fever scoring uses the Fahrenheit thresholds from the assessment.
function getTemperatureScore(temp) {
  const temperature = toFiniteNumber(temp);

  if (temperature === null) {
    return 0;
  }

  if (temperature >= 101) {
    return 2;
  }

  if (temperature >= 99.6 && temperature <= 100.9) {
    return 1;
  }

  return 0;
}

// Ages above 65 get extra risk; all valid younger ages score 1.
function getAgeScore(age) {
  const normalizedAge = toFiniteNumber(age);

  if (normalizedAge === null) {
    return 0;
  }

  if (normalizedAge > 65) {
    return 2;
  }

  return 1;
}

// Flag patients with invalid or missing BP, temperature, or age values.
function hasDataQualityIssue(patient) {
  const { systolic, diastolic } = parseBloodPressure(patient?.blood_pressure);
  const temperature = toFiniteNumber(patient?.temperature);
  const age = toFiniteNumber(patient?.age);

  return (
    systolic === null ||
    diastolic === null ||
    temperature === null ||
    age === null
  );
}

// Build the exact payload shape required by the assessment submission API.
function buildAssessmentPayload(patients) {
  const highRiskPatients = [];
  const feverPatients = [];
  const dataQualityIssues = [];

  for (let index = 0; index < patients.length; index += 1) {
    const patient = patients[index];
    const patientId = getPatientId(patient, index);
    const temperature = toFiniteNumber(patient?.temperature);

    // Total risk is the sum of BP, temperature, and age category scores.
    const totalRisk =
      getBloodPressureScore(patient?.blood_pressure) +
      getTemperatureScore(patient?.temperature) +
      getAgeScore(patient?.age);

    if (totalRisk >= 4) {
      highRiskPatients.push(patientId);
    }

    if (temperature !== null && temperature >= 99.6) {
      feverPatients.push(patientId);
    }

    if (hasDataQualityIssue(patient)) {
      dataQualityIssues.push(patientId);
    }
  }

  return {
    high_risk_patients: uniqueSorted(highRiskPatients),
    fever_patients: uniqueSorted(feverPatients),
    data_quality_issues: uniqueSorted(dataQualityIssues),
  };
}

module.exports = {
  buildAssessmentPayload,
  getAgeScore,
  getBloodPressureScore,
  getTemperatureScore,
  hasDataQualityIssue,
  parseBloodPressure,
};
