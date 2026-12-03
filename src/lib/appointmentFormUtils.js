// Shared appointment-form helpers used by both booking form variants
// (Appointment.jsx and AppointmentModal.jsx). This logic was previously
// copy-pasted into both components, so every fix had to be made twice.
// generateSlotsForDoctor accepts an optional activeTiming override (used by
// the modal); called with one argument it uses the doctor's workingHours,
// exactly as the page variant always did.

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const formatCNIC = (val) => {
  if (!val) return "";
  const digits = val.replace(/\D/g, "").slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
};

// Formats a local Date object into "YYYY-MM-DD" without UTC shift
export const formatLocalDateToYYYYMMDD = (d) => {
  if (!d) return "";
  const dateObj = new Date(d);
  if (isNaN(dateObj.getTime())) return "";
  const yyyy = dateObj.getFullYear();
  const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
  const dd = String(dateObj.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

// Parses "YYYY-MM-DD" string into local Date object without UTC shift
export const parseYYYYMMDDToLocalDate = (str) => {
  if (!str || typeof str !== "string") return null;
  const parts = str.split("-");
  if (parts.length === 3) {
    const yyyy = parseInt(parts[0], 10);
    const mm = parseInt(parts[1], 10) - 1;
    const dd = parseInt(parts[2], 10);
    if (!isNaN(yyyy) && !isNaN(mm) && !isNaN(dd)) {
      return new Date(yyyy, mm, dd);
    }
  }
  return null;
};

export const calculateAgeFromDOB = (dobStr) => {
  if (!dobStr) return "";
  const birthDate = new Date(dobStr);
  const today = new Date();
  if (isNaN(birthDate.getTime())) return "";
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 ? age.toString() : "0";
};

// Auto-formats and clamps user typed date as DD/MM/YYYY
export const formatDateInputString = (val, maxYearLimit = new Date().getFullYear()) => {
  if (!val) return "";
  let digits = val.replace(/\D/g, "").slice(0, 8);
  if (digits.length === 0) return "";

  let ddStr = "";
  let mmStr = "";
  let yyyyStr = "";

  // 1. Day Part (first 2 digits, max 31)
  if (digits.length >= 1) {
    if (digits.length === 1) {
      ddStr = digits;
    } else {
      let dd = parseInt(digits.slice(0, 2), 10);
      if (isNaN(dd) || dd < 1) dd = 1;
      if (dd > 31) dd = 31;
      ddStr = String(dd).padStart(2, "0");
    }
  }

  // 2. Month Part (digits 3-4, max 12)
  if (digits.length >= 3) {
    if (digits.length === 3) {
      mmStr = digits.slice(2, 3);
    } else {
      let mm = parseInt(digits.slice(2, 4), 10);
      if (isNaN(mm) || mm < 1) mm = 1;
      if (mm > 12) mm = 12;
      mmStr = String(mm).padStart(2, "0");
    }
  }

  // 3. Year Part (digits 5-8, max maxYearLimit)
  if (digits.length >= 5) {
    yyyyStr = digits.slice(4);
    if (yyyyStr.length === 4) {
      let yyyy = parseInt(yyyyStr, 10);
      if (isNaN(yyyy) || yyyy < 1900) yyyy = 1900;
      if (yyyy > maxYearLimit) yyyy = maxYearLimit;
      yyyyStr = String(yyyy);
    }
  }

  if (digits.length > 4) {
    return `${ddStr}/${mmStr}/${yyyyStr}`;
  }
  if (digits.length > 2) {
    return `${ddStr}/${mmStr}`;
  }
  return ddStr;
};

// Parses typed DD/MM/YYYY into YYYY-MM-DD with strict boundary checks
export const parseDDMMYYYYToYYYYMMDD = (str, maxYearLimit = new Date().getFullYear()) => {
  if (!str) return null;
  const parts = str.split("/");
  if (parts.length === 3 && parts[0].length === 2 && parts[1].length === 2 && parts[2].length === 4) {
    let dd = parseInt(parts[0], 10);
    let mm = parseInt(parts[1], 10);
    let yyyy = parseInt(parts[2], 10);

    if (isNaN(dd) || isNaN(mm) || isNaN(yyyy)) return null;

    if (mm < 1) mm = 1;
    if (mm > 12) mm = 12;

    if (yyyy < 1900) yyyy = 1900;
    if (yyyy > maxYearLimit) yyyy = maxYearLimit;

    // Check max days in that month
    const maxDaysInMonth = new Date(yyyy, mm, 0).getDate();
    if (dd < 1) dd = 1;
    if (dd > maxDaysInMonth) dd = maxDaysInMonth;

    return `${yyyy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
  }
  return null;
};

export const parseTimeToMinutes = (timeStr, defaultMinutes) => {
  if (!timeStr || typeof timeStr !== "string") return defaultMinutes;
  const str = timeStr.trim();
  const isPM = /pm/i.test(str);
  const isAM = /am/i.test(str);
  const cleanStr = str.replace(/(am|pm)/i, "").trim();
  const parts = cleanStr.split(":");
  let hours = parseInt(parts[0], 10);
  let minutes = parts[1] ? parseInt(parts[1], 10) : 0;
  if (isNaN(hours)) return defaultMinutes;
  if (isNaN(minutes)) minutes = 0;

  if (isPM && hours < 12) hours += 12;
  if (isAM && hours === 12) hours = 0;

  return hours * 60 + minutes;
};

export const generateSlotsForDoctor = (doctorObj, activeTiming = null) => {
  const startTimeStr = activeTiming ? activeTiming.startTime : doctorObj?.workingHours?.start;
  const endTimeStr = activeTiming ? activeTiming.endTime : doctorObj?.workingHours?.end;

  const startM = parseTimeToMinutes(startTimeStr, 540); // 9:00 AM
  const endM = parseTimeToMinutes(endTimeStr, 900);     // 3:00 PM (15:00)

  let slots = [];
  let currentM = startM;

  while (currentM + 60 <= endM) {
    const nextM = currentM + 60;
    const formatTimeM = (totalM) => {
      let h = Math.floor(totalM / 60) % 24;
      let m = totalM % 60;
      const period = h >= 12 ? "PM" : "AM";
      const displayH = h % 12 === 0 ? 12 : h % 12;
      return `${displayH.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")} ${period}`;
    };
    slots.push(`${formatTimeM(currentM)} - ${formatTimeM(nextM)}`);
    currentM += 60;
  }

  if (slots.length === 0) {
    return [
      "09:00 AM - 10:00 AM",
      "10:00 AM - 11:00 AM",
      "11:00 AM - 12:00 PM",
      "12:00 PM - 01:00 PM",
      "01:00 PM - 02:00 PM",
      "02:00 PM - 03:00 PM",
    ];
  }
  return slots;
};
