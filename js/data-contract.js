export const FIELD = {
  survived: 0,
  pclass: 1,
  sex: 2,
  age: 3,
  ageBand: 4,
  fare: 5,
  fareBand: 6,
  embarked: 7,
  familySize: 8,
  alone: 9,
  deck: 10,
  shipSection: 11,
  cabinType: 12,
  lifeboatAssigned: 13,
  distanceToLifeboat: 14,
  emergencyPriority: 15,
  mobility: 16,
  alarmHeard: 17,
  lifeJacket: 18,
  evacuationCompleted: 19,
  rescueTime: 20,
  survivalScore: 21,
  socialClass: 22,
  wealth: 23,
  nationality: 24,
  country: 25,
  travelPurpose: 26,
  bookingChannel: 27,
  responseBehavior: 28,
  stressResponse: 29,
  decisionTime: 30,
  familyRelationship: 31,
};

export const EXPECTED_FIELDS = [
  "Survived",
  "Pclass",
  "Sex",
  "Age",
  "AgeBand",
  "Fare",
  "FareBand",
  "Embarked",
  "FamilySize",
  "IsAlone",
  "ShipDeck",
  "ShipSection",
  "CabinType",
  "LifeboatAssigned",
  "DistanceToLifeboat",
  "EmergencyPriority",
  "MobilityStatus",
  "EmergencyAlarmHeard",
  "LifeJacketAvailable",
  "EvacuationCompleted",
  "RescueTime",
  "SurvivalProbabilityScore",
  "SocialClass",
  "WealthCategory",
  "Nationality",
  "CountryOfOrigin",
  "TravelPurpose",
  "BookingChannel",
  "EmergencyResponseBehavior",
  "StressResponse",
  "DecisionTimeSeconds",
  "FamilyRelationship",
];

const REQUIRED_DICTIONARIES = [
  "sex",
  "ageBand",
  "fareBand",
  "embarked",
  "deck",
  "cabinType",
  "mobility",
  "socialClass",
  "wealth",
  "responseBehavior",
  "stressResponse",
];

export function ageBandFor(age) {
  if (!Number.isFinite(age) || age < 0) return "Unknown";
  if (age < 13) return "Child";
  if (age < 20) return "Teen";
  if (age < 60) return "Adult";
  return "Senior";
}

export function survivalRate(rows) {
  if (!rows.length) return 0;
  let survived = 0;
  for (const row of rows) survived += row[FIELD.survived];
  return (survived / rows.length) * 100;
}

export function filterPassengers(rows, filters) {
  const sexIndex =
    filters.sex === "all" ? null : filters.sex === "female" ? 0 : 1;
  const classIndex =
    filters.pclass === "all" ? null : Number(filters.pclass);
  const portIndex =
    filters.embarked === "all" ? null : Number(filters.embarked);

  return rows.filter((row) => {
    if (sexIndex !== null && row[FIELD.sex] !== sexIndex) return false;
    if (classIndex !== null && row[FIELD.pclass] !== classIndex) return false;
    if (portIndex !== null && row[FIELD.embarked] !== portIndex) return false;
    if (
      filters.ageBand !== "all" &&
      ageBandFor(row[FIELD.age]) !== filters.ageBand
    ) {
      return false;
    }
    return true;
  });
}

export function validateDashboardPayload(payload) {
  if (!payload || !Array.isArray(payload.rows) || !payload.dictionaries) {
    throw new Error("数据包缺少 rows 或 dictionaries");
  }
  const fields = payload.meta?.fields;
  if (
    !Array.isArray(fields) ||
    fields.length !== EXPECTED_FIELDS.length ||
    fields.some((field, index) => field !== EXPECTED_FIELDS[index])
  ) {
    throw new Error("数据字段顺序与前端契约不一致");
  }
  if (payload.rows.some((row) => row.length !== EXPECTED_FIELDS.length)) {
    throw new Error("数据行长度与前端契约不一致");
  }
  const missingDictionaries = REQUIRED_DICTIONARIES.filter(
    (key) => !Array.isArray(payload.dictionaries[key]),
  );
  if (missingDictionaries.length) {
    throw new Error(`缺少分类字典: ${missingDictionaries.join(", ")}`);
  }
  if (
    payload.dictionaries.sex[0] !== "Female" ||
    payload.dictionaries.sex[1] !== "Male"
  ) {
    throw new Error("性别字典顺序必须为 Female、Male");
  }
  return payload;
}
