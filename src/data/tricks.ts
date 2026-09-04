export interface TrickItem {
  id: string;
  number: number;
  name: string;
  cat: CategoryKey;
  stance: 'Regular' | 'Fakie' | 'Nollie' | 'Switch';
}

export type CategoryKey = 'beginner' | 'amateur' | 'professional';

export const CAT_LABELS: Record<CategoryKey, string> = {
  beginner: 'Iniciante',
  amateur: 'Amador',
  professional: 'Profissional',
};

export const CAT_COLORS: Record<CategoryKey, { text: string; bg: string; border: string; hex: string }> = {
  beginner: { text: 'text-beginner', bg: 'bg-beginner', border: 'border-beginner', hex: '#22c55e' },
  amateur: { text: 'text-amateur1', bg: 'bg-amateur1', border: 'border-amateur1', hex: '#3b82f6' },
  professional: { text: 'text-professional', bg: 'bg-professional', border: 'border-professional', hex: '#ef4444' },
};

export const OFFICIAL_TRICKS: TrickItem[] = [
  {
    "id": "beginner-1",
    "number": 1,
    "name": "Ollie",
    "cat": "beginner",
    "stance": "Regular"
  },
  {
    "id": "beginner-2",
    "number": 2,
    "name": "Fakie Ollie",
    "cat": "beginner",
    "stance": "Fakie"
  },
  {
    "id": "beginner-3",
    "number": 3,
    "name": "Nollie",
    "cat": "beginner",
    "stance": "Nollie"
  },
  {
    "id": "beginner-4",
    "number": 4,
    "name": "Switch Ollie",
    "cat": "beginner",
    "stance": "Switch"
  },
  {
    "id": "beginner-5",
    "number": 5,
    "name": "Fs Ollie",
    "cat": "beginner",
    "stance": "Regular"
  },
  {
    "id": "beginner-6",
    "number": 6,
    "name": "Fakie Fs Ollie",
    "cat": "beginner",
    "stance": "Fakie"
  },
  {
    "id": "beginner-7",
    "number": 7,
    "name": "Nollie Fs Ollie",
    "cat": "beginner",
    "stance": "Nollie"
  },
  {
    "id": "beginner-8",
    "number": 8,
    "name": "Switch Fs Ollie",
    "cat": "beginner",
    "stance": "Switch"
  },
  {
    "id": "beginner-9",
    "number": 9,
    "name": "Bs Ollie",
    "cat": "beginner",
    "stance": "Regular"
  },
  {
    "id": "beginner-10",
    "number": 10,
    "name": "Fakie Bs Ollie",
    "cat": "beginner",
    "stance": "Fakie"
  },
  {
    "id": "beginner-11",
    "number": 11,
    "name": "Nollie Bs Ollie",
    "cat": "beginner",
    "stance": "Nollie"
  },
  {
    "id": "beginner-12",
    "number": 12,
    "name": "Switch Bs Ollie",
    "cat": "beginner",
    "stance": "Switch"
  },
  {
    "id": "beginner-13",
    "number": 13,
    "name": "Bs Shove It",
    "cat": "beginner",
    "stance": "Regular"
  },
  {
    "id": "beginner-14",
    "number": 14,
    "name": "Fakie Bs Shove It",
    "cat": "beginner",
    "stance": "Fakie"
  },
  {
    "id": "beginner-15",
    "number": 15,
    "name": "Nollie Bs Shove It",
    "cat": "beginner",
    "stance": "Nollie"
  },
  {
    "id": "beginner-16",
    "number": 16,
    "name": "Switch Bs Shove It",
    "cat": "beginner",
    "stance": "Switch"
  },
  {
    "id": "beginner-17",
    "number": 17,
    "name": "Fs Shove It",
    "cat": "beginner",
    "stance": "Regular"
  },
  {
    "id": "beginner-18",
    "number": 18,
    "name": "Fakie Fs Shove It",
    "cat": "beginner",
    "stance": "Fakie"
  },
  {
    "id": "beginner-19",
    "number": 19,
    "name": "Nollie Fs Shove It",
    "cat": "beginner",
    "stance": "Nollie"
  },
  {
    "id": "beginner-20",
    "number": 20,
    "name": "Switch Fs Shove It",
    "cat": "beginner",
    "stance": "Switch"
  },
  {
    "id": "amateur-21",
    "number": 21,
    "name": "Kickflip",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-22",
    "number": 22,
    "name": "Fakie Kickflip",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-23",
    "number": 23,
    "name": "Nollie Kickflip",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-24",
    "number": 24,
    "name": "Switch Kickflip",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-25",
    "number": 25,
    "name": "Heelflip",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-26",
    "number": 26,
    "name": "Fakie Heelflip",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-27",
    "number": 27,
    "name": "Nollie Heelflip",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-28",
    "number": 28,
    "name": "Switch Heelflip",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-29",
    "number": 29,
    "name": "Varial Flip",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-30",
    "number": 30,
    "name": "Fakie Varial Flip",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-31",
    "number": 31,
    "name": "Nollie Varial Flip",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-32",
    "number": 32,
    "name": "Switch Varial Flip",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-33",
    "number": 33,
    "name": "Varial Heel",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-34",
    "number": 34,
    "name": "Fakie Varial Heel",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-35",
    "number": 35,
    "name": "Nollie Varial Heel",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-36",
    "number": 36,
    "name": "Switch Varial Heel",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-37",
    "number": 37,
    "name": "Hardflip",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-38",
    "number": 38,
    "name": "Fakie Hardflip",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-39",
    "number": 39,
    "name": "Nollie Hardflip",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-40",
    "number": 40,
    "name": "Switch Hardflip",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-41",
    "number": 41,
    "name": "Inward Heelflip",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-42",
    "number": 42,
    "name": "Fakie Inward Heelflip",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-43",
    "number": 43,
    "name": "Nollie Inward Heelflip",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-44",
    "number": 44,
    "name": "Switch Inward Heelflip",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-45",
    "number": 45,
    "name": "Fs Flip",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-46",
    "number": 46,
    "name": "Fakie Fs Flip",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-47",
    "number": 47,
    "name": "Nollie Fs Flip",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-48",
    "number": 48,
    "name": "Switch Fs Flip",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-49",
    "number": 49,
    "name": "Bs Flip",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-50",
    "number": 50,
    "name": "Fakie Bs Flip",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-51",
    "number": 51,
    "name": "Nollie Bs Flip",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-52",
    "number": 52,
    "name": "Switch Bs Flip",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-53",
    "number": 53,
    "name": "Fs Heel",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-54",
    "number": 54,
    "name": "Fakie Fs Heel",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-55",
    "number": 55,
    "name": "Nollie Fs Heel",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-56",
    "number": 56,
    "name": "Switch Fs Heel",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-57",
    "number": 57,
    "name": "Bs Heel",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-58",
    "number": 58,
    "name": "Fakie Bs Heel",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-59",
    "number": 59,
    "name": "Nollie Bs Heel",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-60",
    "number": 60,
    "name": "Switch Bs Heel",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-61",
    "number": 61,
    "name": "Bs Bigspin",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-62",
    "number": 62,
    "name": "Fakie Bs Bigspin",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-63",
    "number": 63,
    "name": "Nollie Bs Bigspin",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-64",
    "number": 64,
    "name": "Switch Bs Bigspin",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-65",
    "number": 65,
    "name": "Impossible",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-66",
    "number": 66,
    "name": "Fakie Impossible",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-67",
    "number": 67,
    "name": "Bs Shove It Revert",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-68",
    "number": 68,
    "name": "Fakie Bs Shove It Revert",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-69",
    "number": 69,
    "name": "Nollie Bs Shove It Revert",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-70",
    "number": 70,
    "name": "Switch Bs Shove It Revert",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-71",
    "number": 71,
    "name": "Fs Shove It Revert",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-72",
    "number": 72,
    "name": "Fakie Fs Shove It Revert",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-73",
    "number": 73,
    "name": "Nollie Fs Shove It Revert",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-74",
    "number": 74,
    "name": "Switch Fs Shove It Revert",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-75",
    "number": 75,
    "name": "Nollie Impossible",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-76",
    "number": 76,
    "name": "Switch Impossible",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-77",
    "number": 77,
    "name": "360 Flip",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-78",
    "number": 78,
    "name": "Fakie 360 Flip",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-79",
    "number": 79,
    "name": "Nollie 360 Flip",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-80",
    "number": 80,
    "name": "Switch 360 Flip",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-81",
    "number": 81,
    "name": "Hospital Flip",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-82",
    "number": 82,
    "name": "Fakie Hospital Flip",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-83",
    "number": 83,
    "name": "Nollie Hospital Flip",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-84",
    "number": 84,
    "name": "Switch Hospital Flip",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-85",
    "number": 85,
    "name": "Bubble Flip",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-86",
    "number": 86,
    "name": "Fakie Bubble Flip",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-87",
    "number": 87,
    "name": "Nollie Bubble Flip",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-88",
    "number": 88,
    "name": "Switch Bubble Flip",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-89",
    "number": 89,
    "name": "Fs Bigspin",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-90",
    "number": 90,
    "name": "Fakie Fs Bigspin",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-91",
    "number": 91,
    "name": "Nollie Fs Bigspin",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-92",
    "number": 92,
    "name": "Switch Fs Bigspin",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-93",
    "number": 93,
    "name": "Dolphin Flip",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-94",
    "number": 94,
    "name": "Switch Dolphin Flip",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "amateur-95",
    "number": 95,
    "name": "Ollie Fs Body Varial",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-96",
    "number": 96,
    "name": "Bs 360 Shove It",
    "cat": "amateur",
    "stance": "Regular"
  },
  {
    "id": "amateur-97",
    "number": 97,
    "name": "Fakie Bs 360 Shove It",
    "cat": "amateur",
    "stance": "Fakie"
  },
  {
    "id": "amateur-98",
    "number": 98,
    "name": "Nollie Bs 360 Shove It",
    "cat": "amateur",
    "stance": "Nollie"
  },
  {
    "id": "amateur-99",
    "number": 99,
    "name": "Switch Bs 360 Shove It",
    "cat": "amateur",
    "stance": "Switch"
  },
  {
    "id": "professional-100",
    "number": 100,
    "name": "Double Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-101",
    "number": 101,
    "name": "Fakie Double Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-102",
    "number": 102,
    "name": "Nollie Double Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-103",
    "number": 103,
    "name": "Switch Double Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-104",
    "number": 104,
    "name": "Fakie Dolphin Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-105",
    "number": 105,
    "name": "Nollie Dolphin Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-106",
    "number": 106,
    "name": "Bs Shove It Body Varial",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-107",
    "number": 107,
    "name": "Switch Bs Shove It Body Varial",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-108",
    "number": 108,
    "name": "Double Heel",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-109",
    "number": 109,
    "name": "Fakie Double Heel",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-110",
    "number": 110,
    "name": "Nollie Double Heel",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-111",
    "number": 111,
    "name": "Switch Double Heel",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-112",
    "number": 112,
    "name": "Bs Bigflip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-113",
    "number": 113,
    "name": "Fakie Bs Bigflip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-114",
    "number": 114,
    "name": "Nollie Bs Bigflip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-115",
    "number": 115,
    "name": "Switch Bs Bigflip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-116",
    "number": 116,
    "name": "Fs 360 Shove It",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-117",
    "number": 117,
    "name": "Fakie Fs 360 Shove It",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-118",
    "number": 118,
    "name": "Nollie Fs 360 Shove It",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-119",
    "number": 119,
    "name": "Switch Fs 360 Shove It",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-120",
    "number": 120,
    "name": "Fakie Bs Shove It Body Varial",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-121",
    "number": 121,
    "name": "Nollie Bs Shove It Body Varial",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-122",
    "number": 122,
    "name": "Ollie Late Fs Shove It",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-123",
    "number": 123,
    "name": "Fakie Ollie Late Fs Shove It",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-124",
    "number": 124,
    "name": "Pressure Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-125",
    "number": 125,
    "name": "Fakie Pressure Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-126",
    "number": 126,
    "name": "Nollie Pressure Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-127",
    "number": 127,
    "name": "Switch Pressure Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-128",
    "number": 128,
    "name": "Nollie Ollie Late Fs Shove It",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-129",
    "number": 129,
    "name": "Fs Shove It Body Varial",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-130",
    "number": 130,
    "name": "Fakie Fs Shove It Body Varial",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-131",
    "number": 131,
    "name": "Nollie Fs Shove It Body Varial",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-132",
    "number": 132,
    "name": "Switch Fs Shove It Body Varial",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-133",
    "number": 133,
    "name": "Bs Double Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-134",
    "number": 134,
    "name": "Fakie Bs Double Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-135",
    "number": 135,
    "name": "Bs Biggerspin",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-136",
    "number": 136,
    "name": "Fakie Bs Biggerspin",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-137",
    "number": 137,
    "name": "Fakie Bs 360",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-138",
    "number": 138,
    "name": "Fakie Fs 360",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-139",
    "number": 139,
    "name": "Kickflip Fs Body Varial",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-140",
    "number": 140,
    "name": "Fakie Kickflip Fs Body Varial",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-141",
    "number": 141,
    "name": "Nollie Kickflip Fs Body Varial",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-142",
    "number": 142,
    "name": "Switch Kickflip Fs Body Varial",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-143",
    "number": 143,
    "name": "Heelflip Bs Body Varial",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-144",
    "number": 144,
    "name": "Fakie Heelflip Bs Body Varial",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-145",
    "number": 145,
    "name": "Nollie Heelflip Bs Body Varial",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-146",
    "number": 146,
    "name": "Switch Heelflip Bs Body Varial",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-147",
    "number": 147,
    "name": "Nollie Bs 360",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-148",
    "number": 148,
    "name": "Ollie Late Bs Shove It",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-149",
    "number": 149,
    "name": "Fakie Ollie Late Bs Shove It",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-150",
    "number": 150,
    "name": "Nollie Ollie Late Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-151",
    "number": 151,
    "name": "Switch Ollie Late Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-152",
    "number": 152,
    "name": "Fakie Fs Bigheel",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-153",
    "number": 153,
    "name": "Nollie Fs Bigheel",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-154",
    "number": 154,
    "name": "Ollie Bs Body Varial",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-155",
    "number": 155,
    "name": "Fakie Ollie Bs Body Varial",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-156",
    "number": 156,
    "name": "Fakie Ollie Fs Body Varial",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-157",
    "number": 157,
    "name": "Varial Flip Body Varial",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-158",
    "number": 158,
    "name": "Fakie Varial Flip Body Varial",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-159",
    "number": 159,
    "name": "Nollie Varial Flip Body Varial",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-160",
    "number": 160,
    "name": "Switch Varial Flip Body Varial",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-161",
    "number": 161,
    "name": "Nollie Lazers",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-162",
    "number": 162,
    "name": "Nollie Back Foot Impossible",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-163",
    "number": 163,
    "name": "Toe Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-164",
    "number": 164,
    "name": "Switch Toe Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-165",
    "number": 165,
    "name": "Switch Front Foot Impossible",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-166",
    "number": 166,
    "name": "Alpha Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-167",
    "number": 167,
    "name": "Fakie Alpha Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-168",
    "number": 168,
    "name": "540 Bs Shove It",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-169",
    "number": 169,
    "name": "Fakie 540 Bs Shove It",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-170",
    "number": 170,
    "name": "360 Double Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-171",
    "number": 171,
    "name": "Kickflip Crossfoot",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-172",
    "number": 172,
    "name": "Fakie Kickflip Crossfoot",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-173",
    "number": 173,
    "name": "Heelflip Fs Body Varial",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-174",
    "number": 174,
    "name": "Fakie Heelflip Fs Body Varial",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-175",
    "number": 175,
    "name": "Nollie Heelflip Fs Body Varial",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-176",
    "number": 176,
    "name": "Switch Heelflip Fs Body Varial",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-177",
    "number": 177,
    "name": "Fs Double Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-178",
    "number": 178,
    "name": "Ollie North",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-179",
    "number": 179,
    "name": "Half Impossible",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-180",
    "number": 180,
    "name": "Pressure Bs Heel",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-181",
    "number": 181,
    "name": "Fakie Ollie North",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-182",
    "number": 182,
    "name": "Nollie Ollie North",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-183",
    "number": 183,
    "name": "Switch Ollie North",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-184",
    "number": 184,
    "name": "360 Flip Revert",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-185",
    "number": 185,
    "name": "Impossible Revert",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-186",
    "number": 186,
    "name": "Half Impossible Body Varial",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-187",
    "number": 187,
    "name": "Pressure Flip Revert",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-188",
    "number": 188,
    "name": "Varial Flip Revert",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-189",
    "number": 189,
    "name": "Switch 360 Flip Revert",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-190",
    "number": 190,
    "name": "Switch Impossible Revert",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-191",
    "number": 191,
    "name": "Switch Varial Flip Revert",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-192",
    "number": 192,
    "name": "Switch Pressure Flip Revert",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-193",
    "number": 193,
    "name": "Nollie Fs 360",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-194",
    "number": 194,
    "name": "Bs 360 Shove It Revert",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-195",
    "number": 195,
    "name": "Ghetto Bird",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-196",
    "number": 196,
    "name": "540 Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-197",
    "number": 197,
    "name": "Lazer Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-198",
    "number": 198,
    "name": "Nollie Fs Biggerspin",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-199",
    "number": 199,
    "name": "Fakie Bs Biggerflip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-200",
    "number": 200,
    "name": "Switch 540 Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-201",
    "number": 201,
    "name": "Pressure Kickflip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-202",
    "number": 202,
    "name": "Heelflip Crossfoot",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-203",
    "number": 203,
    "name": "Switch Heelflip Crossfoot",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-204",
    "number": 204,
    "name": "Switch Kickflip Crossfoot",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-205",
    "number": 205,
    "name": "Nollie Heelflip Crossfoot",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-206",
    "number": 206,
    "name": "Nollie Kickflip Crossfoot",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-207",
    "number": 207,
    "name": "Fakie Heelflip Crossfoot",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-208",
    "number": 208,
    "name": "Bigspin Inward Heel",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-209",
    "number": 209,
    "name": "Fakie Bigspin Inward Heel",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-210",
    "number": 210,
    "name": "Nollie Bigspin Inward Heel",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-211",
    "number": 211,
    "name": "Double Flip Crossfoot",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-212",
    "number": 212,
    "name": "Nightmare Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-213",
    "number": 213,
    "name": "Fakie Nightmare Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-214",
    "number": 214,
    "name": "Nollie Nightmare Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-215",
    "number": 215,
    "name": "Switch Nightmare Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-216",
    "number": 216,
    "name": "Bubble Flip Crossfoot",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-217",
    "number": 217,
    "name": "Fakie Lazer",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-218",
    "number": 218,
    "name": "Switch Lazer",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-219",
    "number": 219,
    "name": "Cancel Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-220",
    "number": 220,
    "name": "Fakie Cancel Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-221",
    "number": 221,
    "name": "Nollie Cancel Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-222",
    "number": 222,
    "name": "Switch Cancel Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-223",
    "number": 223,
    "name": "Switch Cancel Heel",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-224",
    "number": 224,
    "name": "Nollie Cancel Heel",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-225",
    "number": 225,
    "name": "Fakie Toe Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-226",
    "number": 226,
    "name": "Fakie Bubble Flip Crossfoot",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-227",
    "number": 227,
    "name": "Nollie Toe Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-228",
    "number": 228,
    "name": "Feather Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-229",
    "number": 229,
    "name": "Fakie Feather Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-230",
    "number": 230,
    "name": "Half Flip Late Varial Half Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-231",
    "number": 231,
    "name": "Fakie 540 Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-232",
    "number": 232,
    "name": "Nollie 540 Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-233",
    "number": 233,
    "name": "360 Flip Late Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-234",
    "number": 234,
    "name": "Kickflip Fs Body Varial Revert",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-235",
    "number": 235,
    "name": "Bs Shove It Late Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-236",
    "number": 236,
    "name": "Nollie Alpha Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-237",
    "number": 237,
    "name": "Fs Shove It Crossfoot",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-238",
    "number": 238,
    "name": "Dolphin Double Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-239",
    "number": 239,
    "name": "Switch Dolphin Double Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-240",
    "number": 240,
    "name": "Dragon Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-241",
    "number": 241,
    "name": "Monster Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-242",
    "number": 242,
    "name": "360 Flip Body Varial",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-243",
    "number": 243,
    "name": "Impossible Crossfoot",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-244",
    "number": 244,
    "name": "Fakie 360 Flip Body Varial",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-245",
    "number": 245,
    "name": "Fakie Impossible Crossfoot",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-246",
    "number": 246,
    "name": "360 Hospital Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-247",
    "number": 247,
    "name": "Pressure Kickback / Pressure Half Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-248",
    "number": 248,
    "name": "Switch Pressure Kickback / Pressure Half Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-249",
    "number": 249,
    "name": "Switch Hospital Heelflip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-250",
    "number": 250,
    "name": "Impossible Late Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-251",
    "number": 251,
    "name": "Fakie Impossible Late Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-252",
    "number": 252,
    "name": "Kickflip Bs Body Varial",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-253",
    "number": 253,
    "name": "Fakie Kickflip Bs Body Varial",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-254",
    "number": 254,
    "name": "Nollie Kickflip Bs Body Varial",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-255",
    "number": 255,
    "name": "Switch Kickflip Bs Body Varial",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-256",
    "number": 256,
    "name": "Ollie Crossfoot",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-257",
    "number": 257,
    "name": "Fakie Ollie Crossfoot",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-258",
    "number": 258,
    "name": "Bs 360",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-259",
    "number": 259,
    "name": "Fs Bubble Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-260",
    "number": 260,
    "name": "Bs Shove It Crossfoot",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-261",
    "number": 261,
    "name": "Fakie Bs Shove It Crossfoot",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-262",
    "number": 262,
    "name": "Switch Bs Shove It Late Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-263",
    "number": 263,
    "name": "Ollie Late Half Impossible",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-264",
    "number": 264,
    "name": "Hospital Heelflip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-265",
    "number": 265,
    "name": "Nollie Ollie Bs Body Varial",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-266",
    "number": 266,
    "name": "Fs Shove It Late Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-267",
    "number": 267,
    "name": "Nollie Ollie Fs Body Varial",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-268",
    "number": 268,
    "name": "Switch Ollie Fs Body Varial",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-269",
    "number": 269,
    "name": "Switch Ollie Bs Body Varial",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-270",
    "number": 270,
    "name": "Nollie Ollie Crossfoot",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-271",
    "number": 271,
    "name": "Ollie Late Bs Bigspin",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-272",
    "number": 272,
    "name": "Fakie Ollie Late Bs Bigspin",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-273",
    "number": 273,
    "name": "Fakie 360 Bs Heelflip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-274",
    "number": 274,
    "name": "Nollie Fs Shove It Crossfoot",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-275",
    "number": 275,
    "name": "Fs 360",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-276",
    "number": 276,
    "name": "Hardflip Late Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-277",
    "number": 277,
    "name": "Switch Ollie Late Flip Crossfoot",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-278",
    "number": 278,
    "name": "Nollie Bs Shove It Crossfoot",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-279",
    "number": 279,
    "name": "Switch Ollie Crossfoot",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-280",
    "number": 280,
    "name": "Fakie Pressure Half Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-281",
    "number": 281,
    "name": "Fakie Fs Shove It Crossfoot",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-282",
    "number": 282,
    "name": "Switch Bs Shove It Crossfoot",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-283",
    "number": 283,
    "name": "Switch Fs Shove It Crossfoot",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-284",
    "number": 284,
    "name": "Fakie Bs Double Heelflip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-285",
    "number": 285,
    "name": "Bs Double Heelflip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-286",
    "number": 286,
    "name": "360 Pressure Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-287",
    "number": 287,
    "name": "Fakie Pressure Flip Revert",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-288",
    "number": 288,
    "name": "Pressure Heelflip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-289",
    "number": 289,
    "name": "Pressure Hardflip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-290",
    "number": 290,
    "name": "Nollie Kickflip Late Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-291",
    "number": 291,
    "name": "Switch Fs Flip Late Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-292",
    "number": 292,
    "name": "Fakie Bs Gazelle Spin",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-293",
    "number": 293,
    "name": "Fakie Bs 180 Impossible",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-294",
    "number": 294,
    "name": "Switch Impossible Late Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-295",
    "number": 295,
    "name": "Ollie South",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-296",
    "number": 296,
    "name": "Ollie Late Under Varial Heel",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-297",
    "number": 297,
    "name": "Switch Bs Cancel Heel",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-298",
    "number": 298,
    "name": "Switch Fs 360",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-299",
    "number": 299,
    "name": "Fakie Fs Double Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-300",
    "number": 300,
    "name": "540 Impossible",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-301",
    "number": 301,
    "name": "Bs Biggerflip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-302",
    "number": 302,
    "name": "Switch Pressure Hardflip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-303",
    "number": 303,
    "name": "Pressure Fs Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-304",
    "number": 304,
    "name": "Fakie Pressure Hardflip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-305",
    "number": 305,
    "name": "Nollie Pressure Hardflip Body Varial",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-306",
    "number": 306,
    "name": "Plasma Spin",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-307",
    "number": 307,
    "name": "Bs Ollie North",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-308",
    "number": 308,
    "name": "Fakie Bs Ollie North",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-309",
    "number": 309,
    "name": "Nollie Bs Anti Bigspin",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-310",
    "number": 310,
    "name": "Fakie Bs Anti Bigspin",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-311",
    "number": 311,
    "name": "Nollie Fs Anti Bigspin",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-312",
    "number": 312,
    "name": "Fakie Fs Anti Bigspin",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-313",
    "number": 313,
    "name": "Switch Fs Double Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-314",
    "number": 314,
    "name": "Fakie Bs 360 Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-315",
    "number": 315,
    "name": "Nollie Fs 360 Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-316",
    "number": 316,
    "name": "Switch 360 Flip Body Varial",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-317",
    "number": 317,
    "name": "Nollie Pressure Hardflip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-318",
    "number": 318,
    "name": "Nollie Ollie South",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-319",
    "number": 319,
    "name": "Switch Ollie South",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-320",
    "number": 320,
    "name": "Fakie Ollie South",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-321",
    "number": 321,
    "name": "Nollie 360 Hospital Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-322",
    "number": 322,
    "name": "Switch 360 Hospital Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-323",
    "number": 323,
    "name": "Fakie Plasma Spin",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-324",
    "number": 324,
    "name": "Nollie Hospital Heelflip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-325",
    "number": 325,
    "name": "Fs Impossible",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-326",
    "number": 326,
    "name": "Nollie Bs 360 Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-327",
    "number": 327,
    "name": "Nollie Pressure Heelflip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-328",
    "number": 328,
    "name": "Switch Pressure Heelflip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-329",
    "number": 329,
    "name": "Switch Kickflip Late Kickflip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-330",
    "number": 330,
    "name": "Nollie Hardflip Late Fs Shove It",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-331",
    "number": 331,
    "name": "Nollie Fs Shove It Late Front Foot Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-332",
    "number": 332,
    "name": "Fakie 360 Hospital Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-333",
    "number": 333,
    "name": "Ollie Late Heelflip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-334",
    "number": 334,
    "name": "Fakie Ollie Late Heelflip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-335",
    "number": 335,
    "name": "Front Foot Impossible",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-336",
    "number": 336,
    "name": "Fakie Hospital Heelflip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-337",
    "number": 337,
    "name": "Half Fs Impossible",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-338",
    "number": 338,
    "name": "Fakie Fs 360 Heelflip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-339",
    "number": 339,
    "name": "Switch Fs Bubble Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-340",
    "number": 340,
    "name": "Fakie Fs Shove It Late Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-341",
    "number": 341,
    "name": "Nollie Bs 360 Heelflip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-342",
    "number": 342,
    "name": "Nollie 360 Flip Body Varial",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-343",
    "number": 343,
    "name": "Ollie Late Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-344",
    "number": 344,
    "name": "Fakie Ollie Late Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-345",
    "number": 345,
    "name": "Half Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-346",
    "number": 346,
    "name": "Fakie Half Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-347",
    "number": 347,
    "name": "Fakie Bs Shove It Late Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-348",
    "number": 348,
    "name": "Nollie Fs Shove It Late Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-349",
    "number": 349,
    "name": "Nollie Hardflip Revert",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-350",
    "number": 350,
    "name": "Switch Hardflip Revert",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-351",
    "number": 351,
    "name": "Fs Bigspin Heelflip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-352",
    "number": 352,
    "name": "Switch Alpha Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-353",
    "number": 353,
    "name": "Varial Flip Crossfoot",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-354",
    "number": 354,
    "name": "Fakie Varial Flip Crossfoot",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-355",
    "number": 355,
    "name": "Nollie Varial Flip Crossfoot",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-356",
    "number": 356,
    "name": "Switch Varial Flip Crossfoot",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-357",
    "number": 357,
    "name": "Fakie Pressure Fs Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-358",
    "number": 358,
    "name": "Switch Pressure Fs Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-359",
    "number": 359,
    "name": "Nollie Pressure Bs Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-360",
    "number": 360,
    "name": "Switch Fs Bigspin Heelflip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-361",
    "number": 361,
    "name": "Crossfoot Heelflip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-362",
    "number": 362,
    "name": "Cancel Heel",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-363",
    "number": 363,
    "name": "Fakie Cancel Heel",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-364",
    "number": 364,
    "name": "Varial Heelflip Crossfoot",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-365",
    "number": 365,
    "name": "Switch Bs 360",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-366",
    "number": 366,
    "name": "Nollie Fs Cancel Heelflip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-367",
    "number": 367,
    "name": "Nollie Pressure Half Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-368",
    "number": 368,
    "name": "Fakie Pressure Heelflip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-369",
    "number": 369,
    "name": "Fs Anti Bigspin",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-370",
    "number": 370,
    "name": "Switch Fs Anti Bigspin",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-371",
    "number": 371,
    "name": "Nollie Pressure Flip Revert",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-372",
    "number": 372,
    "name": "Bs Anti Bigspin",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-373",
    "number": 373,
    "name": "Switch Bs Anti Bigspin",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-374",
    "number": 374,
    "name": "Switch Fs 180 Late Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-375",
    "number": 375,
    "name": "Nollie Late Flip Crossfoot",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-376",
    "number": 376,
    "name": "Nollie Bs 180 Late Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-377",
    "number": 377,
    "name": "Nollie Pressure Flip Body Varial",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-378",
    "number": 378,
    "name": "Fakie 540 Impossible",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-379",
    "number": 379,
    "name": "Ollie Late Fs 360 Shove It",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-380",
    "number": 380,
    "name": "Bs Bigspin Half Impossible",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-381",
    "number": 381,
    "name": "Fakie Bs Bigspin Half Impossible",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-382",
    "number": 382,
    "name": "Impossible Body Varial",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-383",
    "number": 383,
    "name": "Fakie Impossible Body Varial",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-384",
    "number": 384,
    "name": "Fakie Pressure Flip Body Varial",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-385",
    "number": 385,
    "name": "Pressure Flip Body Varial",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-386",
    "number": 386,
    "name": "Switch Pressure Flip Body Varial",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-387",
    "number": 387,
    "name": "Hard Half Flip Cancel Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-388",
    "number": 388,
    "name": "Nollie Half Impossible",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-389",
    "number": 389,
    "name": "Fakie Hard Half Flip Cancel Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-390",
    "number": 390,
    "name": "Switch Half Impossible",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-391",
    "number": 391,
    "name": "Fakie Fs 360 Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-392",
    "number": 392,
    "name": "Switch Half Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-393",
    "number": 393,
    "name": "Nollie Half Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-394",
    "number": 394,
    "name": "Hard Double Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-395",
    "number": 395,
    "name": "Nollie Fs Double Flip",
    "cat": "professional",
    "stance": "Nollie"
  },
  {
    "id": "professional-396",
    "number": 396,
    "name": "Switch Bs Double Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-397",
    "number": 397,
    "name": "Fakie Hardflip Late Flip",
    "cat": "professional",
    "stance": "Fakie"
  },
  {
    "id": "professional-398",
    "number": 398,
    "name": "360 Bubble Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-399",
    "number": 399,
    "name": "Fs Anti Bigspin Flip",
    "cat": "professional",
    "stance": "Regular"
  },
  {
    "id": "professional-400",
    "number": 400,
    "name": "Switch Hard Double Flip",
    "cat": "professional",
    "stance": "Switch"
  },
  {
    "id": "professional-401",
    "number": 401,
    "name": "Kickflip Fs 360 Body Varial",
    "cat": "professional",
    "stance": "Regular"
  }
];

