/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - MULTI-LANGUAGE I18N SERVICE (i18nService.js)
   Supports configurable languages: English (en), Marathi (mr), Hindi (hi)
   ========================================================================== */

export const AVAILABLE_LANGUAGES = [
  { code: 'en', label: 'English', nativeName: 'English' },
  { code: 'mr', label: 'Marathi', nativeName: 'मराठी' },
  { code: 'hi', label: 'Hindi', nativeName: 'हिंदी' }
];

export function getAvailableLanguages() {
  return AVAILABLE_LANGUAGES;
}

export const translations = {
  en: {
    // Branding & Header
    brand_name: "Karajgikar",
    brand_sub: "JEWELLERS",
    brand_tagline: "ESTD. 1958 • SOLAPUR",
    quick_add: "+ Quick Add",
    theme_light: "Light Mode",
    theme_dark: "Dark Mode",
    rates_ticker_title: "Today's Metal Rates:",
    edit_rates: "Edit Rates ✏️",

    // Navigation
    nav_dashboard: "Dashboard",
    nav_customers: "Customers",
    nav_purchases: "Purchases",
    nav_followups: "Follow-ups",
    nav_birthdays: "Birthdays & Anniv.",
    nav_festivals: "Festivals",
    nav_inactive: "Win-Back List",
    nav_messages: "Message Queue",
    nav_logs: "Logs & Diagnostics",
    nav_settings: "Settings",

    // Win-back Section
    winback_title: "Inactive Customer Win-Back List",
    winback_sub: "Customers who have not visited your showroom in a long time. Filter by 6 months, 1 year, 1.5 years, or 2+ years.",
    re_engage_btn: "Send Win-Back Message",
    winback_period: "Inactive Period",
    six_months: "6+ Months",
    one_year: "1+ Year",
    one_half_years: "1.5+ Years",
    two_years: "2+ Years",

    // Dashboard
    dash_title: "Business Relationship Dashboard",
    dash_subtitle: "Welcome back. Here is your relationship statistics overview for today.",
    stat_customers: "Total Customers",
    stat_purchases: "Recorded Purchases",
    stat_followups: "Active Follow-ups",
    stat_wishes: "Upcoming Wishes",
    stat_sub_customers: "Active registered records",
    stat_sub_purchases: "Customer purchase bills",
    stat_sub_followups: "Pending customer callbacks",
    stat_sub_wishes: "Next 7 days celebration",

    // Quick Actions
    dash_quick_actions: "Quick Relationship Actions",
    action_add_customer: "Register Customer",
    action_add_purchase: "Record Purchase",
    action_add_followup: "Schedule Follow-up",

    // Today's Actions Table
    todays_actions_title: "Today's Actions Required",
    todays_actions_sub: "Immediate customer follow-ups and celebration greetings due for today.",
    col_action_type: "Action Type",
    col_customer_name: "Customer Name",
    col_contact: "Contact",
    col_event_details: "Event / Inquiry Details",
    col_urgency: "Urgency",
    col_actions: "Action",
    no_actions_today: "No Actions Required Today",
    no_actions_sub: "All follow-ups and greetings for today have been completed.",

    // Customer Directory
    cust_title: "Customer Directory",
    cust_sub: "Manage customer records, contact info, and view purchase histories.",
    search_placeholder: "Search by name, mobile, city...",
    filter_all_cities: "All Cities / Villages",
    filter_all_tags: "All Customer Groups",
    export_csv: "Export CSV",
    col_id: "ID",
    col_name: "Full Name",
    col_city: "City / Village",
    col_tier: "VIP Tier",
    col_total_spent: "Lifetime Purchases",
    col_registered: "Registered",

    // VIP Tiers
    tier_silver: "Silver Member",
    tier_gold: "Gold VIP",
    tier_diamond: "Diamond Royal VIP",

    // Settings
    settings_title: "Settings & System Configurations",
    settings_sub: "Manage business details, visual themes, automated wishes, and database backups.",
    btn_save_config: "Save Configurations",

    // UI Updates
    col_birth_date: "Birth Date",
    col_anniversary_date: "Anniversary Date",
    customer_photo: "Customer Photo",
    capture_photo: "Capture Photo",
    retake_photo: "Retake Photo",
    open_camera: "Open Webcam",
    save_photo: "Save Photo",
    update_photo: "Update Photo",
    lang_settings_title: "Language & Localization",
    lang_settings_sub: "Configure active interface language across the CRM.",
    festival_name: "Festival Name",
    festival_date: "Festival Date",

    // Dashboard celebrations
    upcoming_celebrations_title: "Upcoming Birthdays & Anniversaries",
    upcoming_celebrations_sub: "Customers celebrating in the next 7 days",
    no_celebrations_title: "No Upcoming Celebrations",
    no_celebrations_sub: "No birthdays or anniversaries in the next 7 days."
  },

  mr: {
    // Branding & Header (मराठी)
    brand_name: "करजगीकर",
    brand_sub: "ज्वेलर्स",
    brand_tagline: "स्थापना १९५८ • सोलापूर",
    quick_add: "+ नवीन नोंद",
    theme_light: "लाईट मोड",
    theme_dark: "डार्क मोड",
    rates_ticker_title: "आजचे सोन्या-चांदीचे दर:",
    edit_rates: "दर बदला ✏️",

    // Navigation
    nav_dashboard: "डॅशबोर्ड",
    nav_customers: "ग्राहक यादी",
    nav_purchases: "खरेदी नोंदी",
    nav_followups: "फॉलो-अप",
    nav_birthdays: "वाढदिवस व वर्धापनदिन",
    nav_festivals: "सण",
    nav_inactive: "सुप्त ग्राहक यादी",
    nav_messages: "संदेश रांग (Queue)",
    nav_logs: "लॉग्स व निदान (Logs)",
    nav_settings: "सेटिंग्ज",

    // Win-back Section
    winback_title: "पुनःसंपर्क ग्राहक यादी (Win-Back)",
    winback_sub: "खूप दिवसांपासून खरेदी न केलेले ग्राहक. ६ महिने, १ वर्ष किंवा २+ वर्षांचे फिल्टर वापरा.",
    re_engage_btn: "सवलत संदेश पाठवा",
    winback_period: "कालावधी",
    six_months: "६+ महिने",
    one_year: "१+ वर्ष",
    one_half_years: "१.५+ वर्ष",
    two_years: "२+ वर्षे",

    // Dashboard
    dash_title: "व्यवसाय व ग्राहक संबंध डॅशबोर्ड",
    dash_subtitle: "स्वागत आहे. आजची महत्त्वाची आकडेवारी आणि कामे खालीलप्रमाणे आहेत.",
    stat_customers: "एकूण नोंदणीकृत ग्राहक",
    stat_purchases: "खरेदी नोंदी",
    stat_followups: "प्रलंबित फॉलो-अप",
    stat_wishes: "पुढील शुभेच्छा",
    stat_sub_customers: "सक्रिय ग्राहक संख्या",
    stat_sub_purchases: "एकूण बिले",
    stat_sub_followups: "आज करावयाचे कॉल्स",
    stat_sub_wishes: "पुढील ७ दिवसांतील सण/वाढदिवस",

    // Quick Actions
    dash_quick_actions: "त्वरित कृती",
    action_add_customer: "नवीन ग्राहक जोडा",
    action_add_purchase: "खरेदी नोंदवा",
    action_add_followup: "फॉलो-अप जोडा",

    // Today's Actions Table
    todays_actions_title: "आजची महत्त्वाची कामे",
    todays_actions_sub: "आजचे वाढदिवस, वर्धापनदिन आणि ग्राहकांना द्यावयाचे कॉल्स.",
    col_action_type: "प्रकार",
    col_customer_name: "ग्राहकाचे नाव",
    col_contact: "मोबाईल",
    col_event_details: "तपशील",
    col_urgency: "प्राधान्य",
    col_actions: "कृती",
    no_actions_today: "आज कोणतीही प्रलंबित कामे नाहीत",
    no_actions_sub: "आजचे सर्व फॉलो-अप व शुभेच्छा संदेश पूर्ण झाले आहेत.",

    // Customer Directory
    cust_title: "ग्राहक निर्देशिका",
    cust_sub: "ग्राहकांची माहिती, खरेदीचा इतिहास आणि संपर्क नोंदी व्यवस्थापित करा.",
    search_placeholder: "नाव, मोबाईल किंवा शहराने शोधा...",
    filter_all_cities: "सर्व शहरे / गावे",
    filter_all_tags: "सर्व ग्राहक गट",
    export_csv: "CSV डाउनलोड",
    col_id: "आयडी",
    col_name: "ग्राहकाचे नाव",
    col_city: "गाव / शहर",
    col_tier: "VIP वर्ग",
    col_total_spent: "एकूण खरेदी",
    col_registered: "नोंदणी तारीख",

    // VIP Tiers
    tier_silver: "सिल्व्हर सदस्य",
    tier_gold: "गोल्ड व्ही.आय.पी.",
    tier_diamond: "डायमंड रॉयल व्ही.आय.पी.",

    // Settings
    settings_title: "सिस्टम व दुकान सेटिंग्ज",
    settings_sub: "दुकानाची माहिती, संदेश टेम्पलेट्स, बॅकअप आणि पासवर्ड व्यवस्थापन.",
    btn_save_config: "माहिती जतन करा",

    // UI Updates
    col_birth_date: "जन्म तारीख",
    col_anniversary_date: "वर्धापनदिन तारीख",
    customer_photo: "ग्राहकाचे छायाचित्र",
    capture_photo: "फोटो काढा",
    retake_photo: "पुन्हा फोटो काढा",
    open_camera: "कॅमेरा सुरू करा",
    save_photo: "फोटो जतन करा",
    update_photo: "फोटो बदला",
    lang_settings_title: "भाषा सेटिंग्ज",
    lang_settings_sub: "तुमची पसंतीची भाषा निवडा.",
    festival_name: "सणाचे नाव",
    festival_date: "सणाची तारीख",

    // Dashboard celebrations
    upcoming_celebrations_title: "पुढील वाढदिवस व वर्धापनदिन",
    upcoming_celebrations_sub: "पुढील ७ दिवसांतील सण व वाढदिवस साजरे करणारे ग्राहक",
    no_celebrations_title: "पुढील कोणतेही उत्सव नाहीत",
    no_celebrations_sub: "पुढील ७ दिवसांत कोणताही वाढदिवस किंवा वर्धापनदिन नाही."
  },

  hi: {
    // Branding & Header (हिंदी)
    brand_name: "करजगीकर",
    brand_sub: "ज्वेलर्स",
    brand_tagline: "स्थापना १९५८ • सोलापूर",
    quick_add: "+ नया जोड़ें",
    theme_light: "लाइट मोड",
    theme_dark: "डार्क मोड",
    rates_ticker_title: "आज के सोने-चांदी के भाव:",
    edit_rates: "भाव बदलें ✏️",

    // Navigation
    nav_dashboard: "डैशबोर्ड",
    nav_customers: "ग्राहक सूची",
    nav_purchases: "खरीद रिकॉर्ड",
    nav_followups: "फॉलो-अप",
    nav_birthdays: "जन्मदिन व वर्षगांठ",
    nav_festivals: "त्योहार",
    nav_inactive: "निष्क्रिय ग्राहक सूची",
    nav_messages: "संदेश कतार (Queue)",
    nav_logs: "लॉग्स और डायग्नोस्टिक्स",
    nav_settings: "सेटिंग्स",

    // Win-back Section
    winback_title: "निष्क्रिय ग्राहक संपर्क सूची",
    winback_sub: "लंबे समय से न आने वाले ग्राहक। ६ महीने, १ वर्ष या २+ वर्ष के अनुसार फ़िल्टर करें।",
    re_engage_btn: "ऑफर संदेश भेजें",
    winback_period: "अवधि",
    six_months: "६+ महीने",
    one_year: "१+ वर्ष",
    one_half_years: "१.५+ वर्ष",
    two_years: "२+ वर्ष",

    // Dashboard
    dash_title: "व्यापार व ग्राहक संबंध डैशबोर्ड",
    dash_subtitle: "वापसी पर स्वागत है। आज के महत्वपूर्ण आंकड़े नीचे दिए गए हैं।",
    stat_customers: "कुल ग्राहक",
    stat_purchases: "खरीद बिल",
    stat_followups: "लंबित फॉलो-अप",
    stat_wishes: "आगामी शुभकामनाएं",
    stat_sub_customers: "सक्रिय पंजीकृत ग्राहक",
    stat_sub_purchases: "कुल जारी किए गए बिल",
    stat_sub_followups: "आज के कॉल रिमाइंडर",
    stat_sub_wishes: "अगले ७ दिनों के उत्सव",

    // Quick Actions
    dash_quick_actions: "त्वरित कार्य",
    action_add_customer: "नया ग्राहक",
    action_add_purchase: "खरीद दर्ज करें",
    action_add_followup: "फॉलो-अप शेड्यूल",

    // Today's Actions Table
    todays_actions_title: "आज के आवश्यक कार्य",
    todays_actions_sub: "आज के जन्मदिन, वर्षगांठ और महत्वपूर्ण ग्राहक संपर्क।",
    col_action_type: "प्रकार",
    col_customer_name: "ग्राहक का नाम",
    col_contact: "मोबाइल",
    col_event_details: "विवरण",
    col_urgency: "प्राथमिकता",
    col_actions: "कार्यवाही",
    no_actions_today: "आज कोई लंबित कार्य नहीं है",
    no_actions_sub: "आज के सभी फॉलो-अप और बधाई संदेश पूरे हो चुके हैं।",

    // Customer Directory
    cust_title: "ग्राहक निर्देशिका",
    cust_sub: "ग्राहकों के विवरण, खरीद इतिहास और संपर्क जानकारी प्रबंधित करें।",
    search_placeholder: "नाम, मोबाइल या शहर से खोजें...",
    filter_all_cities: "सभी शहर / गाँव",
    filter_all_tags: "सभी ग्राहक समूह",
    export_csv: "CSV निर्यात",
    col_id: "आईडी",
    col_name: "ग्राहक का नाम",
    col_city: "शहर / गाँव",
    col_tier: "VIP श्रेणी",
    col_total_spent: "कुल खरीदारी",
    col_registered: "पंजीकरण तिथि",

    // VIP Tiers
    tier_silver: "सिल्वर सदस्य",
    tier_gold: "गोल्ड वी.आई.पी.",
    tier_diamond: "डायमंड रॉयल वी.आई.पी.",

    // Settings
    settings_title: "सिस्टम और स्टोर सेटिंग्स",
    settings_sub: "दुकान का विवरण, बधाई संदेश, डेटा बैकअप और सुरक्षा सेटिंग्स।",
    btn_save_config: "सेटिंग्स सहेजें",

    // UI Updates
    col_birth_date: "जन्म तिथि",
    col_anniversary_date: "वर्षगांठ तिथि",
    customer_photo: "ग्राहक फोटो",
    capture_photo: "फोटो खींचें",
    retake_photo: "दोबारा फोटो लें",
    open_camera: "कैमरा खोलें",
    save_photo: "फोटो सहेजें",
    update_photo: "फोटो बदलें",
    lang_settings_title: "भाषा सेटिंग्स",
    lang_settings_sub: "अपनी पसंदीदा भाषा का चयन करें।",
    festival_name: "त्योहार का नाम",
    festival_date: "त्योहार की तिथि",

    // Dashboard celebrations
    upcoming_celebrations_title: "आगामी जन्मदिन व वर्षगांठ",
    upcoming_celebrations_sub: "अगले ७ दिनों में उत्सव मनाने वाले ग्राहक",
    no_celebrations_title: "कोई आगामी उत्सव नहीं",
    no_celebrations_sub: "अगले ७ दिनों में कोई जन्मदिन या वर्षगांठ नहीं है।"
  }
};

export function getTranslation(lang, key) {
  const currentLang = translations[lang] || translations.en;
  return currentLang[key] || translations.en[key] || key;
}
