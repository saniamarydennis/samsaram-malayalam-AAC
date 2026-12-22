/**
 * സംസാരം (Samsaram) — Built-in Malayalam AAC Word List
 * ----------------------------------------------------
 * All built-in core words, quick phrases, categories, and everyday words
 * live in this single file so families, caregivers, or speech therapists
 * can easily edit, add, or adjust Malayalam phrasing for their local dialect.
 *
 * Fields:
 *   id          Unique stable identifier (do NOT reuse or change existing IDs
 *               after users start saving edits/recordings in IndexedDB).
 *   label       Malayalam word or phrase displayed on the button and spoken.
 *   englishHint Optional English meaning (hidden by default; toggled in Settings).
 *   emoji       Default emoji shown when no custom photo is attached.
 *   categoryId  Which category section this item belongs to.
 *   tone        Visual AAC color cue ('pronoun' | 'verb' | 'response' | 'help' |
 *               'phrase' | 'food' | 'drink' | 'feeling' | 'body' | 'toilet' |
 *               'family' | 'place' | 'activity' | 'greeting').
 *   isCore      True only for the pinned always-visible Core Words row.
 */

window.AAC_DATA = {
  // Always-visible core words (exact fixed positions for muscle memory)
  coreWords: [
    { id: "core_i", label: "ഞാൻ", englishHint: "I / Me", emoji: "🙋", categoryId: "core", tone: "pronoun", isCore: true },
    { id: "core_you", label: "നീ", englishHint: "You", emoji: "👉", categoryId: "core", tone: "pronoun", isCore: true },
    { id: "core_want", label: "വേണം", englishHint: "Want / Need", emoji: "🙏", categoryId: "core", tone: "verb", isCore: true },
    { id: "core_dont_want", label: "വേണ്ട", englishHint: "Don't want", emoji: "✋", categoryId: "core", tone: "response", isCore: true },
    { id: "core_yes", label: "അതെ", englishHint: "Yes", emoji: "✅", categoryId: "core", tone: "response", isCore: true },
    { id: "core_no", label: "അല്ല", englishHint: "No", emoji: "❌", categoryId: "core", tone: "response", isCore: true },
    { id: "core_help", label: "സഹായം", englishHint: "Help", emoji: "🆘", categoryId: "core", tone: "help", isCore: true },
    { id: "core_enough", label: "മതി", englishHint: "Enough / Stop", emoji: "🛑", categoryId: "core", tone: "help", isCore: true }
  ],

  // Category tabs shown on the main screen (in default order)
  categories: [
    { id: "quick", label: "പെട്ടെന്ന്", englishHint: "Quick Phrases", emoji: "💬", tone: "phrase" },
    { id: "food", label: "ഭക്ഷണം", englishHint: "Food", emoji: "🍚", tone: "food" },
    { id: "drink", label: "പാനീയങ്ങൾ", englishHint: "Drink", emoji: "💧", tone: "drink" },
    { id: "feelings", label: "വികാരങ്ങൾ", englishHint: "Feelings", emoji: "😊", tone: "feeling" },
    { id: "body", label: "ശരീരവും വേദനയും", englishHint: "Body & Pain", emoji: "🩹", tone: "body" },
    { id: "toilet", label: "ടോയ്‌ലറ്റ്", englishHint: "Toilet", emoji: "🚻", tone: "toilet" },
    { id: "family", label: "കുടുംബം", englishHint: "Family", emoji: "👨‍👩‍👧", tone: "family" },
    { id: "places", label: "സ്ഥലങ്ങൾ", englishHint: "Places", emoji: "🏠", tone: "place" },
    { id: "activities", label: "പ്രവർത്തനങ്ങൾ", englishHint: "Activities", emoji: "🎯", tone: "activity" },
    { id: "greetings", label: "അഭിവാദ്യങ്ങൾ", englishHint: "Greetings", emoji: "🙏", tone: "greeting" },
    { id: "mywords", label: "എന്റെ വാക്കുകൾ", englishHint: "My Words", emoji: "⭐", tone: "custom", isVirtual: true }
  ],

  // Built-in words & quick phrases grouped cleanly by category
  words: [
    // --- Quick Phrases (ത്വരിത വാക്യങ്ങൾ) ---
    { id: "q_water", label: "എനിക്ക് വെള്ളം വേണം", englishHint: "I want water", emoji: "💧", categoryId: "quick", tone: "drink" },
    { id: "q_hungry", label: "എനിക്ക് വിശക്കുന്നു", englishHint: "I am hungry", emoji: "🍽️", categoryId: "quick", tone: "food" },
    { id: "q_toilet", label: "എനിക്ക് ടോയ്‌ലറ്റിൽ പോകണം", englishHint: "I need the toilet", emoji: "🚻", categoryId: "quick", tone: "toilet" },
    { id: "q_pain", label: "എനിക്ക് വേദനിക്കുന്നു", englishHint: "I am in pain", emoji: "😣", categoryId: "quick", tone: "help" },
    { id: "q_help", label: "എന്നെ സഹായിക്കൂ", englishHint: "Please help me", emoji: "🆘", categoryId: "quick", tone: "help" },
    { id: "q_tired", label: "എനിക്ക് തളർച്ചയുണ്ട്", englishHint: "I am tired", emoji: "😴", categoryId: "quick", tone: "feeling" },
    { id: "q_wait", label: "കുറച്ചുനേരം കാത്തിരിക്കൂ", englishHint: "Please wait a moment", emoji: "⏳", categoryId: "quick", tone: "phrase" },
    { id: "q_not_understand", label: "എനിക്ക് മനസ്സിലായില്ല", englishHint: "I didn't understand", emoji: "🤔", categoryId: "quick", tone: "phrase" },
    { id: "q_repeat", label: "ഒന്നുകൂടി പറയൂ", englishHint: "Please say that again", emoji: "🔁", categoryId: "quick", tone: "phrase" },
    { id: "q_go_home", label: "എനിക്ക് വീട്ടിൽ പോകണം", englishHint: "I want to go home", emoji: "🏠", categoryId: "quick", tone: "place" },
    { id: "q_like", label: "എനിക്ക് ഇഷ്ടമാണ്", englishHint: "I like it", emoji: "❤️", categoryId: "quick", tone: "feeling" },
    { id: "q_dislike", label: "എനിക്ക് ഇഷ്ടമല്ല", englishHint: "I don't like it", emoji: "🙅", categoryId: "quick", tone: "response" },
    { id: "q_thanks", label: "നന്ദി", englishHint: "Thank you", emoji: "🙏", categoryId: "quick", tone: "greeting" },
    { id: "q_sorry", label: "ക്ഷമിക്കണം", englishHint: "Sorry / Excuse me", emoji: "😔", categoryId: "quick", tone: "greeting" },
    { id: "q_hot", label: "എനിക്ക് ചൂടാണ്", englishHint: "I feel hot", emoji: "🥵", categoryId: "quick", tone: "feeling" },
    { id: "q_cold", label: "എനിക്ക് തണുക്കുന്നു", englishHint: "I feel cold", emoji: "🥶", categoryId: "quick", tone: "feeling" },

    // --- 1. ഭക്ഷണം (Food) ---
    { id: "f_rice", label: "ചോറ്", englishHint: "Rice", emoji: "🍚", categoryId: "food", tone: "food" },
    { id: "f_curry", label: "കറി", englishHint: "Curry", emoji: "🍛", categoryId: "food", tone: "food" },
    { id: "f_dosa", label: "ദോശ", englishHint: "Dosa", emoji: "🥞", categoryId: "food", tone: "food" },
    { id: "f_puttu", label: "പുട്ട്", englishHint: "Puttu", emoji: "🥥", categoryId: "food", tone: "food" },
    { id: "f_idli", label: "ഇഡലി", englishHint: "Idli", emoji: "🥟", categoryId: "food", tone: "food" },
    { id: "f_appam", label: "അപ്പം", englishHint: "Appam", emoji: "🍽️", categoryId: "food", tone: "food" },
    { id: "f_chapati", label: "ചപ്പാത്തി", englishHint: "Chapati", emoji: "🫓", categoryId: "food", tone: "food" },
    { id: "f_kanji", label: "കഞ്ഞി", englishHint: "Kanji (porridge)", emoji: "🍲", categoryId: "food", tone: "food" },
    { id: "f_bread", label: "റൊട്ടി", englishHint: "Bread", emoji: "🍞", categoryId: "food", tone: "food" },
    { id: "f_egg", label: "മുട്ട", englishHint: "Egg", emoji: "🥚", categoryId: "food", tone: "food" },
    { id: "f_fish", label: "മീൻ", englishHint: "Fish", emoji: "🐟", categoryId: "food", tone: "food" },
    { id: "f_chicken", label: "ചിക്കൻ", englishHint: "Chicken", emoji: "🍗", categoryId: "food", tone: "food" },
    { id: "f_banana", label: "പഴം", englishHint: "Banana", emoji: "🍌", categoryId: "food", tone: "food" },
    { id: "f_apple", label: "ആപ്പിൾ", englishHint: "Apple", emoji: "🍎", categoryId: "food", tone: "food" },
    { id: "f_biscuit", label: "ബിസ്‌ക്കറ്റ്", englishHint: "Biscuit", emoji: "🍪", categoryId: "food", tone: "food" },
    { id: "f_sweet", label: "മധുരം", englishHint: "Sweet", emoji: "🍬", categoryId: "food", tone: "food" },
    { id: "f_snack", label: "ലഘുഭക്ഷണം", englishHint: "Snack", emoji: "🥨", categoryId: "food", tone: "food" },
    { id: "f_salt", label: "ഉപ്പ്", englishHint: "Salt", emoji: "🧂", categoryId: "food", tone: "food" },

    // --- 2. പാനീയങ്ങൾ (Drink) ---
    { id: "d_water", label: "വെള്ളം", englishHint: "Water", emoji: "💧", categoryId: "drink", tone: "drink" },
    { id: "d_tea", label: "ചായ", englishHint: "Tea", emoji: "🍵", categoryId: "drink", tone: "drink" },
    { id: "d_coffee", label: "കാപ്പി", englishHint: "Coffee", emoji: "☕", categoryId: "drink", tone: "drink" },
    { id: "d_milk", label: "പാൽ", englishHint: "Milk", emoji: "🥛", categoryId: "drink", tone: "drink" },
    { id: "d_juice", label: "ജ്യൂസ്", englishHint: "Juice", emoji: "🧃", categoryId: "drink", tone: "drink" },
    { id: "d_buttermilk", label: "സംഭാരം", englishHint: "Buttermilk", emoji: "🥤", categoryId: "drink", tone: "drink" },
    { id: "d_tender_coconut", label: "കരിക്കിൻ വെള്ളം", englishHint: "Coconut water", emoji: "🥥", categoryId: "drink", tone: "drink" },
    { id: "d_rice_water", label: "കഞ്ഞിവെള്ളം", englishHint: "Rice water", emoji: "🥣", categoryId: "drink", tone: "drink" },
    { id: "d_cold_water", label: "തണുത്ത വെള്ളം", englishHint: "Cold water", emoji: "🧊", categoryId: "drink", tone: "drink" },
    { id: "d_warm_water", label: "ചൂടുവെള്ളം", englishHint: "Warm water", emoji: "♨️", categoryId: "drink", tone: "drink" },
    { id: "d_medicine", label: "മരുന്ന്", englishHint: "Medicine", emoji: "💊", categoryId: "drink", tone: "help" },
    { id: "d_more", label: "കുറച്ചുകൂടി", englishHint: "A little more", emoji: "➕", categoryId: "drink", tone: "drink" },

    // --- 3. വികാരങ്ങൾ (Feelings) ---
    { id: "e_happy", label: "സന്തോഷം", englishHint: "Happy", emoji: "😊", categoryId: "feelings", tone: "feeling" },
    { id: "e_sad", label: "സങ്കടം", englishHint: "Sad", emoji: "😢", categoryId: "feelings", tone: "feeling" },
    { id: "e_angry", label: "ദേഷ്യം", englishHint: "Angry", emoji: "😠", categoryId: "feelings", tone: "feeling" },
    { id: "e_scared", label: "പേടി", englishHint: "Scared", emoji: "😨", categoryId: "feelings", tone: "feeling" },
    { id: "e_tired", label: "ക്ഷീണം", englishHint: "Tired", emoji: "😴", categoryId: "feelings", tone: "feeling" },
    { id: "e_sleepy", label: "ഉറക്കം വരുന്നു", englishHint: "Sleepy", emoji: "🥱", categoryId: "feelings", tone: "feeling" },
    { id: "e_hungry", label: "വിശപ്പ്", englishHint: "Hungry", emoji: "😋", categoryId: "feelings", tone: "feeling" },
    { id: "e_thirsty", label: "ദാഹം", englishHint: "Thirsty", emoji: "🥵", categoryId: "feelings", tone: "feeling" },
    { id: "e_well", label: "സുഖം", englishHint: "Feeling well", emoji: "👍", categoryId: "feelings", tone: "feeling" },
    { id: "e_unwell", label: "സുഖമില്ല", englishHint: "Unwell", emoji: "🤒", categoryId: "feelings", tone: "help" },
    { id: "e_bored", label: "ബോറടിക്കുന്നു", englishHint: "Bored", emoji: "😐", categoryId: "feelings", tone: "feeling" },
    { id: "e_love", label: "സ്നേഹം", englishHint: "Love", emoji: "❤️", categoryId: "feelings", tone: "feeling" },
    { id: "e_worried", label: "ഉത്കണ്ഠ", englishHint: "Worried", emoji: "😟", categoryId: "feelings", tone: "feeling" },
    { id: "e_calm", label: "സമാധാനം", englishHint: "Calm", emoji: "😌", categoryId: "feelings", tone: "feeling" },

    // --- 4. ശരീരവും വേദനയും (Body & Pain) ---
    { id: "b_pain", label: "വേദന", englishHint: "Pain", emoji: "🩹", categoryId: "body", tone: "help" },
    { id: "b_headache", label: "തലവേദന", englishHint: "Headache", emoji: "🤕", categoryId: "body", tone: "help" },
    { id: "b_stomachache", label: "വയറുവേദന", englishHint: "Stomach ache", emoji: "🤢", categoryId: "body", tone: "help" },
    { id: "b_fever", label: "പനി", englishHint: "Fever", emoji: "🌡️", categoryId: "body", tone: "help" },
    { id: "b_cough", label: "ചുമ", englishHint: "Cough", emoji: "🤧", categoryId: "body", tone: "body" },
    { id: "b_dizzy", label: "തലകറക്കം", englishHint: "Dizzy", emoji: "🥴", categoryId: "body", tone: "help" },
    { id: "b_itch", label: "ചൊറിച്ചിൽ", englishHint: "Itching", emoji: "🤏", categoryId: "body", tone: "body" },
    { id: "b_head", label: "തല", englishHint: "Head", emoji: "🙂", categoryId: "body", tone: "body" },
    { id: "b_eye", label: "കണ്ണ്", englishHint: "Eye", emoji: "👁️", categoryId: "body", tone: "body" },
    { id: "b_ear", label: "ചെവി", englishHint: "Ear", emoji: "👂", categoryId: "body", tone: "body" },
    { id: "b_mouth", label: "വായ", englishHint: "Mouth", emoji: "👄", categoryId: "body", tone: "body" },
    { id: "b_tooth", label: "പല്ല്", englishHint: "Tooth", emoji: "🦷", categoryId: "body", tone: "body" },
    { id: "b_throat", label: "തൊണ്ട", englishHint: "Throat", emoji: "🗣️", categoryId: "body", tone: "body" },
    { id: "b_chest", label: "നെഞ്ച്", englishHint: "Chest", emoji: "🫀", categoryId: "body", tone: "body" },
    { id: "b_hand", label: "കൈ", englishHint: "Hand", emoji: "✋", categoryId: "body", tone: "body" },
    { id: "b_leg", label: "കാൽ", englishHint: "Leg", emoji: "🦵", categoryId: "body", tone: "body" },
    { id: "b_back", label: "മുതുക്", englishHint: "Back", emoji: "🧍", categoryId: "body", tone: "body" },
    { id: "b_stomach", label: "വയറ്", englishHint: "Stomach", emoji: "🫁", categoryId: "body", tone: "body" },

    // --- 5. ടോയ്‌ലറ്റ് (Toilet) ---
    { id: "t_toilet", label: "ടോയ്‌ലറ്റ്", englishHint: "Toilet", emoji: "🚻", categoryId: "toilet", tone: "toilet" },
    { id: "t_pee", label: "മൂത്രം", englishHint: "Urine / Pee", emoji: "💧", categoryId: "toilet", tone: "toilet" },
    { id: "t_poop", label: "മലം", englishHint: "Bowel / Poop", emoji: "🚽", categoryId: "toilet", tone: "toilet" },
    { id: "t_wash_hands", label: "കൈ കഴുകണം", englishHint: "Wash hands", emoji: "🧼", categoryId: "toilet", tone: "toilet" },
    { id: "t_tissue", label: "ടിഷ്യു", englishHint: "Tissue", emoji: "🧻", categoryId: "toilet", tone: "toilet" },
    { id: "t_water", label: "വെള്ളം വേണം", englishHint: "Need water", emoji: "🚰", categoryId: "toilet", tone: "toilet" },
    { id: "t_bath", label: "കുളിക്കണം", englishHint: "Take a bath", emoji: "🚿", categoryId: "toilet", tone: "toilet" },
    { id: "t_brush", label: "പല്ല് തേക്കണം", englishHint: "Brush teeth", emoji: "🪥", categoryId: "toilet", tone: "toilet" },
    { id: "t_clothes", label: "വസ്ത്രം മാറ്റണം", englishHint: "Change clothes", emoji: "👕", categoryId: "toilet", tone: "toilet" },
    { id: "t_diaper", label: "ഡയപ്പർ", englishHint: "Diaper", emoji: "🩲", categoryId: "toilet", tone: "toilet" },
    { id: "t_privacy", label: "സ്വകാര്യത വേണം", englishHint: "Need privacy", emoji: "🚪", categoryId: "toilet", tone: "toilet" },
    { id: "t_done", label: "കഴിഞ്ഞു", englishHint: "Done", emoji: "✅", categoryId: "toilet", tone: "response" },

    // --- 6. കുടുംബം (Family) ---
    { id: "fam_mom", label: "അമ്മ", englishHint: "Mother", emoji: "👩", categoryId: "family", tone: "family" },
    { id: "fam_dad", label: "അച്ഛൻ", englishHint: "Father", emoji: "👨", categoryId: "family", tone: "family" },
    { id: "fam_grandma", label: "അമ്മൂമ്മ", englishHint: "Grandmother", emoji: "👵", categoryId: "family", tone: "family" },
    { id: "fam_grandpa", label: "അപ്പൂപ്പൻ", englishHint: "Grandfather", emoji: "👴", categoryId: "family", tone: "family" },
    { id: "fam_ebro", label: "ചേട്ടൻ", englishHint: "Elder brother", emoji: "🧑", categoryId: "family", tone: "family" },
    { id: "fam_esis", label: "ചേച്ചി", englishHint: "Elder sister", emoji: "👩", categoryId: "family", tone: "family" },
    { id: "fam_ybro", label: "അനിയൻ", englishHint: "Younger brother", emoji: "👦", categoryId: "family", tone: "family" },
    { id: "fam_ysis", label: "അനിയത്തി", englishHint: "Younger sister", emoji: "👧", categoryId: "family", tone: "family" },
    { id: "fam_son", label: "മകൻ", englishHint: "Son", emoji: "👦", categoryId: "family", tone: "family" },
    { id: "fam_daughter", label: "മകൾ", englishHint: "Daughter", emoji: "👧", categoryId: "family", tone: "family" },
    { id: "fam_husband", label: "ഭർത്താവ്", englishHint: "Husband", emoji: "👨", categoryId: "family", tone: "family" },
    { id: "fam_wife", label: "ഭാര്യ", englishHint: "Wife", emoji: "👩", categoryId: "family", tone: "family" },
    { id: "fam_friend", label: "കൂട്ടുകാരൻ", englishHint: "Friend", emoji: "🤝", categoryId: "family", tone: "family" },
    { id: "fam_doctor", label: "ഡോക്ടർ", englishHint: "Doctor", emoji: "🧑‍⚕️", categoryId: "family", tone: "family" },
    { id: "fam_nurse", label: "നഴ്സ്", englishHint: "Nurse", emoji: "👩‍⚕️", categoryId: "family", tone: "family" },
    { id: "fam_teacher", label: "ടീച്ചർ", englishHint: "Teacher", emoji: "🧑‍🏫", categoryId: "family", tone: "family" },

    // --- 7. സ്ഥലങ്ങൾ (Places) ---
    { id: "p_home", label: "വീട്", englishHint: "Home", emoji: "🏠", categoryId: "places", tone: "place" },
    { id: "p_room", label: "മുറി", englishHint: "Room", emoji: "🛏️", categoryId: "places", tone: "place" },
    { id: "p_kitchen", label: "അടുക്കള", englishHint: "Kitchen", emoji: "🍳", categoryId: "places", tone: "place" },
    { id: "p_bathroom", label: "ബാത്ത്റൂം", englishHint: "Bathroom", emoji: "🚿", categoryId: "places", tone: "place" },
    { id: "p_outside", label: "പുറത്ത്", englishHint: "Outside", emoji: "🌳", categoryId: "places", tone: "place" },
    { id: "p_school", label: "സ്കൂൾ", englishHint: "School", emoji: "🏫", categoryId: "places", tone: "place" },
    { id: "p_hospital", label: "ആശുപത്രി", englishHint: "Hospital", emoji: "🏥", categoryId: "places", tone: "place" },
    { id: "p_shop", label: "കട", englishHint: "Shop", emoji: "🏪", categoryId: "places", tone: "place" },
    { id: "p_temple", label: "അമ്പലം", englishHint: "Temple", emoji: "🛕", categoryId: "places", tone: "place" },
    { id: "p_church", label: "പള്ളി", englishHint: "Church", emoji: "⛪", categoryId: "places", tone: "place" },
    { id: "p_mosque", label: "മോസ്ക്", englishHint: "Mosque", emoji: "🕌", categoryId: "places", tone: "place" },
    { id: "p_park", label: "പാർക്ക്", englishHint: "Park", emoji: "🏞️", categoryId: "places", tone: "place" },
    { id: "p_work", label: "ജോലിസ്ഥലം", englishHint: "Workplace", emoji: "🏢", categoryId: "places", tone: "place" },
    { id: "p_car", label: "കാർ", englishHint: "Car", emoji: "🚗", categoryId: "places", tone: "place" },
    { id: "p_bus", label: "ബസ്", englishHint: "Bus", emoji: "🚌", categoryId: "places", tone: "place" },
    { id: "p_bed", label: "കിടക്ക", englishHint: "Bed", emoji: "🛌", categoryId: "places", tone: "place" },

    // --- 8. പ്രവർത്തനങ്ങൾ (Activities) ---
    { id: "a_sleep", label: "ഉറങ്ങുക", englishHint: "Sleep", emoji: "😴", categoryId: "activities", tone: "activity" },
    { id: "a_sit", label: "ഇരിക്കുക", englishHint: "Sit", emoji: "🪑", categoryId: "activities", tone: "activity" },
    { id: "a_stand", label: "നിൽക്കുക", englishHint: "Stand", emoji: "🧍", categoryId: "activities", tone: "activity" },
    { id: "a_walk", label: "നടക്കുക", englishHint: "Walk", emoji: "🚶", categoryId: "activities", tone: "activity" },
    { id: "a_lie_down", label: "കിടക്കുക", englishHint: "Lie down", emoji: "🛌", categoryId: "activities", tone: "activity" },
    { id: "a_watch", label: "കാണുക", englishHint: "Watch / See", emoji: "👀", categoryId: "activities", tone: "activity" },
    { id: "a_tv", label: "ടിവി കാണുക", englishHint: "Watch TV", emoji: "📺", categoryId: "activities", tone: "activity" },
    { id: "a_music", label: "പാട്ട് കേൾക്കുക", englishHint: "Listen to music", emoji: "🎵", categoryId: "activities", tone: "activity" },
    { id: "a_phone", label: "ഫോൺ വിളിക്കുക", englishHint: "Make a call", emoji: "📞", categoryId: "activities", tone: "activity" },
    { id: "a_play", label: "കളിക്കുക", englishHint: "Play", emoji: "🎲", categoryId: "activities", tone: "activity" },
    { id: "a_read", label: "വായിക്കുക", englishHint: "Read", emoji: "📖", categoryId: "activities", tone: "activity" },
    { id: "a_go_out", label: "പുറത്ത് പോകുക", englishHint: "Go outside", emoji: "🚪", categoryId: "activities", tone: "activity" },
    { id: "a_sun", label: "വെയിൽ കായുക", englishHint: "Sit in the sun", emoji: "☀️", categoryId: "activities", tone: "activity" },
    { id: "a_fresh_air", label: "കാറ്റുകൊള്ളുക", englishHint: "Get fresh air", emoji: "🌬️", categoryId: "activities", tone: "activity" },
    { id: "a_light_on", label: "ലൈറ്റ് ഇടുക", englishHint: "Turn on light", emoji: "💡", categoryId: "activities", tone: "activity" },
    { id: "a_fan_on", label: "ഫാൻ ഇടുക", englishHint: "Turn on fan", emoji: "🪭", categoryId: "activities", tone: "activity" },
    { id: "a_fan_off", label: "ഫാൻ ഓഫാക്കുക", englishHint: "Turn off fan", emoji: "⏹️", categoryId: "activities", tone: "activity" },
    { id: "a_stop", label: "നിർത്തുക", englishHint: "Stop", emoji: "✋", categoryId: "activities", tone: "help" },

    // --- 9. അഭിവാദ്യങ്ങൾ (Greetings) ---
    { id: "g_hello", label: "നമസ്കാരം", englishHint: "Hello", emoji: "🙏", categoryId: "greetings", tone: "greeting" },
    { id: "g_how_are_you", label: "സുഖമാണോ?", englishHint: "How are you?", emoji: "😊", categoryId: "greetings", tone: "greeting" },
    { id: "g_im_fine", label: "എനിക്ക് സുഖമാണ്", englishHint: "I am fine", emoji: "👍", categoryId: "greetings", tone: "greeting" },
    { id: "g_good_morning", label: "ഗുഡ് മോർണിംഗ്", englishHint: "Good morning", emoji: "🌅", categoryId: "greetings", tone: "greeting" },
    { id: "g_good_night", label: "ഗുഡ് നൈറ്റ്", englishHint: "Good night", emoji: "🌙", categoryId: "greetings", tone: "greeting" },
    { id: "g_see_later", label: "പിന്നെ കാണാം", englishHint: "See you later", emoji: "👋", categoryId: "greetings", tone: "greeting" },
    { id: "g_goodbye", label: "യാത്രപറയുന്നു", englishHint: "Goodbye", emoji: "👋", categoryId: "greetings", tone: "greeting" },
    { id: "g_thanks", label: "നന്ദി", englishHint: "Thank you", emoji: "🙏", categoryId: "greetings", tone: "greeting" },
    { id: "g_sorry", label: "ക്ഷമിക്കണം", englishHint: "Sorry", emoji: "😔", categoryId: "greetings", tone: "greeting" },
    { id: "g_come", label: "വരൂ", englishHint: "Please come", emoji: "🤝", categoryId: "greetings", tone: "greeting" },
    { id: "g_sit", label: "ഇരിക്കൂ", englishHint: "Please sit", emoji: "🪑", categoryId: "greetings", tone: "greeting" },
    { id: "g_okay_no_problem", label: "സാരമില്ല", englishHint: "It's okay", emoji: "🙂", categoryId: "greetings", tone: "greeting" },
    { id: "g_alright", label: "ശരി", englishHint: "Okay", emoji: "👌", categoryId: "greetings", tone: "greeting" },
    { id: "g_glad", label: "സന്തോഷമായി", englishHint: "Glad / Happy to meet", emoji: "😄", categoryId: "greetings", tone: "greeting" }
  ],

  // Convenient emojis for the "+ My Words" picker
  emojiChoices: [
    "⭐", "💬", "🙏", "❤️", "😊", "😢", "😠", "😴", "🤒", "🤕",
    "💧", "🍵", "☕", "🥛", "🧃", "🍚", "🍛", "🥞", "🍌", "🍎",
    "🍪", "💊", "🍽️", "🚻", "🧼", "🚿", "🪥", "👕", "🏠", "🛏️",
    "🏥", "🏫", "🛕", "⛪", "🕌", "🚗", "🚌", "👩", "👨", "👵",
    "👴", "👦", "👧", "🧑‍⚕️", "📞", "📺", "🎵", "📖", "☀️", "🌙",
    "💡", "🪭", "🆘", "🛑", "✅", "❌", "👍", "👎", "👏", "🤝"
  ]
};
