/* WRITE GATE. The one place that decides whether a feature may write to a booking.
   ZZZ test bookings are writable whenever WRITES_ENABLED is on. A real booking is writable for a feature only when REAL_WRITES[feature] is true. */
window.ReefGate = (function () {
  const C = () => window.REEF_CONFIG;
  const LABEL = { edit: "Edit tab", vendors: "Vendors and rates", contract: "Contract draft" };
  const isTest = name => String(name || "").startsWith(C().TEST_PREFIX);
  const isOpen = feature => !!(C().REAL_WRITES && C().REAL_WRITES[feature] === true);
  /* {ok, isTest, isReal, reason}. isReal = an allowed write to a non-test booking, which needs the extra tick. */
  function check(feature, name) {
    const test = isTest(name);
    let reason = null;
    if (!C().WRITES_ENABLED) reason = "Live editing is not switched on yet";
    else if (!test && !isOpen(feature)) reason = "Only " + C().TEST_PREFIX + " test records may be saved live right now. Real bookings are not open yet for: " + (LABEL[feature] || feature);
    return { ok: !reason, isTest: test, isReal: !test && !reason, reason };
  }
  const REAL_LABEL = "I checked this is the right booking";
  return { check, isTest, isOpen, LABEL, REAL_LABEL };
})();
