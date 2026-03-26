const { fetchAllPatients, submitAssessment } = require("./api");
const { buildAssessmentPayload } = require("./risk");

const API_KEY =
  process.env.KSENSE_API_KEY ||
  "ak_501a5fd1ed54b7c8247ad477a75339a215bb6db2e60a4b7d";

// Coordinate data fetch, risk scoring, and submission.
async function main() {
  if (!API_KEY) {
    throw new Error("Missing API key. Set KSENSE_API_KEY or update API_KEY.");
  }

  const patients = await fetchAllPatients(API_KEY);
  console.log(`Fetched ${patients.length} unique patients`);

  const payload = buildAssessmentPayload(patients);
  console.log(JSON.stringify(payload, null, 2));

  const submissionResult = await submitAssessment(API_KEY, payload);
  console.log(JSON.stringify(submissionResult, null, 2));
}

// Exit non-zero so failures are visible in automation or CI.
main().catch((error) => {
  console.error("Failed:", error.message);
  process.exit(1);
});
