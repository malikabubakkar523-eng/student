const FIXED_OCCASIONS = {
  "1-1": {
    key: "new_year",
    label: "New Year",
    greeting: "Happy New Year",
    subtitle: "Wishing you a bright year of learning and building.",
    iconKey: "sparkles",
    theme: "celebration",
    priority: "primary"
  },
  "2-5": {
    key: "kashmir_day",
    label: "Kashmir Day",
    greeting: "Kashmir Solidarity Day",
    subtitle: "Standing together in peace, dignity, and solidarity.",
    iconKey: "flag",
    theme: "pakistan",
    priority: "primary"
  },
  "3-8": {
    key: "womens_day",
    label: "Women's Day",
    greeting: "Happy Women's Day",
    subtitle: "Celebrating women leading technology and education.",
    iconKey: "sparkles",
    theme: "celebration",
    priority: "primary"
  },
  "3-23": {
    key: "pakistan_day",
    label: "Pakistan Day",
    greeting: "Happy Pakistan Day",
    subtitle: "Unity, Faith, and Discipline — celebrating 23rd March.",
    iconKey: "flag",
    theme: "pakistan",
    priority: "primary"
  },
  "5-1": {
    key: "labour_day",
    label: "Labour Day",
    greeting: "Happy Labour Day",
    subtitle: "Honoring dedication, craft, and hard work everywhere.",
    iconKey: "award",
    theme: "celebration",
    priority: "primary"
  },
  "5-28": {
    key: "youm_e_takbeer",
    label: "Youm-e-Takbeer",
    greeting: "Youm-e-Takbeer",
    subtitle: "Remembering a historic milestone for Pakistan.",
    iconKey: "flag",
    theme: "pakistan",
    priority: "primary"
  },
  "6-5": {
    key: "environment_day",
    label: "Environment Day",
    greeting: "World Environment Day",
    subtitle: "Small daily choices build a cleaner, greener planet.",
    iconKey: "sparkles",
    theme: "pakistan",
    priority: "primary"
  },
  "8-14": {
    key: "independence_day",
    label: "14th August",
    greeting: "Happy Independence Day",
    subtitle: "Pakistan Zindabad — wishing you a proud 14th August.",
    iconKey: "flag",
    theme: "pakistan",
    priority: "primary"
  },
  "9-6": {
    key: "defence_day",
    label: "Defence Day",
    greeting: "Defence Day",
    subtitle: "Remembering our heroes with gratitude and pride.",
    iconKey: "flag",
    theme: "pakistan",
    priority: "primary"
  },
  "10-5": {
    key: "teachers_day",
    label: "Teachers' Day",
    greeting: "Happy Teachers' Day",
    subtitle: "Grateful to the mentors who guide every student forward.",
    iconKey: "award",
    theme: "celebration",
    priority: "primary"
  },
  "10-10": {
    key: "mental_health_day",
    label: "Wellness Day",
    greeting: "World Mental Health Day",
    subtitle: "Take a pause today — your wellbeing matters too.",
    iconKey: "sparkles",
    theme: "calm",
    priority: "primary"
  },
  "11-9": {
    key: "iqbal_day",
    label: "Iqbal Day",
    greeting: "Iqbal Day",
    subtitle: "Remembering Allama Iqbal's vision of knowledge and purpose.",
    iconKey: "award",
    theme: "pakistan",
    priority: "primary"
  },
  "12-25": {
    key: "quaid_day",
    label: "Quaid-e-Azam Day",
    greeting: "Quaid-e-Azam Day",
    subtitle: "Honoring Muhammad Ali Jinnah's timeless leadership.",
    iconKey: "flag",
    theme: "pakistan",
    priority: "primary"
  }
};

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getTimeOfDayInfo(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) {
    return { period: "morning", label: "Good morning", iconKey: "sunrise", theme: "morning" };
  }
  if (hour >= 12 && hour < 17) {
    return { period: "afternoon", label: "Good afternoon", iconKey: "sun", theme: "afternoon" };
  }
  if (hour >= 17 && hour < 21) {
    return { period: "evening", label: "Good evening", iconKey: "sunset", theme: "evening" };
  }
  return { period: "night", label: "Good night", iconKey: "moon", theme: "night" };
}

