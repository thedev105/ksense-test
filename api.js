const {
  getPatientId,
  normalizeJsonPayload,
  requestJson,
  sleep,
} = require("./utils");

const BASE_URL = "https://assessment.ksensetech.com/api";
const PAGE_LIMIT = 20;

// Fetch a single patient page and normalize inconsistent response formats.
async function fetchPatientsPage(apiKey, page) {
  const url = `${BASE_URL}/patients?page=${page}&limit=${PAGE_LIMIT}`;
  const payload = await requestJson(url, {
    method: "GET",
    headers: {
      "x-api-key": apiKey,
    },
  });

  return normalizeJsonPayload(payload);
}

// Fetch all pages, de-duplicate records, and handle pagination variations.
async function fetchAllPatients(apiKey) {
  const patientsById = new Map();
  let page = 1;
  let totalPages = null;

  while (true) {
    const result = await fetchPatientsPage(apiKey, page);
    const patients = Array.isArray(result?.data) ? result.data : [];

    for (let index = 0; index < patients.length; index += 1) {
      const patient = patients[index];
      const patientId = getPatientId(patient, patientsById.size + index);

      // Keep the first version of each patient id if duplicates appear.
      if (!patientsById.has(patientId)) {
        patientsById.set(patientId, {
          ...patient,
          patient_id: patientId,
        });
      }
    }

    // Prefer explicit pagination flags, then fall back to page math or page size.
    const pagination = result?.pagination;
    const hasNext =
      typeof pagination?.hasNext === "boolean"
        ? pagination.hasNext
        : typeof pagination?.page === "number" &&
            typeof pagination?.totalPages === "number"
          ? pagination.page < pagination.totalPages
          : patients.length === PAGE_LIMIT;

    if (typeof pagination?.totalPages === "number") {
      totalPages = pagination.totalPages;
    }

    if (!hasNext) {
      break;
    }

    page += 1;

    if (totalPages !== null && page > totalPages) {
      break;
    }

    await sleep(200);
  }

  return Array.from(patientsById.values());
}

// Submit the final alert lists to the assessment endpoint.
function submitAssessment(apiKey, payload) {
  return requestJson(`${BASE_URL}/submit-assessment`, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

module.exports = {
  fetchAllPatients,
  submitAssessment,
};
