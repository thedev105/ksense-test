const MAX_RETRIES = 6;

// Pause between retries so transient API failures can recover.
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Convert loose API values to finite numbers and reject invalid inputs.
function toFiniteNumber(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return null;
    }

    const numeric = Number(trimmed);
    return Number.isFinite(numeric) ? numeric : null;
  }

  return null;
}

// Normalize inconsistent API payload shapes into a single structure.
function normalizeJsonPayload(payload) {
  if (Array.isArray(payload)) {
    return { data: payload, pagination: null };
  }

  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    return { data: [], pagination: null };
  }

  if (Array.isArray(payload.data)) {
    return payload;
  }

  if (Array.isArray(payload.patients)) {
    payload.data = payload.patients;
    return payload;
  }

  if (
    payload.data &&
    typeof payload.data === "object" &&
    !Array.isArray(payload.data) &&
    Array.isArray(payload.data.patients)
  ) {
    return {
      ...payload,
      data: payload.data.patients,
      pagination: payload.pagination || payload.data.pagination || null,
    };
  }

  return {
    ...payload,
    data: [],
  };
}

// Retry rate limits and intermittent server failures before giving up.
async function requestJson(url, options = {}, retries = MAX_RETRIES) {
  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      const response = await fetch(url, options);
      const text = await response.text();
      let payload = null;

      if (text.trim()) {
        try {
          payload = JSON.parse(text);
        } catch (error) {
          throw new Error(`Invalid JSON response: ${text.slice(0, 200)}`);
        }
      }

      if (response.ok) {
        return payload;
      }

      if ([429, 500, 503].includes(response.status)) {
        await sleep(400 * 2 ** attempt + Math.floor(Math.random() * 400));
        continue;
      }

      throw new Error(`HTTP ${response.status}: ${JSON.stringify(payload)}`);
    } catch (error) {
      if (attempt === retries - 1) {
        throw error;
      }

      await sleep(400 * 2 ** attempt + Math.floor(Math.random() * 400));
    }
  }

  throw new Error(`Request failed after ${retries} attempts: ${url}`);
}

// Use the provided patient id when possible, otherwise generate a fallback.
function getPatientId(patient, fallbackIndex) {
  const patientId = typeof patient?.patient_id === "string" ? patient.patient_id.trim() : "";
  if (patientId) {
    return patientId;
  }

  const fallbackId = typeof patient?.id === "string" ? patient.id.trim() : "";
  if (fallbackId) {
    return fallbackId;
  }

  return `UNKNOWN_${fallbackIndex + 1}`;
}

// Remove duplicates and keep output arrays stable for submission.
function uniqueSorted(values) {
  return [...new Set(values)].sort();
}

module.exports = {
  getPatientId,
  normalizeJsonPayload,
  requestJson,
  sleep,
  toFiniteNumber,
  uniqueSorted,
};
