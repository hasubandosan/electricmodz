// Серьёзность кодов issues (совпадает с data/issues.json, проверяется тестом).
export const SEV = {
  SHORT_CIRCUIT: 'error', OPEN_CIRCUIT: 'error', SWITCH_ON_NEUTRAL: 'danger',
  BREAKER_CABLE_MISMATCH: 'danger', NO_EARTH: 'warning', PE_MIXED: 'danger',
  OVERLOAD: 'danger', WRONG_VOLTAGE: 'danger', LAMP_OK: 'ok',
  LEAK_TRIP: 'warning', FAULT_NO_RCD: 'danger', CASE_LIVE: 'danger', RCD_N_BYPASS: 'error',
};
export const issue = (code, refs = [], params = {}) => ({ code, severity: SEV[code], refs, params });