export function getIslamicDateParts(date = new Date()) {
  try {
    const formatter = new Intl.DateTimeFormat("en-u-ca-islamic", {
      day: "numeric",
      month: "numeric"
    });
    const parts = formatter.formatToParts(date);
    const month = Number(parts.find((p) => p.type === "month")?.value);
    const day = Number(parts.find((p) => p.type === "day")?.value);
    if (!Number.isFinite(month) || !Number.isFinite(day)) return null;
    return { month, day };
  } catch {
    return null;
  }
}

export function getSpecialOccasion(date = new Date(), islamicOverride = undefined) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  const fixed = FIXED_OCCASIONS[`${month}-${day}`];
  if (fixed) return fixed;

  // 256th day of the year — International Programmers' Day
  const progDay = isLeapYear(year) ? 12 : 13;
  if (month === 9 && day === progDay) {
    return {
      key: "programmers_day",
      label: "Programmers' Day",
      greeting: "Happy Programmers' Day",
      subtitle: "Celebrating the builders behind every great line of code.",
      iconKey: "code",
      theme: "celebration",
      priority: "primary"
    };
  }

  const hijri = islamicOverride === undefined ? getIslamicDateParts(date) : islamicOverride;
  if (hijri) {
    if (hijri.month === 10 && hijri.day >= 1 && hijri.day <= 3) {
      return {
        key: "eid_ul_fitr",
        label: "Eid-ul-Fitr",
        greeting: "Eid Mubarak",
        subtitle: "Wishing you and your family a joyful Eid-ul-Fitr.",
        iconKey: "moon_star",
        theme: "pakistan",
        priority: "primary"
      };
    }
    if (hijri.month === 12 && hijri.day >= 10 && hijri.day <= 12) {
      return {
        key: "eid_ul_adha",
        label: "Eid-ul-Adha",
        greeting: "Eid Mubarak",
        subtitle: "Wishing you and your family a blessed Eid-ul-Adha.",
        iconKey: "moon_star",
        theme: "pakistan",
        priority: "primary"
      };
    }
    if (hijri.month === 9 && hijri.day === 1) {
      return {
        key: "ramadan_start",
        label: "Ramadan",
        greeting: "Ramadan Mubarak",
        subtitle: "Wishing you peace, focus, and blessings this Ramadan.",
        iconKey: "moon_star",
        theme: "pakistan",
        priority: "primary"
      };
    }
    if (hijri.month === 9 && hijri.day >= 2 && hijri.day <= 30) {
      return {
        key: "ramadan",
        label: "Ramadan Kareem",
        greeting: null,
        subtitle: "Ramadan Kareem — wishing you a blessed day of learning.",
        iconKey: "moon_star",
        theme: "pakistan",
        priority: "secondary"
      };
    }
    if (hijri.month === 3 && hijri.day === 12) {
      return {
        key: "eid_milad",
        label: "12 Rabi' al-Awwal",
        greeting: "Eid Milad-un-Nabi Mubarak",
        subtitle: "Peace and blessings on this blessed day.",
        iconKey: "moon_star",
        theme: "pakistan",
        priority: "primary"
      };
    }
    if (hijri.month === 1 && hijri.day === 1) {
      return {
        key: "islamic_new_year",
        label: "Islamic New Year",
        greeting: "Happy Islamic New Year",
        subtitle: "Wishing you a peaceful and rewarding new Hijri year.",
        iconKey: "moon_star",
        theme: "calm",
        priority: "primary"
      };
    }
  }

  return null;
}

export function buildWelcomeGreeting({ name, date = new Date(), islamicOverride = undefined } = {}) {
  const firstName = String(name || "Student").trim().split(/\s+/)[0] || "Student";
  const timeInfo = getTimeOfDayInfo(date);
  const occasion = getSpecialOccasion(date, islamicOverride);

  if (occasion && occasion.priority === "primary" && occasion.greeting) {
    return {
      headline: `${occasion.greeting}, ${firstName}`,
      occasionNote: occasion.subtitle,
      occasionLabel: occasion.label,
      timeLabel: timeInfo.label,
      period: timeInfo.period,
      iconKey: occasion.iconKey,
      theme: occasion.theme,
      isSpecialDay: true
    };
  }

  return {
    headline: `${timeInfo.label}, ${firstName}`,
    occasionNote: occasion?.subtitle || null,
    occasionLabel: occasion?.label || null,
    timeLabel: timeInfo.label,
    period: timeInfo.period,
    iconKey: occasion?.iconKey || timeInfo.iconKey,
    theme: occasion?.theme || timeInfo.theme,
    isSpecialDay: false
  };
}