export const TRICKS: Record<CategoryKey, string[]> = {
  beginner: OFFICIAL_TRICKS.filter(t => t.cat === 'beginner').map(t => t.name),
  amateur: OFFICIAL_TRICKS.filter(t => t.cat === 'amateur').map(t => t.name),
  professional: OFFICIAL_TRICKS.filter(t => t.cat === 'professional').map(t => t.name),
};

export const getTotalTricksCount = (): number => {
  return OFFICIAL_TRICKS.length;
};

export const getStanceFromName = (name: string): 'Regular' | 'Fakie' | 'Nollie' | 'Switch' => {
  if (name.startsWith('Fakie')) return 'Fakie';
  if (name.startsWith('Nollie')) return 'Nollie';
  if (name.startsWith('Switch')) return 'Switch';
  return 'Regular';
};

export const getPool = (
  categories: Set<string> | CategoryKey[],
  stanceFilter?: 'All' | 'Regular' | 'Fakie' | 'Nollie' | 'Switch'
): TrickItem[] => {
  const catSet = categories instanceof Set ? categories : new Set(categories);
  return OFFICIAL_TRICKS.filter(t => {
    if (!catSet.has(t.cat)) return false;
    if (stanceFilter && stanceFilter !== 'All' && t.stance !== stanceFilter) return false;
    return true;
  });
};
